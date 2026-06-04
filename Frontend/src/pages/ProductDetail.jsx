/**
 * src/pages/ProductDetail.jsx  — Single product detail page
 *
 * Handles /faucets/:id, /basins/:id, and /showers/:id via the `category`
 * prop passed from App.jsx route definitions.
 *
 * Layout (inspired by Parryware reference):
 *   ┌─────────────────────────────────────────────────┐
 *   │  Breadcrumb: Home · Faucets · Product Name      │
 *   ├───────────────────────┬─────────────────────────┤
 *   │  Image Gallery        │  Collection name        │
 *   │  [main image]         │  Product name (large)   │
 *   │  [thumb] [thumb]      │  SKU / Product Code     │
 *   │                       │  ──────────────────     │
 *   │                       │  Price                  │
 *   │                       │  ──────────────────     │
 *   │                       │  Tags (mounting, mixer) │
 *   │                       │  Description            │
 *   │                       │  [Add to Cart btn]      │
 *   │                       │  Warranty · Weight · Stock│
 *   ├───────────────────────┴─────────────────────────┤
 *   │  Product Features (full-width attribute table)  │
 *   ├─────────────────────────────────────────────────┤
 *   │  Footer                                         │
 *   └─────────────────────────────────────────────────┘
 *
 * Data fields used from API (faucet model):
 *   name, sku, brand, collectionname, price, description,
 *   mountingType, isMixture, useCaseCategory, images,
 *   attributes: { spout_design, spout_type, body_type,
 *     handle_type, handle_configuration, diverter_ways,
 *     material, finish, valve_cartridge, aerator_type, height_in }
 *   warranty_years, weight_kg, stock  (if present)
 */

import { useEffect, useState }    from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion }                  from "framer-motion";
import { getProductById }          from "../api/products";
import Footer                      from "../sections/Footer";
import { ChevronLeft }             from "lucide-react";

import { Button }    from "@/components/ui/button";
import { Badge }     from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";

export default function ProductDetail({ category }) {
  const { id }   = useParams();
  const navigate = useNavigate();

  const [product,     setProduct]     = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [activeImage, setActiveImage] = useState(0);

  useEffect(() => {
    setLoading(true);
    setActiveImage(0);
    getProductById(category, id)
      .then(setProduct)
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [category, id]);

  // ── Loading skeleton ───────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen bg-white pt-28 px-12 animate-pulse">
      <div className="h-3 bg-gray-100 rounded w-64 mb-10" />
      <div className="flex gap-14">
        <div className="w-[520px] shrink-0 space-y-3">
          <div className="aspect-square bg-gray-100 rounded" />
          <div className="flex gap-2">
            {[0,1,2].map(i => <div key={i} className="w-16 h-16 bg-gray-100 rounded" />)}
          </div>
        </div>
        <div className="flex-1 space-y-4 pt-2">
          <div className="h-3 bg-gray-100 rounded w-1/4" />
          <div className="h-10 bg-gray-100 rounded w-3/4" />
          <div className="h-4 bg-gray-100 rounded w-1/3" />
          <div className="h-px bg-gray-100 w-full" />
          <div className="h-8 bg-gray-100 rounded w-1/4" />
          <div className="h-px bg-gray-100 w-full" />
          <div className="h-4 bg-gray-100 rounded w-1/2" />
          <div className="h-4 bg-gray-100 rounded w-2/3" />
          <div className="h-12 bg-gray-100 rounded w-full mt-6" />
        </div>
      </div>
    </div>
  );

  // ── Not found ──────────────────────────────────────────────────────────
  if (!product) return (
    <div className="min-h-screen bg-white pt-40 px-12 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-gray-600">Product not found</p>
      <Button
        variant="ghost"
        onClick={() => navigate(-1)}
        className="mt-6 text-[11px] uppercase tracking-[0.2em] text-amber-800 hover:text-black hover:bg-transparent"
      >
        ← Go back
      </Button>
    </div>
  );

  // ── Helpers ────────────────────────────────────────────────────────────
  const images = product.images?.length
    ? product.images
    : ["https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=1200&auto=format&fit=crop"];

  // attributes is a plain object from the model (not array of {k,v})
  const attrs = product.attributes || {};
  const formatKey = (k) => k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  // All attribute rows to show in "Product Features" table
  const featureRows = Object.entries(attrs)
    .filter(([, v]) => v !== undefined && v !== null && v !== "" && v !== 0)
    .map(([k, v]) => ({ label: formatKey(k), value: String(v) }));

  // Top-level fields also shown as feature rows
  const topLevelFeatures = [
    product.mountingType    && { label: "Mounting Type",    value: product.mountingType },
    product.useCaseCategory && { label: "Application",      value: product.useCaseCategory },
    product.isMixture       && { label: "Type",             value: "Mixer" },
  ].filter(Boolean);

  const allFeatures = [...topLevelFeatures, ...featureRows];

  return (
    <div className="min-h-screen bg-white">

      {/* ── Breadcrumb ──────────────────────────────────────────────────── */}
      <div className="pt-24 pb-0 px-12 flex items-center gap-1">
        <button
          onClick={() => navigate("/")}
          className="text-[10px] uppercase tracking-[0.22em] text-gray-600 hover:text-black transition"
        >
          Home
        </button>
        <span className="text-gray-500 mx-1.5 text-xs">/</span>
        <button
          onClick={() => navigate(`/${category}`)}
          className="text-[10px] uppercase tracking-[0.22em] text-gray-600 hover:text-black transition capitalize"
        >
          {category}
        </button>
        {product.collectionname && (
          <>
            <span className="text-gray-500 mx-1.5 text-xs">/</span>
            <span className="text-[10px] uppercase tracking-[0.22em] text-gray-600">
              {product.collectionname}
            </span>
          </>
        )}
        <span className="text-gray-500 mx-1.5 text-xs">/</span>
        <span className="text-[10px] uppercase tracking-[0.22em] text-black">
          {product.name}
        </span>
      </div>

      {/* ── Main: gallery + info ────────────────────────────────────────── */}
      <section className="px-12 pt-8 pb-16">
        <div className="flex gap-16 items-start">

          {/* ── Left: image gallery ───────────────────────────────────── */}
          <motion.div
            className="w-[480px] shrink-0"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            {/* Main image */}
            <div className="aspect-square bg-gray-50 border border-gray-100 overflow-hidden mb-3 flex items-center justify-center">
              <img
                src={images[activeImage]}
                alt={product.name}
                className="w-full h-full object-contain p-8 transition-all duration-300"
              />
            </div>

            {/* Thumbnails */}
            {images.length > 1 && (
              <div className="flex gap-2 flex-wrap">
                {images.map((img, i) => (
                  <button
                    key={i}
                    onClick={() => setActiveImage(i)}
                    className={[
                      "w-16 h-16 border-2 overflow-hidden transition bg-gray-50 flex items-center justify-center",
                      activeImage === i
                        ? "border-black"
                        : "border-gray-200 opacity-60 hover:opacity-100",
                    ].join(" ")}
                  >
                    <img src={img} alt="" className="w-full h-full object-contain p-1" />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* ── Right: product info ───────────────────────────────────── */}
          <motion.div
            className="flex-1 pt-1"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            {/* Collection name */}
            {product.collectionname && (
              <p className="text-[11px] uppercase tracking-[0.35em] text-amber-800 mb-2">
                {product.collectionname}
              </p>
            )}

            {/* Product name */}
            <h1
              className="text-[42px] font-normal text-black leading-tight mb-1"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {product.name}
            </h1>

            {/* Brand */}
            <p className="text-[11px] uppercase tracking-[0.2em] text-gray-600 mb-1">
              {product.brand}
            </p>

            {/* SKU / Product Code */}
            <div className="flex items-center gap-3 mb-5">
              <span className="text-[10px] uppercase tracking-[0.2em] text-gray-600">
                Product Code
              </span>
              <span className="text-[10px] uppercase tracking-[0.2em] text-gray-600 font-medium">
                {product.sku}
              </span>
            </div>

            <Separator className="mb-5" />

            {/* Price */}
            <p className="text-[32px] font-light text-black mb-5 tracking-tight">
              ₹{product.price?.toLocaleString("en-IN")}
            </p>

            <Separator className="mb-5" />

            {/* Attribute badges */}
            {(product.mountingType || product.isMixture || product.useCaseCategory) && (
              <div className="flex gap-2 mb-5 flex-wrap">
                {product.mountingType && (
                  <Badge variant="outline" className="text-[10px] uppercase tracking-[0.18em] border-gray-300 text-gray-600 rounded-none px-3 py-1.5 font-normal">
                    {product.mountingType}
                  </Badge>
                )}
                {product.useCaseCategory && (
                  <Badge variant="outline" className="text-[10px] uppercase tracking-[0.18em] border-gray-300 text-gray-600 rounded-none px-3 py-1.5 font-normal">
                    {product.useCaseCategory}
                  </Badge>
                )}
                {product.isMixture && (
                  <Badge variant="outline" className="text-[10px] uppercase tracking-[0.18em] border-amber-800 text-amber-800 rounded-none px-3 py-1.5 font-normal">
                    Mixer
                  </Badge>
                )}
              </div>
            )}

            {/* Description */}
            {product.description && (
              <p className="text-[13px] text-gray-500 leading-relaxed mb-7 max-w-md">
                {product.description}
              </p>
            )}

            {/* Add to Cart */}
            <Button
              disabled
              className="w-full bg-black text-white text-[11px] uppercase tracking-[0.28em] py-4 h-auto rounded-none hover:bg-gray-900 disabled:bg-gray-200 disabled:text-gray-600 disabled:cursor-not-allowed mb-5"
            >
              Add to Cart — Coming Soon
            </Button>

            {/* Meta strip: warranty / weight / stock */}
            {(product.warranty_years > 0 || product.weight_kg > 0 || product.stock !== undefined) && (
              <>
                <Separator className="mb-4" />
                <div className="flex gap-10">
                  {product.warranty_years > 0 && (
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.22em] text-amber-800 mb-1">Warranty</p>
                      <p className="text-[12px] text-gray-700">
                        {product.warranty_years} {product.warranty_years === 1 ? "year" : "years"}
                      </p>
                    </div>
                  )}
                  {product.weight_kg > 0 && (
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.22em] text-amber-800 mb-1">Weight</p>
                      <p className="text-[12px] text-gray-700">{product.weight_kg} kg</p>
                    </div>
                  )}
                  {product.stock !== undefined && (
                    <div>
                      <p className="text-[9px] uppercase tracking-[0.22em] text-amber-800 mb-1">Availability</p>
                      <p className={`text-[12px] ${product.stock > 0 ? "text-green-600" : "text-red-400"}`}>
                        {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                      </p>
                    </div>
                  )}
                </div>
              </>
            )}
          </motion.div>
        </div>
      </section>

      {/* ── Product Features table (full-width, like Parryware reference) ── */}
      {allFeatures.length > 0 && (
        <section className="px-12 py-14 border-t border-gray-100 bg-gray-50">
          <h2
            className="text-[22px] font-normal text-black mb-8"
            style={{ fontFamily: "'Playfair Display', serif" }}
          >
            Product Features
          </h2>

          <div className="max-w-2xl">
            <table className="w-full">
              <tbody>
                {allFeatures.map((row, i) => (
                  <tr
                    key={i}
                    className={i % 2 === 0 ? "bg-white" : "bg-gray-50"}
                  >
                    <td className="text-[11px] uppercase tracking-[0.18em] text-gray-500 py-3.5 px-5 w-2/5 border-b border-gray-100">
                      {row.label}
                    </td>
                    <td className="text-[12px] text-gray-800 py-3.5 px-5 border-b border-gray-100">
                      {row.value}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* In The Box */}
          {product.box_contents && (
            <div className="mt-10 max-w-2xl">
              <p className="text-[10px] uppercase tracking-[0.25em] text-amber-800 mb-3">In The Box</p>
              <p className="text-[13px] text-gray-500 leading-relaxed">{product.box_contents}</p>
            </div>
          )}
        </section>
      )}

      {/* ── Back button ─────────────────────────────────────────────────── */}
      <div className="px-12 py-8 border-t border-gray-100">
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-gray-600 hover:text-black transition"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Back to {category}
        </button>
      </div>

      <Footer />
    </div>
  );
}