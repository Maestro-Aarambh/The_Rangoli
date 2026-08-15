import { Bell } from "lucide-react";
import {
  formatNotificationTime,
  useAdminOrderNotificationStore,
} from "@/admin/components/notifications/AdminOrderNotification";
import { formatINR } from "@/admin/lib/format";

export default function AdminRecentNotifications() {
  const { recent, openOrder } = useAdminOrderNotificationStore();

  return (
    <div className="flex flex-col rounded-xl border-2 border-slate-300 bg-white shadow-sm overflow-hidden min-h-0 h-full">
      <div className="flex items-center justify-between gap-2 px-4 py-3 border-b border-slate-200 bg-slate-50 shrink-0">
        <div className="flex items-center gap-2 min-w-0">
          <Bell className="w-3.5 h-3.5 text-slate-600 shrink-0" strokeWidth={2} />
          <p className="text-[10px] font-bold uppercase tracking-[0.18em] text-slate-600 truncate">
            Recent orders
          </p>
        </div>
        {recent.length > 0 && (
          <span className="shrink-0 min-w-[1.25rem] h-5 px-1.5 rounded-full bg-amber-500 text-white text-[10px] font-bold flex items-center justify-center tabular-nums">
            {recent.length}
          </span>
        )}
      </div>

      {recent.length === 0 ? (
        <p className="px-4 py-6 text-xs text-slate-500 text-center leading-relaxed">
          New orders will appear here.
        </p>
      ) : (
        <ul className="max-h-52 overflow-y-auto overscroll-contain divide-y divide-slate-100">
          {recent.map((item) => {
            const { payload } = item;
            const ref = payload.ref ? `#${payload.ref}` : "New";
            const name = payload.customerName || "Customer";

            return (
              <li key={item.id}>
                <button
                  type="button"
                  onClick={() => openOrder(payload)}
                  className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors group"
                >
                  <div className="flex items-start gap-2">
                    <span
                      className="mt-1.5 w-2 h-2 rounded-full bg-amber-500 shrink-0"
                      aria-hidden
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-mono font-semibold text-slate-800">
                          {ref}
                        </span>
                        <span className="text-[10px] text-slate-400 whitespace-nowrap shrink-0">
                          {formatNotificationTime(item.receivedAt)}
                        </span>
                      </div>
                      <p className="text-sm font-medium text-slate-900 truncate mt-0.5">
                        {name}
                      </p>
                      <p className="text-xs text-slate-600 mt-0.5">
                        {formatINR(payload.total ?? 0)}
                        {payload.itemCount
                          ? ` · ${payload.itemCount} item${payload.itemCount !== 1 ? "s" : ""}`
                          : ""}
                      </p>
                      {payload.placedBy && (
                        <p className="text-[10px] text-slate-500 mt-0.5 truncate">
                          Placed by {payload.placedBy}
                        </p>
                      )}
                      <span className="text-[11px] font-semibold text-slate-500 group-hover:text-slate-900 mt-1 inline-block">
                        Open order →
                      </span>
                    </div>
                  </div>
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
