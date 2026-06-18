/**
 * src/components/product/ProductGrid.jsx
 *
 * Reused by Faucets.jsx, Basins.jsx, and Showers.jsx.
 * Renders a hero strip, sidebar filters, sort bar, product grid, and pagination.
 */

import { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { useSearchParams } from "react-router-dom";
import { motion } from "framer-motion";
import { SlidersHorizontal } from "lucide-react";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Button } from "@/components/ui/button";

import { useToast }           from "@/components/ui/use-toast";
import SidebarFilters         from "./SidebarFilters";
import ProductCard            from "./ProductCard";
import ProductCardSkeleton    from "./ProductCardSkeleton";
import Pagination             from "./Pagination";
import MobileDrawer           from "../MobileDrawer";
import { getFilters } from "@/api/products";
import { preloadResponsiveImages } from "@/lib/imageSrcset";
import {
  parseListingSearch,
  serializeListingSearch,
} from "@/lib/listingSearchParams";

const SORTS = [
  { label: "Price: Low to High", value: "price_asc"  },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Name: A–Z",          value: "name_asc"   },
];

const PRODUCT_GRID_CLASS =
  "grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-x-2.5 gap-y-4 sm:gap-x-3 sm:gap-y-5 lg:gap-x-4 lg:gap-y-8";

function countActiveFilters(activeFilters) {
  return Object.values(activeFilters).filter(
    (v) =>
      v !== undefined &&
      v !== null &&
      v !== "" &&
      !(Array.isArray(v) && v.length === 0)
  ).length;
}

function ProductGrid({
  category,
  apiCategory,
  filterConfig,
  fetchFn,
  heroDescription,
  detailPath,
  cardSubtitle,
}) {
  const [searchParams, setSearchParams] = useSearchParams();
  const [products,      setProducts]      = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [total,         setTotal]         = useState(0);
  const [totalPages,    setTotalPages]    = useState(0);
  const [filterOptions, setFilterOptions] = useState({});
  const [filtersOpen,   setFiltersOpen]   = useState(false);

  const parsedPage = parseInt(searchParams.get("page") || "1", 10);
  const currentPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const { filters: activeFilters, sort } = useMemo(
    () => parseListingSearch(searchParams, filterConfig, filterOptions.price),
    [searchParams, filterConfig, filterOptions.price]
  );

  const updateListingSearch = useCallback(
    (filters, sortVal, page, { replace = true } = {}) => {
      setSearchParams(
        serializeListingSearch({
          filters,
          sort: sortVal,
          page,
          filterConfig,
          priceRange: filterOptions.price,
        }),
        { replace }
      );
    },
    [setSearchParams, filterConfig, filterOptions.price]
  );

  const { toast }  = useToast();
  const loadIdRef  = useRef(0);
  const hasProductsRef = useRef(false);

  const resolvedFilterConfig = filterConfig.map((f) => {
    if (f.type === "range") {
      const min = filterOptions.price?.min ?? 0;
      const max = filterOptions.price?.max ?? 0;
      return { ...f, min, max };
    }
    if (filterOptions[f.id]) {
      return { ...f, options: filterOptions[f.id] };
    }
    return { ...f, options: f.options ?? [] };
  });

  const activeFilterCount = countActiveFilters(activeFilters);

  useEffect(() => {
    getFilters(apiCategory)
      .then(setFilterOptions)
      .catch((err) => console.error(`[ProductGrid] failed to load filters:`, err));
  }, [apiCategory]);

  const load = useCallback(async (filters, sortVal, page) => {
    const requestId = ++loadIdRef.current;
    if (!hasProductsRef.current) setLoading(true);

    try {
      const data = await fetchFn({ ...filters, sort: sortVal }, page);

      if (requestId !== loadIdRef.current) return;

      const nextProducts = data.data || [];
      setProducts(nextProducts);
      setTotal(data.total     || 0);
      setTotalPages(data.totalPages || 1);
      hasProductsRef.current = nextProducts.length > 0;
    } catch (err) {
      if (requestId !== loadIdRef.current) return;
      console.error(`[ProductGrid:${category}] fetch failed:`, err);
      setProducts([]);
      hasProductsRef.current = false;
    } finally {
      if (requestId === loadIdRef.current) setLoading(false);
    }
  }, [fetchFn, category]);

  useEffect(() => {
    load(activeFilters, sort, currentPage);
  }, [activeFilters, sort, currentPage, load]);

  useEffect(() => {
    if (products.length === 0) return;
    preloadResponsiveImages(
      products.map((p) => p.images?.[0]),
      "card",
      8
    );
  }, [products]);

  useEffect(() => {
    if (loading) return;
    if (totalPages > 0 && currentPage > totalPages) {
      updateListingSearch(activeFilters, sort, totalPages);
    }
  }, [loading, totalPages, currentPage, activeFilters, sort, updateListingSearch]);

  const handleFilterChange = (partial) => {
    if (Object.keys(partial).length === 0) {
      updateListingSearch({}, sort, 1);
      return;
    }

    const { filters: current } = parseListingSearch(
      searchParams,
      filterConfig,
      filterOptions.price
    );
    const next = { ...current, ...partial };

    for (const [key, value] of Object.entries(next)) {
      if (Array.isArray(value) && value.length === 0) delete next[key];
    }

    updateListingSearch(next, sort, 1, { replace: false });
  };

  const handleSortChange = (value) => {
    updateListingSearch(activeFilters, value, 1);
  };

  const handlePageChange = (page) => {
    updateListingSearch(activeFilters, sort, page, { replace: false });
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getSubtitle = cardSubtitle || ((p) => p.collection || "");

  const filtersPanel = (
    <SidebarFilters
      filterConfig={resolvedFilterConfig}
      activeFilters={activeFilters}
      onChange={handleFilterChange}
    />
  );

  return (
    <div className="min-h-screen bg-surface">
      <section className="pt-20 sm:pt-24 pb-6 sm:pb-8 lg:pb-10 px-3 sm:px-6 lg:px-12 border-b border-line">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <p className="text-[10px] uppercase tracking-[0.35em] text-brand mb-3">
            The Rangoli · Collection
          </p>
          <h1
            className="font-display text-2xl sm:text-4xl lg:text-[52px] font-normal text-ink leading-none"
          >
            {category}
          </h1>
          {heroDescription && (
            <p className="text-[12px] sm:text-[13px] text-muted mt-2 sm:mt-3 max-w-lg leading-relaxed">
              {heroDescription}
            </p>
          )}
        </motion.div>
      </section>

      <div className="flex flex-col lg:flex-row px-3 sm:px-6 lg:px-12 py-4 sm:py-6 lg:py-10 gap-4 lg:gap-0">
        <div className="hidden lg:block shrink-0">
          {filtersPanel}
        </div>

        <div className="flex-1 min-w-0 w-full">
          <div className="lg:hidden mb-3">
            <Button
              type="button"
              variant="outline"
              onClick={() => setFiltersOpen(true)}
              className="w-full sm:w-auto rounded-none border-line text-[10px] uppercase tracking-[0.2em] h-9 gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="text-brand">({activeFilterCount})</span>
              )}
            </Button>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2 sm:gap-4 mb-4 sm:mb-6">
            <p className="text-[11px] uppercase tracking-[0.2em] text-muted">
              {loading && products.length === 0
                ? "Loading…"
                : loading
                  ? "Updating…"
                  : `Showing ${products.length} of ${total} designs`}
            </p>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] uppercase tracking-[0.2em] text-muted">
                Sort by
              </span>
              <Select value={sort} onValueChange={handleSortChange}>
                <SelectTrigger className="h-auto border-0 border-b border-ink rounded-none bg-transparent px-0 py-0.5 text-[10px] uppercase tracking-[0.15em] text-ink focus:ring-0 shadow-none w-auto gap-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent className="bg-canvas border-line shadow-xl">
                  {SORTS.map((s) => (
                    <SelectItem
                      key={s.value}
                      value={s.value}
                      className="text-[10px] uppercase tracking-[0.1em]"
                    >
                      {s.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
          </div>

          {loading && products.length === 0 ? (
            <div className={PRODUCT_GRID_CLASS}>
              {Array.from({ length: 6 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className={`${PRODUCT_GRID_CLASS}${loading ? " opacity-60 pointer-events-none" : ""}`}>
              {products.map((product, index) => (
                <ProductCard
                  key={product._id}
                  {...product}
                  image={product.images?.[0]}
                  subtitle={getSubtitle(product)}
                  detailPath={detailPath}
                  priority={index < 8}
                  onAddToCart={(p) =>
                    toast({
                      title: `${p.name} added to cart`,
                      description: p.brand
                        ? `${p.brand} · ₹${p.price?.toLocaleString("en-IN")}`
                        : undefined,
                    })
                  }
                />
              ))}
            </div>
          ) : (
            <div className="py-24 sm:py-32 text-center">
              <p className="text-[11px] uppercase tracking-[0.3em] text-muted">
                No products match your selection
              </p>
              <p className="text-[12px] text-muted mt-3">
                Try adjusting the filters
              </p>
            </div>
          )}

          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />
        </div>
      </div>

      <MobileDrawer
        open={filtersOpen}
        onClose={() => setFiltersOpen(false)}
        title="Filters"
        side="left"
      >
        <SidebarFilters
          className="w-full pr-0"
          filterConfig={resolvedFilterConfig}
          activeFilters={activeFilters}
          onChange={handleFilterChange}
        />
        <Button
          type="button"
          className="w-full mt-8 rounded-none bg-ink text-white text-[10px] uppercase tracking-[0.2em] h-11"
          onClick={() => setFiltersOpen(false)}
        >
          Apply filters
        </Button>
      </MobileDrawer>
    </div>
  );
}

export default ProductGrid;