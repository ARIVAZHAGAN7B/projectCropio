import { apiRequest } from "./api";

export const getMandiPrices = (params = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return apiRequest(`/market-prices${query ? `?${query}` : ""}`);
};

export const getPriceTrends = (commodity = "Tomato") =>
  apiRequest(`/market-prices/trends?commodity=${encodeURIComponent(commodity)}`);

export const publishPriceTick = (body) =>
  apiRequest("/market-prices/tick", { method: "POST", body });

export const getWeatherAndAlerts = (params = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== "" && v !== undefined)).toString();
  return apiRequest(`/weather${query ? `?${query}` : ""}`);
};

export const getGovernmentSchemes = (params = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return apiRequest(`/government-schemes${query ? `?${query}` : ""}`);
};

export const getAggregatorStatus = () => apiRequest("/aggregator/status");
