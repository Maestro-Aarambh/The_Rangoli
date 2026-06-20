function ProductCardSkeleton() {
  return (
    <div className="animate-pulse" aria-label="Loading product">
      <div className="bg-gray-100 aspect-[4/5] sm:aspect-[5/6] lg:aspect-square w-full border border-line/60" />
      <div className="pt-1.5 pb-1 lg:pt-3 lg:pb-5 space-y-1.5 lg:space-y-2">
        <div className="h-3 bg-gray-100 rounded w-full lg:w-2/3" />
        <div className="h-2.5 bg-gray-100 rounded w-2/3 lg:hidden" />
        <div className="hidden lg:block h-2.5 bg-gray-100 rounded w-1/3" />
      </div>
    </div>
  );
}

export default ProductCardSkeleton;
