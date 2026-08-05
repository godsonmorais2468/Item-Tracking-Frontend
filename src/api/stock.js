import { apiRequest } from "./client";

export const getPendingStockCategories = (kind, groupId) =>
  apiRequest(`/inventory/stock-categories/?kind=${kind}&group=${groupId}`).then((data) => data.categories);

export const getOpeningStock = () => apiRequest("/inventory/opening-stock/");
export const saveOpeningStock = (entries) =>
  apiRequest("/inventory/opening-stock/", { method: "POST", body: { entries } });

// Admin-only correction of an existing Opening figure — Staff can no
// longer re-enter Opening once it's been declared once (see OpeningStock.jsx).
export const adminEditOpeningStock = (payload) =>
  apiRequest("/inventory/admin/opening-stock/", { method: "POST", body: payload });

export const getClosingStock = () => apiRequest("/inventory/closing-stock/");
export const saveClosingStock = (entries) =>
  apiRequest("/inventory/closing-stock/", { method: "POST", body: { entries } });

export const listAdjustments = () => apiRequest("/inventory/adjustments/");
export const createAdjustment = (payload) =>
  apiRequest("/inventory/adjustments/", { method: "POST", body: payload });
