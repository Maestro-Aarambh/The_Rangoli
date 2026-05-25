import { useEffect, useState } from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { getProductById } from "../api/products";
import Footer from "../sections/Footer";

/**
 * ProductDetail — works for /faucets/:id, /basins/:id, /showers/:id
 *
 * Props:
 *   category  string  — "faucets" | "basins" | "showers"
 *                       passed directly from App.jsx route
 */
export default function ProductDetail({ category }) {
  const { id } = useParams();
  const navigate = useNavigate();
  const [product, setProduct] = useState(null);
  const [loading, setLoading] = useState(true);
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    setLoading(true);
    getProductById(category, id)
      .then(data => { setProduct(data); setLoading(false); })
      .catch(() => { setLoading(false); });
  }, [category, id]);

  // ── Loading ────────────────────────────────────────────────────────────────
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

  // ── Not found ──────────────────────────────────────────────────────────────
  if (!product) return (
    <div className="min-h-screen bg-white pt-40 px-12 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gray-400">Product not found</p>
      <button onClick={() => navigate(-1)} className="mt-6 text-[11px] uppercase tracking-[0.2em] text-amber-600 hover:text-black transition">
        ← Go back
      </button>
    </div>
  );

  // ── Helpers ────────────────────────────────────────────────────────────────
  const images = product.images?.length ? product.images : [
    "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=1200&auto=format&fit=crop"
  ];

  // Pull a specific attribute value by key
  const attr = (key) => product.attributes?.find(a => a.k === key)?.v ?? "—";

  // Attributes to show in specs table (skip nulls / zeros where not meaningful)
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

  const formatKey = (k) => k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  return (
    <div className="min-h-screen bg-white">

      {/* ── Breadcrumb ── */}
      <div className="pt-28 pb-0 px-12">
        <p className="text-[10px] uppercase tracking-[0.25em] text-gray-400">
          <span className="hover:text-black cursor-pointer transition" onClick={() => navigate("/")}>Home</span>
          <span className="mx-2">·</span>
          <span className="hover:text-black cursor-pointer transition capitalize" onClick={() => navigate(`/${category}`)}>{category}</span>
          <span className="mx-2">·</span>
          <span className="text-black">{product.name}</span>
        </p>
      </div>

      {/* ── Main content ── */}
      <section className="px-12 pt-8 pb-16">
        <div className="flex gap-14">

          {/* Left — Image gallery */}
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

            {/* Thumbnail strip */}
            {images.length > 1 && (
              <div className="flex gap-2">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={`w-16 h-16 overflow-hidden border-2 transition ${
                      activeImage === i ? "border-black" : "border-transparent opacity-60 hover:opacity-100"
                    }`}
                  >
                    <img src={img} alt="" className="w-full h-full object-cover" />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* Right — Product info */}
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

            {/* Name */}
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

            {/* Tags row */}
            <div className="flex gap-3 mb-6 flex-wrap">
              {product.mountingType && (
                <span className="text-[10px] uppercase tracking-[0.2em] border border-gray-200 px-3 py-1.5 text-gray-600">
                  {product.mountingType}
                </span>
              )}
              {product.isMixture && (
                <span className="text-[10px] uppercase tracking-[0.2em] border border-amber-200 px-3 py-1.5 text-amber-600">
                  Mixer
                </span>
              )}
              {attr("finish") !== "—" && (
                <span className="text-[10px] uppercase tracking-[0.2em] border border-gray-200 px-3 py-1.5 text-gray-600">
                  {attr("finish")}
                </span>
              )}
            </div>

            {/* Description */}
            {product.description && (
              <p className="text-[13px] text-gray-500 leading-relaxed mb-8 max-w-md">
                {product.description}
              </p>
            )}

            {/* Add to cart */}
            <button className="w-full bg-black text-white text-[11px] uppercase tracking-[0.28em] py-4 hover:bg-gray-900 transition mb-4">
              Add to Cart
            </button>

            {/* Meta row */}
            <div className="flex gap-8 pt-4 border-t border-gray-100">
              {product.warranty_years > 0 && (
                <div>
                  <p className="text-[9px] uppercase tracking-[0.2em] text-amber-600 mb-1">Warranty</p>
                  <p className="text-[12px] text-gray-600">{product.warranty_years} {product.warranty_years === 1 ? "year" : "years"}</p>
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

      {/* ── Specifications table ── */}
      <section className="px-12 pb-20 border-t border-gray-100 pt-12">
        <h2
          className="text-[28px] font-normal text-black mb-10"
          style={{ fontFamily: "'Playfair Display', serif" }}
        >
          Specifications
        </h2>

        <div className="grid grid-cols-2 gap-x-16 gap-y-10">
          {specGroups.map(group => {
            const rows = group.keys.map(k => ({ label: formatKey(k), value: attr(k) })).filter(r => r.value !== "—" && r.value !== 0);
            if (rows.length === 0) return null;
            return (
              <div key={group.label}>
                <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-4">{group.label}</p>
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

        {/* Box contents */}
        {product.box_contents && (
          <div className="mt-10">
            <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-3">In The Box</p>
            <p className="text-[13px] text-gray-500 leading-relaxed">{product.box_contents}</p>
          </div>
        )}
      </section>

      <Footer />
    </div>
  );
}
