import { apiRequest } from "@/api/http";

export function sendOtp(phone) {
  return apiRequest("/auth/send-otp", { method: "POST", body: { phone } });
}

export function verifyOtp({ phone, otp, name }) {
  return apiRequest("/auth/verify-otp", {
    method: "POST",
    body: { phone, otp, ...(name ? { name } : {}) },
  });
}

export function logout() {
  return apiRequest("/auth/logout", { method: "POST" });
}

export function getMe() {
  return apiRequest("/auth/get-me");
}

export function updateProfile(payload) {
  return apiRequest("/auth/profile", { method: "PATCH", body: payload });
}

export function changePhone({ phone, otp }) {
  return apiRequest("/auth/change-phone", { method: "POST", body: { phone, otp } });
}

export function fetchMyOrders({ filter = "all" } = {}) {
  const params = new URLSearchParams({ filter });
  return apiRequest(`/account/orders?${params}`);
}

export function fetchMyOrderById(orderId) {
  return apiRequest(`/account/orders/${orderId}`);
}
