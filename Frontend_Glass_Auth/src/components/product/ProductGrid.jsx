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
  syncFilterOrder,
  applyFilterToggle,
  getListingSeed,
  refreshListingSeed,
} from "@/lib/listingSearchParams";

const SORTS = [
  { label: "Featured",           value: "random"     },
  { label: "Price: Low to High", value: "price_asc"  },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Name: A–Z",          value: "name_asc"   },
];

const PRODUCT_GRID_CLASS =
  "theme-layout-product-grid grid grid-cols-2 md:grid-cols-3 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-6 sm:gap-x-4 sm:gap-y-8 lg:gap-x-6 lg:gap-y-8";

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
  const [loadError,     setLoadError]     = useState(false);
  const [total,         setTotal]         = useState(0);
  const [totalPages,    setTotalPages]    = useState(0);
  const [filterOptions, setFilterOptions] = useState({});
  const [filtersOpen,   setFiltersOpen]   = useState(false);
  const [shuffleKey,    setShuffleKey]    = useState(0);

  const parsedPage = parseInt(searchParams.get("page") || "1", 10);
  const currentPage = Number.isFinite(parsedPage) && parsedPage >= 1 ? parsedPage : 1;

  const { filters: activeFilters, sort, filterOrder } = useMemo(
    () => parseListingSearch(searchParams, filterConfig, filterOptions.price),
    [searchParams, filterConfig, filterOptions.price]
  );

  const updateListingSearch = useCallback(
    (filters, sortVal, page, { replace = true, filterOrder: nextOrder } = {}) => {
      setSearchParams(
        serializeListingSearch({
          filters,
          sort: sortVal,
          page,
          filterConfig,
          priceRange: filterOptions.price,
          filterOrder: nextOrder ?? filterOrder,
        }),
        { replace }
      );
    },
    [setSearchParams, filterConfig, filterOptions.price, filterOrder]
  );

  const loadIdRef  = useRef(0);
  const hasProductsRef = useRef(false);
  const filtersSyncedTotalRef = useRef(null);

  const loadFilterOptions = useCallback(
    (force = false) => {
      getFilters(apiCategory, { force })
        .then(setFilterOptions)
        .catch((err) => console.error(`[ProductGrid] failed to load filters:`, err));
    },
    [apiCategory]
  );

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
    filtersSyncedTotalRef.current = null;
    loadFilterOptions(true);
  }, [apiCategory, loadFilterOptions]);

  useEffect(() => {
    if (loading) return;
    if (filtersSyncedTotalRef.current === total) return;
    filtersSyncedTotalRef.current = total;
    loadFilterOptions(true);
  }, [loading, total, loadFilterOptions]);

  const load = useCallback(async (filters, sortVal, page, orderTokens) => {
    const requestId = ++loadIdRef.current;
    if (!hasProductsRef.current) setLoading(true);

    try {
      setLoadError(false);
      const data = await fetchFn(
        {
          ...filters,
          sort: sortVal,
          filterOrder: orderTokens,
          ...(sortVal === "random" ? { seed: getListingSeed(apiCategory) } : {}),
        },
        page
      );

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
      setLoadError(true);
      hasProductsRef.current = false;
    } finally {
      if (requestId === loadIdRef.current) setLoading(false);
    }
  }, [fetchFn, category, apiCategory]);

  useEffect(() => {
    const orderTokens = filterOrder.map((entry) =>
      typeof entry === "string" ? entry : `${entry.id}:${entry.value}`
    );
    load(activeFilters, sort, currentPage, orderTokens);
  }, [activeFilters, sort, currentPage, filterOrder, shuffleKey, load]);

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

  const handleFilterChange = (partial, meta) => {
    if (Object.keys(partial).length === 0) {
      updateListingSearch({}, sort, 1, { replace: false, filterOrder: [] });
      return;
    }

    const { filters: current, filterOrder: currentOrder } = parseListingSearch(
      searchParams,
      filterConfig,
      filterOptions.price
    );
    const next = { ...current, ...partial };

    for (const [key, value] of Object.entries(next)) {
      if (Array.isArray(value) && value.length === 0) delete next[key];
    }

    let nextOrder = currentOrder.map((entry) =>
      typeof entry === "string" ? entry : `${entry.id}:${entry.value}`
    );

    if (meta?.filterId != null && meta?.value != null) {
      nextOrder = applyFilterToggle(nextOrder, meta);
    } else {
      nextOrder = syncFilterOrder(nextOrder, next, filterConfig);
    }

    updateListingSearch(next, sort, 1, { replace: false, filterOrder: nextOrder });
  };

  const handleSortChange = (value) => {
    if (value === "random") {
      refreshListingSeed(apiCategory);
      if (sort === "random") setShuffleKey((k) => k + 1);
    }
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
          <p className="text-caption text-brand mb-3">
            The Rangoli · Shortlist
          </p>
          <h1 className="font-display text-display text-2xl sm:text-4xl lg:text-[52px] font-normal text-ink capitalize">
            {category}
          </h1>
          {heroDescription && (
            <p className="text-body text-ink/80 mt-3 sm:mt-4 flow-lead">
              {heroDescription}
            </p>
          )}
          <span className="flow-eyeline" aria-hidden="true" />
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
              className="w-full sm:w-auto rounded-none border-line text-[10px] uppercase tracking-[0.2em] text-ink/85 font-semibold h-9 gap-2"
            >
              <SlidersHorizontal className="w-4 h-4" />
              Filters
              {activeFilterCount > 0 && (
                <span className="text-brand">({activeFilterCount})</span>
              )}
            </Button>
          </div>

          <div
            className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 sm:gap-4 mb-6"
            aria-live="polite"
            aria-busy={loading}
          >
            <p className={`text-caption text-ink/75 font-semibold ${loading ? "ui-loading-pulse" : ""}`}>
              {loading && products.length === 0
                ? "Loading products…"
                : loading
                  ? "Updating results…"
                    : loadError
                    ? "Nothing here yet"
                    : total === 0
                      ? "Nothing here yet"
                      : sort === "random"
                        ? `${total} featured picks · showing ${products.length}`
                        : `Shortlisted ${products.length} of ${total} for you`}
            </p>

            <div className="flex items-center gap-2 shrink-0">
              <span className="text-[10px] uppercase tracking-[0.2em] text-ink/75 font-semibold">
                Sort by
              </span>
              <Select value={sort} onValueChange={handleSortChange}>
                <SelectTrigger className="h-auto border-0 border-b border-ink rounded-none bg-transparent px-0 py-0.5 text-[10px] uppercase tracking-[0.15em] text-ink font-semibold focus:ring-0 shadow-none w-auto gap-1 min-w-[7rem]">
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
          ) : loadError ? (
            <div className="py-24 sm:py-32 text-center">
              <p className="text-[11px] uppercase tracking-[0.3em] text-muted">Product not found</p>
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
                />
              ))}
            </div>
          ) : (
            <div className="py-24 sm:py-32 text-center">
              <p className="text-caption text-muted">
                No matches in this aisle
              </p>
              <p className="text-body text-muted mt-3 flow-lead mx-auto">
                Widen your filters — the right fixture is likely one click away.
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
        variant="filters"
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