import { AdminTooltipProvider } from "@/admin/components/shared/AdminTooltip";

export default function AdminPageLayout({ children }) {
  return (
    <AdminTooltipProvider>
      <div className="min-h-screen bg-surface pt-18">
        <div className="border-b border-line bg-canvas">
          <div className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-12 py-2.5 sm:py-3">
            <p className="text-[10px] uppercase tracking-[0.25em] text-brand">Admin</p>
            <h1 className="font-display text-xl sm:text-2xl text-ink mt-0.5">Orders</h1>
            <p className="text-sm text-muted mt-1">
              Quote requests from the storefront cart
            </p>
          </div>
        </div>
        <main className="max-w-6xl mx-auto px-4 sm:px-6 lg:px-12 py-4 sm:py-5">
          {children}
        </main>
      </div>
    </AdminTooltipProvider>
  );
}
