import { apiRequest } from "./client";

export const listItems = () => apiRequest("/items/?page_size=200").then((data) => data.results);

export const createItem = (payload) => apiRequest("/items/", { method: "POST", body: payload });

export const updateItem = (id, payload) => apiRequest(`/items/${id}/`, { method: "PATCH", body: payload });

export const deleteItem = (id) => apiRequest(`/items/${id}/`, { method: "DELETE" });
