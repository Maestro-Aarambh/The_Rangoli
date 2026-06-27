import { useState } from "react";
import { Check, Copy } from "lucide-react";
import AdminTooltip from "./AdminTooltip";

export default function CopyOnHover({ value, label = "Copy", children }) {
  const [copied, setCopied] = useState(false);

  if (!value) return <span className="text-slate-400">—</span>;

  const copy = async (e) => {
    e.stopPropagation();
    try {
      await navigator.clipboard.writeText(String(value));
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      /* ignore */
    }
  };

  return (
    <span className="group/copy inline-flex items-center gap-1 max-w-full min-w-0">
      <span className="truncate min-w-0 text-xs text-slate-600">
        {children ?? <span className="font-mono">{value}</span>}
      </span>
      <AdminTooltip content={copied ? "Copied" : label}>
        <button
          type="button"
          onClick={copy}
          className="shrink-0 opacity-60 sm:opacity-0 sm:group-hover/copy:opacity-100 p-0.5 rounded text-slate-400 hover:text-slate-700 hover:bg-slate-100 transition"
          aria-label={label}
        >
          {copied ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3" />}
        </button>
      </AdminTooltip>
    </span>
  );
}
