import { initials } from "@/admin/lib/format";
import AdminTooltip from "./AdminTooltip";

const TONE = {
  pending:   "bg-amber-100 text-amber-800 ring-amber-200",
  contacted: "bg-sky-100 text-sky-800 ring-sky-200",
  closed:    "bg-slate-200 text-slate-700 ring-slate-300",
  default:   "bg-slate-100 text-slate-700 ring-slate-200",
};

export default function CustomerAvatar({ name, email, size = "sm" }) {
  const dim = size === "lg" ? "w-9 h-9 text-sm" : "w-7 h-7 text-[10px]";
  const tone = TONE.default;

  return (
    <AdminTooltip content={email ? `${name}\n${email}` : name}>
      <span
        className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ring-1 ${dim} ${tone}`}
        aria-hidden
      >
        {initials(name)}
      </span>
    </AdminTooltip>
  );
}
