import { useState, useEffect, useCallback } from "react";
import { AnimatePresence, motion } from "framer-motion";
import SidebarFilters from "./SidebarFilters";
import ProductCard from "./ProductCard";
import ProductCardSkeleton from "./ProductCardSkeleton";

const SORTS = [
  { label: "Latest Arrivals", value: "latest" },
  { label: "Price: Low to High", value: "price_asc" },
  { label: "Price: High to Low", value: "price_desc" },
  { label: "Name: A–Z", value: "name_asc" },
];

/**
 * ProductGrid — the full listing page layout.
 * Reused by Faucets.jsx, Basins.jsx, Showers.jsx etc.
 *
 * Props:
 *   category          string   — display name e.g. "Faucets"
 *   filterConfig      array    — from config/faucetFilters.js etc.
 *   fetchFn           fn       — (filters) => Promise<product[]>
 *   heroDescription   string   — subtitle under the heading
 *   detailPath        string   — e.g. "/faucets" for card navigation
 *   cardSubtitle      fn?      — (product) => string shown under brand on card
 *                                defaults to mountingType
 */
function ProductGrid({
  category,
  filterConfig,
  fetchFn,
  heroDescription,
  detailPath,
  cardSubtitle,
}) {
  const [products, setProducts]         = useState([]);
  const [loading, setLoading]           = useState(true);
  const [activeFilters, setActiveFilters] = useState({});
  const [sort, setSort]                 = useState("latest");
  const [total, setTotal]               = useState(0);
  const [cartToast, setCartToast]       = useState(null);

  // ── Fetch whenever filters or sort change ──────────────────────────────────
  const load = useCallback(async (filters, sortVal) => {
    setLoading(true);
    try {
      const data = await fetchFn({ ...filters, sort: sortVal });
      // API should return { products: [], total: N }
      // or just an array — handle both
      if (Array.isArray(data)) {
        setProducts(data);
        setTotal(data.length);
      } else {
        setProducts(data.products || []);
        setTotal(data.total || 0);
      }
    } catch (err) {
      console.error("Failed to fetch products:", err);
      setProducts([]);
    } finally {
      setLoading(false);
    }
  }, [fetchFn]);

  useEffect(() => {
    load(activeFilters, sort);
  }, [activeFilters, sort, load]);

  // ── Filter change handler ──────────────────────────────────────────────────
  const handleFilterChange = (updated) => {
    setActiveFilters(updated);
  };

  // ── Cart ───────────────────────────────────────────────────────────────────
  const handleAddToCart = (product) => {
    setCartToast(product);
    setTimeout(() => setCartToast(null), 3000);
    // TODO: dispatch to cart context / state when you build cart
  };

  // ── Subtitle for card ──────────────────────────────────────────────────────
  const getSubtitle = cardSubtitle || ((p) => p.mountingType || "");

  return (
    <div className="min-h-screen bg-white">

      {/* ── Hero strip ── */}
      <section className="pt-32 pb-10 px-12 border-b border-gray-100">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
        >
          <p className="text-[10px] uppercase tracking-[0.35em] text-amber-600 mb-3">
            The Rangoli · Collection
          </p>
          <div className="flex items-end justify-between">
            <h1
              className="text-[52px] font-normal text-black leading-none"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {category}
            </h1>
          </div>
          {heroDescription && (
            <p className="text-[13px] text-gray-500 mt-3 max-w-lg leading-relaxed">
              {heroDescription}
            </p>
          )}
        </motion.div>
      </section>

      {/* ── Body: sidebar + grid ── */}
      <div className="flex px-12 py-10 gap-0">

        {/* Sidebar */}
        <SidebarFilters
          filterConfig={filterConfig}
          activeFilters={activeFilters}
          onChange={handleFilterChange}
        />

        {/* Right side */}
        <div className="flex-1 min-w-0">

          {/* Top bar */}
          <div className="flex items-center justify-between mb-8">
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-400">
              {loading ? "Loading…" : `Showing ${products.length}${total > products.length ? ` of ${total}` : ""} designs`}
            </p>
            <div className="flex items-center gap-2">
              <span className="text-[10px] uppercase tracking-[0.2em] text-gray-400">Sort by</span>
              <select
                value={sort}
                onChange={e => setSort(e.target.value)}
                className="text-[10px] uppercase tracking-[0.15em] text-black border-b border-black bg-transparent focus:outline-none cursor-pointer pb-0.5"
              >
                {SORTS.map(s => (
                  <option key={s.value} value={s.value}>{s.label}</option>
                ))}
              </select>
            </div>
          </div>

          {/* Grid */}
          <AnimatePresence mode="wait">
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
                      image={product.images?.[0]}
                      subtitle={getSubtitle(product)}
                      detailPath={detailPath}
                      onAddToCart={handleAddToCart}
                    />
                  </motion.div>
                ))}
              </motion.div>
            ) : (
              <motion.div
                key="empty"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="py-32 text-center"
              >
                <p className="text-[11px] uppercase tracking-[0.3em] text-gray-300">
                  No products match your selection
                </p>
                <p className="text-[12px] text-gray-400 mt-3">Try adjusting the filters</p>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>

      {/* ── Cart toast ── */}
      <AnimatePresence>
        {cartToast && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed bottom-24 right-5 z-50 bg-black text-white px-5 py-3.5 flex items-center gap-4 shadow-xl"
          >
            <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2.5">
              <polyline points="20 6 9 17 4 12" />
            </svg>
            <span className="text-[10px] uppercase tracking-[0.2em]">
              {cartToast.name} added to cart
            </span>
            <button onClick={() => setCartToast(null)} className="ml-1 opacity-40 hover:opacity-100 transition">
              <svg xmlns="http://www.w3.org/2000/svg" width="12" height="12" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="2">
                <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

export default ProductGrid;
