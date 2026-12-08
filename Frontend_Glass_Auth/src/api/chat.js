const AQUA_BASE =
  import.meta.env.VITE_AQUA_API_URL?.replace(/\/$/, "") ||
  "/aqua-api";

/**
 * Send one chat turn to aqua-service (RAG advisor).
 * @param {string} message
 * @param {{ role: string, content: string }[]} history OpenAI-style prior turns
 * @param {Record<string, string>} sessionProfile Accumulated preferences from prior turns
 */
export async function sendChatMessage(message, history = [], sessionProfile = {}) {
  const res = await fetch(`${AQUA_BASE}/v1/chat`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ message, history, session_profile: sessionProfile }),
  });

  if (!res.ok) {
    let detail = `Chat request failed (${res.status})`;
    try {
      const body = await res.json();
      if (body?.detail) {
        detail = typeof body.detail === "string" ? body.detail : JSON.stringify(body.detail);
      }
    } catch {
      /* ignore */
    }
    throw new Error(detail);
  }

  return res.json();
}

export async function checkAquaHealth() {
  const res = await fetch(`${AQUA_BASE}/health`);
  if (!res.ok) return { ok: false };
  return res.json();
}
