import { API_BASE } from "@/config/api";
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

function parseFilename(contentDisposition) {
  if (!contentDisposition) return null;
  const match = /filename="([^"]+)"/i.exec(contentDisposition);
  return match?.[1] || null;
}

/** Download quote invoice PDF for one of the logged-in customer's orders. */
export async function downloadMyOrderInvoice(orderId) {
  const res = await fetch(`${API_BASE}/account/orders/${encodeURIComponent(orderId)}/invoice`, {
    credentials: "include",
  });

  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.message || `Download failed (${res.status})`);
  }

  const blob = await res.blob();
  const filename =
    parseFilename(res.headers.get("Content-Disposition"))
    || `rangoli-quote-${orderId}.pdf`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  URL.revokeObjectURL(url);
}
