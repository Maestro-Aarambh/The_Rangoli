export const ORDER_STATUSES = [
  "pending",
  "contacted",
  "in_progress",
  "shipped",
  "closed",
];

export const STATUS_META = {
  pending: {
    label: "Pending",
    description: "New quote request — not yet reached by sales",
    badge: "bg-orange-500 text-white ring-1 ring-orange-600/30",
    filterActive: "bg-orange-500 text-white border-orange-600 shadow-sm",
    filterIdle: "bg-white text-orange-900 border-orange-300 hover:bg-orange-50 hover:border-orange-400",
    kpiAccent: "border-l-orange-500",
    dotClass: "bg-orange-500",
  },
  contacted: {
    label: "Contacted",
    description: "Customer has been contacted about this order",
    badge: "bg-blue-600 text-white ring-1 ring-blue-700/30",
    filterActive: "bg-blue-600 text-white border-blue-700 shadow-sm",
    filterIdle: "bg-white text-blue-900 border-blue-300 hover:bg-blue-50 hover:border-blue-400",
    kpiAccent: "border-l-blue-600",
    dotClass: "bg-blue-600",
  },
  in_progress: {
    label: "In progress",
    description: "Order is being prepared, quoted, or fulfilled",
    badge: "bg-violet-600 text-white ring-1 ring-violet-700/30",
    filterActive: "bg-violet-600 text-white border-violet-700 shadow-sm",
    filterIdle: "bg-white text-violet-900 border-violet-300 hover:bg-violet-50 hover:border-violet-400",
    kpiAccent: "border-l-violet-600",
    dotClass: "bg-violet-600",
  },
  shipped: {
    label: "Shipped",
    description: "Order has been dispatched to the customer",
    badge: "bg-emerald-600 text-white ring-1 ring-emerald-700/30",
    filterActive: "bg-emerald-600 text-white border-emerald-700 shadow-sm",
    filterIdle: "bg-white text-emerald-900 border-emerald-300 hover:bg-emerald-50 hover:border-emerald-400",
    kpiAccent: "border-l-emerald-600",
    dotClass: "bg-emerald-600",
  },
  closed: {
    label: "Closed",
    description: "Order completed, declined, or no longer active",
    badge: "bg-slate-700 text-white ring-1 ring-slate-800/40",
    filterActive: "bg-slate-700 text-white border-slate-800 shadow-sm",
    filterIdle: "bg-white text-slate-800 border-slate-400 hover:bg-slate-50 hover:border-slate-500",
    kpiAccent: "border-l-slate-600",
    dotClass: "bg-slate-600",
  },
};

export const FILTER_OPTIONS = [
  ...ORDER_STATUSES.map((value) => ({
    value,
    label: STATUS_META[value].label,
  })),
  { value: "", label: "All" },
];

export function statusLabel(status) {
  return STATUS_META[status]?.label ?? status;
}

export function statusBadgeClass(status) {
  return STATUS_META[status]?.badge ?? "bg-slate-600 text-white";
}
