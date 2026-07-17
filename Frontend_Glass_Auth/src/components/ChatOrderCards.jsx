import { Link } from "react-router-dom";
import { ChevronRight, Package } from "lucide-react";
import OrderStatusChip from "@/admin/components/orders/OrderStatusChip";
import { formatINR, formatDateTime, formatOrderRef } from "@/admin/lib/format";

export default function ChatOrderCards({ orders }) {
  if (!orders?.length) return null;

  return (
    <div className="mt-2 flex flex-col gap-2 w-full max-w-md">
      {orders.map((order) => {
        const ref = formatOrderRef(order.uuid) || order.uuid?.slice(0, 8) || "Order";
        return (
          <article
            key={order.id || order.uuid}
            className="flex w-full items-stretch border border-line bg-surface overflow-hidden theme-panel"
          >
            <div className="flex flex-1 items-center gap-3 min-w-0 px-3 py-2.5">
              <div className="shrink-0 w-9 h-9 rounded border border-line bg-canvas flex items-center justify-center text-muted">
                <Package className="w-4 h-4" strokeWidth={1.8} />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-medium text-ink truncate">
                  Order {ref}
                  {order.itemCount != null
                    ? ` · ${order.itemCount} item${order.itemCount === 1 ? "" : "s"}`
                    : ""}
                </p>
                <div className="flex flex-wrap items-center gap-x-2 gap-y-1 mt-1">
                  <OrderStatusChip status={order.status} showTooltip={false} />
                  {order.total != null && (
                    <span className="text-xs text-ink tabular-nums">
                      {formatINR(order.total)}
                    </span>
                  )}
                </div>
                {order.placedAt && (
                  <p className="text-[11px] text-muted mt-1">
                    Placed {formatDateTime(order.placedAt)}
                  </p>
                )}
              </div>
            </div>
            <Link
              to="/my-orders"
              className="shrink-0 flex items-center px-2 border-l border-line/70 text-muted hover:text-brand hover:bg-canvas/50 transition-colors"
              aria-label={`Open order ${ref} in My orders`}
              title="Open in My orders"
            >
              <ChevronRight className="w-4 h-4" strokeWidth={2} />
            </Link>
          </article>
        );
      })}
    </div>
  );
}
