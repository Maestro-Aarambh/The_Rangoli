import OrderStatusChip from "@/admin/components/orders/OrderStatusChip";
import { formatINR, formatDateTime, formatOrderRef } from "@/admin/lib/format";
import { downloadMyOrderInvoice } from "@/api/authApi";
import { ChevronRight, Download, Loader2, Package } from "lucide-react";
import { useState } from "react";

export default function MyOrderCard({ order, onSelect }) {
  const [downloading, setDownloading] = useState(false);
  const [downloadError, setDownloadError] = useState("");

  const handleDownload = async (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (downloading) return;

    setDownloadError("");
    setDownloading(true);
    try {
      await downloadMyOrderInvoice(order.id);
    } catch (err) {
      setDownloadError(err.message || "Could not download invoice.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div className="theme-panel border border-line bg-surface hover:border-brand/40 transition-colors">
      <button
        type="button"
        onClick={() => onSelect?.(order.id)}
        className="w-full text-left px-4 py-3.5 ui-press"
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

      <div className="flex items-center justify-between gap-2 border-t border-line px-4 py-2.5 bg-canvas/60">
        <button
          type="button"
          onClick={handleDownload}
          disabled={downloading}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-brand hover:text-brand/80 disabled:opacity-60 transition-colors"
        >
          {downloading ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" strokeWidth={2} />
          )}
          Download invoice
        </button>
        {downloadError && (
          <span className="text-[11px] text-red-600 truncate max-w-[55%]" role="alert">
            {downloadError}
          </span>
        )}
      </div>
    </div>
  );
}
