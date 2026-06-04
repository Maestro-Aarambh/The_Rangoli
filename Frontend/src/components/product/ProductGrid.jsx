/**
 * src/components/product/ProductGrid.jsx  — Full category listing layout
 *
 * Reused by Faucets.jsx, Basins.jsx, and Showers.jsx.
 * Renders a hero strip, sidebar filters, and a responsive 4-column grid.
 *
 * ── shadcn/ui components used ──────────────────────────────────────────────
 *   <Select> / <SelectTrigger> / <SelectContent> / <SelectItem>
 *     → Replaces the raw <select> element in the sort bar.
 *       Provides accessible keyboard navigation, animated dropdown,
 *       and consistent styling with the design system.
 *
 *   toast() (via useToast)
 *     → Cart notification via shadcn <Toaster> in App.jsx.
 *
 * Navigation:
 *   Refetches on location.key (browser back). Grid uses plain conditional
 *   render — not AnimatePresence mode="wait" (breaks after history back).
 *
 * Props:
 *   category        string   — display name e.g. "Faucets"
 *   filterConfig    array    — from config/faucetFilters.js etc.
 *   fetchFn         fn       — (filters) => Promise<product[]|{products,total}>
 *   heroDescription string   — subtitle under the heading
 *   detailPath      string   — base path e.g. "/faucets" for card navigation
 *   cardSubtitle    fn?      — (product) => string shown under brand on card
 *                              defaults to p.mountingType
 *
 * Data flow:
 *   activeFilters + sort → load() → fetchFn() → setProducts() → render grid
 */

import { useState, useEffect, useCallback, useRef } from "react";
import { useLocation } from "react-router-dom";
import { motion } from "framer-motion";

// shadcn/ui — accessible sort dropdown
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

// shadcn/ui — cart notification toast
import { useToast } from "@/components/ui/use-toast";

// Local components
import SidebarFilters      from "./SidebarFilters";
import ProductCard         from "./ProductCard";
import ProductCardSkeleton from "./ProductCardSkeleton";
import { getFilters }      from "@/api/products";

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
  // ── State ────────────────────────────────────────────────────────────────
  const [products,      setProducts]      = useState([]);
  const [loading,       setLoading]       = useState(true);
  const [activeFilters, setActiveFilters] = useState({});
  const [sort,          setSort]          = useState("latest");
  const [total,         setTotal]         = useState(0);
  const [filterOptions, setFilterOptions] = useState({});

  const { toast } = useToast();
  const location = useLocation();
  const loadIdRef = useRef(0);

  // ── Fetch dynamic filter options from backend ─────────────────────────
  useEffect(() => {
    getFilters(apiCategory)
      .then(setFilterOptions)
      .catch(err => console.error(`[ProductGrid] failed to load filters:`, err));
  }, [apiCategory]);

  // ── Data fetching ─────────────────────────────────────────────────────────
  const load = useCallback(async (filters, sortVal) => {
    const requestId = ++loadIdRef.current;
    setLoading(true);

    try {
      const data = await fetchFn({ ...filters, sort: sortVal });

      if (requestId !== loadIdRef.current) return;

      if (Array.isArray(data)) {
        setProducts(data);
        setTotal(data.length);
      } else {
        setProducts(data.products || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      if (requestId !== loadIdRef.current) return;
      console.error(`[ProductGrid:${category}] fetch failed:`, err);
      setProducts([]);
    } finally {
      if (requestId === loadIdRef.current) {
        setLoading(false);
      }
    }
  }, [fetchFn, category]);

  // Refetch when filters/sort change, and when user returns via browser back
  // (location.key changes per history entry even if the path is the same).
  useEffect(() => {
    load(activeFilters, sort);
  }, [activeFilters, sort, load, location.key]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  const handleFilterChange = (updated) => {
    console.log(`[ProductGrid:${category}] filters updated:`, updated);
    setActiveFilters(updated);
  };

  const handleSortChange = (value) => {
    console.log(`[ProductGrid:${category}] sort changed to "${value}"`);
    setSort(value);
  };

  const handleAddToCart = (product) => {
    toast({
      title:       `${product.name} added to cart`,
      description: product.brand
        ? `${product.brand} · ₹${product.price?.toLocaleString("en-IN")}`
        : undefined,
    });
  };

  const getSubtitle = cardSubtitle || ((p) => p.mountingType || "");

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">

      {/* ── Hero strip ────────────────────────────────────────────────────── */}
      <section className="pt-32 pb-10 px-12 border-b border-gray-100">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <p className="text-[10px] uppercase tracking-[0.35em] text-amber-600 mb-3">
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

      {/* ── Body: sidebar + product grid ──────────────────────────────────── */}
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

        {/* Right column — sort bar + grid */}
        <div className="flex-1 min-w-0">

          {/* ── Sort / result count bar ──────────────────────────────────── */}
          <div className="flex items-center justify-between mb-6">
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-400">
              {loading
                ? "Loading…"
                : `Showing ${products.length}${total > products.length ? ` of ${total}` : ""} designs`
              }
            </p>

            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-gray-400">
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

          {/* ── Product grid (no AnimatePresence mode="wait" — it can leave the
              grid stuck at opacity:0 after browser back; see framer-motion) ── */}
          {loading ? (
            <div className="grid grid-cols-4 gap-x-4 gap-y-8">
              {Array.from({ length: 8 }).map((_, i) => (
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
                  onAddToCart={handleAddToCart}
                />
              ))}
            </div>
          ) : (
            <div className="py-32 text-center">
              <p className="text-[11px] uppercase tracking-[0.3em] text-gray-300">
                No products match your selection
              </p>
              <p className="text-[12px] text-gray-400 mt-3">
                Try adjusting the filters
              </p>
            </div>
          )}

        </div>
      </div>

    </div>
  );
}

export default ProductGrid;