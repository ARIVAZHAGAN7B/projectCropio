import { apiRequest } from "./api";

export const listHarvests = () => apiRequest("/harvests");
export const createHarvest = (body) => apiRequest("/harvests", { method: "POST", body });

export const listProduceListings = (params = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return apiRequest(`/marketplace/produce${query ? `?${query}` : ""}`);
};
export const createProduceListing = (body) => apiRequest("/marketplace/produce", { method: "POST", body });

export const listDealerProducts = (params = {}) => {
  const query = new URLSearchParams(Object.entries(params).filter(([, v]) => v)).toString();
  return apiRequest(`/marketplace/products${query ? `?${query}` : ""}`);
};
export const createDealerProduct = (body) => apiRequest("/marketplace/products", { method: "POST", body });
export const purchaseDealerProduct = (productId, quantity) =>
  apiRequest(`/marketplace/products/${productId}/purchase`, { method: "POST", body: { quantity } });

export const listRequirements = () => apiRequest("/requirements");
export const createRequirement = (body) => apiRequest("/requirements", { method: "POST", body });

export const getInventoryMatches = () => apiRequest("/marketplace/matches");

export const listOffers = () => apiRequest("/offers");
export const placeBid = (body) => apiRequest("/offers", { method: "POST", body });
export const counterOffer = (offerId, body) => apiRequest(`/offers/${offerId}/counter`, { method: "PATCH", body });
export const acceptOffer = (offerId) => apiRequest(`/offers/${offerId}/accept`, { method: "PATCH" });
export const rejectOffer = (offerId) => apiRequest(`/offers/${offerId}/reject`, { method: "PATCH" });

export const listOrders = () => apiRequest("/orders");
export const transitionOrder = (orderId, nextStatus, note) =>
  apiRequest(`/orders/${orderId}/transition`, { method: "PATCH", body: { nextStatus, note } });
export const verifyOrderPayment = (orderId, providerReference) =>
  apiRequest(`/orders/${orderId}/verify-payment`, { method: "POST", body: { providerReference } });

export const listNotifications = () => apiRequest("/notifications");
export const markNotificationRead = (notificationId) =>
  apiRequest(`/notifications/${notificationId}/read`, { method: "PATCH" });
