const STORAGE_KEY = "rangoli_aqua_chat";

function sanitizeMessage(msg) {
  if (!msg || typeof msg !== "object") return null;
  if (msg.role !== "user" && msg.role !== "assistant") return null;
  if (typeof msg.content !== "string") return null;

  if (msg.role === "user") {
    return { role: "user", content: msg.content };
  }

  const products = Array.isArray(msg.products)
    ? msg.products.filter((p) => p && (p.name || p.sku))
    : [];

  return {
    role: "assistant",
    content: msg.content,
    ...(products.length ? { products } : {}),
    ...(msg.cardsOnly ? { cardsOnly: true } : {}),
    ...(msg.cardsFirst ? { cardsFirst: true } : {}),
    ...(msg.listComparison ? { listComparison: true } : {}),
    ...(msg.queryType ? { queryType: msg.queryType } : {}),
  };
}

function sanitizeHistory(history) {
  if (!Array.isArray(history)) return [];
  return history.map(sanitizeMessage).filter(Boolean);
}

function sanitizeSessionProfile(profile) {
  if (!profile || typeof profile !== "object" || Array.isArray(profile)) return {};
  const out = {};
  for (const [key, value] of Object.entries(profile)) {
    if (value == null) continue;
    // Nested offer payload from Aqua (finish-relax ask) — keep as object
    if (key === "pending_relax_offer" && typeof value === "object" && !Array.isArray(value)) {
      out[key] = value;
      continue;
    }
    if (String(value).trim() !== "") {
      out[key] = typeof value === "number" ? value : String(value);
    }
  }
  return out;
}

export function loadChatState() {
  if (typeof window === "undefined") {
    return { history: [], sessionProfile: {} };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return { history: [], sessionProfile: {} };
    const parsed = JSON.parse(raw);
    return {
      history: sanitizeHistory(parsed.history),
      sessionProfile: sanitizeSessionProfile(parsed.sessionProfile),
    };
  } catch {
    return { history: [], sessionProfile: {} };
  }
}

export function saveChatState({ history, sessionProfile }) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        history: sanitizeHistory(history),
        sessionProfile: sanitizeSessionProfile(sessionProfile),
      }),
    );
  } catch {
    /* quota or private mode — ignore */
  }
}

export function clearChatState() {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    /* ignore */
  }
}
