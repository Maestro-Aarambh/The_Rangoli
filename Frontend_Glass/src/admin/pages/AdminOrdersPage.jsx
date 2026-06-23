import AdminPageLayout from "@/admin/components/layout/AdminPageLayout";
import OrdersDashboardPage from "@/admin/pages/OrdersDashboardPage";

export default function AdminOrdersPage() {
  return (
    <AdminPageLayout>
      <OrdersDashboardPage />
    </AdminPageLayout>
  );
}
