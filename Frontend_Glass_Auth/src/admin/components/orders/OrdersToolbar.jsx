import { Search, X } from "lucide-react";
import { FILTER_OPTIONS, STATUS_META } from "@/admin/lib/orderStatus";

export default function OrdersToolbar({
  status,
  onStatusChange,
  search,
  onSearchChange,
  onSearchSubmit,
  total,
}) {
  return (
    <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
      <div className="flex flex-wrap gap-2">
        {FILTER_OPTIONS.map(({ value, label }) => {
          const active = status === value;
          const meta = value ? STATUS_META[value] : null;
          const pillClass = active
            ? value
              ? meta.filterActive
              : "bg-slate-900 text-white border-slate-900 shadow-sm"
            : value
              ? meta.filterIdle
              : "bg-white text-slate-800 border-slate-400 hover:bg-slate-50 hover:border-slate-500";

          return (
            <button
              key={value || "all"}
              type="button"
              onClick={() => onStatusChange(value)}
              title={value ? STATUS_META[value]?.description : "Show all orders"}
              className={`rounded-lg px-3.5 py-1.5 text-xs font-semibold border-2 transition ${pillClass}`}
            >
              {label}
            </button>
          );
        })}
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2 lg:gap-3 lg:flex-1 lg:justify-end">
        <form
          className="relative w-full sm:max-w-md lg:flex-1 lg:max-w-lg"
          onSubmit={(e) => {
            e.preventDefault();
            onSearchSubmit?.();
          }}
        >
          <button
            type="submit"
            className="absolute left-3 top-1/2 -translate-y-1/2 p-0.5 text-slate-500 hover:text-slate-800 transition-colors"
            aria-label="Search orders"
          >
            <Search className="w-4 h-4" />
          </button>
          <input
            type="text"
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Search name, phone, email, SKU, customer ID…"
            className="w-full rounded-xl border-2 border-slate-400 bg-white py-2.5 pl-10 pr-10 text-sm font-medium text-slate-900 shadow-sm placeholder:text-slate-400 focus:outline-none focus:border-slate-900 focus:ring-4 focus:ring-slate-900/10"
            autoComplete="off"
          />
          {search && (
            <button
              type="button"
              onClick={() => onSearchChange("")}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-800"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
        </form>

        {total != null && (
          <p className="text-xs font-medium text-slate-600 shrink-0 tabular-nums px-1">
            {total} result{total !== 1 ? "s" : ""}
          </p>
        )}
      </div>
    </div>
  );
}
