/**
 * Format list + effective price for catalog and chat UI.
 */
export function formatINR(amount) {
  if (amount == null || Number.isNaN(Number(amount))) return "";
  return `₹${Number(amount).toLocaleString("en-IN")}`;
}

export default function PriceDisplay({
  price,
  listPrice,
  effectivePrice,
  hasDiscount,
  className = "",
  size = "md",
}) {
  const effective = effectivePrice ?? price;
  const list = listPrice ?? price;
  const onSale = hasDiscount ?? (list != null && effective != null && effective < list);

  const sizeClass =
    size === "lg"
      ? "text-price-lg"
      : size === "sm"
        ? "text-[11px] sm:text-[0.8125rem]"
        : "text-sm font-semibold";

  if (effective == null) return null;

  if (!onSale) {
    return (
      <span className={`tabular-nums ${sizeClass} ${className}`.trim()}>
        {formatINR(effective)}
      </span>
    );
  }

  return (
    <span className={`inline-flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${className}`.trim()}>
      <span className={`tabular-nums text-brand ${sizeClass}`}>{formatINR(effective)}</span>
      <span className="text-muted line-through text-[0.85em] tabular-nums">{formatINR(list)}</span>
    </span>
  );
}
