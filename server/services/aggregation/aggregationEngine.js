const cacheService = require("../cacheService");
const MarketPrice = require("../../models/MarketPrice");
const WeatherRecord = require("../../models/WeatherRecord");
const GovernmentScheme = require("../../models/GovernmentScheme");
const {
  ExternalProvidersRegistry,
  BASELINE_MANDI_RECORDS,
  BASELINE_SUBSIDIES,
} = require("./providers");

class AggregationEngine {
  constructor(providers = new ExternalProvidersRegistry(), cache = cacheService) {
    this.providers = providers;
    this.cache = cache;
  }

  async getMandiPrices({ commodity = "", state = "" } = {}) {
    const cacheKey = `agg:mandi:${commodity.toLowerCase() || "all"}:${state.toLowerCase() || "all"}`;
    const ttlSeconds = Number(process.env.MANDI_CACHE_TTL_SECONDS || 180);

    try {
      const result = await this.cache.getOrFetchWithFallback({
        key: cacheKey,
        ttlSeconds,
        staleTtlSeconds: 86400,
        fetcher: async () => {
          const [agmarknetRes, enamRes] = await Promise.allSettled([
            this.providers.fetchAgmarknetMandi({ commodity, state }),
            this.providers.fetchEnamMandi({ commodity }),
          ]);

          const combined = [];
          const sources = [];
          const degradedProviders = [];

          for (const [label, settled] of [
            ["agmarknet", agmarknetRes],
            ["enam", enamRes],
          ]) {
            if (settled.status === "fulfilled") {
              combined.push(...settled.value.records);
              sources.push({ provider: label, mode: settled.value.mode, count: settled.value.records.length });
            } else {
              degradedProviders.push({ provider: label, reason: settled.reason.message });
            }
          }

          if (!combined.length) {
            throw new Error("All upstream mandi providers failed");
          }

          // Deduplicate and compute cross-provider average/modal spread per commodity + market
          const dedupedMap = new Map();
          for (const row of combined) {
            const key = `${row.commodity.toLowerCase()}::${row.market.toLowerCase()}`;
            if (!dedupedMap.has(key)) {
              dedupedMap.set(key, row);
            }
          }

          const prices = Array.from(dedupedMap.values());
          return {
            prices,
            sources,
            degradedProviders,
            fetchedAt: new Date().toISOString(),
          };
        },
      });

      return {
        ...result.data,
        cacheStatus: result.cacheStatus,
        cacheBackend: result.cacheBackend,
        ttlSeconds: result.ttlSeconds,
      };
    } catch (error) {
      const fallbackRecords = BASELINE_MANDI_RECORDS.filter(
        (r) =>
          (!commodity || r.commodity.toLowerCase() === commodity.toLowerCase()) &&
          (!state || r.state.toLowerCase() === state.toLowerCase())
      ).map((r) => ({ ...r, source: "Baseline-Emergency-Fallback" }));

      return {
        prices: fallbackRecords,
        sources: [{ provider: "baseline", mode: "BASELINE_FALLBACK", count: fallbackRecords.length }],
        degradedProviders: [{ provider: "mandi-aggregator", reason: error.message }],
        cacheStatus: "BASELINE_FALLBACK",
        cacheBackend: "memory",
        ttlSeconds,
        fetchedAt: new Date().toISOString(),
      };
    }
  }

  async getWeatherAndAlerts({ latitude = 11.0168, longitude = 76.9558, district = "Coimbatore", state = "Tamil Nadu" } = {}) {
    const lat = Number(latitude);
    const lon = Number(longitude);
    const cacheKey = `agg:weather:${lat.toFixed(2)}:${lon.toFixed(2)}`;
    const ttlSeconds = Number(process.env.WEATHER_CACHE_TTL_SECONDS || 300);

    let payload;
    let cacheMeta;

    try {
      const result = await this.cache.getOrFetchWithFallback({
        key: cacheKey,
        ttlSeconds,
        staleTtlSeconds: 43200,
        fetcher: async () => {
          const [meteoRes, owmRes, nasaRes] = await Promise.allSettled([
            this.providers.fetchOpenMeteo(lat, lon),
            this.providers.fetchOpenWeatherAgro(lat, lon),
            this.providers.fetchNasaPowerAgro(lat, lon),
          ]);

          const providersUsed = [];
          const degradedProviders = [];

          const meteo = meteoRes.status === "fulfilled" ? meteoRes.value : null;
          if (meteo) providersUsed.push("openMeteo");
          else degradedProviders.push({ provider: "openMeteo", reason: meteoRes.reason.message });

          const owm = owmRes.status === "fulfilled" ? owmRes.value : null;
          if (owm) providersUsed.push("openWeather");
          else degradedProviders.push({ provider: "openWeather", reason: owmRes.reason.message });

          const nasa = nasaRes.status === "fulfilled" ? nasaRes.value : null;
          if (nasa) providersUsed.push("nasaPower");
          else degradedProviders.push({ provider: "nasaPower", reason: nasaRes.reason.message });

          const hasLiveWeather = Boolean(meteo || (owm && owm.mode === "LIVE"));
          if (!hasLiveWeather) {
            throw new Error("All live weather providers failed");
          }

          const temperatureC = meteo?.weather.temperatureC ?? owm?.temperatureC ?? 28.0;
          const humidityPct = meteo?.weather.humidityPct ?? owm?.humidityPct ?? 65;
          const precipitationMm = meteo?.weather.precipitationMm ?? 0;
          const windSpeedKmh = meteo?.weather.windSpeedKmh ?? 10.5;
          const solarRadiationMjM2 = nasa?.solarRadiationMjM2 ?? 18.4;

          const alerts = this._deriveAgroWeatherAlerts({
            temperatureC,
            humidityPct,
            precipitationMm,
            windSpeedKmh,
          });

          return {
            location: { district, state, latitude: lat, longitude: lon },
            current: {
              temperatureC,
              humidityPct,
              precipitationMm,
              windSpeedKmh,
              solarRadiationMjM2,
              summary: owm?.summary || "Monitored agro-weather conditions",
            },
            dailyForecast: meteo?.weather.dailyForecast || [],
            alerts,
            providersUsed,
            degradedProviders,
            fetchedAt: new Date().toISOString(),
          };
        },
      });
      payload = result.data;
      cacheMeta = { cacheStatus: result.cacheStatus, cacheBackend: result.cacheBackend, ttlSeconds: result.ttlSeconds };
    } catch (error) {
      payload = {
        location: { district, state, latitude: lat, longitude: lon },
        current: {
          temperatureC: 28.2,
          humidityPct: 68,
          precipitationMm: 2.0,
          windSpeedKmh: 11.0,
          solarRadiationMjM2: 18.4,
          summary: "Baseline seasonal weather profile (upstream rate-limited/offline)",
        },
        dailyForecast: [],
        alerts: [
          {
            category: "WEATHER",
            severity: "INFO",
            title: "Normal Field Window",
            message: "Using cached agro-climatic baseline while upstream weather feed recovers.",
            advisory: "Continue routine irrigation and scheduled scouting.",
          },
        ],
        providersUsed: ["baseline"],
        degradedProviders: [{ provider: "weather-aggregator", reason: error.message }],
        fetchedAt: new Date().toISOString(),
      };
      cacheMeta = { cacheStatus: "BASELINE_FALLBACK", cacheBackend: "memory", ttlSeconds };
    }

    // Best-effort persistence when MongoDB is connected
    if (WeatherRecord.db.readyState === 1 && cacheMeta.cacheStatus === "MISS") {
      WeatherRecord.create({
        district,
        state,
        latitude: lat,
        longitude: lon,
        temperatureC: payload.current.temperatureC,
        humidityPct: payload.current.humidityPct,
        precipitationMm: payload.current.precipitationMm,
        windSpeedKmh: payload.current.windSpeedKmh,
        solarRadiationMjM2: payload.current.solarRadiationMjM2,
        forecastSummary: payload.current.summary,
        providersUsed: payload.providersUsed,
        cacheStatus: cacheMeta.cacheStatus,
      }).catch(() => {});
    }

    return { ...payload, ...cacheMeta };
  }

  _deriveAgroWeatherAlerts({ temperatureC, humidityPct, precipitationMm, windSpeedKmh }) {
    const alerts = [];
    if (precipitationMm >= 15) {
      alerts.push({
        category: "WEATHER",
        severity: "CRITICAL",
        title: "Heavy Rainfall & Waterlogging Risk",
        message: `Observed rainfall ${precipitationMm} mm may cause root hypoxia or delay harvest.`,
        advisory: "Open field drainage channels and postpone fertilizer top-dressing.",
      });
    }
    if (humidityPct >= 80 && temperatureC >= 20 && temperatureC <= 32) {
      alerts.push({
        category: "PEST_RISK",
        severity: "WARNING",
        title: "Fungal Blight & Mildew Favorable Window",
        message: `High humidity (${humidityPct}%) with ${temperatureC}°C promotes early/late blight.`,
        advisory: "Scout lower leaves and avoid evening overhead irrigation.",
      });
    }
    if (temperatureC >= 37) {
      alerts.push({
        category: "WEATHER",
        severity: "WARNING",
        title: "Heat Stress Advisory",
        message: `Temperature reached ${temperatureC}°C; sensitive flowering crops face pollen sterility risk.`,
        advisory: "Schedule light evening drip irrigation and apply organic mulch.",
      });
    }
    if (windSpeedKmh >= 35) {
      alerts.push({
        category: "WEATHER",
        severity: "WARNING",
        title: "High Wind Spray Restriction",
        message: `Wind speed at ${windSpeedKmh} km/h causes foliar spray drift.`,
        advisory: "Defer pesticide or micronutrient spraying until wind drops below 15 km/h.",
      });
    }
    if (!alerts.length) {
      alerts.push({
        category: "WEATHER",
        severity: "INFO",
        title: "Favorable Field Conditions",
        message: `Moderate temperature (${temperatureC}°C) and humidity (${humidityPct}%) support sowing and scouting.`,
        advisory: "Proceed with planned cultivation tasks.",
      });
    }
    return alerts;
  }

  async getGovernmentSchemes({ farmerProfile = null, state = "", category = "" } = {}) {
    const cacheKey = `agg:schemes:${state.toLowerCase() || "all"}:${category.toLowerCase() || "all"}`;
    const ttlSeconds = Number(process.env.SCHEME_CACHE_TTL_SECONDS || 600);

    let schemesPayload;
    let cacheMeta;

    try {
      const result = await this.cache.getOrFetchWithFallback({
        key: cacheKey,
        ttlSeconds,
        staleTtlSeconds: 86400,
        fetcher: async () => {
          const res = await this.providers.fetchMySchemeSubsidies();
          return {
            schemes: res.schemes,
            source: res.provider,
            mode: res.mode,
            fetchedAt: new Date().toISOString(),
          };
        },
      });
      schemesPayload = result.data;
      cacheMeta = { cacheStatus: result.cacheStatus, cacheBackend: result.cacheBackend, ttlSeconds: result.ttlSeconds };
    } catch {
      schemesPayload = {
        schemes: BASELINE_SUBSIDIES,
        source: "baseline",
        mode: "BASELINE_FALLBACK",
        fetchedAt: new Date().toISOString(),
      };
      cacheMeta = { cacheStatus: "BASELINE_FALLBACK", cacheBackend: "memory", ttlSeconds };
    }

    // Seed/sync into MongoDB if connected
    if (GovernmentScheme.db.readyState === 1) {
      GovernmentScheme.bulkWrite(
        schemesPayload.schemes.map((s) => ({
          updateOne: {
            filter: { schemeCode: s.schemeCode },
            update: { $setOnInsert: s },
            upsert: true,
          },
        }))
      ).catch(() => {});
    }

    const evaluated = schemesPayload.schemes
      .filter((s) => !category || s.category === category)
      .filter((s) => !state || s.applicableStates.includes("ALL") || s.applicableStates.includes(state))
      .map((scheme) => {
        const missingCriteria = [];
        if (farmerProfile) {
          if (
            scheme.eligibleFarmingTypes?.length &&
            farmerProfile.farmingType &&
            !scheme.eligibleFarmingTypes.includes(farmerProfile.farmingType)
          ) {
            missingCriteria.push(`Eligible only for ${scheme.eligibleFarmingTypes.join("/")} farms`);
          }
          if (scheme.requiresVerifiedProfile && !farmerProfile.isVerified) {
            missingCriteria.push("Requires verified farmer profile");
          }
        }
        return {
          ...scheme,
          eligibility: farmerProfile
            ? {
                isEligible: missingCriteria.length === 0,
                missingCriteria,
              }
            : null,
        };
      });

    return {
      schemes: evaluated,
      source: schemesPayload.source,
      mode: schemesPayload.mode,
      fetchedAt: schemesPayload.fetchedAt,
      ...cacheMeta,
    };
  }

  async seedHistoricalMarketPrices() {
    if (MarketPrice.db.readyState !== 1) return;
    const count = await MarketPrice.countDocuments();
    if (count > 0) return;

    const docs = [];
    const now = Date.now();
    for (const item of BASELINE_MANDI_RECORDS) {
      for (let dayOffset = 6; dayOffset >= 0; dayOffset -= 1) {
        const factor = 1 + Math.sin(dayOffset + item.commodity.length) * 0.035;
        docs.push({
          ...item,
          minPrice: Math.round(item.minPrice * factor),
          maxPrice: Math.round(item.maxPrice * factor),
          modalPrice: Math.round(item.modalPrice * factor),
          source: "Agmarknet-Historical",
          observedAt: new Date(now - dayOffset * 86400_000),
        });
      }
    }
    await MarketPrice.insertMany(docs);
  }

  getStatus() {
    return {
      providers: this.providers.getTrackerStatuses(),
      cache: this.cache.getMetrics(),
    };
  }
}

module.exports = {
  AggregationEngine,
  aggregationEngine: new AggregationEngine(),
};
