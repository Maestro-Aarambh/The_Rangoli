import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";
import { Minus, Plus } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import ResponsiveImage from "../ResponsiveImage";
import PriceDisplay from "./PriceDisplay";
import { prefetchProduct } from "@/api/products";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";

function ProductCard({
  _id,
  name,
  brand,
  price,
  listPrice,
  effectivePrice,
  hasDiscount,
  image,
  sku,
  tag,
  subtitle,
  detailPath,
  priority = false,
}) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(false);
  const { isAdmin, canAssistCustomers } = useAuth();
  const { getQty, addItem, updateQty } = useCart();
  const showCart = !isAdmin || canAssistCustomers;

  const apiCategory = detailPath?.replace(/^\//, "") || "";
  const cartSku = sku ? String(sku).toUpperCase() : "";
  const inCartQty = getQty(cartSku);

  const handleClick = () => {
    navigate(`${detailPath}/${_id}`);
  };

  const handleMouseEnter = () => {
    setHovered(true);
    prefetchProduct(apiCategory, _id);
  };

  const imgSrc =
    image ||
    "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800&auto=format&fit=crop";

  const salePrice = effectivePrice ?? price;

  const productPayload = {
    _id,
    sku: cartSku,
    name,
    brand,
    price: salePrice,
    listPrice: listPrice ?? price,
    effectivePrice: salePrice,
    hasDiscount,
    image: imgSrc,
    category: apiCategory,
  };

  const showCartBar = hovered || inCartQty > 0;

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="group cursor-pointer flex flex-col focus-within:outline-none"
      tabIndex={0}
      onKeyDown={(e) => { if (e.key === "Enter") handleClick(); }}
      onMouseEnter={handleMouseEnter}
      onMouseLeave={() => setHovered(false)}
      onTouchStart={() => prefetchProduct(apiCategory, _id)}
      onClick={handleClick}
    >
      <div className="relative overflow-hidden bg-gray-50 aspect-[4/5] sm:aspect-[5/6] lg:aspect-square border border-line/60 elevation-card theme-product-tile group-focus-within:ring-2 group-focus-within:ring-brand/35 transition-shadow duration-200">
        <ResponsiveImage
          src={imgSrc}
          alt={name}
          preset="card"
          priority={priority}
          className="w-full h-full object-contain p-2 sm:p-3 lg:p-5 transition-transform duration-500 group-hover:scale-105"
        />

        <div className="hidden lg:block absolute inset-x-0 bottom-0 h-[58%] bg-gradient-to-t from-black/95 via-black/60 to-transparent pointer-events-none" />

        {tag && (
          <Badge className="absolute top-1.5 left-1.5 lg:top-2 lg:left-2 bg-ink text-white text-[8px] lg:text-[9px] uppercase tracking-[0.18em] rounded-none px-1.5 py-0.5 border-0 hover:bg-ink">
            {tag}
          </Badge>
        )}

        {showCart && inCartQty > 0 && (
          <Badge className="absolute top-1.5 right-1.5 lg:top-2 lg:right-2 bg-brand text-white text-[9px] uppercase tracking-wide rounded-none px-2 py-0.5 border-0">
            {inCartQty}
          </Badge>
        )}

        {showCart && cartSku && (
          <motion.div
            initial={false}
            animate={{ y: showCartBar ? "0%" : "100%" }}
            transition={{ duration: 0.22, ease: "easeOut" }}
            className="hidden lg:flex absolute bottom-0 left-0 right-0 bg-gradient-to-t from-black/90 via-black/75 to-transparent items-center justify-center gap-3 py-2.5"
            onClick={(e) => e.stopPropagation()}
          >
            {inCartQty > 0 ? (
              <>
                <button
                  type="button"
                  aria-label="Decrease quantity"
                  onClick={() => updateQty(cartSku, inCartQty - 1)}
                  className="w-7 h-7 border border-white/35 flex items-center justify-center text-white hover:bg-white/10 transition"
                >
                  <Minus className="w-3.5 h-3.5" />
                </button>
                <span className="text-caption font-medium text-white min-w-[4.5rem] text-center">
                  {inCartQty}
                </span>
                <button
                  type="button"
                  aria-label="Increase quantity"
                  onClick={() => updateQty(cartSku, inCartQty + 1)}
                  className="w-7 h-7 border border-white/35 flex items-center justify-center text-white hover:bg-white/10 transition"
                >
                  <Plus className="w-3.5 h-3.5" />
                </button>
              </>
            ) : (
              <button
                type="button"
                onClick={() => addItem(productPayload)}
                className="w-full text-[10px] uppercase tracking-[0.15em] text-white/90 hover:text-white transition"
              >
                Add to cart
              </button>
            )}
          </motion.div>
        )}

        <div className="hidden lg:flex absolute bottom-0 left-0 right-0 px-3 pb-9 pt-4 pointer-events-none flex-col">
          <div className="flex items-end justify-between gap-2">
            <h3 className="font-display text-[15px] font-medium text-white leading-tight line-clamp-2 max-w-[70%] drop-shadow-[0_1px_3px_rgba(0,0,0,0.85)]">
              {name}
            </h3>
            <PriceDisplay
              price={salePrice}
              listPrice={listPrice ?? price}
              effectivePrice={salePrice}
              hasDiscount={hasDiscount}
              size="sm"
              className="text-white shrink-0 mb-0.5 drop-shadow-sm [&_span]:text-white [&_.line-through]:text-white/60"
            />
          </div>
          <span className="contextual-reveal text-[9px] uppercase tracking-[0.2em] text-white/85 mt-2">
            View detail
          </span>
        </div>
      </div>

      <div className="pt-1.5 pb-1 lg:hidden min-w-0">
        <h3 className="font-display text-[11px] sm:text-[12px] font-medium text-ink leading-snug line-clamp-2">
          {name}
        </h3>
        <div className="flex items-baseline justify-between gap-1 mt-0.5">
          <p className="text-[9px] uppercase tracking-[0.12em] text-ink/80 font-semibold truncate min-w-0 flex-1">
            {brand}
            {subtitle ? ` · ${subtitle}` : ""}
          </p>
          <PriceDisplay
            price={salePrice}
            listPrice={listPrice ?? price}
            effectivePrice={salePrice}
            hasDiscount={hasDiscount}
            size="sm"
            className="shrink-0"
          />
        </div>
        {showCart && cartSku && inCartQty > 0 && (
          <div
            className="flex items-center gap-2 mt-2"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label="Decrease quantity"
              onClick={() => updateQty(cartSku, inCartQty - 1)}
              className="w-6 h-6 border border-line flex items-center justify-center text-ink"
            >
              <Minus className="w-3 h-3" />
            </button>
            <span className="text-[11px] text-ink font-medium">{inCartQty}</span>
            <button
              type="button"
              aria-label="Increase quantity"
              onClick={() => updateQty(cartSku, inCartQty + 1)}
              className="w-6 h-6 border border-line flex items-center justify-center text-ink"
            >
              <Plus className="w-3 h-3" />
            </button>
          </div>
        )}
        {showCart && cartSku && inCartQty === 0 && (
          <button
            type="button"
            className="mt-2 text-[10px] uppercase tracking-[0.15em] text-brand border border-line px-2 py-1"
            onClick={(e) => {
              e.stopPropagation();
              addItem(productPayload);
            }}
          >
            Add to cart
          </button>
        )}
      </div>

      <div className="hidden lg:block pt-2 pb-1">
        <p className="text-[9px] uppercase tracking-[0.2em] text-ink/80 font-semibold truncate">
          {brand}
          {subtitle ? ` · ${subtitle}` : ""}
        </p>
      </div>
    </motion.div>
  );
}

export default ProductCard;
