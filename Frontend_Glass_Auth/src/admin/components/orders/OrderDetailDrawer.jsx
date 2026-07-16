import { useEffect, useState } from "react";
import { Download, Loader2, Trash2, X, Phone, Mail, MapPin, FileText } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { fetchOrderById, patchOrderStatus, downloadOrderInvoice, deleteOrder } from "@/admin/api/ordersApi";
import { formatINR, formatDateTime, formatOrderRef, formatOrderUuid } from "@/admin/lib/format";
import { ORDER_STATUSES, STATUS_META, statusBadgeClass } from "@/admin/lib/orderStatus";
import OrderStatusChip from "./OrderStatusChip";
import OrderLineItemsTable from "./OrderLineItemsTable";
import OrderPricingEditor from "./OrderPricingEditor";
import CustomerAvatar from "@/admin/components/shared/CustomerAvatar";
import CopyOnHover from "@/admin/components/shared/CopyOnHover";
import NumericCell from "@/admin/components/shared/NumericCell";
import AdminConfirmDialog from "@/admin/components/shared/AdminConfirmDialog";
import { hasAdminPricing } from "@/admin/lib/orderPricing";

export default function OrderDetailDrawer({ orderId, onClose, onUpdated, onDeleted }) {
  const [order, setOrder] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [statusBusy, setStatusBusy] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);

  useEffect(() => {
    if (!orderId) return;
    setLoading(true);
    setError("");
    fetchOrderById(orderId)
      .then((res) => setOrder(res.order))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [orderId]);

  const updateStatus = async (status) => {
    if (!order) return;
    setStatusBusy(true);
    try {
      const res = await patchOrderStatus(order.id, status);
      setOrder(res.order);
      onUpdated?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setStatusBusy(false);
    }
  };

  const handleDownloadInvoice = async () => {
    if (!order?.id || downloading) return;
    setDownloading(true);
    try {
      await downloadOrderInvoice(order.id);
    } catch (err) {
      setError(err.message || "Could not download invoice.");
    } finally {
      setDownloading(false);
    }
  };

  const handleDelete = async () => {
    if (!order?.id || deleting) return;
    setDeleting(true);
    setError("");
    try {
      await deleteOrder(order.id);
      setConfirmDelete(false);
      onDeleted?.(order);
      onClose?.();
    } catch (err) {
      setError(err.message || "Could not delete order.");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <>
    <Dialog.Root open={Boolean(orderId)} onOpenChange={(open) => !open && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-2xl max-h-[min(90vh,820px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 data-[state=closed]:slide-out-to-bottom-4 data-[state=open]:slide-in-from-bottom-4 duration-200">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 shrink-0">
            <div>
              <Dialog.Title className="text-base font-semibold text-slate-900">
                Order detail
              </Dialog.Title>
              <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                {order
                  ? `${formatOrderRef(order.uuid) ? `Ref ${formatOrderRef(order.uuid)} · ` : ""}Placed ${formatDateTime(order.createdAt)}`
                  : "Loading…"}
              </Dialog.Description>
            </div>
            <Dialog.Close className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-4 space-y-6">
            {loading && (
              <div className="space-y-3 animate-pulse">
                <div className="h-20 bg-slate-100 rounded-lg" />
                <div className="h-32 bg-slate-100 rounded-lg" />
              </div>
            )}

            {error && (
              <p className="text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {order && !loading && (
              <>
                <section className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <CustomerAvatar name={order.customer?.name} email={order.customer?.email} size="lg" />
                    <div>
                      <p className="font-medium text-slate-900">{order.customer?.name}</p>
                      <OrderStatusChip status={order.status} />
                    </div>
                  </div>
                  <div className="text-right">
                    <p className="text-xs text-slate-500 uppercase tracking-wide">Total</p>
                    <p className="text-xl font-semibold tabular-nums text-slate-900">
                      {formatINR(order.total)}
                    </p>
                    {hasAdminPricing(order) && (
                      <div className="mt-1 space-y-0.5 text-[11px] text-slate-500 tabular-nums">
                        {order.subtotal != null && order.subtotal !== order.total && (
                          <p>Subtotal {formatINR(order.subtotal)}</p>
                        )}
                        {(order.adminOrderDiscountPercent || 0) > 0 && (
                          <p>Order discount −{order.adminOrderDiscountPercent}%</p>
                        )}
                        {(order.adminOrderDiscountAmount || 0) > 0 && (
                          <p>Order discount −{formatINR(order.adminOrderDiscountAmount)}</p>
                        )}
                      </div>
                    )}
                  </div>
                </section>

                <section className="rounded-lg border border-slate-200 divide-y divide-slate-100">
                  <div className="flex items-center gap-2 px-3 py-2.5 text-sm">
                    <Phone className="w-4 h-4 text-slate-400 shrink-0" />
                    <CopyOnHover value={order.customer?.phone} label="Copy phone" />
                  </div>
                  {order.customer?.email && (
                    <div className="flex items-center gap-2 px-3 py-2.5 text-sm">
                      <Mail className="w-4 h-4 text-slate-400 shrink-0" />
                      <CopyOnHover value={order.customer.email} label="Copy email" />
                    </div>
                  )}
                  {order.customer?.address && (
                    <div className="flex items-start gap-2 px-3 py-2.5 text-sm text-slate-700">
                      <MapPin className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span className="line-clamp-3">{order.customer.address}</span>
                    </div>
                  )}
                  {order.customer?.notes && (
                    <div className="flex items-start gap-2 px-3 py-2.5 text-sm text-slate-600 italic">
                      <FileText className="w-4 h-4 text-slate-400 shrink-0 mt-0.5" />
                      <span>{order.customer.notes}</span>
                    </div>
                  )}
                </section>

                {order.uuid && (
                  <section className="rounded-lg border border-slate-200 px-3 py-2.5">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                      Order reference
                    </p>
                    <CopyOnHover value={order.uuid} label="Copy reference">
                      <span className="text-sm font-mono text-slate-800">{formatOrderUuid(order.uuid)}</span>
                    </CopyOnHover>
                  </section>
                )}

                {order.customerUuid && (
                  <section className="rounded-lg border border-slate-200 px-3 py-2.5">
                    <p className="text-xs text-slate-500 uppercase tracking-wide mb-1">
                      Customer ID
                    </p>
                    <CopyOnHover value={order.customerUuid} label="Copy customer ID">
                      <span className="text-sm font-mono text-slate-800">
                        {formatOrderUuid(order.customerUuid)}
                      </span>
                    </CopyOnHover>
                  </section>
                )}

                <OrderPricingEditor
                  order={order}
                  onUpdated={async (updated) => {
                    setOrder(updated);
                    setError("");
                    try {
                      const res = await fetchOrderById(updated.id);
                      setOrder(res.order);
                    } catch {
                      /* keep PATCH response */
                    }
                    onUpdated?.();
                  }}
                  onError={setError}
                />

                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Bill — line items
                  </h3>
                  <OrderLineItemsTable items={order.items} />
                </section>

                <section>
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-500 mb-2">
                    Update status
                  </h3>
                  <div className="flex flex-wrap gap-2">
                    {ORDER_STATUSES.map((s) => {
                      const isCurrent = order.status === s;
                      return (
                      <button
                        key={s}
                        type="button"
                        disabled={statusBusy || isCurrent}
                        title={STATUS_META[s].description}
                        onClick={() => updateStatus(s)}
                        className={`rounded-lg px-3 py-1.5 text-xs font-semibold border-2 transition disabled:opacity-100 ${
                          isCurrent
                            ? `${statusBadgeClass(s)} border-transparent shadow-sm`
                            : "bg-white text-slate-800 border-slate-300 hover:border-slate-500"
                        }`}
                      >
                        {STATUS_META[s].label}
                      </button>
                      );
                    })}
                  </div>
                </section>
              </>
            )}
          </div>

          {order && (
            <div className="border-t border-slate-200 px-5 py-3 bg-slate-50 shrink-0 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <NumericCell>{order.itemCount} items</NumericCell>
                <button
                  type="button"
                  onClick={() => setConfirmDelete(true)}
                  disabled={deleting}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-red-200 bg-white text-red-700 hover:bg-red-50 hover:border-red-300 disabled:opacity-60 transition-colors"
                >
                  <Trash2 className="w-3.5 h-3.5" strokeWidth={2} />
                  Delete
                </button>
              </div>
              <button
                type="button"
                onClick={handleDownloadInvoice}
                disabled={downloading}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border border-slate-300 bg-white text-slate-800 hover:border-slate-500 disabled:opacity-60 transition-colors"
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

    <AdminConfirmDialog
      open={confirmDelete}
      onOpenChange={(open) => !deleting && setConfirmDelete(open)}
      title="Delete this order?"
      description={
        order ? (
          <>
            This permanently removes the order for{" "}
            <span className="font-medium text-slate-900">{order.customer?.name}</span>
            {order.uuid ? (
              <>
                {" "}
                (ref {formatOrderRef(order.uuid)})
              </>
            ) : null}
            . This cannot be undone.
          </>
        ) : null
      }
      confirmLabel="Delete order"
      cancelLabel="Keep order"
      destructive
      loading={deleting}
      onConfirm={handleDelete}
    />
    </>
  );
}
