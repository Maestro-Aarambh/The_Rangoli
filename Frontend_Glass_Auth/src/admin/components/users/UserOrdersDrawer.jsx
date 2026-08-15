import { useEffect, useState } from "react";
import { Loader2, X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import { fetchUserOrders } from "@/admin/api/usersApi";
import { formatINR, formatDateTime, formatOrderRefCompact } from "@/admin/lib/format";
import OrderStatusChip from "@/admin/components/orders/OrderStatusChip";
import NumericCell from "@/admin/components/shared/NumericCell";
import CopyOnHover from "@/admin/components/shared/CopyOnHover";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";

export default function UserOrdersDrawer({ user, onClose, onOpenOrder }) {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!user?.id) return;

    setLoading(true);
    setError("");
    fetchUserOrders(user.id)
      .then((res) => setOrders(res.orders || []))
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [user?.id]);

  return (
    <Dialog.Root open={Boolean(user)} onOpenChange={(open) => !open && onClose?.()}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 duration-200" />
        <Dialog.Content className="fixed left-1/2 top-1/2 z-50 flex w-[calc(100%-2rem)] max-w-2xl max-h-[min(85vh,720px)] -translate-x-1/2 -translate-y-1/2 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-2xl outline-none data-[state=open]:animate-in data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95 duration-200">
          <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4 shrink-0">
            <div>
              <Dialog.Title className="text-base font-semibold text-slate-900">
                Orders — {user?.name || "Customer"}
              </Dialog.Title>
              <Dialog.Description className="text-xs text-slate-500 mt-0.5">
                {user?.phone}
                {user?.email ? ` · ${user.email}` : ""}
              </Dialog.Description>
            </div>
            <Dialog.Close className="p-1.5 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-700">
              <X className="w-5 h-5" />
            </Dialog.Close>
          </div>

          <div className="flex-1 overflow-y-auto min-h-0">
            {loading && (
              <div className="flex items-center justify-center gap-2 py-16 text-sm text-slate-500">
                <Loader2 className="w-4 h-4 animate-spin" />
                Loading orders…
              </div>
            )}

            {!loading && error && (
              <p className="m-5 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg px-3 py-2">
                {error}
              </p>
            )}

            {!loading && !error && orders.length === 0 && (
              <p className="py-16 text-center text-sm text-slate-500">
                No orders linked to this account yet.
              </p>
            )}

            {!loading && !error && orders.length > 0 && (
              <table className="w-full text-left text-sm">
                <thead className="bg-slate-50 border-b border-slate-200 sticky top-0">
                  <tr>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Reference
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Status
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 text-right">
                      Items
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-600 text-right">
                      Total
                    </th>
                    <th className="px-4 py-2.5 text-[10px] font-bold uppercase tracking-wider text-slate-600">
                      Placed
                    </th>
                    <th className="px-4 py-2.5 w-16" />
                  </tr>
                </thead>
                <tbody>
                  {orders.map((order) => (
                    <tr
                      key={order.id}
                      className="border-t border-slate-200 hover:bg-slate-50 cursor-pointer"
                      onClick={() => onOpenOrder?.(order.id)}
                    >
                      <td className="px-4 py-3 max-w-[7rem]" onClick={(e) => e.stopPropagation()}>
                        {order.uuid ? (
                          <AdminTooltip content={order.uuid}>
                            <CopyOnHover value={order.uuid} label="Copy reference">
                              <span className="font-mono font-medium text-slate-700">
                                {formatOrderRefCompact(order.uuid)}
                              </span>
                            </CopyOnHover>
                          </AdminTooltip>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <OrderStatusChip status={order.status} />
                      </td>
                      <td className="px-4 py-3">
                        <NumericCell>{order.itemCount}</NumericCell>
                      </td>
                      <td className="px-4 py-3">
                        <NumericCell className="font-medium">{formatINR(order.total)}</NumericCell>
                      </td>
                      <td className="px-4 py-3">
                        <AdminTooltip content={formatDateTime(order.createdAt)}>
                          <span className="text-xs text-slate-700 whitespace-nowrap">
                            {formatDateTime(order.createdAt)}
                          </span>
                        </AdminTooltip>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <span className="text-xs font-medium text-slate-600">View</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
