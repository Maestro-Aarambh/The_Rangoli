/**
 * src/pages/ProductDetail.jsx  — Single product detail page
 *
 * Handles /faucets/:id, /basins/:id, and /showers/:id via the `category`
 * prop passed from App.jsx route definitions.
 *
 * ── shadcn/ui components used ───────────────────────────────────────────────
 *   <Button>
 *     → "Add to Cart"  — variant="default" (filled black, primary CTA)
 *     → "Go back"      — variant="ghost"   (text-only, no fill)
 *     → Thumbnail strip buttons — variant="ghost" (image thumbnails)
 *   <Badge>
 *     → Product attribute tags (mountingType, Mixer, finish)
 *       Replaces the raw <span> elements in the tags row.
 *       variant="outline" → border-only style matching the original design.
 *   <Separator>
 *     → Horizontal divider above the meta row (warranty / weight / stock).
 *
 * Data flow:
 *   useEffect → getProductById(category, id) → setProduct(data)
 *   attr(key) helper → product.attributes?.find(a => a.k === key)?.v
 *   specGroups → filtered attribute rows → rendered as <table> per group
 *
 * States:
 *   loading=true   → pulsing skeleton layout
 *   product=null   → "Product not found" with back button
 *   product=data   → full detail layout
 *
 * Debug:
 *   - API calls logged in DEV mode with category + id
 *   - Image selection logged on thumbnail click
 *   - Add to Cart click logged
 *   - useEffect dependency: [category, id] — re-fetches on URL change
 */

import { useEffect, useState }    from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion }                  from "framer-motion";
import { getProductById }          from "../api/products";
import Footer                      from "../sections/Footer";

// shadcn/ui
import { Button }    from "@/components/ui/button";
import { Badge }     from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default function ProductDetail({ category }) {
  const { id }     = useParams();
  const navigate   = useNavigate();
  const [product,     setProduct]     = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [activeImage, setActiveImage] = useState(0);

  // ── Fetch product on mount / when route params change ─────────────────
  useEffect(() => {
    if (import.meta.env.DEV) {
      console.log(`[ProductDetail] fetching category="${category}" id="${id}"`);
    }
    setLoading(true);
    setActiveImage(0); // reset gallery when product changes

    getProductById(category, id)
      .then(data => {
        console.log(`[ProductDetail] received product:`, data?.name);
        setProduct(data);
      })
      .catch(err => {
        console.error(`[ProductDetail] fetch failed:`, err);
        setProduct(null);
      })
      .finally(() => setLoading(false));
  }, [category, id]);

  // ── Loading state ──────────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen bg-white pt-32 px-12 animate-pulse">
      <div className="flex gap-12">
        <div className="w-1/2 aspect-square bg-gray-100" />
        <div className="w-1/2 space-y-4 pt-4">
          <div className="h-3 bg-gray-100 rounded w-1/4" />
          <div className="h-10 bg-gray-100 rounded w-3/4" />
          <div className="h-6 bg-gray-100 rounded w-1/3" />
        </div>
      </div>
    </div>
  );

  // ── Not found state ────────────────────────────────────────────────────
  if (!product) return (
    <div className="min-h-screen bg-white pt-40 px-12 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gray-400">
        Product not found
      </p>
      <Button
        variant="ghost"
        onClick={() => navigate(-1)}
        className="mt-6 text-[11px] uppercase tracking-[0.2em] text-amber-600 hover:text-black hover:bg-transparent"
      >
        ← Go back
      </Button>
    </div>
  );

  // ── Helpers ────────────────────────────────────────────────────────────

  /** Images array — falls back to an Unsplash placeholder if empty */
  const images = product.images?.length
    ? product.images
    : ["https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=1200&auto=format&fit=crop"];

  /**
   * attr(key) — safely reads a value from product.attributes array.
   * Returns "—" if the attribute doesn't exist, so spec table rows can
   * filter on r.value !== "—".
   *
   * @param {string} key — attribute key (e.g. "finish", "valve_cartridge")
   * @returns {string|number} attribute value or "—"
   */
  const attr = (key) => product.attributes?.find(a => a.k === key)?.v ?? "—";

  /** Format a snake_case attribute key to "Title Case" for display */
  const formatKey = (k) => k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  /**
   * Specification groups — each group renders as a small table in the
   * "Specifications" section below the main content.
   * Rows where value is "—" or 0 are filtered out before rendering.
   */
  const specGroups = [
    {
      label: "Design",
      keys: ["spout_design", "spout_type", "body_type", "handle_type", "handle_configuration", "height_type", "length_type"],
    },
    {
      label: "Finish & Material",
      keys: ["finish", "material"],
    },
    {
      label: "Technical",
      keys: ["valve_cartridge", "aerator_type", "diverter_ways", "flow_rate_lpm", "inlet_size_inch"],
    },
    {
      label: "Dimensions",
      keys: ["height_mm", "spout_reach_mm", "installation_depth_mm"],
    },
  ];

  const handleAddToCart = () => {
    console.log(`[ProductDetail] add to cart: name="${product.name}" id="${product._id}"`);
    // toast({ title: `${product.name} added to cart` })  — available via useToast()
  };

  // ── Full product detail render ─────────────────────────────────────────
  return (
    <div className="min-h-screen bg-white">

      {/* ── Breadcrumb ────────────────────────────────────────────────────── */}
      <div className="pt-28 pb-0 px-12">
        <p className="text-[10px] uppercase tracking-[0.25em] text-gray-400">
          <span
            className="hover:text-black cursor-pointer transition"
            onClick={() => navigate("/")}
          >
            Home
          </span>
          <span className="mx-2">·</span>
          <span
            className="hover:text-black cursor-pointer transition capitalize"
            onClick={() => navigate(`/${category}`)}
          >
            {category}
          </span>
          <span className="mx-2">·</span>
          <span className="text-black">{product.name}</span>
        </p>
      </div>

      {/* ── Main content: gallery + info ──────────────────────────────────── */}
      <section className="px-12 pt-8 pb-16">
        <div className="flex gap-14">

          {/* Left — image gallery */}
          <motion.div
            className="w-1/2 shrink-0"
            initial={{ opacity: 0, x: -16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            {/* Main image */}
            <div className="aspect-square bg-gray-50 overflow-hidden mb-3">
              <img
                src={images[activeImage]}
                alt={product.name}
                className="w-full h-full object-cover"
              />
            </div>

            {/* Thumbnail strip — only shown when multiple images exist */}
            {images.length > 1 && (
              <div className="flex gap-2">
                {images.map((img, i) => (

                  <Button
                    key={i}
                    variant="ghost"
                    onClick={() => {
                      console.log(`[ProductDetail] switching to image ${i}`);
                      setActiveImage(i);
                    }}
                    className={[
                      "w-16 h-16 p-0 overflow-hidden rounded-none",
                      "border-2 transition",
                      activeImage === i
                        ? "border-black opacity-100"
                        : "border-transparent opacity-60 hover:opacity-100 hover:bg-transparent",
                    ].join(" ")}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </Button>
                ))}
              </div>
            )}
          </motion.div>

          {/* Right — product information */}
          <motion.div
            className="flex-1 pt-2"
            initial={{ opacity: 0, x: 16 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            {/* Brand + SKU */}
            <p className="text-[10px] uppercase tracking-[0.3em] text-amber-600 mb-3">
              {product.brand} · {product.sku}
            </p>

            {/* Product name */}
            <h1
              className="text-[40px] font-normal text-black leading-tight mb-4"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {product.name}
            </h1>

            {/* Price */}
            <p className="text-[28px] text-black mb-6">
              ₹{product.price?.toLocaleString("en-IN")}
            </p>

            {/* ── Attribute tags row — shadcn Badge (outline) ───────────────
                Previously: raw <span className="border border-gray-200 px-3...">
                Now: <Badge variant="outline"> with className overrides to match
                the original bespoke styling (amber for mixer, grey for others). */}
            <div className="flex gap-3 mb-6 flex-wrap">
              {product.mountingType && (
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase tracking-[0.2em] border-gray-200 text-gray-600 rounded-none px-3 py-1.5 font-normal"
                >
                  {product.mountingType}
                </Badge>
              )}
              {product.isMixture && (
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase tracking-[0.2em] border-amber-200 text-amber-600 rounded-none px-3 py-1.5 font-normal"
                >
                  Mixer
                </Badge>
              )}
              {attr("finish") !== "—" && (
                <Badge
                  variant="outline"
                  className="text-[10px] uppercase tracking-[0.2em] border-gray-200 text-gray-600 rounded-none px-3 py-1.5 font-normal"
                >
                  {attr("finish")}
                </Badge>
              )}
            </div>

            {/* Description */}
            {product.description && (
              <p className="text-[13px] text-gray-500 leading-relaxed mb-8 max-w-md">
                {product.description}
              </p>
            )}

            {/* ── Add to Cart — shadcn Button (default) ─────────────────────
                Previously: raw <button className="w-full bg-black text-white...">
                Now: <Button> variant="default" with custom className overrides
                to match the original full-width, all-caps, tracked style. */}
            <Button
              onClick={handleAddToCart}
              className="w-full bg-black text-white text-[11px] uppercase tracking-[0.28em] py-4 h-auto hover:bg-gray-900 rounded-none"
            >
              Add to Cart
            </Button>

            {/* ── shadcn Separator + meta row ───────────────────────────────
                Replaces the hand-coded border-t div with a semantic separator. */}
            <Separator className="mt-4" />

            {/* Meta: warranty / weight / stock */}
            <div className="flex gap-8 pt-4">
              {product.warranty_years > 0 && (
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em] text-amber-600 mb-1">Warranty</p>
                  <p className="text-[12px] text-gray-600">
                    {product.warranty_years} {product.warranty_years === 1 ? "year" : "years"}
                  </p>
                </div>
              )}
              {product.weight_kg > 0 && (
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em] text-amber-600 mb-1">Weight</p>
                  <p className="text-[12px] text-gray-600">{product.weight_kg} kg</p>
                </div>
              )}
              {product.stock !== undefined && (
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em] text-amber-600 mb-1">Availability</p>
                  <p className="text-[12px] text-gray-600">
                    {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                  </p>
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Specifications table ──────────────────────────────────────────── */}
      <section className="px-12 pb-20 border-t border-gray-100 pt-12">
        <h2
          className="text-[28px] font-normal text-black mb-10"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          Specifications
        </h2>

        {/* 2-column grid of spec group tables */}
        <div className="grid grid-cols-2 gap-x-16 gap-y-10">
          {specGroups.map(group => {
            // Filter out attributes with no value ("—") or zero
            const rows = group.keys
              .map(k => ({ label: formatKey(k), value: attr(k) }))
              .filter(r => r.value !== "—" && r.value !== 0);

            // Skip the entire group if no attributes have values
            if (rows.length === 0) return null;

            return (
              <div key={group.label}>
                {/* Group heading */}
                <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-4">
                  {group.label}
                </p>

                {/* Attribute key-value table */}
                <table className="w-full">
                  <tbody>
                    {rows.map(row => (
                      <tr key={row.label} className="border-b border-gray-100">
                        <td className="text-[12px] text-gray-400 py-2.5 w-1/2">{row.label}</td>
                        <td className="text-[12px] text-gray-800 py-2.5">{row.value}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            );
          })}
        </div>

        {/* In The Box — shown only when box_contents field is present */}
        {product.box_contents && (
          <div className="mt-10">
            <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-3">
              In The Box
            </p>
            <p className="text-[13px] text-gray-500 leading-relaxed">
              {product.box_contents}
            </p>
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
