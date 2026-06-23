import { ChevronLeft, ChevronRight, MoreHorizontal } from "lucide-react";
import * as DropdownMenu from "@radix-ui/react-dropdown-menu";
import { formatINR, formatDateTime } from "@/admin/lib/format";
import OrderStatusChip from "./OrderStatusChip";
import CustomerAvatar from "@/admin/components/shared/CustomerAvatar";
import TruncatedCell from "@/admin/components/shared/TruncatedCell";
import NumericCell from "@/admin/components/shared/NumericCell";
import CopyOnHover from "@/admin/components/shared/CopyOnHover";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";
import { ORDER_STATUSES, STATUS_META } from "@/admin/lib/orderStatus";
import { patchOrderStatus } from "@/admin/api/ordersApi";
import { useState } from "react";

function RowActions({ order, onStatusUpdated, onOpenDetail }) {
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(false);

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

  return (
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
            className="z-[70] w-44 rounded-lg border border-slate-200 bg-white py-1 shadow-lg"
            onClick={(e) => e.stopPropagation()}
          >
            <DropdownMenu.Label className="px-3 py-1.5 text-[10px] uppercase tracking-wide text-slate-400">
              Set status
            </DropdownMenu.Label>
            {ORDER_STATUSES.map((s) => (
              <DropdownMenu.Item
                key={s}
                disabled={busy || order.status === s}
                title={STATUS_META[s].description}
                onSelect={() => changeStatus(s)}
                className="px-3 py-2 text-sm text-slate-700 outline-none cursor-pointer hover:bg-slate-50 focus:bg-slate-50 data-[disabled]:opacity-40 data-[disabled]:pointer-events-none"
              >
                {STATUS_META[s].label}
              </DropdownMenu.Item>
            ))}
          </DropdownMenu.Content>
        </DropdownMenu.Portal>
      </DropdownMenu.Root>
    </div>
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
}) {
  if (loading) {
    return (
      <div className="rounded-lg border border-slate-200 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-14 border-b border-slate-100 bg-slate-50 animate-pulse" />
        ))}
      </div>
    );
  }

  if (!orders.length) {
    return (
      <div className="rounded-lg border border-dashed border-slate-200 py-16 text-center text-sm text-slate-500">
        No orders match your filters.
      </div>
    );
  }

  return (
    <div className="rounded-lg border border-slate-200 bg-white">
      <div className="overflow-x-auto rounded-lg">
        <table className="w-full min-w-[720px] text-left border-collapse">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50/80">
              <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 w-[11rem]">
                Customer
              </th>
              <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500">
                Contact
              </th>
              <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 w-28">
                Status
              </th>
              <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 w-16 text-right">
                Items
              </th>
              <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 w-28 text-right">
                Total
              </th>
              <th className="px-4 py-2.5 text-xs font-semibold uppercase tracking-wide text-slate-500 w-36">
                Placed
              </th>
              <th className="px-4 py-2.5 w-24" />
            </tr>
          </thead>
          <tbody>
            {orders.map((order) => (
              <tr
                key={order.id}
                className="group border-b border-slate-100 last:border-0 hover:bg-slate-50/60 cursor-pointer"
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
                    <span className="text-xs text-slate-600 whitespace-nowrap">
                      {formatDateTime(order.createdAt)}
                    </span>
                  </AdminTooltip>
                </td>
                <td className="px-4 py-3" onClick={(e) => e.stopPropagation()}>
                  <RowActions
                    order={order}
                    onStatusUpdated={onRefresh}
                    onOpenDetail={onOpenDetail}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {pagination && pagination.pages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 border-t border-slate-200 bg-slate-50/50">
          <p className="text-xs text-slate-500 tabular-nums">
            Page {pagination.page} of {pagination.pages}
          </p>
          <div className="flex gap-1">
            <button
              type="button"
              disabled={page <= 1}
              onClick={() => onPageChange(page - 1)}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-white"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <button
              type="button"
              disabled={page >= pagination.pages}
              onClick={() => onPageChange(page + 1)}
              className="p-1.5 rounded border border-slate-200 disabled:opacity-40 hover:bg-white"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
