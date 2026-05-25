import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";

/**
 * ProductCard — generic, works for Faucets, Basins, Showers, any category.
 *
 * Props:
 *   _id          string   — MongoDB _id, used for navigation
 *   name         string   — product name
 *   brand        string   — brand name
 *   price        number   — price in INR
 *   image        string   — URL of first image
 *   tag          string?  — "NEW" | "LIMITED" | "BEST SELLER" | null
 *   subtitle     string?  — shown below brand (e.g. finish, mountingType)
 *   detailPath   string   — base path e.g. "/faucets" → navigates to "/faucets/:id"
 *   onAddToCart  fn?      — called with full product object on cart click
 */
function ProductCard({ _id, name, brand, price, image, tag, subtitle, detailPath, onAddToCart }) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(false);

  const handleClick = () => navigate(`${detailPath}/${_id}`);

  const handleCart = (e) => {
    e.stopPropagation(); // don't navigate when clicking Add to Cart
    onAddToCart?.({ _id, name, brand, price, image });
  };

  return (
    <motion.div
      layout
      initial={{ opacity: 0, y: 16 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
      transition={{ duration: 0.3 }}
      className="group cursor-pointer"
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      onClick={handleClick}
    >
      {/* ── Image container ── */}
      <div className="relative overflow-hidden bg-gray-50 aspect-3/4">

        {/* Product image */}
        <img
          src={image || "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800&auto=format&fit=crop"}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {/* Dark gradient — bottom only, for text legibility */}
        <div className="absolute inset-0 bg-linear-to-t from-black/65 via-black/5 to-transparent" />

        {/* Tag — top left */}
        {tag && (
          <div className="absolute top-3 left-3 bg-black text-white text-[9px] uppercase tracking-[0.22em] px-2.5 py-1">
            {tag}
          </div>
        )}

        {/* Wishlist — top right */}
        <button
          onClick={(e) => e.stopPropagation()}
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/80 backdrop-blur-sm flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-200 hover:bg-white"
        >
          <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" fill="none" viewBox="0 0 24 24" stroke="#333" strokeWidth="1.8">
            <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
          </svg>
        </button>

        {/* Add to Cart — slides up on hover */}
        <motion.button
          initial={{ y: "100%" }}
          animate={{ y: hovered ? "0%" : "100%" }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          onClick={handleCart}
          className="absolute bottom-0 left-0 right-0 bg-white text-black text-[10px] uppercase tracking-[0.25em] py-3.5 hover:bg-gray-100 transition-colors"
        >
          Add to Cart
        </motion.button>

        {/* Name + Price overlay — sits above cart button */}
        <div className="absolute bottom-0 left-0 right-0 px-4 pb-12 pt-6">
          <div className="flex items-end justify-between">
            <h3
              className="text-[20px] font-normal text-white leading-tight max-w-[70%]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {name}
            </h3>
            <span className="text-[14px] text-amber-400 font-normal shrink-0 ml-2 mb-0.5">
              ₹{price?.toLocaleString("en-IN")}
            </span>
          </div>
        </div>
      </div>

      {/* ── Below image ── */}
      <div className="pt-3 pb-5">
        <p className="text-[10px] uppercase tracking-[0.2em] text-amber-600">
          {brand}{subtitle ? ` · ${subtitle}` : ""}
        </p>
      </div>
    </motion.div>
  );
}

export default ProductCard;
