import OrderStatusChip from "@/admin/components/orders/OrderStatusChip";
import { formatINR, formatDateTime, formatOrderRef } from "@/admin/lib/format";
import { ChevronRight, Package } from "lucide-react";

export default function MyOrderCard({ order, onSelect }) {
  return (
    <button
      type="button"
      onClick={() => onSelect?.(order.id)}
      className="w-full text-left theme-panel border border-line bg-surface px-4 py-3.5 hover:border-brand/40 transition-colors ui-press"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <div className="shrink-0 w-9 h-9 rounded border border-line bg-canvas flex items-center justify-center text-muted">
            <Package className="w-4 h-4" strokeWidth={1.8} />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-medium text-ink">
              {formatOrderRef(order.uuid)
                ? `Order ${formatOrderRef(order.uuid)}`
                : "Order"}
              {" · "}
              {order.itemCount} item{order.itemCount === 1 ? "" : "s"}
            </p>
            <p className="text-xs text-muted mt-0.5">
              Placed {formatDateTime(order.placedAt)}
            </p>
            <div className="mt-2">
              <OrderStatusChip status={order.status} showTooltip={false} />
            </div>
          </div>
        </div>
        <div className="flex items-center gap-1 shrink-0">
          <p className="text-sm font-semibold text-ink tabular-nums">
            {formatINR(order.total)}
          </p>
          <ChevronRight className="w-4 h-4 text-muted" strokeWidth={1.8} />
        </div>
      </div>
    </button>
  );
}
