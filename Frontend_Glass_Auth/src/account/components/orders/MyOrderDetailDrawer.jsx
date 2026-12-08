import { useEffect, useState } from "react";
import { Download, Loader2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { fetchMyOrderById, downloadMyOrderInvoice } from "@/api/authApi";
import OrderStatusChip from "@/admin/components/orders/OrderStatusChip";
import OrderLineItemsTable from "@/admin/components/orders/OrderLineItemsTable";
import { formatINR, formatDateTime, formatOrderRef, formatOrderUuid } from "@/admin/lib/format";
import CopyOnHover from "@/admin/components/shared/CopyOnHover";
import NumericCell from "@/admin/components/shared/NumericCell";

export default function MyOrderDetailDrawer({ orderId, onClose }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [downloading, setDownloading] = useState(false);

  useEffect(() => {
    if (!orderId) {
      setOrder(null);
      setError("");
      setLoading(false);
      return;
    }
    setOrder(null);
    setLoading(true);
    setError("");
    fetchMyOrderById(orderId)
      .then((res) => setOrder(res.order))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [orderId]);

  const handleDownloadInvoice = async () => {
    if (!order?.id || downloading) return;
    setDownloading(true);
    try {
      await downloadMyOrderInvoice(order.id);
    } catch (err) {
      setError(err.message || "Could not download invoice.");
    } finally {
      setDownloading(false);
    }
  };

  return (
    <Dialog.Root open={Boolean(orderId)} onOpenChange={(open) => !open && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-xl max-h-[min(90vh,820px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden border border-line bg-surface shadow-2xl outline-none">
          <div className="flex items-center justify-between border-b border-line px-5 py-4 shrink-0">
            <div>
              <Dialog.Title className="text-base font-semibold text-ink">
                Order details
              </Dialog.Title>
              <Dialog.Description className="text-xs text-muted mt-0.5">
                {order
                  ? `${formatOrderRef(order.uuid) ? `Ref ${formatOrderRef(order.uuid)} · ` : ""}Placed ${formatDateTime(order.placedAt)}`
                  : "Loading…"}
              </Dialog.Description>
            </div>
            <Dialog.Close className="p-1.5 text-muted hover:text-ink hover:bg-canvas transition">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
            {loading && (
              <div className="space-y-3 animate-pulse">
                <div className="h-16 bg-canvas border border-line" />
                <div className="h-32 bg-canvas border border-line" />
              </div>
            )}

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 px-3 py-2">
                {error}
              </p>
            )}

            {order && !loading && (
              <>
                <section className="flex items-start justify-between gap-3">
                  <div>
                    <p className="text-xs text-muted uppercase tracking-wide">Status</p>
                    <div className="mt-1.5">
                      <OrderStatusChip status={order.status} showTooltip={false} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-muted uppercase tracking-wide">Total</p>
                    <p className="text-xl font-semibold tabular-nums text-ink mt-0.5">
                      {formatINR(order.total)}
                    </p>
                  </div>
                </section>

                {order.uuid && (
                  <section>
                    <p className="text-xs text-muted uppercase tracking-wide mb-1.5">
                      Order reference
                    </p>
                    <CopyOnHover value={order.uuid} label="Copy reference">
                      <span className="text-xs font-mono text-ink">{formatOrderUuid(order.uuid)}</span>
                    </CopyOnHover>
                  </section>
                )}

                <section>
                  <OrderLineItemsTable
                    items={order.items}
                    linkProducts
                    onNavigate={onClose}
                  />
                </section>

                <p className="text-xs text-muted leading-relaxed">
                  Status updates here when our team moves your quote forward in the showroom.
                </p>
              </>
            )}
          </div>

          {order && (
            <div className="border-t border-line px-5 py-3 bg-canvas shrink-0 flex items-center justify-between gap-3">
              <NumericCell>{order.itemCount} items</NumericCell>
              <button
                type="button"
                onClick={handleDownloadInvoice}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium border border-line bg-surface text-ink hover:border-brand/40 disabled:opacity-60 transition-colors"
              >
                {downloading ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <Download className="w-3.5 h-3.5" strokeWidth={2} />
                )}
                Download invoice
              </button>
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
