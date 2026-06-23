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
    <div className="flex flex-col sm:flex-row sm:items-center gap-3 justify-between">
      <div className="flex flex-wrap gap-1.5">
        {FILTER_OPTIONS.map(({ value, label }) => (
          <button
            key={value || "all"}
            type="button"
            onClick={() => onStatusChange(value)}
            title={value ? STATUS_META[value]?.description : "Show all orders"}
            className={`rounded-full px-3 py-1 text-xs font-medium border transition ${
              status === value
                ? "bg-slate-900 text-white border-slate-900"
                : "bg-white text-slate-600 border-slate-200 hover:border-slate-300"
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      <form
        className="relative flex-1 sm:max-w-xs"
        onSubmit={(e) => {
          e.preventDefault();
          onSearchSubmit?.();
        }}
      >
        <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="search"
          value={search}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder="Name, phone, SKU…"
          className="w-full rounded-lg border border-slate-200 bg-white py-2 pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-slate-900/10 focus:border-slate-300"
        />
        {search && (
          <button
            type="button"
            onClick={() => onSearchChange("")}
            className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </form>

      {total != null && (
        <p className="text-xs text-slate-500 shrink-0 tabular-nums">
          {total} result{total !== 1 ? "s" : ""}
        </p>
      )}
    </div>
  );
}
