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
    tone: "amber",
    dotClass: "bg-amber-500",
  },
  contacted: {
    label: "Contacted",
    description: "Customer has been contacted about this order",
    tone: "blue",
    dotClass: "bg-sky-500",
  },
  in_progress: {
    label: "In progress",
    description: "Order is being prepared, quoted, or fulfilled",
    tone: "violet",
    dotClass: "bg-violet-500",
  },
  shipped: {
    label: "Shipped",
    description: "Order has been dispatched to the customer",
    tone: "emerald",
    dotClass: "bg-emerald-500",
  },
  closed: {
    label: "Closed",
    description: "Order completed, declined, or no longer active",
    tone: "slate",
    dotClass: "bg-slate-400",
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
