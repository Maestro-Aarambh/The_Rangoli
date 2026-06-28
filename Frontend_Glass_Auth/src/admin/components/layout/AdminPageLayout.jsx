import { AdminTooltipProvider } from "@/admin/components/shared/AdminTooltip";
import AdminSidebar from "@/admin/components/layout/AdminSidebar";
import {
  AdminOrderNotificationProvider,
} from "@/admin/components/notifications/AdminOrderNotification";
import useAdminOrderNotifications from "@/admin/hooks/useAdminOrderNotifications";

function AdminLayoutContent({ children }) {
  useAdminOrderNotifications();

  return (
    <AdminTooltipProvider>
      <div className="min-h-screen bg-slate-100 pt-18">
        <div className="max-w-7xl w-full ml-2 sm:ml-4 lg:ml-5 mr-auto pr-4 sm:pr-6 lg:pr-10 py-5 sm:py-6">
          <div className="flex flex-col lg:flex-row lg:items-stretch gap-5 lg:gap-10">
            <AdminSidebar />
            <main className="flex-1 min-w-0 lg:min-h-0">{children}</main>
          </div>
        </div>
      </div>
    </AdminTooltipProvider>
  );
}

export default function AdminPageLayout({ children }) {
  return (
    <AdminOrderNotificationProvider>
      <AdminLayoutContent>{children}</AdminLayoutContent>
    </AdminOrderNotificationProvider>
  );
}
