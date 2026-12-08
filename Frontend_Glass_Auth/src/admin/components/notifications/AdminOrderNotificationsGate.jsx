import { useAuth } from "@/context/AuthContext";
import {
  AdminOrderNotificationProvider,
} from "@/admin/components/notifications/AdminOrderNotification";
import useAdminOrderNotifications from "@/admin/hooks/useAdminOrderNotifications";

/** SSE + toast store for admins — active on storefront and /admin routes. */
function AdminOrderNotificationsActive({ children }) {
  useAdminOrderNotifications();
  return children;
}

export default function AdminOrderNotificationsGate({ children }) {
  const { isAdmin } = useAuth();

  if (!isAdmin) {
    return children;
  }

  return (
    <AdminOrderNotificationProvider>
      <AdminOrderNotificationsActive>{children}</AdminOrderNotificationsActive>
    </AdminOrderNotificationProvider>
  );
}
