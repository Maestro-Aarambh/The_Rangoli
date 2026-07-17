import { fetchMyOrderById, fetchMyOrders } from "@/api/authApi";
import { formatINR, formatDateTime, formatOrderRef } from "@/admin/lib/format";
import { statusLabel } from "@/admin/lib/orderStatus";

/** Asking about someone else's order / DB dump / other private data. */
const FORBIDDEN_PRIVATE_RE = new RegExp(
  [
    String.raw`\b(?:someone\s+else'?s?|another\s+(?:customer'?s?|person'?s?|user'?s?)|other\s+(?:customer'?s?|people'?s?))`,
    String.raw`\b(?:all|every|entire|full)\s+(?:orders?|customers?|users?)\b`,
    String.raw`\borders?\s+(?:in\s+(?:the\s+)?(?:db|database|mongo|system)|from\s+(?:all|every)\s+customers?)`,
    String.raw`\b(?:list|show|dump|export|give)\s+(?:me\s+)?(?:all|every)\s+orders?\b`,
    String.raw`\b(?:customer|user)\s+(?:database|list|data|records?|phones?|emails?|addresses?)\b`,
    String.raw`\b(?:phone|email|address)\s+(?:of|for)\s+(?:customer|user|someone|anyone)\b`,
    String.raw`\border\s+(?:for|of)\s+(?:\+?\d[\d\s-]{8,}|\w+@\w+)`,
    String.raw`\b(?:lookup|look\s*up|find)\s+(?:order|customer)\s+(?:by\s+)?(?:phone|email|name)`,
    String.raw`\b(?:admin|staff|employee)\s+(?:orders?|access|view)\b`,
    String.raw`\bother\s+people'?s?\s+orders?\b`,
    String.raw`\bany\s+customer'?s?\s+order\b`,
    String.raw`\borders?\s+placed\s+by\s+(?:others?|everyone|all)\b`,
  ].join("|"),
  "i",
);

/** Own-order support: status, list, invoice, last order, etc. */
const OWN_ORDER_RE = new RegExp(
  [
    // "my orders", "my previous orders", "my previos orders" (typos ok)
    String.raw`\bmy\s+(?:\w+\s+){0,3}orders?\b`,
    String.raw`\b(?:where|status|track|update)\s+(?:is\s+|of\s+)?(?:my\s+)?(?:\w+\s+){0,2}orders?\b`,
    String.raw`\b(?:where'?s|wheres)\s+my\s+(?:\w+\s+){0,2}orders?\b`,
    String.raw`\border\s+status\b`,
    String.raw`\b(?:check|see|view|show|list|get)\s+(?:my\s+)?(?:\w+\s+){0,2}orders?\b`,
    String.raw`\b(?:last|latest|recent|previous|past|old)\s+(?:order|quote|orders?)\b`,
    String.raw`\b(?:what|which)\s+(?:are\s+)?(?:my\s+)?(?:\w+\s+){0,2}orders?\b`,
    String.raw`\b(?:what|which)\s+(?:did\s+i\s+order|have\s+i\s+ordered|orders?\s+do\s+i\s+have)\b`,
    String.raw`\b(?:invoice|quote)\s+(?:for\s+)?(?:my\s+)?(?:\w+\s+){0,2}orders?\b`,
    String.raw`\bmy\s+(?:quote|enquiry|order\s+request)\b`,
    String.raw`\b(?:has|have)\s+my\s+order\s+(?:shipped|been\s+shipped|dispatched)\b`,
  ].join("|"),
  "i",
);

const ORDER_REF_RE =
  /\b(?:order|quote)?\s*(?:#|id|ref(?:erence)?|uuid)?\s*([0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}|[0-9a-f]{8})\b/i;

const LOGIN_NEEDED_REPLY =
  "I can check **your** orders once you’re signed in with your phone. " +
  "Please [sign in](/login), then ask again — or open [My orders](/my-orders).";

const FORBIDDEN_REPLY =
  "I can only help with **your own** orders on this account — I can’t share another " +
  "customer’s order, list all orders in the system, or reveal private customer data. " +
  "If you need your order status, ask about **your** order after signing in, or open [My orders](/my-orders).";

const ADMIN_REFUSAL_REPLY =
  "Order lookups in chat are for customers checking **their own** quotes. " +
  "Staff should use the admin Orders page — I won’t expose customer order data here.";

/**
 * @returns {"forbidden" | "own_orders" | null}
 */
export function classifyOrderSupportIntent(query) {
  const q = (query || "").trim();
  if (!q) return null;
  if (FORBIDDEN_PRIVATE_RE.test(q)) return "forbidden";
  if (OWN_ORDER_RE.test(q)) return "own_orders";
  // Bare "order 3f2a1b0c…" style when clearly about an order id
  if (ORDER_REF_RE.test(q) && /\b(order|quote|status|track|invoice)\b/i.test(q)) {
    return "own_orders";
  }
  return null;
}

function extractOrderRef(query) {
  const m = ORDER_REF_RE.exec(query || "");
  return m?.[1] || null;
}

function plainStatusLine(order) {
  const ref = formatOrderRef(order.uuid) || order.uuid?.slice(0, 8) || "—";
  const status = statusLabel(order.status);
  const when = order.placedAt ? formatDateTime(order.placedAt) : "—";
  const total =
    order.total != null && order.total !== "" ? formatINR(order.total) : "—";
  const items = order.itemCount != null ? `${order.itemCount} item${order.itemCount === 1 ? "" : "s"}` : "";
  return `**Order ${ref}** — ${status}${items ? ` · ${items}` : ""} · ${total} · placed ${when}`;
}

function detailExtra(order) {
  const lines = (order.items || [])
    .slice(0, 8)
    .map((it) => {
      const name = it.name || it.sku || "Item";
      const qty = Number(it.qty) || 1;
      return `- ${name}${qty > 1 ? ` ×${qty}` : ""}`;
    });
  if (!lines.length) return "";
  return `\n\nItems:\n${lines.join("\n")}`;
}

/**
 * Handle order-support turn client-side (auth cookie → account APIs only).
 * Never looks up other customers or the full orders DB.
 */
export async function handleOrderSupportTurn({
  query,
  isAuthenticated,
  isAdmin,
}) {
  const intent = classifyOrderSupportIntent(query);

  if (intent === "forbidden") {
    return {
      handled: true,
      reply: FORBIDDEN_REPLY,
      orders: [],
      meta: { order_support: true, refused: true, reason: "private_data" },
    };
  }

  if (intent !== "own_orders") {
    return { handled: false };
  }

  // Admins use the Orders dashboard — account APIs refuse them.
  if (isAdmin) {
    return {
      handled: true,
      reply: ADMIN_REFUSAL_REPLY,
      orders: [],
      meta: { order_support: true, refused: true, reason: "staff" },
    };
  }

  if (!isAuthenticated) {
    return {
      handled: true,
      reply: LOGIN_NEEDED_REPLY,
      orders: [],
      needLogin: true,
      meta: { order_support: true, need_login: true },
    };
  }

  try {
    const ref = extractOrderRef(query);
    if (ref) {
      try {
        const { order } = await fetchMyOrderById(ref);
        if (!order) throw new Error("not found");
        return {
          handled: true,
          reply:
            `Here’s **your** order (only orders on your account are visible):\n\n` +
            `${plainStatusLine(order)}${detailExtra(order)}\n\n` +
            `For full details or invoice, open [My orders](/my-orders).`,
          orders: [summarizeOrderForChat(order)],
          meta: { order_support: true, detail: true },
        };
      } catch {
        return {
          handled: true,
          reply:
            "I couldn’t find that order on **your** account. " +
            "I only show orders linked to your signed-in phone — never someone else’s. " +
            "Check the reference on [My orders](/my-orders), or ask for your recent orders.",
          orders: [],
          meta: { order_support: true, not_found: true },
        };
      }
    }

    const wantsActive =
      /\b(active|open|pending|current|ongoing|in\s+progress|shipped)\b/i.test(query) &&
      !/\b(all|closed|past|previous|history)\b/i.test(query);

    const { orders = [] } = await fetchMyOrders({
      filter: wantsActive ? "active" : "all",
    });

    if (!orders.length) {
      return {
        handled: true,
        reply:
          "I don’t see any orders on **your** account yet. " +
          "When you submit a quote request from the cart, it’ll show up here and on [My orders](/my-orders).",
        orders: [],
        meta: { order_support: true, empty: true },
      };
    }

    const sorted = [...orders].sort(
      (a, b) => new Date(b.placedAt || 0) - new Date(a.placedAt || 0),
    );

    const wantLatest = /\b(last|latest|recent)\b/i.test(query);
    const show = wantLatest ? sorted.slice(0, 1) : sorted.slice(0, 5);

    const intro = wantLatest
      ? "Here’s your **latest** order:"
      : show.length === 1
        ? "Here’s **your** order:"
        : `Here are **your** recent orders (${show.length} of ${sorted.length}):`;

    const body = show.map(plainStatusLine).join("\n\n");

    return {
      handled: true,
      reply:
        `${intro}\n\n${body}\n\n` +
        `I can only show orders linked to **your** signed-in account. ` +
        `See everything on [My orders](/my-orders).`,
      orders: show.map(summarizeOrderForChat),
      meta: { order_support: true, count: show.length, total: sorted.length },
    };
  } catch (err) {
    return {
      handled: true,
      reply:
        "I couldn’t load your orders right now. Please try again, or open [My orders](/my-orders).",
      orders: [],
      meta: {
        order_support: true,
        error: true,
        message: err?.message || "fetch_failed",
      },
    };
  }
}

export function summarizeOrderForChat(order) {
  return {
    id: order.id,
    uuid: order.uuid || "",
    status: order.status,
    total: order.total,
    itemCount: order.itemCount,
    placedAt: order.placedAt,
  };
}
