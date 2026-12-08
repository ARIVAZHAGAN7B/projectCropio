import { apiRequest } from "./api";

export const getAiHealth = () => apiRequest("/ai/health");
export const getAiModels = () => apiRequest("/ai/models");
export const recommendCrop = (body) => apiRequest("/ai/crop-recommend", { method: "POST", body });

export const detectDisease = (file, plotId) => {
  const form = new FormData();
  form.append("image", file);
  if (plotId) form.append("plotId", plotId);
  return apiRequest("/ai/disease-detect", { method: "POST", body: form, isMultipart: true });
};

export const getAiHistory = () => apiRequest("/ai/history");
