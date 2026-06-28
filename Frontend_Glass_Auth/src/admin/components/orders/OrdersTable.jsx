import { ChevronLeft, ChevronRight, MoreHorizontal, Trash2 } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { formatINR, formatDateTime, formatOrderRefCompact } from "@/admin/lib/format";
import OrderStatusChip from "./OrderStatusChip";
import CustomerAvatar from "@/admin/components/shared/CustomerAvatar";
import TruncatedCell from "@/admin/components/shared/TruncatedCell";
import NumericCell from "@/admin/components/shared/NumericCell";
import CopyOnHover from "@/admin/components/shared/CopyOnHover";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";
import AdminConfirmDialog from "@/admin/components/shared/AdminConfirmDialog";
import { ORDER_STATUSES, STATUS_META } from "@/admin/lib/orderStatus";
import { patchOrderStatus, deleteOrder } from "@/admin/api/ordersApi";
import { useState } from "react";

function RowActions({ order, onStatusUpdated, onOpenDetail, onDeleted }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const changeStatus = async (status) => {
    setBusy(true);
    try {
      await patchOrderStatus(order.id, status);
      onStatusUpdated?.();
      setOpen(false);
    } catch {
      /* parent can toast later */
    } finally {
      setBusy(false);
    }
  };

  const handleDelete = async () => {
    setBusy(true);
    try {
      await deleteOrder(order.id);
      setConfirmDelete(false);
      setOpen(false);
      onDeleted?.(order);
    } catch {
      /* parent can toast later */
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <div className="flex justify-end items-center gap-0.5">
      <AdminTooltip content="View details">
        <button
          type="button"
          onClick={() => onOpenDetail(order)}
          className="text-xs font-medium text-slate-600 hover:text-slate-900 px-2 py-1 rounded hover:bg-slate-100"
        >
          View
        </button>
      </AdminTooltip>

      <DropdownMenu.Root open={open} onOpenChange={setOpen}>
        <DropdownMenu.Trigger asChild>
          <button
            type="button"
            onClick={(e) => e.stopPropagation()}
            className={`p-1.5 rounded text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition ${
              open ? "opacity-100 bg-slate-100" : "opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
            }`}
            aria-label="Order actions"
          >
            <MoreHorizontal className="w-4 h-4" />
          </button>
        </DropdownMenu.Trigger>

        <DropdownMenu.Portal>
          <DropdownMenu.Content
            align="end"
            side="bottom"
            sideOffset={6}
            collisionPadding={12}
            className="z-[70] w-48 rounded-lg border-2 border-slate-300 bg-white py-1 shadow-xl"
            onClick={(e) => e.stopPropagation()}
          >
            <DropdownMenu.Label className="px-3 py-1.5 text-[10px] font-semibold uppercase tracking-wide text-slate-500">
              Set status
            </DropdownMenu.Label>
            {ORDER_STATUSES.map((s) => (
              <DropdownMenu.Item
                key={s}
                disabled={busy || order.status === s}
                title={STATUS_META[s].description}
                onSelect={() => changeStatus(s)}
                className="px-3 py-2 text-sm text-slate-800 outline-none cursor-pointer hover:bg-slate-100 focus:bg-slate-100 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none flex items-center gap-2.5"
              >
                <span className={`w-2.5 h-2.5 rounded-sm shrink-0 ${STATUS_META[s].dotClass}`} aria-hidden />
                {STATUS_META[s].label}
              </DropdownMenu.Item>
            ))}
            <DropdownMenu.Separator className="my-1 h-px bg-slate-200" />
            <DropdownMenu.Item
              disabled={busy}
              onSelect={() => setConfirmDelete(true)}
              className="px-3 py-2 text-sm text-red-700 outline-none cursor-pointer hover:bg-red-50 focus:bg-red-50 flex items-center gap-2.5"
            >
              <Trash2 className="w-3.5 h-3.5 shrink-0" />
              Delete order
            </DropdownMenu.Item>
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
      </div>

      <AdminConfirmDialog
        open={confirmDelete}
        onOpenChange={(next) => !busy && setConfirmDelete(next)}
        title="Delete this order?"
        description={
          <>
            This permanently removes the order for{" "}
            <span className="font-medium text-slate-900">{order.customer?.name || "this customer"}</span>
            {order.uuid ? (
              <>
                {" "}
                (ref {formatOrderRefCompact(order.uuid)})
              </>
            ) : null}
            . This cannot be undone.
          </>
        }
        confirmLabel="Delete order"
        cancelLabel="Keep order"
        destructive
        loading={busy}
        onConfirm={handleDelete}
      />
    </>
  );
}

export default function OrdersTable({
  orders = [],
  loading,
  pagination,
  page,
  onPageChange,
  onRefresh,
  onOpenDetail,
  onDeleted,
}) {
  if (loading) {
    return (
      <div className="rounded-xl border-2 border-slate-300 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-14 border-b border-slate-200 bg-slate-100 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="rounded-xl border-2 border-dashed border-slate-400 py-16 text-center text-sm font-medium text-slate-600">
        No orders match your filters.
      </div>
    );
  }

  return (
    <div className="rounded-xl border-2 border-slate-300 bg-white shadow-sm">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[720px] text-left border-collapse">
          <thead>
            <tr className="border-b-2 border-slate-300 bg-slate-100">
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 w-[11rem]">
                Customer
              </th>
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700">
                Contact
              </th>
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 w-[7rem] max-w-[7rem]">
                Reference
              </th>
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 w-32">
                Status
              </th>
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 w-16 text-right">
                Items
              </th>
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 w-28 text-right">
                Total
              </th>
              <th className="px-4 py-3 text-[11px] font-bold uppercase tracking-wider text-slate-700 w-36">
                Placed
              </th>
              <th className="px-4 py-3 w-24" />
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                className="group border-b border-slate-200 last:border-0 hover:bg-slate-50 cursor-pointer"
                onClick={() => onOpenDetail(order)}
              >
                <td className="px-4 py-3">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <CustomerAvatar name={order.customer?.name} email={order.customer?.email} />
                    <TruncatedCell text={order.customer?.name} maxWidth="8rem" />
                  </div>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <div className="space-y-0.5">
                    <CopyOnHover value={order.customer?.phone} label="Copy phone" />
                    {order.customer?.email && (
                      <TruncatedCell text={order.customer.email} maxWidth="10rem" />
                    )}
                  </div>
                </td>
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
                    <span className="text-xs text-slate-400">—</span>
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
                    <span className="text-xs font-medium text-slate-700 whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </AdminTooltip>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <RowActions
                    order={order}
                    onStatusUpdated={onRefresh}
                    onOpenDetail={onOpenDetail}
                    onDeleted={onDeleted}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t-2 border-slate-300 bg-slate-100">
          <p className="text-xs font-medium text-slate-600 tabular-nums">
            Page {pagination.page} of {pagination.pages}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="p-1.5 rounded-lg border-2 border-slate-300 disabled:opacity-40 hover:bg-white bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => onPageChange(page + 1)}
              className="p-1.5 rounded-lg border-2 border-slate-300 disabled:opacity-40 hover:bg-white bg-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
