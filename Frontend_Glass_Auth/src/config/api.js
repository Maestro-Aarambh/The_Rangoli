/**
 * Backend API base URL (Backend_RAG-with-phone-otp-auth_3 on port 3001).
 *
 * Dev default `/api` — Vite proxies to http://localhost:3001 (see vite.config.js).
 * All requests use credentials: 'include' for httpOnly auth cookies (see api/http.js).
 */
export const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "/api";
