import { NavLink } from "react-router-dom";
import { ClipboardList, Layers, Package, Palette, Percent, Users, UserCog } from "lucide-react";
import AdminRecentNotifications from "@/admin/components/notifications/AdminRecentNotifications";

const LINKS = [
  { to: "/admin/orders", label: "Orders", icon: ClipboardList, end: false },
  { to: "/admin/pricing", label: "Pricing", icon: Percent, end: false },
  { to: "/admin/products", label: "Products", icon: Package, end: false },
  { to: "/admin/categories", label: "Categories", icon: Layers, end: false },
  { to: "/admin/users", label: "Users", icon: Users, end: false },
  { to: "/admin/employees", label: "Employees", icon: UserCog, end: false },
  { to: "/admin/appearance", label: "Appearance", icon: Palette, end: false },
];

/**
 * Desktop: fixed column (no sticky jitter). Wrapper keeps flex layout width.
 * Mobile: normal in-flow stack.
 */
export default function AdminSidebar() {
  return (
    <div className="w-full lg:w-64 shrink-0">
      <aside
        className={[
          "flex flex-col gap-3",
          "lg:fixed lg:left-5 lg:w-64 lg:z-20",
          "lg:top-[5.75rem] lg:max-h-[calc(100vh-5.75rem-1.25rem)]",
          "lg:overflow-hidden",
        ].join(" ")}
      >
        <div className="rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden shrink-0">
          <p className="px-5 py-3.5 text-[10px] font-bold uppercase tracking-[0.18em] text-slate-500 border-b border-slate-200">
            Admin
          </p>
          <nav className="p-3 flex flex-row lg:flex-col gap-1.5 overflow-x-auto">
            {LINKS.map(({ to, label, icon: Icon }) => (
              <NavLink
                key={to}
                to={to}
                className={({ isActive }) => [
                  "flex items-center gap-3 rounded-lg px-4 py-3 text-sm font-semibold whitespace-nowrap transition-colors",
                  isActive
                    ? "bg-slate-900 text-white"
                    : "text-slate-700 hover:bg-slate-50 hover:text-slate-900",
                ].join(" ")}
              >
                <Icon className="w-4 h-4 shrink-0" strokeWidth={1.8} />
                {label}
              </NavLink>
            ))}
          </nav>
        </div>

        <div className="min-h-0 flex-1 overflow-hidden">
          <AdminRecentNotifications />
        </div>
      </aside>
    </div>
  );
}
