import PriceDisplay from "@/components/product/PriceDisplay";

const FALLBACK_IMG =
  "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=400&auto=format&fit=crop";

/**
 * Compact chip under a user message — shows which selected product
 * the question was about (SKU prefix is hidden from the bubble).
 */
export default function ChatAboutProductWidget({ product }) {
  if (!product?.sku) return null;

  const name = (product.name || "").trim() || product.sku;
  const sku = String(product.sku).toUpperCase();
  const img = product.image || product.images?.[0] || FALLBACK_IMG;
  const meta = [product.brand, product.finish].filter(Boolean).join(" · ");
  const price = product.effectivePrice ?? product.price;

  return (
    <div className="flex justify-end w-full">
      <div
        className="inline-flex items-center gap-2 max-w-[min(100%,20rem)] rounded-lg border border-brand/30 bg-brand/5 pl-1.5 pr-2.5 py-1.5 text-left"
        role="status"
        aria-label={`Asking about ${name}`}
      >
        <div className="w-9 h-9 shrink-0 overflow-hidden rounded bg-surface border border-line/50">
          <img
            src={img}
            alt=""
            className="w-full h-full object-contain p-0.5"
            loading="lazy"
            onError={(e) => {
              if (e.currentTarget.src !== FALLBACK_IMG) {
                e.currentTarget.src = FALLBACK_IMG;
              }
            }}
          />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-[10px] font-semibold uppercase tracking-wide text-brand leading-none mb-0.5">
            About
          </p>
          <p className="text-xs font-medium text-ink truncate leading-snug">{name}</p>
          <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0 mt-0.5">
            {price != null && price !== "" && (
              <PriceDisplay
                price={price}
                listPrice={product.listPrice}
                effectivePrice={product.effectivePrice ?? price}
                hasDiscount={product.hasDiscount}
                size="sm"
              />
            )}
            <span className="text-[10px] text-muted font-mono">{sku}</span>
          </div>
          {meta && (
            <p className="text-[10px] text-muted truncate mt-0.5">{meta}</p>
          )}
        </div>
      </div>
    </div>
  );
}
