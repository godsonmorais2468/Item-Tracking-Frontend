import { apiRequest } from "./client";

export const getAdminDashboard = () => apiRequest("/dashboard/admin/");
export const getStaffDashboard = () => apiRequest("/dashboard/staff/");
