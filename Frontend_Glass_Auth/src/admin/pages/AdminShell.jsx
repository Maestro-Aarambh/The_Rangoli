import { Navigate, Route, Routes } from "react-router-dom";
import AdminPageLayout from "@/admin/components/layout/AdminPageLayout";
import OrdersDashboardPage from "@/admin/pages/OrdersDashboardPage";
import PricingManagementPage from "@/admin/pages/PricingManagementPage";
import ProductManagementPage from "@/admin/pages/ProductManagementPage";
import UsersManagementPage from "@/admin/pages/UsersManagementPage";
import EmployeesManagementPage from "@/admin/pages/EmployeesManagementPage";
import AppearancePage from "@/admin/pages/AppearancePage";
import CategoriesManagementPage from "@/admin/pages/CategoriesManagementPage";

export default function AdminShell() {
  return (
    <AdminPageLayout>
      <Routes>
        <Route index element={<Navigate to="orders" replace />} />
        <Route path="orders" element={<OrdersDashboardPage />} />
        <Route path="pricing" element={<PricingManagementPage />} />
        <Route path="products" element={<ProductManagementPage />} />
        <Route path="categories" element={<CategoriesManagementPage />} />
        <Route path="users" element={<UsersManagementPage />} />
        <Route path="employees" element={<EmployeesManagementPage />} />
        <Route path="appearance" element={<AppearancePage />} />
        <Route path="*" element={<Navigate to="orders" replace />} />
      </Routes>
    </AdminPageLayout>
  );
}
