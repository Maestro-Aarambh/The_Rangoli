/**
 * src/components/product/ProductGrid.jsx
 *
 * Reused by Faucets.jsx, Basins.jsx, and Showers.jsx.
 * Renders a hero strip, sidebar filters, sort bar, product grid, and pagination.
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

import { useToast }           from "@/components/ui/use-toast";
import SidebarFilters         from "./SidebarFilters";
import ProductCard            from "./ProductCard";
import ProductCardSkeleton    from "./ProductCardSkeleton";
import Pagination             from "./Pagination";
import { getFilters }         from "@/api/products";

// ── Sort options ──────────────────────────────────────────────────────────
const SORTS = [
  { label: "Latest Arrivals",    value: "latest"     },
  { label: "Price: Low to High", value: "price_asc"  },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Name: A–Z",          value: "name_asc"   },
];

// ── Component ─────────────────────────────────────────────────────────────
function ProductGrid({
  category,
  apiCategory,
  filterConfig,
  fetchFn,
  heroDescription,
  detailPath,
  cardSubtitle,
}) {
  const [products,      setProducts]      = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [activeFilters, setActiveFilters] = useState({});
  const [sort,          setSort]          = useState("latest");
  const [total,         setTotal]         = useState(0);
  const [totalPages,    setTotalPages]    = useState(1);
  const [currentPage,   setCurrentPage]   = useState(1);
  const [filterOptions, setFilterOptions] = useState({});

  const { toast }  = useToast();
  const location   = useLocation();
  const loadIdRef  = useRef(0);

  // ── Fetch filter options ──────────────────────────────────────────────
  useEffect(() => {
    getFilters(apiCategory)
      .then(setFilterOptions)
      .catch(err => console.error(`[ProductGrid] failed to load filters:`, err));
  }, [apiCategory]);

  // ── Data fetching ─────────────────────────────────────────────────────
  const load = useCallback(async (filters, sortVal, page) => {
    const requestId = ++loadIdRef.current;
    setLoading(true);

    try {
      const data = await fetchFn({ ...filters, sort: sortVal }, page);

      if (requestId !== loadIdRef.current) return;

      setProducts(data.data   || []);
      setTotal(data.total     || 0);
      setTotalPages(data.totalPages || 1);
    } catch (err) {
      if (requestId !== loadIdRef.current) return;
      console.error(`[ProductGrid:${category}] fetch failed:`, err);
      setProducts([]);
    } finally {
      if (requestId === loadIdRef.current) setLoading(false);
    }
  }, [fetchFn, category]);

  // Refetch when filters/sort/page change, or browser back
  useEffect(() => {
    load(activeFilters, sort, currentPage);
  }, [activeFilters, sort, currentPage, load, location.key]);

  // ── Handlers ──────────────────────────────────────────────────────────
  const handleFilterChange = (updated) => {
    setActiveFilters(updated);
    setCurrentPage(1); // reset to page 1 on filter change
  };

  const handleSortChange = (value) => {
    setSort(value);
    setCurrentPage(1); // reset to page 1 on sort change
  };

  const handlePageChange = (page) => {
    setCurrentPage(page);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const getSubtitle = cardSubtitle || ((p) => p.mountingType || "");

  // ── Render ─────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">

      {/* Hero strip */}
      <section className="pt-24 pb-10 px-12 border-b border-gray-100">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <p className="text-[10px] uppercase tracking-[0.35em] text-amber-800 mb-3">
            The Rangoli · Collection
          </p>
          <h1
            className="text-[52px] font-normal text-black leading-none"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {category}
          </h1>
          {heroDescription && (
            <p className="text-[13px] text-gray-500 mt-3 max-w-lg leading-relaxed">
              {heroDescription}
            </p>
          )}
        </motion.div>
      </section>

      {/* Body: sidebar + grid */}
      <div className="flex px-12 py-10 gap-0">

        <SidebarFilters
          filterConfig={filterConfig.map(f => {
            if (f.type === "range") {
              const min = filterOptions.price?.min ?? 0;
              const max = filterOptions.price?.max ?? 0;
              return { ...f, min, max };
            }
            if (filterOptions[f.id]) {
              return { ...f, options: filterOptions[f.id] };
            }
            return { ...f, options: f.options ?? [] };
          })}
          activeFilters={activeFilters}
          onChange={handleFilterChange}
        />

        {/* Right column */}
        <div className="flex-1 min-w-0">

          {/* Sort / result count bar */}
          <div className="flex items-center justify-between mb-6">
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-600">
              {loading
                ? "Loading…"
                : `Showing ${products.length} of ${total} designs`
              }
            </p>

            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-gray-600">
                Sort by
              </span>
              <Select value={sort} onValueChange={handleSortChange}>
                <SelectTrigger className="h-auto border-0 border-b border-black rounded-none bg-transparent px-0 py-0.5 text-[10px] uppercase tracking-[0.15em] text-black focus:ring-0 shadow-none w-auto gap-1">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {SORTS.map(s => (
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

          {/* Product grid */}
          {loading ? (
            <div className="grid grid-cols-4 gap-x-4 gap-y-8">
              {Array.from({ length: 16 }).map((_, i) => (
                <ProductCardSkeleton key={i} />
              ))}
            </div>
          ) : products.length > 0 ? (
            <div className="grid grid-cols-4 gap-x-4 gap-y-8">
              {products.map((product) => (
                <ProductCard
                  key={product._id}
                  {...product}
                  image={product.images?.[0]}
                  subtitle={getSubtitle(product)}
                  detailPath={detailPath}
                  onAddToCart={(p) => toast({
                    title: `${p.name} added to cart`,
                    description: p.brand
                      ? `${p.brand} · ₹${p.price?.toLocaleString("en-IN")}`
                      : undefined,
                  })}
                />
              ))}
            </div>
          ) : (
            <div className="py-32 text-center">
              <p className="text-[11px] uppercase tracking-[0.3em] text-gray-500">
                No products match your selection
              </p>
              <p className="text-[12px] text-gray-600 mt-3">
                Try adjusting the filters
              </p>
            </div>
          )}

          {/* Pagination */}
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            onPageChange={handlePageChange}
          />

        </div>
      </div>

    </div>
  );
}

export default ProductGrid;