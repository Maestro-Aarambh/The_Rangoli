import { formatINR, formatDateShort, formatMonthShort, formatMonthLong, STATS_RANGE_LABELS } from "@/admin/lib/format";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";

function formatBucketLabel(date, granularity) {
  return granularity === "month" ? formatMonthShort(date) : formatDateShort(date);
}

export default function OrdersVolumeChart({
  volumeByDay = [],
  loading,
  range = "7d",
  granularity = "day",
  month = "",
}) {
  const rangeLabel =
    range === "month" && month
      ? formatMonthLong(month)
      : STATS_RANGE_LABELS[range] || STATS_RANGE_LABELS["7d"];
  const bucketHint = granularity === "month" ? "By month · IST" : "By day · IST";

  if (loading) {
    return <div className="h-14 rounded-xl border-2 border-slate-300 bg-slate-100 animate-pulse" />;
  }

  if (!volumeByDay.length) {
    return (
      <div className="flex h-14 items-center rounded-xl border-2 border-slate-300 bg-white px-3 text-xs font-medium text-slate-600">
        No orders in {rangeLabel.toLowerCase()}
      </div>
    );
  }

  const maxOrders = Math.max(...volumeByDay.map((d) => d.orders), 1);
  const useScroll = volumeByDay.length > 10;

  return (
    <div className="rounded-xl border-2 border-slate-300 bg-white px-3 py-2.5 shadow-sm">
      <div className="flex items-center gap-4 min-h-[3.25rem]">
        <div className="shrink-0 w-28 sm:w-32">
          <h3 className="text-xs font-bold text-slate-900 leading-tight">{rangeLabel}</h3>
          <p className="text-[10px] font-medium text-slate-500 mt-0.5">{bucketHint}</p>
        </div>
        <div
          className={[
            "flex flex-1 items-end gap-1.5 h-10 min-w-0",
            useScroll ? "overflow-x-auto pb-1" : "",
          ].join(" ")}
        >
          {volumeByDay.map((day) => {
            const height = `${Math.max(6, (day.orders / maxOrders) * 100)}%`;
            const label = formatBucketLabel(day.date, granularity);
            return (
              <AdminTooltip
                key={day.date}
                content={`${label} · ${day.orders} order(s) · ${formatINR(day.revenue)}`}
              >
                <div
                  className={[
                    "flex flex-col items-center justify-end gap-0.5 h-full min-w-0",
                    useScroll ? "w-10 shrink-0" : "flex-1",
                  ].join(" ")}
                >
                  <span className="text-[9px] tabular-nums text-slate-500 leading-none">
                    {day.orders}
                  </span>
                  <div
                    className="w-full max-w-[2rem] mx-auto rounded-t bg-slate-700 hover:bg-slate-600 transition-colors min-h-[3px]"
                    style={{ height }}
                  />
                  <span className="text-[8px] text-slate-400 truncate w-full text-center leading-none">
                    {label}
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
