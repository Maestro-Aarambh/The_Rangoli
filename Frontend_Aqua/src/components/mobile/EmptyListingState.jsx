import { SlidersHorizontal, X } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function EmptyListingState({
  category,
  activeFilterCount = 0,
  onClearFilters,
  onOpenFilters,
}) {
  return (
    <div className="mobile-empty-state lg:py-24">
      <SlidersHorizontal className="w-8 h-8 text-muted mb-3" strokeWidth={1.5} aria-hidden="true" />
      <p className="mobile-body font-medium text-ink">No products in {category}</p>
      {activeFilterCount > 0 ? (
        <p className="mobile-empty-state__hint">
          {activeFilterCount} filter{activeFilterCount === 1 ? "" : "s"} applied — results may be too narrow.
        </p>
      ) : (
        <p className="mobile-empty-state__hint">
          This category is empty or still loading from the catalogue.
        </p>
      )}

      <div className="mobile-empty-state__actions">
        {activeFilterCount > 0 && (
          <Button
            type="button"
            onClick={onClearFilters}
            className="w-full touch-target rounded-none bg-ink text-white mobile-body-sm font-medium gap-2"
          >
            <X className="w-4 h-4" strokeWidth={1.8} />
            Clear filters
          </Button>
        )}
        <Button
          type="button"
          variant="outline"
          onClick={onOpenFilters}
          className="w-full touch-target rounded-none border-line mobile-body-sm lg:hidden"
        >
          Adjust filters
        </Button>
      </div>
    </div>
  );
}
