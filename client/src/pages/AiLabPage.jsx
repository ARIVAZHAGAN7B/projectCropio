import { useCallback, useEffect, useState } from "react";
import * as aiApi from "../services/ai";
import "./WorkspacePages.css";

const DEFAULT_SOIL = {
  N: 82,
  P: 48,
  K: 40,
  temperature: 24.5,
  humidity: 82,
  ph: 6.4,
  rainfall: 225,
};

export default function AiLabPage() {
  const [aiHealth, setAiHealth] = useState(null);
  const [soilForm, setSoilForm] = useState(DEFAULT_SOIL);
  const [cropResult, setCropResult] = useState(null);
  const [leafFile, setLeafFile] = useState(null);
  const [leafPreview, setLeafPreview] = useState("");
  const [diseaseResult, setDiseaseResult] = useState(null);
  const [history, setHistory] = useState({ recommendations: [], detections: [] });
  const [busy, setBusy] = useState({ crop: false, disease: false });
  const [error, setError] = useState("");

  const loadMetaAndHistory = useCallback(async () => {
    const [h, hist] = await Promise.allSettled([aiApi.getAiHealth(), aiApi.getAiHistory()]);
    if (h.status === "fulfilled") setAiHealth(h.value);
    if (hist.status === "fulfilled") setHistory(hist.value);
  }, []);

  useEffect(() => {
    Promise.resolve().then(loadMetaAndHistory);
  }, [loadMetaAndHistory]);

  const submitCrop = async (e) => {
    e.preventDefault();
    setError("");
    setBusy((b) => ({ ...b, crop: true }));
    try {
      const payload = Object.fromEntries(Object.entries(soilForm).map(([k, v]) => [k, Number(v)]));
      const res = await aiApi.recommendCrop(payload);
      setCropResult(res);
      loadMetaAndHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy((b) => ({ ...b, crop: false }));
    }
  };

  const onFileChange = (e) => {
    const file = e.target.files?.[0];
    setLeafFile(file || null);
    if (file) {
      setLeafPreview(URL.createObjectURL(file));
    } else {
      setLeafPreview("");
    }
  };

  const submitDisease = async (e) => {
    e.preventDefault();
    if (!leafFile) return;
    setError("");
    setBusy((b) => ({ ...b, disease: true }));
    try {
      const res = await aiApi.detectDisease(leafFile);
      setDiseaseResult(res);
      loadMetaAndHistory();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy((b) => ({ ...b, disease: false }));
    }
  };

  return (
    <div>
      <div className="ws-header">
        <div>
          <h1>Decoupled AI Intelligence Lab</h1>
          <p>React → Node.js Express → FastAPI Microservice (PyTorch CNN & XGBoost) → MongoDB persistence.</p>
        </div>
        <span className={`ws-badge ${aiHealth ? "" : "warn"}`}>
          {aiHealth
            ? `FastAPI Online · PyTorch CNN (${aiHealth.models.disease_cnn.num_classes} classes) + XGBoost (${aiHealth.models.crop_recommender.num_crops} crops)`
            : "FastAPI AI Service Offline (start uvicorn on port 8000)"}
        </span>
      </div>

      {error && <div className="ws-alert error">{error}</div>}

      <div className="ws-grid">
        {/* XGBoost Crop Recommendation */}
        <section className="ws-card">
          <h2>XGBoost Crop Recommendation</h2>
          <p style={{ color: "#55685a", marginTop: 0 }}>
            Predicts optimal crops from soil N/P/K, pH, temperature, humidity, and rainfall.
          </p>
          <form className="ws-form" onSubmit={submitCrop}>
            <div className="ws-form-row">
              <label>Nitrogen (N)<input type="number" step="any" value={soilForm.N} onChange={(e) => setSoilForm({ ...soilForm, N: e.target.value })} required /></label>
              <label>Phosphorus (P)<input type="number" step="any" value={soilForm.P} onChange={(e) => setSoilForm({ ...soilForm, P: e.target.value })} required /></label>
              <label>Potassium (K)<input type="number" step="any" value={soilForm.K} onChange={(e) => setSoilForm({ ...soilForm, K: e.target.value })} required /></label>
            </div>
            <div className="ws-form-row">
              <label>Soil pH<input type="number" step="0.1" min="0" max="14" value={soilForm.ph} onChange={(e) => setSoilForm({ ...soilForm, ph: e.target.value })} required /></label>
              <label>Temp (°C)<input type="number" step="0.1" value={soilForm.temperature} onChange={(e) => setSoilForm({ ...soilForm, temperature: e.target.value })} required /></label>
            </div>
            <div className="ws-form-row">
              <label>Humidity (%)<input type="number" step="0.1" min="0" max="100" value={soilForm.humidity} onChange={(e) => setSoilForm({ ...soilForm, humidity: e.target.value })} required /></label>
              <label>Rainfall (mm)<input type="number" step="0.1" min="0" value={soilForm.rainfall} onChange={(e) => setSoilForm({ ...soilForm, rainfall: e.target.value })} required /></label>
            </div>
            <button className="ws-btn" disabled={busy.crop}>
              {busy.crop ? "Running XGBoost..." : "Run XGBoost Recommendation"}
            </button>
          </form>

          {cropResult && (
            <div className="ws-item" style={{ marginTop: 16 }}>
              <div className="ws-item-top">
                <strong>Top Recommendation: {cropResult.recommended_crop}</strong>
                <span className="ws-badge">{(cropResult.confidence * 100).toFixed(1)}% · {cropResult.model_version}</span>
              </div>
              {cropResult.recommendations.map((rec) => (
                <div key={rec.crop_key} style={{ borderTop: "1px solid #eef3ed", paddingTop: 6 }}>
                  <strong>{rec.crop}</strong> — {(rec.confidence * 100).toFixed(1)}%
                  <div style={{ fontSize: "0.83rem", color: "#506454" }}>{rec.rationale.join(" ")}</div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* PyTorch CNN Leaf Disease Detection */}
        <section className="ws-card">
          <h2>PyTorch CNN Leaf Disease Detection</h2>
          <p style={{ color: "#55685a", marginTop: 0 }}>
            38-class PlantVillage CNN classifier (0.91 validation macro-F1 architecture) with severity & treatment guidance.
          </p>
          <form className="ws-form" onSubmit={submitDisease}>
            <label>
              Upload Crop / Leaf Image
              <input type="file" accept="image/*" onChange={onFileChange} required />
            </label>
            {leafPreview && (
              <img
                src={leafPreview}
                alt="Leaf upload preview"
                style={{ maxHeight: 180, width: "100%", objectFit: "contain", borderRadius: 10, border: "1px solid #dce8da" }}
              />
            )}
            <button className="ws-btn" disabled={busy.disease || !leafFile}>
              {busy.disease ? "Running PyTorch CNN..." : "Analyze Leaf Image"}
            </button>
          </form>

          {diseaseResult && (
            <div className="ws-item" style={{ marginTop: 16 }}>
              <div className="ws-item-top">
                <strong>{diseaseResult.crop}: {diseaseResult.prediction}</strong>
                <span className={`ws-badge ${diseaseResult.severity === "HIGH" ? "crit" : diseaseResult.severity === "MODERATE" ? "warn" : ""}`}>
                  {diseaseResult.severity} · {(diseaseResult.confidence * 100).toFixed(1)}%
                </span>
              </div>
              <small>Model: {diseaseResult.model_version}</small>
              <ul style={{ margin: "6px 0", paddingLeft: 18 }}>
                {diseaseResult.guidance.map((g, idx) => <li key={idx}>{g}</li>)}
              </ul>
              <small style={{ color: "#687a6c" }}>{diseaseResult.disclaimer}</small>
            </div>
          )}
        </section>
      </div>

      {/* Stored MongoDB AI History */}
      <section className="ws-card" style={{ marginTop: 20 }}>
        <h2>Persisted AI Inference History (MongoDB)</h2>
        <div className="ws-grid">
          <div>
            <h3>Recent Crop Recommendations</h3>
            <div className="ws-list">
              {history.recommendations.length ? history.recommendations.map((r) => (
                <div className="ws-item" key={r._id}>
                  <strong>{r.recommendedCrop} ({(r.confidence * 100).toFixed(1)}%)</strong>
                  <small>N={r.inputs.N}, P={r.inputs.P}, K={r.inputs.K}, pH={r.inputs.ph}, Rain={r.inputs.rainfall}mm</small>
                </div>
              )) : <p>No recommendations recorded yet.</p>}
            </div>
          </div>
          <div>
            <h3>Recent Disease Detections</h3>
            <div className="ws-list">
              {history.detections.length ? history.detections.map((d) => (
                <div className="ws-item" key={d._id}>
                  <strong>{d.crop} — {d.prediction} ({(d.confidence * 100).toFixed(1)}%)</strong>
                  <small>{d.imageName} · Severity: {d.severity} · {d.modelVersion}</small>
                </div>
              )) : <p>No leaf scans recorded yet.</p>}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
