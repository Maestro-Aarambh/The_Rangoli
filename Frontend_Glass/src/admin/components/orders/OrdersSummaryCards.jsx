import AdminTooltip from "@/admin/components/shared/AdminTooltip";
import { ORDER_STATUSES, STATUS_META } from "@/admin/lib/orderStatus";

function StatCell({ label, value, dotClass, tooltip }) {
  const inner = (
    <div className="px-4 py-4 sm:px-5 sm:py-4 min-w-0">
      <p className="text-[10px] font-medium uppercase tracking-[0.18em] text-slate-500 flex items-center gap-1.5">
        <span className={`w-1.5 h-1.5 rounded-full shrink-0 ${dotClass}`} aria-hidden />
        {label}
      </p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-slate-900 text-right">
        {value}
      </p>
    </div>
  );

  return tooltip ? <AdminTooltip content={tooltip}>{inner}</AdminTooltip> : inner;
}

export default function OrdersSummaryCards({ stats, loading }) {
  if (loading) {
    return (
      <div className="rounded-lg border border-slate-200 bg-white h-24 animate-pulse" />
    );
  }

  const t = stats?.totals ?? {};

  return (
    <div className="rounded-lg border border-slate-200 bg-white overflow-hidden shadow-sm">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        {ORDER_STATUSES.map((status) => {
          const meta = STATUS_META[status];
          return (
            <StatCell
              key={status}
              label={meta.label}
              value={t[status] ?? 0}
              dotClass={meta.dotClass}
              tooltip={meta.description}
            />
          );
        })}
      </div>
    </div>
  );
}
