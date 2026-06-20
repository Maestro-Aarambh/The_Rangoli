/**
 * Backend API base URL (Backend_RAG on port 3001 → RangoliRAG.products).
 *
 * Dev default `/api` — Vite proxies to http://localhost:3001 (see vite.config.js).
 * Override with VITE_API_BASE_URL in .env if needed.
 */
export const API_BASE =
  import.meta.env.VITE_API_BASE_URL?.replace(/\/$/, "") || "/api";
