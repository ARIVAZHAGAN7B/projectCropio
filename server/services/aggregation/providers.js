const BASELINE_MANDI_RECORDS = [
  { commodity: "Rice", variety: "Sona Masuri", market: "Erode Mandi", district: "Erode", state: "Tamil Nadu", minPrice: 2850, maxPrice: 3320, modalPrice: 3120, unit: "INR/quintal", arrivalsTonnes: 145 },
  { commodity: "Tomato", variety: "Pusa Ruby", market: "Kolar APMC", district: "Kolar", state: "Karnataka", minPrice: 1400, maxPrice: 2150, modalPrice: 1820, unit: "INR/quintal", arrivalsTonnes: 210 },
  { commodity: "Onion", variety: "Nashik Red", market: "Lasalgaon APMC", district: "Nashik", state: "Maharashtra", minPrice: 1950, maxPrice: 2650, modalPrice: 2340, unit: "INR/quintal", arrivalsTonnes: 340 },
  { commodity: "Wheat", variety: "HD 2967", market: "Khanna Mandi", district: "Ludhiana", state: "Punjab", minPrice: 2275, maxPrice: 2490, modalPrice: 2395, unit: "INR/quintal", arrivalsTonnes: 480 },
  { commodity: "Maize", variety: "HQPM-1", market: "Davangere APMC", district: "Davangere", state: "Karnataka", minPrice: 1980, maxPrice: 2280, modalPrice: 2140, unit: "INR/quintal", arrivalsTonnes: 190 },
  { commodity: "Cotton", variety: "Bt Cotton", market: "Adilabad Market", district: "Adilabad", state: "Telangana", minPrice: 6750, maxPrice: 7350, modalPrice: 7080, unit: "INR/quintal", arrivalsTonnes: 125 },
  { commodity: "Potato", variety: "Kufri Jyoti", market: "Agra Mandi", district: "Agra", state: "Uttar Pradesh", minPrice: 1320, maxPrice: 1780, modalPrice: 1560, unit: "INR/quintal", arrivalsTonnes: 295 },
  { commodity: "Turmeric", variety: "Salem", market: "Salem Market", district: "Salem", state: "Tamil Nadu", minPrice: 11200, maxPrice: 13400, modalPrice: 12450, unit: "INR/quintal", arrivalsTonnes: 68 },
  { commodity: "Groundnut", variety: "JL 24", market: "Rajkot APMC", district: "Rajkot", state: "Gujarat", minPrice: 5900, maxPrice: 6550, modalPrice: 6220, unit: "INR/quintal", arrivalsTonnes: 110 },
  { commodity: "Chilli", variety: "Guntur", market: "Guntur Mirchi Yard", district: "Guntur", state: "Andhra Pradesh", minPrice: 14500, maxPrice: 18200, modalPrice: 16400, unit: "INR/quintal", arrivalsTonnes: 95 },
];

const BASELINE_SUBSIDIES = [
  {
    schemeCode: "PM-KISAN",
    name: "PM-KISAN Samman Nidhi",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    category: "INCOME_SUPPORT",
    benefitSummary: "Direct income support of ₹6,000/year in three equal installments to cultivable landholding farmer families.",
    maxBenefitInr: 6000,
    eligibleFarmingTypes: ["SMALL", "MEDIUM", "LARGE"],
    applicableStates: ["ALL"],
    requiresVerifiedProfile: false,
    applicationUrl: "https://pmkisan.gov.in/",
  },
  {
    schemeCode: "PMFBY",
    name: "Pradhan Mantri Fasal Bima Yojana",
    ministry: "Ministry of Agriculture & Farmers Welfare",
    category: "INSURANCE",
    benefitSummary: "Subsidized crop insurance (2% Kharif, 1.5% Rabi) protecting against drought, flood, hailstorm, and post-harvest losses.",
    maxBenefitInr: 200000,
    eligibleFarmingTypes: ["SMALL", "MEDIUM", "LARGE"],
    applicableStates: ["ALL"],
    requiresVerifiedProfile: false,
    applicationUrl: "https://pmfby.gov.in/",
  },
  {
    schemeCode: "PM-KUSUM",
    name: "PM-KUSUM Solar Pump & Feeder Subsidy",
    ministry: "Ministry of New and Renewable Energy",
    category: "SOLAR",
    benefitSummary: "Up to 60% central/state subsidy for standalone solar agricultural water pumps (2 HP to 7.5 HP).",
    maxBenefitInr: 180000,
    eligibleFarmingTypes: ["SMALL", "MEDIUM"],
    applicableStates: ["ALL"],
    requiresVerifiedProfile: true,
    applicationUrl: "https://pmkusum.mnre.gov.in/",
  },
  {
    schemeCode: "PDMC-DRIP",
    name: "Per Drop More Crop (Micro-Irrigation)",
    ministry: "Department of Agriculture & Farmers Welfare",
    category: "IRRIGATION",
    benefitSummary: "45%–55% financial assistance for drip and sprinkler micro-irrigation systems to boost water-use efficiency.",
    maxBenefitInr: 75000,
    eligibleFarmingTypes: ["SMALL", "MEDIUM", "LARGE"],
    applicableStates: ["ALL"],
    requiresVerifiedProfile: false,
    applicationUrl: "https://pmksy.gov.in/",
  },
  {
    schemeCode: "SHC-SOIL",
    name: "Soil Health Card & Nutrient Management",
    ministry: "Department of Agriculture & Farmers Welfare",
    category: "SOIL_HEALTH",
    benefitSummary: "Free NPK + pH soil laboratory testing every 2 years with plot-specific fertilizer dosage recommendations.",
    maxBenefitInr: 2500,
    eligibleFarmingTypes: ["SMALL", "MEDIUM", "LARGE"],
    applicableStates: ["ALL"],
    requiresVerifiedProfile: false,
    applicationUrl: "https://soilhealth.dac.gov.in/",
  },
  {
    schemeCode: "KCC-AGRI",
    name: "Kisan Credit Card (Interest Subvention)",
    ministry: "NABARD / Ministry of Finance",
    category: "CREDIT",
    benefitSummary: "Short-term crop loans up to ₹3,00,000 at an effective 4% annual interest rate with prompt repayment incentive.",
    maxBenefitInr: 300000,
    eligibleFarmingTypes: ["SMALL", "MEDIUM", "LARGE"],
    applicableStates: ["ALL"],
    requiresVerifiedProfile: true,
    applicationUrl: "https://www.nabard.org/",
  },
];

function createProviderTracker(id, name, category, endpoint) {
  return {
    id,
    name,
    category,
    endpoint,
    circuitState: "CLOSED",
    cooldownUntil: 0,
    totalCalls: 0,
    liveSuccesses: 0,
    rateLimitHits: 0,
    fallbackCount: 0,
    lastLatencyMs: null,
    lastError: null,
    lastSuccessAt: null,
  };
}

class ExternalProvidersRegistry {
  constructor(fetchImpl = global.fetch) {
    this.fetchImpl = fetchImpl;
    this.cooldownMs = 60_000;
    this.trackers = {
      agmarknet: createProviderTracker("agmarknet", "Agmarknet (data.gov.in)", "MANDI", "https://api.data.gov.in/resource/9ef84268-d588-465a-a308-a864a43d0070"),
      enam: createProviderTracker("enam", "eNAM National Mandi Feed", "MANDI", "https://enam.gov.in/web/Ajax_ctrl/trade_data_list"),
      openMeteo: createProviderTracker("openMeteo", "Open-Meteo Forecast API", "WEATHER", "https://api.open-meteo.com/v1/forecast"),
      openWeather: createProviderTracker("openWeather", "OpenWeatherMap Agro API", "WEATHER", "https://api.openweathermap.org/data/2.5/weather"),
      nasaPower: createProviderTracker("nasaPower", "NASA POWER Agroclimatology", "WEATHER", "https://power.larc.nasa.gov/api/temporal/daily/point"),
      myScheme: createProviderTracker("myScheme", "MyScheme / PM-KISAN Subsidy API", "SUBSIDY", "https://api.myscheme.gov.in/search/v4/schemes"),
    };
  }

  _isCircuitOpen(tracker) {
    if (tracker.circuitState === "OPEN_COOLDOWN") {
      if (Date.now() < tracker.cooldownUntil) return true;
      tracker.circuitState = "CLOSED";
    }
    return false;
  }

  async _fetchJson(tracker, url, options = {}) {
    tracker.totalCalls += 1;
    if (this._isCircuitOpen(tracker)) {
      tracker.fallbackCount += 1;
      throw new Error(`${tracker.name} circuit open (rate-limit cooldown)`);
    }

    const started = Date.now();
    try {
      const response = await this.fetchImpl(url, {
        ...options,
        signal: options.signal || AbortSignal.timeout(Number(process.env.EXTERNAL_API_TIMEOUT_MS || 2200)),
      });
      tracker.lastLatencyMs = Date.now() - started;

      if (response.status === 429) {
        tracker.rateLimitHits += 1;
        tracker.circuitState = "OPEN_COOLDOWN";
        tracker.cooldownUntil = Date.now() + this.cooldownMs;
        tracker.lastError = "HTTP 429 Rate Limited";
        tracker.fallbackCount += 1;
        const err = new Error(`${tracker.name} rate limited (HTTP 429)`);
        err.statusCode = 429;
        throw err;
      }

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const json = await response.json();
      tracker.liveSuccesses += 1;
      tracker.lastError = null;
      tracker.lastSuccessAt = new Date().toISOString();
      return json;
    } catch (error) {
      tracker.lastLatencyMs = Date.now() - started;
      tracker.lastError = error.message;
      tracker.fallbackCount += 1;
      throw error;
    }
  }

  async fetchAgmarknetMandi({ commodity, state } = {}) {
    const tracker = this.trackers.agmarknet;
    const apiKey = process.env.DATA_GOV_API_KEY;
    if (!apiKey) {
      tracker.totalCalls += 1;
      tracker.fallbackCount += 1;
      tracker.lastError = "DATA_GOV_API_KEY not configured (using normalized baseline)";
      return {
        provider: tracker.id,
        mode: "FALLBACK_BASELINE",
        records: BASELINE_MANDI_RECORDS
          .filter((r) => (!commodity || r.commodity.toLowerCase() === commodity.toLowerCase()) && (!state || r.state.toLowerCase() === state.toLowerCase()))
          .map((r) => ({ ...r, source: "Agmarknet-Baseline" })),
      };
    }

    const params = new URLSearchParams({ "api-key": apiKey, format: "json", limit: "25" });
    if (commodity) params.set("filters[commodity]", commodity);
    if (state) params.set("filters[state]", state);

    const data = await this._fetchJson(tracker, `${tracker.endpoint}?${params.toString()}`);
    const records = (data.records || []).map((row) => ({
      commodity: row.commodity || commodity || "Unknown",
      variety: row.variety || "FAQ",
      market: row.market || "APMC Market",
      district: row.district || "",
      state: row.state || "",
      minPrice: Number(row.min_price) || 0,
      maxPrice: Number(row.max_price) || 0,
      modalPrice: Number(row.modal_price) || 0,
      unit: "INR/quintal",
      arrivalsTonnes: 0,
      source: "Agmarknet (data.gov.in)",
    }));

    return { provider: tracker.id, mode: "LIVE", records };
  }

  async fetchEnamMandi({ commodity } = {}) {
    const tracker = this.trackers.enam;
    const url = process.env.ENAM_API_URL || tracker.endpoint;
    if (process.env.ENABLE_LIVE_ENAM !== "true") {
      tracker.totalCalls += 1;
      tracker.fallbackCount += 1;
      tracker.lastError = "Live eNAM feed disabled in dev (using normalized eNAM baseline)";
      const records = BASELINE_MANDI_RECORDS
        .filter((r) => !commodity || r.commodity.toLowerCase() === commodity.toLowerCase())
        .slice(0, 6)
        .map((r) => ({
          ...r,
          modalPrice: Math.round(r.modalPrice * 1.015),
          source: "eNAM-Baseline",
        }));
      return { provider: tracker.id, mode: "FALLBACK_BASELINE", records };
    }

    const data = await this._fetchJson(tracker, url);
    const records = (data.data || []).map((row) => ({
      commodity: row.commodity || "Produce",
      variety: row.variety || "FAQ",
      market: row.apmc || "eNAM Mandi",
      district: row.district || "",
      state: row.state || "",
      minPrice: Number(row.min_price) || 0,
      maxPrice: Number(row.max_price) || 0,
      modalPrice: Number(row.modal_price) || 0,
      unit: "INR/quintal",
      arrivalsTonnes: Number(row.Commodity_Arrivals) || 0,
      source: "eNAM Live",
    }));
    return { provider: tracker.id, mode: "LIVE", records };
  }

  async fetchOpenMeteo(latitude = 11.0168, longitude = 76.9558) {
    const tracker = this.trackers.openMeteo;
    const url = `${tracker.endpoint}?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,precipitation,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&forecast_days=3&timezone=auto`;
    const data = await this._fetchJson(tracker, url);
    return {
      provider: tracker.id,
      mode: "LIVE",
      weather: {
        temperatureC: Number(data.current?.temperature_2m ?? 28.4),
        humidityPct: Number(data.current?.relative_humidity_2m ?? 68),
        precipitationMm: Number(data.current?.precipitation ?? 0),
        windSpeedKmh: Number(data.current?.wind_speed_10m ?? 11.2),
        dailyForecast: (data.daily?.time || []).map((date, idx) => ({
          date,
          tempMaxC: data.daily.temperature_2m_max?.[idx],
          tempMinC: data.daily.temperature_2m_min?.[idx],
          rainMm: data.daily.precipitation_sum?.[idx],
        })),
      },
    };
  }

  async fetchOpenWeatherAgro(latitude = 11.0168, longitude = 76.9558) {
    const tracker = this.trackers.openWeather;
    const apiKey = process.env.OPENWEATHER_API_KEY;
    if (!apiKey) {
      tracker.totalCalls += 1;
      tracker.fallbackCount += 1;
      tracker.lastError = "OPENWEATHER_API_KEY not configured (using secondary baseline)";
      return {
        provider: tracker.id,
        mode: "FALLBACK_BASELINE",
        summary: "Partly cloudy agro-climatic conditions",
        temperatureC: 27.8,
        humidityPct: 66,
      };
    }

    const url = `${tracker.endpoint}?lat=${latitude}&lon=${longitude}&units=metric&appid=${apiKey}`;
    const data = await this._fetchJson(tracker, url);
    return {
      provider: tracker.id,
      mode: "LIVE",
      summary: data.weather?.[0]?.description || "Clear",
      temperatureC: Number(data.main?.temp ?? 28),
      humidityPct: Number(data.main?.humidity ?? 65),
    };
  }

  async fetchNasaPowerAgro(latitude = 11.0168, longitude = 76.9558) {
    const tracker = this.trackers.nasaPower;
    const end = new Date(Date.now() - 3 * 86400_000);
    const start = new Date(end.getTime() - 4 * 86400_000);
    const fmt = (d) => d.toISOString().slice(0, 10).replaceAll("-", "");
    const url = `${tracker.endpoint}?parameters=ALLSKY_SFC_SW_DWN,PRECTOTCORR&community=AG&longitude=${longitude}&latitude=${latitude}&start=${fmt(start)}&end=${fmt(end)}&format=JSON`;
    const data = await this._fetchJson(tracker, url);
    const solarMap = data?.properties?.parameter?.ALLSKY_SFC_SW_DWN || {};
    const validSolar = Object.values(solarMap).filter((v) => typeof v === "number" && v > 0);
    const avgSolar = validSolar.length
      ? Number((validSolar.reduce((a, b) => a + b, 0) / validSolar.length).toFixed(2))
      : 18.4;

    return {
      provider: tracker.id,
      mode: "LIVE",
      solarRadiationMjM2: avgSolar,
    };
  }

  async fetchMySchemeSubsidies() {
    const tracker = this.trackers.myScheme;
    if (process.env.ENABLE_LIVE_MYSCHEME !== "true") {
      tracker.totalCalls += 1;
      tracker.fallbackCount += 1;
      tracker.lastError = "Live MyScheme API disabled in dev (using verified government scheme catalog)";
      return {
        provider: tracker.id,
        mode: "FALLBACK_BASELINE",
        schemes: BASELINE_SUBSIDIES,
      };
    }

    const data = await this._fetchJson(tracker, `${tracker.endpoint}?keyword=agriculture`);
    const hits = (data?.data?.hits?.items || []).map((item) => ({
      schemeCode: item.slug || item.id,
      name: item.schemeName,
      ministry: item.nodalMinistryName || "Government of India",
      category: "INCOME_SUPPORT",
      benefitSummary: item.briefDescription || "Agricultural subsidy scheme",
      maxBenefitInr: 50000,
      eligibleFarmingTypes: ["SMALL", "MEDIUM", "LARGE"],
      applicableStates: ["ALL"],
      requiresVerifiedProfile: false,
      applicationUrl: "https://www.myscheme.gov.in/",
    }));

    return {
      provider: tracker.id,
      mode: "LIVE",
      schemes: hits.length ? hits : BASELINE_SUBSIDIES,
    };
  }

  getTrackerStatuses() {
    return Object.values(this.trackers).map((t) => ({
      ...t,
      cooldownRemainingMs: t.circuitState === "OPEN_COOLDOWN" ? Math.max(0, t.cooldownUntil - Date.now()) : 0,
    }));
  }
}

module.exports = {
  ExternalProvidersRegistry,
  BASELINE_MANDI_RECORDS,
  BASELINE_SUBSIDIES,
};
