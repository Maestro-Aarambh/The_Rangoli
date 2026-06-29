import { useEffect, useRef } from "react";
import { useAuth } from "@/context/AuthContext";
import { API_BASE } from "@/config/api";
import { useAdminOrderNotificationPush } from "@/admin/components/notifications/AdminOrderNotification";
import { notifyAdminOrderPlaced as emitAdminOrderPlaced } from "@/admin/lib/orderNotification";

export const ADMIN_ORDER_PLACED_EVENT = "admin:order-placed";

/**
 * Subscribe to admin SSE order notifications while logged in as admin.
 */
export default function useAdminOrderNotifications() {
  const { isAdmin } = useAuth();
  const push = useAdminOrderNotificationPush();
  const sourceRef = useRef(null);

  useEffect(() => {
    if (!isAdmin) return undefined;

    const url = `${API_BASE}/admin/events/stream`;
    const source = new EventSource(url, { withCredentials: true });
    sourceRef.current = source;

    source.addEventListener("order.placed", (event) => {
      let payload;
      try {
        payload = JSON.parse(event.data);
      } catch {
        return;
      }

      emitAdminOrderPlaced(push, payload);
    });

    source.onerror = () => {
      /* EventSource reconnects automatically */
    };

    return () => {
      source.close();
      sourceRef.current = null;
    };
  }, [isAdmin, push]);
}
