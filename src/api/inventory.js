import { apiRequest } from "./client";

export const listItemGroups = () => apiRequest("/item-groups/?page_size=100").then((data) => data.results);
export const createItemGroup = (payload) => apiRequest("/item-groups/", { method: "POST", body: payload });
export const updateItemGroup = (id, payload) => apiRequest(`/item-groups/${id}/`, { method: "PATCH", body: payload });
export const deleteItemGroup = (id) => apiRequest(`/item-groups/${id}/`, { method: "DELETE" });

export const listCategories = ({ status } = {}) =>
  apiRequest(`/categories/?page_size=100${status ? `&status=${status}` : ""}`).then((data) => data.results);
export const createCategory = (payload) => apiRequest("/categories/", { method: "POST", body: payload });
export const updateCategory = (id, payload) => apiRequest(`/categories/${id}/`, { method: "PATCH", body: payload });
export const deleteCategory = (id) => apiRequest(`/categories/${id}/`, { method: "DELETE" });
