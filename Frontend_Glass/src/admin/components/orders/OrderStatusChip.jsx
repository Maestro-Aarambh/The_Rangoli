import { STATUS_META } from "@/admin/lib/orderStatus";
import AdminTooltip from "@/admin/components/shared/AdminTooltip";

const TONE_CLASS = {
  amber:   "bg-amber-50 text-amber-800 border-amber-200",
  blue:    "bg-sky-50 text-sky-800 border-sky-200",
  violet:  "bg-violet-50 text-violet-800 border-violet-200",
  emerald: "bg-emerald-50 text-emerald-800 border-emerald-200",
  slate:   "bg-slate-100 text-slate-600 border-slate-200",
};

export default function OrderStatusChip({ status, showTooltip = true }) {
  const meta = STATUS_META[status] ?? { label: status, description: "", tone: "slate" };
  const chip = (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-medium ${TONE_CLASS[meta.tone] ?? TONE_CLASS.slate}`}
    >
      <span
        className={`w-1.5 h-1.5 rounded-full ${
          meta.tone === "amber" ? "bg-amber-500" :
          meta.tone === "blue" ? "bg-sky-500" :
          meta.tone === "violet" ? "bg-violet-500" :
          meta.tone === "emerald" ? "bg-emerald-500" : "bg-slate-400"
        }`}
        aria-hidden
      />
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
