/**
 * src/components/product/ProductGrid.jsx  — Full category listing layout
 *
 * Reused by Faucets.jsx, Basins.jsx, and Showers.jsx.
 * Renders a hero strip, sidebar filters, and a responsive 3-column grid.
 *
 * ── shadcn/ui components used ──────────────────────────────────────────────
 *   <Select> / <SelectTrigger> / <SelectContent> / <SelectItem>
 *     → Replaces the raw <select> element in the sort bar.
 *       Provides accessible keyboard navigation, animated dropdown,
 *       and consistent styling with the design system.
 *
 *   toast() (via useToast)
 *     → Replaces the hand-rolled cart toast (motion.div + AnimatePresence).
 *       shadcn/ui toast renders in <Toaster> at the app root — no local
 *       state or AnimatePresence needed here.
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
 *
 * Debug tips:
 *   - Filter changes: logged by SidebarFilters (each onChange call)
 *   - Sort changes: logged below on handleSortChange
 *   - Fetch errors: logged to console.error in the load() catch block
 *   - Cart events: shadcn toast fires; check <Toaster> is mounted in App.jsx
 */

import { useState, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";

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

  // shadcn toast hook — replaces cartToast state + AnimatePresence block
  const { toast } = useToast();

  // ── Data fetching ─────────────────────────────────────────────────────────
  /**
   * load() — fetches products for current filter + sort combination.
   * Wrapped in useCallback so it's stable across renders; only recreated
   * when fetchFn changes (i.e. when the page category changes).
   *
   * API response accepted in two shapes:
   *   { products: [], total: N }   — paginated backend
   *   []                           — flat array
   */
  const load = useCallback(async (filters, sortVal) => {
    console.log(`[ProductGrid:${category}] fetching — sort="${sortVal}" filters=`, filters);
    setLoading(true);

    try {
      const data = await fetchFn({ ...filters, sort: sortVal });

      if (Array.isArray(data)) {
        // Flat array response
        setProducts(data);
        setTotal(data.length);
      } else {
        // Paginated response
        setProducts(data.products || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      // Log full error for debugging; clear products so UI shows empty state
      console.error(`[ProductGrid:${category}] fetch failed:`, err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [fetchFn, category]);

  // Re-fetch whenever filters or sort changes
  useEffect(() => {
    load(activeFilters, sort);
  }, [activeFilters, sort, load]);

  // ── Handlers ──────────────────────────────────────────────────────────────

  /** Called by SidebarFilters when any filter value changes */
  const handleFilterChange = (updated) => {
    console.log(`[ProductGrid:${category}] filters updated:`, updated);
    setActiveFilters(updated);
  };

  /**
   * Sort change handler.
   * shadcn <Select> calls onValueChange with the new string value directly
   * (no synthetic event — no need for e.target.value).
   */
  const handleSortChange = (value) => {
    console.log(`[ProductGrid:${category}] sort changed to "${value}"`);
    setSort(value);
  };

  /**
   * handleAddToCart — fires shadcn toast instead of managing local toast state.
   *
   * Previously: setCartToast(product) + setTimeout + AnimatePresence.
   * Now: one toast() call; <Toaster> in App.jsx handles all rendering.
   */
  const handleAddToCart = (product) => {
    console.log(`[ProductGrid] add to cart:`, product.name, product._id);

    toast({
      title:       `${product.name} added to cart`,
      description: product.brand ? `${product.brand} · ₹${product.price?.toLocaleString("en-IN")}` : undefined,
    });


  };

  /** Returns the subtitle string shown under brand on each ProductCard */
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
          {/* Breadcrumb label */}
          <p className="text-[10px] uppercase tracking-[0.35em] text-amber-600 mb-3">
            The Rangoli · Collection
          </p>

          {/* Category heading */}
          <h1
            className="text-[52px] font-normal text-black leading-none"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            {category}
          </h1>

          {/* Optional subtitle */}
          {heroDescription && (
            <p className="text-[13px] text-gray-500 mt-3 max-w-lg leading-relaxed">
              {heroDescription}
            </p>
          )}
        </motion.div>
      </section>

      {/* ── Body: sidebar + product grid ──────────────────────────────────── */}
      <div className="flex px-12 py-10 gap-0">

        {/* Sidebar — generic filter panel driven by filterConfig */}
        <SidebarFilters
          filterConfig={filterConfig}
          activeFilters={activeFilters}
          onChange={handleFilterChange}
        />

        {/* Right column — sort bar + grid */}
        <div className="flex-1 min-w-0">

          {/* ── Sort / result count bar ────────────────────────────────────── */}
          <div className="flex items-center justify-between mb-8">

            {/* Result count */}
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-400">
              {loading
                ? "Loading…"
                : `Showing ${products.length}${total > products.length ? ` of ${total}` : ""} designs`
              }
            </p>

            {/* ── shadcn/ui Select (replaces raw <select>) ─────────────────
                Previously: <select className="text-[10px]..."> ...options
                Now:        Radix-backed, keyboard-accessible, animated.
                The outer span preserves the original "Sort by" label style. */}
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

          {/* ── Product grid ─────────────────────────────────────────────── */}
          <AnimatePresence mode="wait">

            {/* Loading state — 6 skeleton cards */}
            {loading ? (
              <motion.div
                key="skeletons"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-3 gap-x-6 gap-y-10"
              >
                {Array.from({ length: 6 }).map((_, i) => (
                  <ProductCardSkeleton key={i} />
                ))}
              </motion.div>

            ) : products.length > 0 ? (

              /* Loaded — staggered product card grid */
              <motion.div
                key="products"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="grid grid-cols-3 gap-x-6 gap-y-10"
              >
                {products.map((product, i) => (
                  <motion.div
                    key={product._id}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.3, delay: i * 0.05 }}
                  >
                    <ProductCard
                      {...product}
                      image={product.images?.[0]}        // use first image as thumbnail
                      subtitle={getSubtitle(product)}    // brand sub-label
                      detailPath={detailPath}            // e.g. "/faucets"
                      onAddToCart={handleAddToCart}      // triggers shadcn toast
                    />
                  </motion.div>
                ))}
              </motion.div>

            ) : (

              /* Empty state — no products match filters */
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-32 text-center"
              >
                <p className="text-[11px] uppercase tracking-[0.3em] text-gray-300">
                  No products match your selection
                </p>
                <p className="text-[12px] text-gray-400 mt-3">
                  Try adjusting the filters
                </p>
              </motion.div>
            )}
          </AnimatePresence>

        </div>{/* /right column */}
      </div>{/* /body */}

      {/* Note: Cart toast is now handled globally by <Toaster> in App.jsx.
          No local AnimatePresence or cartToast state needed here. */}
    </div>
  );
}

export default ProductGrid;
