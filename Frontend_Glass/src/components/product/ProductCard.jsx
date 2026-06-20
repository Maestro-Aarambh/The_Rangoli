import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import ResponsiveImage from "../ResponsiveImage";
import { prefetchProduct } from "@/api/products";

function ProductCard({ _id, name, brand, price, image, tag, subtitle, detailPath, onAddToCart, priority = false }) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(false);

  const apiCategory = detailPath?.replace(/^\//, "") || "";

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

  const priceLabel = price != null ? `₹${price.toLocaleString("en-IN")}` : "";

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
      {/* Image — shorter on mobile (2-col grid), square on desktop */}
      <div className="relative overflow-hidden bg-gray-50 aspect-[4/5] sm:aspect-[5/6] lg:aspect-square border border-line/60 elevation-card theme-product-tile group-focus-within:ring-2 group-focus-within:ring-brand/35 transition-shadow duration-200">
        <ResponsiveImage
          src={imgSrc}
          alt={name}
          preset="card"
          priority={priority}
          className="w-full h-full object-contain p-2 sm:p-3 lg:p-5 transition-transform duration-500 group-hover:scale-105"
        />

        {/* Desktop overlay gradient + title */}
        <div className="hidden lg:block absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent pointer-events-none" />

        {tag && (
          <Badge className="absolute top-1.5 left-1.5 lg:top-2 lg:left-2 bg-ink text-white text-[8px] lg:text-[9px] uppercase tracking-[0.18em] rounded-none px-1.5 py-0.5 border-0 hover:bg-ink">
            {tag}
          </Badge>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => e.stopPropagation()}
          className="hidden lg:flex absolute top-2 right-2 w-7 h-7 rounded-full bg-white/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 hover:bg-white transition-opacity duration-200 p-0"
        >
          <Heart className="w-3 h-3 text-muted" />
        </Button>

        <motion.button
          initial={{ y: "100%" }}
          animate={{ y: hovered ? "0%" : "100%" }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          disabled
          title="Add to cart — coming soon"
          className="hidden lg:block absolute bottom-0 left-0 right-0 bg-white/95 backdrop-blur-sm text-inactive text-caption py-2.5 cursor-not-allowed"
        >
          Coming Soon
        </motion.button>

        <div className="hidden lg:flex absolute bottom-0 left-0 right-0 px-3 pb-9 pt-4 pointer-events-none flex-col">
          <div className="flex items-end justify-between gap-2">
            <h3 className="font-display text-[15px] font-normal text-white leading-tight line-clamp-2 max-w-[70%]">
              {name}
            </h3>
            <span className="text-[12px] font-semibold text-white shrink-0 mb-0.5 drop-shadow-sm">
              {priceLabel}
            </span>
          </div>
          <span className="contextual-reveal text-[9px] uppercase tracking-[0.2em] text-white/85 mt-2">
            View detail
          </span>
        </div>
      </div>

      {/* Mobile / tablet — compact text under image (no overlay) */}
      <div className="pt-1.5 pb-1 lg:hidden min-w-0">
        <h3
          className="font-display text-[11px] sm:text-[12px] font-normal text-ink leading-snug line-clamp-2"
        >
          {name}
        </h3>
        <div className="flex items-baseline justify-between gap-1 mt-0.5">
          <p className="text-[9px] uppercase tracking-[0.12em] text-brand truncate min-w-0 flex-1">
            {brand}
            {subtitle ? ` · ${subtitle}` : ""}
          </p>
          <span className="text-price text-[11px] sm:text-[0.8125rem] shrink-0">
            {priceLabel}
          </span>
        </div>
      </div>

      {/* Desktop — brand line below card */}
      <div className="hidden lg:block pt-2 pb-1">
        <p className="text-[9px] uppercase tracking-[0.2em] text-brand truncate">
          {brand}
          {subtitle ? ` · ${subtitle}` : ""}
        </p>
      </div>
    </motion.div>
  );
}

export default ProductCard;
