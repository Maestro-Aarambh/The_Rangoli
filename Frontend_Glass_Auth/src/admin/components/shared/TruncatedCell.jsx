import AdminTooltip from "./AdminTooltip";

export default function TruncatedCell({ text, maxWidth = "12rem", tooltip }) {
  const display = text || "—";
  return (
    <AdminTooltip content={tooltip ?? (display.length > 28 ? display : undefined)}>
      <span
        className="block truncate text-sm text-slate-800"
        style={{ maxWidth }}
      >
        {display}
      </span>
    </AdminTooltip>
  );
}
