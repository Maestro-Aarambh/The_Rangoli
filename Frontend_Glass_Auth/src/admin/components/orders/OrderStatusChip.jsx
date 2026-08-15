import { STATUS_META, statusBadgeClass } from "@/admin/lib/orderStatus";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";

export default function OrderStatusChip({ status, showTooltip = true }) {
  const meta = STATUS_META[status] ?? { label: status, description: "" };
  const chip = (
    <span
      className={`inline-flex items-center rounded-md px-2.5 py-1 text-xs font-semibold tracking-wide shadow-sm ${statusBadgeClass(status)}`}
    >
      {meta.label}
    </span>
  );

  if (!showTooltip) return chip;

  return (
    <AdminTooltip content={meta.description}>
      {chip}
    </AdminTooltip>
  );
}
