import { useCallback, useEffect, useState } from "react";
import * as intelApi from "../services/intelligence";
import "./WorkspacePages.css";

export default function IntelligencePage() {
  const [commodity, setCommodity] = useState("");
  const [mandiData, setMandiData] = useState(null);
  const [weatherData, setWeatherData] = useState(null);
  const [schemesData, setSchemesData] = useState(null);
  const [statusData, setStatusData] = useState(null);
  const [coords, setCoords] = useState({ latitude: 11.0168, longitude: 76.9558, district: "Coimbatore", state: "Tamil Nadu" });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const [mandi, weather, schemes, status] = await Promise.all([
        intelApi.getMandiPrices({ commodity }),
        intelApi.getWeatherAndAlerts(coords),
        intelApi.getGovernmentSchemes(),
        intelApi.getAggregatorStatus(),
      ]);
      setMandiData(mandi);
      setWeatherData(weather);
      setSchemesData(schemes);
      setStatusData(status);
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, [commodity, coords]);

  useEffect(() => {
    Promise.resolve().then(loadAll);
  }, [loadAll]);

  return (
    <div>
      <div className="ws-header">
        <div>
          <h1>Mandi, Weather & Subsidy Aggregation Engine</h1>
          <p>Aggregates 6 external agricultural APIs with Redis TTL caching, circuit breakers, and stale-fallback resilience.</p>
        </div>
        <button type="button" className="ws-btn" onClick={loadAll} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh Aggregated Feeds"}
        </button>
      </div>

      {error && <div className="ws-alert error">{error}</div>}

      {/* Aggregator & Redis Telemetry */}
      {statusData && (
        <section className="ws-card" style={{ marginBottom: 20 }}>
          <div className="ws-item-top">
            <h2>External APIs & Redis Cache Health</h2>
            <span className="ws-badge">
              Cache: {statusData.cache.backend} · Hits: {statusData.cache.hits} · Misses: {statusData.cache.misses} · Stale Fallbacks: {statusData.cache.staleFallbacks}
            </span>
          </div>
          <table className="ws-table">
            <thead>
              <tr>
                <th>Provider</th>
                <th>Category</th>
                <th>Circuit</th>
                <th>Live OK</th>
                <th>Fallbacks</th>
                <th>Latency</th>
              </tr>
            </thead>
            <tbody>
              {statusData.providers.map((p) => (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong></td>
                  <td>{p.category}</td>
                  <td><span className={`ws-badge ${p.circuitState === "CLOSED" ? "" : "crit"}`}>{p.circuitState}</span></td>
                  <td>{p.liveSuccesses}</td>
                  <td>{p.fallbackCount}</td>
                  <td>{p.lastLatencyMs !== null ? `${p.lastLatencyMs} ms` : "—"}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}

      <div className="ws-grid">
        {/* Aggregated Mandi Prices */}
        <section className="ws-card">
          <div className="ws-item-top">
            <h2>Mandi Market Prices</h2>
            {mandiData && <span className="ws-badge">Cache: {mandiData.cacheStatus}</span>}
          </div>
          <div className="ws-form-row" style={{ marginBottom: 12 }}>
            <input
              placeholder="Filter commodity (e.g. Tomato, Rice)"
              value={commodity}
              onChange={(e) => setCommodity(e.target.value)}
            />
          </div>
          <table className="ws-table">
            <thead>
              <tr>
                <th>Commodity</th>
                <th>Market</th>
                <th>Modal (₹)</th>
                <th>Source</th>
              </tr>
            </thead>
            <tbody>
              {(mandiData?.prices || []).slice(0, 10).map((row, idx) => (
                <tr key={`${row.commodity}-${row.market}-${idx}`}>
                  <td><strong>{row.commodity}</strong> <small>({row.variety})</small></td>
                  <td>{row.market}, {row.state}</td>
                  <td><strong>₹{row.modalPrice}</strong></td>
                  <td><small>{row.source}</small></td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>

        {/* Aggregated Weather & Farm Alerts */}
        <section className="ws-card">
          <div className="ws-item-top">
            <h2>Agro-Weather & Farm Alerts</h2>
            {weatherData && <span className="ws-badge">Cache: {weatherData.cacheStatus}</span>}
          </div>
          <div className="ws-form-row" style={{ marginBottom: 12 }}>
            <label>Latitude<input type="number" step="0.01" value={coords.latitude} onChange={(e) => setCoords({ ...coords, latitude: Number(e.target.value) })} /></label>
            <label>Longitude<input type="number" step="0.01" value={coords.longitude} onChange={(e) => setCoords({ ...coords, longitude: Number(e.target.value) })} /></label>
          </div>
          {weatherData && (
            <>
              <div className="ws-item" style={{ marginBottom: 12 }}>
                <strong>{weatherData.location.district}, {weatherData.location.state}</strong>
                <span>
                  Temp: <strong>{weatherData.current.temperatureC}°C</strong> · Humidity: <strong>{weatherData.current.humidityPct}%</strong> · Rain: <strong>{weatherData.current.precipitationMm} mm</strong> · Wind: {weatherData.current.windSpeedKmh} km/h
                </span>
                <small>Solar Radiation (NASA POWER): {weatherData.current.solarRadiationMjM2} MJ/m² · Providers: {weatherData.providersUsed.join(", ")}</small>
              </div>
              <div className="ws-list">
                {weatherData.alerts.map((alert, i) => (
                  <div className="ws-item" key={i}>
                    <div className="ws-item-top">
                      <strong>{alert.title}</strong>
                      <span className={`ws-badge ${alert.severity === "CRITICAL" ? "crit" : alert.severity === "WARNING" ? "warn" : ""}`}>
                        {alert.severity}
                      </span>
                    </div>
                    <span>{alert.message}</span>
                    <small>Advisory: {alert.advisory}</small>
                  </div>
                ))}
              </div>
            </>
          )}
        </section>
      </div>

      {/* Government Subsidies & Schemes */}
      <section className="ws-card" style={{ marginTop: 20 }}>
        <div className="ws-item-top">
          <h2>Government Agricultural Schemes & Eligibility</h2>
          {schemesData && <span className="ws-badge">Cache: {schemesData.cacheStatus}</span>}
        </div>
        <div className="ws-grid">
          {(schemesData?.schemes || []).map((scheme) => (
            <div className="ws-item" key={scheme.schemeCode}>
              <div className="ws-item-top">
                <strong>{scheme.name}</strong>
                <span className="ws-badge">{scheme.category}</span>
              </div>
              <span>{scheme.benefitSummary}</span>
              {scheme.eligibility && (
                <span className={`ws-badge ${scheme.eligibility.isEligible ? "" : "warn"}`}>
                  {scheme.eligibility.isEligible ? "Eligible" : `Check: ${scheme.eligibility.missingCriteria.join(", ")}`}
                </span>
              )}
              <small>{scheme.ministry}</small>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
