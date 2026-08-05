import { apiRequest } from "./client";

const buildQuery = (filters = {}) => {
  const params = new URLSearchParams();
  Object.entries(filters).forEach(([key, value]) => {
    if (value && value !== "All") params.set(key, value);
  });
  const query = params.toString();
  return query ? `?${query}` : "";
};

export const getMovementReport = (filters = {}) => apiRequest(`/reports/movements/${buildQuery(filters)}`);

// Admin-only audit filter over Opening-stock corrections (see
// BranchDetails.jsx's remark+MPIN edit flow).
export const getOpeningStockEditReport = (filters = {}) =>
  apiRequest(`/reports/opening-stock-edits/${buildQuery(filters)}`);
