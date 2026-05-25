/**
 * ProductCardSkeleton — placeholder shown while products are loading.
 * Same aspect ratio as ProductCard so layout doesn't jump on data arrival.
 */
function ProductCardSkeleton() {
  return (
    <div className="animate-pulse">
      {/* Image placeholder */}
      <div className="bg-gray-100 aspect-3/4 w-full" />

      {/* Text placeholder */}
      <div className="pt-3 pb-5 space-y-2">
        <div className="h-2.5 bg-gray-100 rounded w-1/3" />
        <div className="h-4 bg-gray-100 rounded w-2/3" />
        <div className="h-3 bg-gray-100 rounded w-1/4" />
      </div>
    </div>
  );
}

export default ProductCardSkeleton;
