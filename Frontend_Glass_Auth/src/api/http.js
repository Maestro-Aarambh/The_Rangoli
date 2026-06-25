import { API_BASE } from "@/config/api";

/**
 * API client for Backend_RAG-with-phone-otp-auth_3.
 * Sends cookies (httpOnly accessToken) on every request.
 */
export async function apiRequest(path, options = {}) {
  const { headers = {}, body, method, ...rest } = options;

  const init = {
    method: method || (body !== undefined ? "POST" : "GET"),
    credentials: "include",
    headers: { ...headers },
    ...rest,
  };

  if (body !== undefined) {
    if (body instanceof FormData) {
      init.body = body;
    } else {
      init.headers["Content-Type"] = "application/json";
      init.body = JSON.stringify(body);
    }
  }

  const res = await fetch(`${API_BASE}${path}`, init);
  const data = await res.json().catch(() => ({}));

  if (!res.ok) {
    throw new Error(data.message || `Request failed (${res.status})`);
  }

  return data;
}
