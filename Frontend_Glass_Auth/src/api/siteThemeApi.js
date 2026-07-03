import { API_BASE } from "@/config/api";
import { apiRequest } from "@/api/http";

export async function fetchSiteTheme() {
  const res = await fetch(`${API_BASE}/site/theme`);
  if (!res.ok) {
    throw new Error(`Failed to load site theme (${res.status})`);
  }
  return res.json();
}

export async function updateSiteTheme(theme) {
  return apiRequest("/admin/site/theme", {
    method: "PUT",
    body: { theme },
  });
}
