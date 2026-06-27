import { API_BASE } from "@/config/api";
import { ROLE_EMPLOYEE, ROLE_USER } from "@/lib/roles";

async function request(path, options = {}) {
  const res = await fetch(`${API_BASE}${path}`, {
    credentials: "include",
    headers: { "Content-Type": "application/json", ...options.headers },
    ...options,
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }
  return data;
}

export function fetchAdminUsers({ page = 1, limit = 20, search = "" } = {}) {
  const params = new URLSearchParams({
    role: String(ROLE_USER),
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set("search", search);
  return request(`/admin/users?${params}`);
}

export function fetchAdminEmployees({ page = 1, limit = 20, search = "" } = {}) {
  const params = new URLSearchParams({
    role: String(ROLE_EMPLOYEE),
    page: String(page),
    limit: String(limit),
  });
  if (search) params.set("search", search);
  return request(`/admin/users?${params}`);
}

export function fetchUserOrders(userId) {
  return request(`/admin/users/${encodeURIComponent(userId)}/orders`);
}

export function promoteUserToEmployee(userId) {
  return request(`/admin/users/${encodeURIComponent(userId)}/promote-employee`, {
    method: "PATCH",
  });
}

export function deleteUser(userId) {
  return request(`/admin/users/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}

export function demoteEmployeeToUser(userId) {
  return request(`/admin/employees/${encodeURIComponent(userId)}/demote-to-user`, {
    method: "PATCH",
  });
}

export function deleteEmployee(userId) {
  return request(`/admin/employees/${encodeURIComponent(userId)}`, {
    method: "DELETE",
  });
}
