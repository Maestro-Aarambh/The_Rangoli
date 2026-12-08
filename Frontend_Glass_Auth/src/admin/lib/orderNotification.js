import { ADMIN_ORDER_PLACED_EVENT } from "@/admin/hooks/useAdminOrderNotifications";

export function formatOrderRef(uuid) {
  if (!uuid) return "";
  const head = uuid.split("-")[0];
  return head ? head.toUpperCase() : "";
}

export function buildOrderNotificationPayload({
  id,
  uuid,
  customer,
  total = 0,
  itemCount = 0,
  placedBy = null,
  placedByRole = null,
  status = "pending",
  placedAt,
}) {
  return {
    type: "order.placed",
    orderId: String(id),
    uuid: uuid || "",
    ref: formatOrderRef(uuid),
    customerName: customer?.name || "",
    customerPhone: customer?.phone || "",
    total: total ?? 0,
    itemCount: itemCount ?? 0,
    status: status || "pending",
    placedAt: placedAt || new Date().toISOString(),
    placedBy: placedBy || null,
    placedByRole: placedByRole || null,
  };
}

/** Push to admin notification store + refresh orders dashboard listeners. */
export function notifyAdminOrderPlaced(push, payload) {
  if (!push || !payload?.orderId) return;
  try {
    push(payload);
    window.dispatchEvent(
      new CustomEvent(ADMIN_ORDER_PLACED_EVENT, { detail: payload }),
    );
  } catch (err) {
    console.warn("[admin] order notification failed:", err);
  }
}
