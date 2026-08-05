import { apiRequest } from "./client";

export const listUsers = () => apiRequest("/users/?page_size=100").then((data) => data.results);

export const createStaffUser = (payload) => apiRequest("/users/", { method: "POST", body: payload });

export const updateUser = (id, payload) => apiRequest(`/users/${id}/`, { method: "PATCH", body: payload });

export const deleteUser = (id) => apiRequest(`/users/${id}/`, { method: "DELETE" });

export const toggleUserStatus = (id) => apiRequest(`/users/${id}/toggle-status/`, { method: "POST" });
