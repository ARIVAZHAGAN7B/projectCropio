const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";
async function request(path, method = "GET", body) {
  const response = await fetch(`${API_URL}${path}`, { method, headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("cropio_token")}` }, ...(body ? { body: JSON.stringify(body) } : {}) });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Request failed");
  return result.data;
}
export const listCrops = () => request("/crops");
export const listCropSeasons = (farmId, plotId) => request(`/farms/${farmId}/plots/${plotId}/crop-seasons`);
export const createCropSeason = (farmId, plotId, data) => request(`/farms/${farmId}/plots/${plotId}/crop-seasons`, "POST", data);
export const startCropSeason = (farmId, plotId, seasonId) => request(`/farms/${farmId}/plots/${plotId}/crop-seasons/${seasonId}/start`, "PATCH");
export const harvestCropSeason = (farmId, plotId, seasonId, actualHarvestDate) => request(`/farms/${farmId}/plots/${plotId}/crop-seasons/${seasonId}/harvest`, "PATCH", { actualHarvestDate });
export const cancelCropSeason = (farmId, plotId, seasonId) => request(`/farms/${farmId}/plots/${plotId}/crop-seasons/${seasonId}/cancel`, "PATCH");
