import { AdminTooltipProvider } from "@/admin/components/shared/AdminTooltip";

export default function AdminPageLayout({ children }) {
  return (
    <AdminTooltipProvider>
      <div className="min-h-screen bg-slate-100 pt-18">
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-12 py-5 sm:py-6">
          {children}
        </main>
      </div>
    </AdminTooltipProvider>
  );
}
