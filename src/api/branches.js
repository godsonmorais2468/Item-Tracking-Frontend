import { apiRequest } from "./client";

export const listBranches = () => apiRequest("/branches/?page_size=100").then((data) => data.results);

export const createBranch = (payload) => apiRequest("/branches/", { method: "POST", body: payload });

export const updateBranch = (id, payload) => apiRequest(`/branches/${id}/`, { method: "PATCH", body: payload });

export const deleteBranch = (id) => apiRequest(`/branches/${id}/`, { method: "DELETE" });

export const getBranchStock = (id) => apiRequest(`/branches/${id}/stock/`);

export const listAllowedIPs = () => apiRequest("/branches/allowed-ips/");

export const createAllowedIP = (payload) =>
  apiRequest("/branches/allowed-ips/", { method: "POST", body: payload });

export const deleteAllowedIP = (id) => apiRequest(`/branches/allowed-ips/${id}/`, { method: "DELETE" });
