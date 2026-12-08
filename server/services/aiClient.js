const AI_SERVICE_URL = () => (process.env.AI_SERVICE_URL || "http://127.0.0.1:8000").replace(/\/$/, "");
const AI_TIMEOUT_MS = () => Number(process.env.AI_SERVICE_TIMEOUT_MS || 8000);

async function getAiHealth() {
  const response = await fetch(`${AI_SERVICE_URL()}/health`, {
    signal: AbortSignal.timeout(AI_TIMEOUT_MS()),
  });
  if (!response.ok) {
    throw new Error(`AI service returned HTTP ${response.status}`);
  }
  return response.json();
}

async function getModelsInfo() {
  const response = await fetch(`${AI_SERVICE_URL()}/models/info`, {
    signal: AbortSignal.timeout(AI_TIMEOUT_MS()),
  });
  if (!response.ok) {
    throw new Error(`AI service returned HTTP ${response.status}`);
  }
  return response.json();
}

async function recommendCrop(features) {
  const response = await fetch(`${AI_SERVICE_URL()}/predict/crop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(features),
    signal: AbortSignal.timeout(AI_TIMEOUT_MS()),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `AI crop recommendation failed (HTTP ${response.status})`);
  }
  return data;
}

async function detectDisease({ buffer, filename, mimeType }) {
  const form = new FormData();
  const blob = new Blob([buffer], { type: mimeType || "image/png" });
  form.append("file", blob, filename || "leaf.png");

  const response = await fetch(`${AI_SERVICE_URL()}/predict/disease`, {
    method: "POST",
    body: form,
    signal: AbortSignal.timeout(AI_TIMEOUT_MS()),
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new Error(data.detail || `AI disease detection failed (HTTP ${response.status})`);
  }
  return data;
}

module.exports = {
  getAiHealth,
  getModelsInfo,
  recommendCrop,
  detectDisease,
};
