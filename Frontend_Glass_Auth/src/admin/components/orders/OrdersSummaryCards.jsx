import AdminTooltip from "@/admin/components/shared/AdminTooltip";
import { ORDER_STATUSES, STATUS_META } from "@/admin/lib/orderStatus";

function StatCell({ label, value, kpiAccent, tooltip, wide = false }) {
  const inner = (
    <div
      className={[
        "px-5 py-5 min-w-0 border-l-4 bg-white",
        kpiAccent,
        wide ? "lg:flex-[1.5] lg:basis-0" : "lg:flex-1 lg:basis-0",
      ].join(" ")}
    >
      <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-slate-500 whitespace-nowrap">
        {label}
      </p>
      <p className="mt-1 text-4xl sm:text-[2.75rem] font-bold tabular-nums leading-none text-slate-950">
        {value}
      </p>
    </div>
  );

  return tooltip ? <AdminTooltip content={tooltip}>{inner}</AdminTooltip> : inner;
}

export default function OrdersSummaryCards({ stats, loading }) {
  if (loading) {
    return (
      <div className="rounded-xl border-2 border-slate-300 bg-white h-28 animate-pulse" />
    );
  }

  const t = stats?.totals ?? {};

  return (
    <div className="rounded-xl border-2 border-slate-300 bg-white overflow-hidden shadow-sm">
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:flex lg:flex-nowrap divide-y sm:divide-y-0 sm:divide-x-2 divide-slate-200">
        {ORDER_STATUSES.map((status) => {
          const meta = STATUS_META[status];
          return (
            <StatCell
              key={status}
              label={meta.label}
              value={t[status] ?? 0}
              kpiAccent={meta.kpiAccent}
              tooltip={meta.description}
              wide={status === "in_progress"}
            />
          );
        })}
      </div>
    </div>
  );
}
