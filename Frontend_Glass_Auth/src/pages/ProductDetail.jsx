/**
 * src/pages/ProductDetail.jsx  — Single product detail page
 *
 * Handles /faucets/:id, /basins/:id, and /showers/:id via the `category`
 * prop passed from App.jsx route definitions.
 *
 * attributes from the backend is [{k, v}] — converted to a lookup map here.
 */

import { useEffect, useState }    from "react";
import { useParams, useNavigate } from "react-router-dom";
import { motion }                  from "framer-motion";
import { getProductById } from "../api/products";
import Footer                      from "../sections/Footer";
import { ChevronLeft, Minus, Pencil, Plus } from "lucide-react";
import AdminProductEditDrawer from "@/admin/components/products/AdminProductEditDrawer";
import { Button }         from "@/components/ui/button";
import { Badge }          from "@/components/ui/badge";
import PriceDisplay       from "@/components/product/PriceDisplay";
import ResponsiveImage    from "../components/ResponsiveImage";
import { preloadResponsiveImages } from "@/lib/imageSrcset";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

const rule = "w-full shrink-0 border-0 border-t-2 border-solid border-ink";

export default function ProductDetail({ category }) {
  const { id }   = useParams();
  const navigate = useNavigate();
  const { addItem, getQty, updateQty } = useCart();
  const { isAdmin, canAssistCustomers } = useAuth();
  const showCart = !isAdmin || canAssistCustomers;

  const [product,     setProduct]     = useState(null);
  const [loading,     setLoading]     = useState(true);
  const [activeImage, setActiveImage] = useState(0);
  const [editOpen,    setEditOpen]    = useState(false);

  const reloadProduct = () => {
    setLoading(true);
    getProductById(category, id)
      .then(setProduct)
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    setLoading(true);
    setActiveImage(0);
    getProductById(category, id)
      .then(setProduct)
      .catch(() => setProduct(null))
      .finally(() => setLoading(false));
  }, [category, id]);

  useEffect(() => {
    if (!product?.images?.length) return;
    preloadResponsiveImages(product.images, "detail", product.images.length);
  }, [product]);

  // ── Loading skeleton ───────────────────────────────────────────────────
  if (loading) return (
    <div className="min-h-screen bg-surface pt-24 px-4 sm:px-6 lg:px-12 animate-pulse">
      <div className="h-3 bg-gray-100 rounded w-64 mb-10" />
      <div className="flex flex-col lg:flex-row gap-8 lg:gap-14">
        <div className="w-full lg:w-[520px] lg:shrink-0 space-y-3">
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
    <div className="min-h-screen bg-surface pt-32 sm:pt-40 px-4 sm:px-6 lg:px-12 text-center">
      <p className="text-[11px] uppercase tracking-[0.3em] text-muted">Product not found</p>
      <Button
        variant="ghost"
        onClick={() => navigate(-1)}
        className="mt-6 text-[11px] uppercase tracking-[0.2em] text-brand hover:text-ink hover:bg-transparent"
      >
        ← Go back
      </Button>
    </div>
  );

  // ── Helpers ────────────────────────────────────────────────────────────
  const images = product.images?.length
    ? product.images
    : ["https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=1200&auto=format&fit=crop"];

  // attributes is [{k, v}] — convert to a plain object for easy lookup
  const attrsMap = {};
  if (Array.isArray(product.attributes)) {
    product.attributes.forEach(({ k, v }) => { attrsMap[k] = v; });
  }

  const formatKey = (k) => k.replace(/_/g, " ").replace(/\b\w/g, c => c.toUpperCase());

  // Build feature rows from the attributes array
  const featureRows = Object.entries(attrsMap)
    .filter(([, v]) => v !== undefined && v !== null && v !== "")
    .map(([k, v]) => ({ label: formatKey(k), value: String(v) }));

  // Top-level fields shown as feature rows
  const topLevelFeatures = [
    product.finish     && { label: "Finish",     value: product.finish },
    product.collection && { label: "Collection", value: product.collection },
  ].filter(Boolean);

  const allFeatures = [...topLevelFeatures, ...featureRows];

  // Badges from attributes map
  const mountingType = attrsMap["mounting_type"];
  const productType  = attrsMap["type"];
  const cartSku = product.sku ? String(product.sku).toUpperCase() : "";
  const inCartQty = getQty(cartSku);

  const cartProduct = {
    sku: cartSku,
    name: product.name,
    price: product.effectivePrice ?? product.price,
    listPrice: product.listPrice ?? product.price,
    effectivePrice: product.effectivePrice ?? product.price,
    hasDiscount: product.hasDiscount,
    image: product.images?.[0],
    category,
  };

  return (
    <div className="min-h-screen bg-surface">

      {/* ── Breadcrumb ──────────────────────────────────────────────────── */}
      <div className="pt-20 sm:pt-24 pb-0 px-4 sm:px-6 lg:px-12 flex flex-wrap items-center gap-1">
        <button
          onClick={() => navigate("/")}
          className="text-[10px] uppercase tracking-[0.22em] text-muted hover:text-ink transition"
        >
          Home
        </button>
        <span className="text-muted mx-1.5 text-xs">/</span>
        <button
          onClick={() => navigate(`/${category}`)}
          className="text-[10px] uppercase tracking-[0.22em] text-muted hover:text-ink transition capitalize"
        >
          {category}
        </button>
        <span className="text-muted mx-1.5 text-xs">/</span>
        <span className="text-[10px] uppercase tracking-[0.22em] text-ink">
          {product.name}
        </span>
      </div>

      {/* ── Main: gallery + info ────────────────────────────────────────── */}
      <section className="px-4 sm:px-6 lg:px-12 pt-6 sm:pt-8 pb-12 sm:pb-16">
        <div className="flex flex-col lg:flex-row gap-8 lg:gap-16 items-start">

          {/* ── Left: image gallery ───────────────────────────────────── */}
          <motion.div
            className="w-full lg:w-[480px] lg:shrink-0"
            initial={{ opacity: 0, x: -20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            {/* Main image */}
            <div className="aspect-square bg-gray-50 border border-line/60 overflow-hidden mb-3 flex items-center justify-center">
              <ResponsiveImage
                src={images[activeImage]}
                alt={product.name}
                preset="detail"
                priority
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
                        ? "border-ink"
                        : "border-gray-200 opacity-60 hover:opacity-100",
                    ].join(" ")}
                  >
                    <ResponsiveImage
                      src={img}
                      alt=""
                      preset="thumb"
                      className="w-full h-full object-contain p-1"
                    />
                  </button>
                ))}
              </div>
            )}
          </motion.div>

          {/* ── Right: product info + features ──────────────────────────── */}
          <motion.div
            className="flex-1 pt-1 w-full"
            initial={{ opacity: 0, x: 20 }}
            animate={{ opacity: 1, x: 0 }}
            transition={{ duration: 0.45 }}
          >
            <div className="flex flex-col lg:flex-row lg:gap-10 xl:gap-14 lg:items-start">
              {/* Title, price, actions */}
              <div className="flex-1 min-w-0">
                {/* Collection label */}
                {product.collection && (
                  <p className="text-[10px] uppercase tracking-[0.3em] text-brand mb-2">
                    {product.collection}
                  </p>
                )}

                {/* Product name */}
                <h1
                  className="font-display text-2xl sm:text-3xl lg:text-[42px] font-normal text-ink leading-tight mb-1"
                >
                  {product.name}
                </h1>

                {/* Brand */}
                {product.brand && (
                  <p className="text-[11px] uppercase tracking-[0.2em] text-muted mb-1">
                    {product.brand}
                  </p>
                )}

                {/* SKU / Product Code */}
                <div className="flex flex-wrap items-center gap-3 mb-5">
                  <span className="text-[10px] uppercase tracking-[0.2em] text-muted">
                    Product Code
                  </span>
                  <span className="text-[10px] uppercase tracking-[0.2em] text-muted font-medium">
                    {product.sku}
                  </span>
                  {isAdmin && product.sku && (
                    <button
                      type="button"
                      onClick={() => setEditOpen(true)}
                      className="ml-auto inline-flex items-center gap-1.5 rounded border border-line bg-canvas px-3 py-1.5 text-[10px] uppercase tracking-[0.18em] text-ink hover:bg-surface transition"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                      Edit product
                    </button>
                  )}
                </div>

                <div className={`${rule} mb-5`} aria-hidden="true" />

                <div className="mb-5">
                  <PriceDisplay
                    price={product.effectivePrice ?? product.price}
                    listPrice={product.listPrice ?? product.price}
                    effectivePrice={product.effectivePrice ?? product.price}
                    hasDiscount={product.hasDiscount}
                    size="lg"
                  />
                </div>

                <div className={`${rule} mb-5`} aria-hidden="true" />

                {/* Attribute badges */}
                {(mountingType || productType || product.finish) && (
                  <div className="flex gap-2 mb-5 flex-wrap">
                    {productType && (
                      <Badge variant="outline" className="text-[10px] uppercase tracking-[0.18em] border-brand text-brand rounded-none px-3 py-1.5 font-normal">
                        {productType}
                      </Badge>
                    )}
                    {mountingType && (
                      <Badge variant="outline" className="text-[10px] uppercase tracking-[0.18em] border-line text-muted rounded-none px-3 py-1.5 font-normal">
                        {mountingType}
                      </Badge>
                    )}
                    {product.finish && (
                      <Badge variant="outline" className="text-[10px] uppercase tracking-[0.18em] border-line text-muted rounded-none px-3 py-1.5 font-normal">
                        {product.finish}
                      </Badge>
                    )}
                  </div>
                )}

                {/* Description */}
                {product.description && (
                  <p className="text-[13px] text-muted leading-relaxed mb-7 max-w-md">
                    {product.description}
                  </p>
                )}

                {/* Cart */}
                {showCart && (
                  inCartQty > 0 ? (
                    <div className="mb-5 border border-line bg-canvas p-4">
                      <p className="text-[10px] uppercase tracking-[0.22em] text-brand mb-3">
                        In your cart
                      </p>
                      <div className="flex items-center justify-center gap-4">
                        <button
                          type="button"
                          aria-label="Decrease quantity"
                          onClick={() => updateQty(cartSku, inCartQty - 1)}
                          className="w-10 h-10 border border-line flex items-center justify-center text-ink hover:bg-surface transition"
                        >
                          <Minus className="w-4 h-4" />
                        </button>
                        <span className="text-lg font-semibold text-ink min-w-[5rem] text-center">
                          {inCartQty}
                        </span>
                        <button
                          type="button"
                          aria-label="Increase quantity"
                          onClick={() => updateQty(cartSku, inCartQty + 1)}
                          className="w-10 h-10 border border-line flex items-center justify-center text-ink hover:bg-surface transition"
                        >
                          <Plus className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  ) : (
                    <Button
                      disabled={!cartSku}
                      onClick={() => addItem(cartProduct)}
                      className="w-full bg-ink text-white text-[11px] uppercase tracking-[0.28em] py-4 h-auto rounded-none hover:bg-ink/90 disabled:bg-gray-200 disabled:text-muted disabled:cursor-not-allowed mb-5"
                    >
                      Add to Cart
                    </Button>
                  )
                )}

                {/* Meta strip: warranty / weight / stock */}
                {(product.warranty_years > 0 || product.weight_kg > 0 || product.stock !== undefined) && (
                  <>
                    <div className={`${rule} mb-4`} aria-hidden="true" />
                    <div className="flex flex-wrap gap-6 sm:gap-10">
                      {product.warranty_years > 0 && (
                        <div>
                          <p className="text-[9px] uppercase tracking-[0.22em] text-brand mb-1">Warranty</p>
                          <p className="text-[12px] text-gray-700">
                            {product.warranty_years} {product.warranty_years === 1 ? "year" : "years"}
                          </p>
                        </div>
                      )}
                      {product.weight_kg > 0 && (
                        <div>
                          <p className="text-[9px] uppercase tracking-[0.22em] text-brand mb-1">Weight</p>
                          <p className="text-[12px] text-gray-700">{product.weight_kg} kg</p>
                        </div>
                      )}
                      {product.stock !== undefined && (
                        <div>
                          <p className="text-[9px] uppercase tracking-[0.22em] text-brand mb-1">Availability</p>
                          <p className={`text-[12px] ${product.stock > 0 ? "text-green-600" : "text-red-400"}`}>
                            {product.stock > 0 ? `${product.stock} in stock` : "Out of stock"}
                          </p>
                        </div>
                      )}
                    </div>
                  </>
                )}
              </div>

              {/* Product features — beside title/price on desktop */}
              {allFeatures.length > 0 && (
                <div className="w-full lg:w-[min(100%,300px)] lg:shrink-0 lg:border-l-2 lg:border-ink lg:pl-8 xl:pl-10 mt-8 lg:mt-2 pt-8 lg:pt-0 border-t-2 lg:border-t-0 border-ink">
                  <h2
                    className="font-display text-lg sm:text-xl font-normal text-ink mb-4"
                  >
                    Product Features
                  </h2>

                  <div className="border-y-2 border-ink divide-y-2 divide-black">
                    {allFeatures.map((row, i) => (
                      <div key={i} className="grid grid-cols-2 gap-3 py-3">
                        <span className="text-[9px] uppercase tracking-[0.16em] text-neutral-700">
                          {row.label}
                        </span>
                        <span className="text-[11px] text-ink font-medium">
                          {row.value}
                        </span>
                      </div>
                    ))}
                  </div>

                  {product.box_contents && (
                    <div className="mt-6 pt-6 border-t-2 border-ink">
                      <p className="text-[10px] uppercase tracking-[0.25em] text-brand mb-2">In The Box</p>
                      <p className="text-[12px] text-muted leading-relaxed">{product.box_contents}</p>
                    </div>
                  )}
                </div>
              )}
            </div>
          </motion.div>
        </div>
      </section>

      {/* ── Back button ─────────────────────────────────────────────────── */}
      <div className="px-4 sm:px-6 lg:px-12 pt-6 sm:pt-8">
        <div className={`${rule} mb-6 sm:mb-8`} aria-hidden="true" />
        <button
          onClick={() => navigate(-1)}
          className="flex items-center gap-2 text-[10px] uppercase tracking-[0.25em] text-muted hover:text-ink transition pb-6 sm:pb-8"
        >
          <ChevronLeft className="w-3.5 h-3.5" />
          Back to {category}
        </button>
      </div>

      {isAdmin && product.sku && (
        <AdminProductEditDrawer
          sku={product.sku}
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSaved={() => {
            setEditOpen(false);
            reloadProduct();
          }}
        />
      )}

      <Footer withTopRule />
    </div>
  );
}
