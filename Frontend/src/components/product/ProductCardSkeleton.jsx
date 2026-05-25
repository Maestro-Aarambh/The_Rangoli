/**
 * src/components/product/ProductCardSkeleton.jsx  — Loading placeholder
 *
 * Shown while products are fetching from the API.
 * Maintains the same aspect ratio as <ProductCard> so the layout
 * doesn't reflow when real cards arrive (no cumulative layout shift).
 *
 * Uses Tailwind's built-in animate-pulse utility — no extra library needed.
 * The bg-gray-100 blocks mimic the card's image + text structure.
 *
 * ── shadcn/ui note ──────────────────────────────────────────────────────────
 * shadcn/ui ships a <Skeleton> component that wraps the same animate-pulse
 * pattern in a reusable element. We keep this custom implementation because:
 *   1. The skeleton is tightly coupled to ProductCard's specific layout.
 *   2. The aspect-3/4 image block isn't easily expressed with a generic
 *      <Skeleton> without extra wrapper divs.
 *   3. No behaviour needed — purely visual.
 *
 * If you add a generic skeleton elsewhere in the app (e.g. text lines,
 * avatar circles), prefer @/components/ui/skeleton for those.
 */
function ProductCardSkeleton() {
  return (
    <div className="animate-pulse" aria-label="Loading product">

      {/* Image placeholder — matches aspect-3/4 of ProductCard */}
      <div className="bg-gray-100 aspect-3/4 w-full" />

      {/* Text placeholder — brand label + name + price approximations */}
      <div className="pt-3 pb-5 space-y-2">
        <div className="h-2.5 bg-gray-100 rounded w-1/3" /> {/* brand */}
        <div className="h-4   bg-gray-100 rounded w-2/3" /> {/* name  */}
        <div className="h-3   bg-gray-100 rounded w-1/4" /> {/* price */}
      </div>
    </div>
  );
}

export default ProductCardSkeleton;
