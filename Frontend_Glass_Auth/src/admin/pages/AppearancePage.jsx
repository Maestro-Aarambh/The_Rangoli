import AdminThemePicker from "@/admin/components/appearance/AdminThemePicker";

export default function AppearancePage() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Storefront appearance</h1>
        <p className="mt-2 text-sm text-slate-600 max-w-2xl">
          Choose the theme customers see on the public site. Changes apply for all visitors
          after you save.
        </p>
      </div>

      <section className="rounded-xl border-2 border-slate-300 bg-white p-5 sm:p-6 shadow-sm">
        <h2 className="text-sm font-bold uppercase tracking-[0.14em] text-slate-500 mb-4">
          Site theme
        </h2>
        <AdminThemePicker />
      </section>
    </div>
  );
}
