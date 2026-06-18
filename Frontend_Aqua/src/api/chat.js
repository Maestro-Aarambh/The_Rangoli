const AQUA_BASE =
  import.meta.env.VITE_AQUA_API_URL?.replace(/\/$/, "") ||
  "http://127.0.0.1:8000";

/**
 * Send one chat turn to aqua-service.
 * @param {string} message
 * @param {{ role: string, content: string }[]} history OpenAI-style prior turns
 * @returns {Promise<{ reply: string, history: { role: string, content: string }[], meta: object }>}
 */
export async function sendChatMessage(message, history = []) {
  const res = await fetch(`${AQUA_BASE}/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history }),
  });

  if (!res.ok) {
    let detail = `Chat request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      /* ignore parse errors */
    }
    throw new Error(detail);
  }

  return res.json();
}

/** Optional health check — useful for a disconnected-state banner. */
export async function checkAquaHealth() {
  const res = await fetch(`${AQUA_BASE}/health`);
  if (!res.ok) return { ok: false };
  return res.json();
}
