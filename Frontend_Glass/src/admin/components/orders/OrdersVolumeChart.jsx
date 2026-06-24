import { formatINR, formatDateShort } from "@/admin/lib/format";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";

export default function OrdersVolumeChart({ volumeByDay = [], loading }) {
  if (loading) {
    return <div className="h-14 rounded-xl border-2 border-slate-300 bg-slate-100 animate-pulse" />;
  }

  if (!volumeByDay.length) {
    return (
      <div className="flex h-14 items-center rounded-xl border-2 border-slate-300 bg-white px-3 text-xs font-medium text-slate-600">
        No orders in the last 7 days
      </div>
    );
  }

  const maxOrders = Math.max(...volumeByDay.map((d) => d.orders), 1);

  return (
    <div className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 shadow-sm">
      <div className="flex items-center gap-4 min-h-[3.25rem]">
        <div className="shrink-0 w-28 sm:w-32">
          <h3 className="text-xs font-bold text-slate-900 leading-tight">Last 7 days</h3>
          <p className="text-[10px] font-medium text-slate-500 mt-0.5">Orders · IST</p>
        </div>
        <div className="flex flex-1 items-end gap-1.5 h-10 min-w-0">
          {volumeByDay.map((day) => {
            const height = `${Math.max(6, (day.orders / maxOrders) * 100)}%`;
            return (
              <AdminTooltip
                key={day.date}
                content={`${formatDateShort(day.date)} · ${day.orders} order(s) · ${formatINR(day.revenue)}`}
              >
                <div className="flex flex-1 flex-col items-center justify-end gap-0.5 h-full min-w-0">
                  <span className="text-[9px] tabular-nums text-slate-500 leading-none">
                    {day.orders}
                  </span>
                  <div
                    className="w-full max-w-[2rem] mx-auto rounded-t bg-slate-700 hover:bg-slate-600 transition-colors min-h-[3px]"
                    style={{ height }}
                  />
                  <span className="text-[8px] text-slate-400 truncate w-full text-center leading-none">
                    {formatDateShort(day.date)}
                  </span>
                </div>
              </AdminTooltip>
            );
          })}
        </div>
      </div>
    </div>
  );
}
