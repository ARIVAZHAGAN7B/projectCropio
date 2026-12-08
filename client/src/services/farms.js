const API_URL = import.meta.env.VITE_API_URL || "http://localhost:5000/api/v1";

async function request(path, method = "GET", body) {
  const response = await fetch(`${API_URL}${path}`, {
    method,
    headers: { "Content-Type": "application/json", Authorization: `Bearer ${localStorage.getItem("cropio_token")}` },
    ...(body ? { body: JSON.stringify(body) } : {}),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(result.message || "Request failed");
  return result.data;
}

export const listFarms = () => request("/farms");
export const createFarm = (data) => request("/farms", "POST", data);
export const getFarm = (id) => request(`/farms/${id}`);
export const updateFarm = (id, data) => request(`/farms/${id}`, "PUT", data);
export const setFarmStatus = (id, status) => request(`/farms/${id}/status`, "PATCH", { status });
export const deleteFarm = (id) => request(`/farms/${id}`, "DELETE");
export const listPlots = (farmId) => request(`/farms/${farmId}/plots`);
export const createPlot = (farmId, data) => request(`/farms/${farmId}/plots`, "POST", data);
export const updatePlot = (farmId, id, data) => request(`/farms/${farmId}/plots/${id}`, "PUT", data);
export const setPlotStatus = (farmId, id, status) => request(`/farms/${farmId}/plots/${id}/status`, "PATCH", { status });
export const deletePlot = (farmId, id) => request(`/farms/${farmId}/plots/${id}`, "DELETE");
