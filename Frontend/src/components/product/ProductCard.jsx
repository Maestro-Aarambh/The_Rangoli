/**
 * src/components/product/ProductCard.jsx  — Individual product tile
 *
 * Generic card component, reused across Faucets, Basins, Showers, and
 * any future category page.
 *
 * ── shadcn/ui components used ──────────────────────────────────────────────
 *   <Badge>
 *     → Replaces the hand-rolled tag <div> (top-left "NEW" / "LIMITED" label).
 *       Now uses the design-system Badge for consistency.
 *       variant="secondary" keeps the dark fill while matching the token system.
 *
 *   <Button> (variant="ghost", size="icon")
 *     → Replaces the raw <button> for the wishlist heart icon.
 *       Provides proper focus ring, hover state, and accessible sizing.
 *
 * Props:
 *   _id          string   — MongoDB document ID; used to build the detail URL
 *   name         string   — product display name
 *   brand        string   — brand name (shown below the card)
 *   price        number   — price in INR (formatted with en-IN locale)
 *   image        string   — URL of the primary product image
 *   tag          string?  — "NEW" | "LIMITED" | "BEST SELLER" | null
 *   subtitle     string?  — secondary brand info (finish, mountingType, etc.)
 *   detailPath   string   — route base e.g. "/faucets" → navigates to "/faucets/:id"
 *   onAddToCart  fn?      — called with { _id, name, brand, price, image } on cart click
 *
 * Interaction:
 *   - Click anywhere → navigate to detail page
 *   - Hover → image zooms + cart button slides up from bottom
 *   - Wishlist click → stops propagation (no navigation)
 *   - Cart click → stops propagation + calls onAddToCart → shadcn toast fires
 *
 * Debug:
 *   - handleClick logs navigation target in DEV mode
 *   - handleCart logs product name + id in DEV mode
 */

import { useNavigate } from "react-router-dom";
import { useState } from "react";
import { motion } from "framer-motion";
import { Heart } from "lucide-react";

// shadcn/ui
import { Badge }  from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

function ProductCard({ _id, name, brand, price, image, tag, subtitle, detailPath, onAddToCart }) {
  const navigate = useNavigate();
  const [hovered, setHovered] = useState(false);

  /** Navigate to detail page when card is clicked */
  const handleClick = () => {
    if (import.meta.env.DEV) {
      console.log(`[ProductCard] navigating to ${detailPath}/${_id}`);
    }
    navigate(`${detailPath}/${_id}`);
  };

  /**
   * Trigger add-to-cart without navigating.
   * Calls onAddToCart → ProductGrid.handleAddToCart → shadcn toast.
   */
  const handleCart = (e) => {
    e.stopPropagation(); // prevent card click / navigation
    if (import.meta.env.DEV) {
      console.log(`[ProductCard] add to cart — name="${name}" id="${_id}"`);
    }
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
      {/* ── Image container ─────────────────────────────────────────────── */}
      <div className="relative overflow-hidden bg-gray-50 aspect-3/4">

        {/* Product image — zooms on hover */}
        <img
          src={image || "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800&auto=format&fit=crop"}
          alt={name}
          className="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105"
        />

        {/* Bottom gradient — ensures text legibility over image */}
        <div className="absolute inset-0 bg-linear-to-t from-black/65 via-black/5 to-transparent" />

        {/* ── shadcn Badge (replaces raw <div> tag) ─────────────────────
            Previously: <div className="absolute top-3 left-3 bg-black text-white...">
            Now: <Badge> with custom className to keep the same visual.
            variant="secondary" → uses --secondary token (overridden to black). */}
        {tag && (
          <Badge
            className="absolute top-3 left-3 bg-black text-white text-[9px] uppercase tracking-[0.22em] rounded-none px-2.5 py-1 border-0 hover:bg-black"
          >
            {tag}
          </Badge>
        )}

        {/* ── shadcn Button (ghost + icon) — wishlist heart ─────────────
            Previously: raw <button className="absolute top-3 right-3...">
            Now: <Button variant="ghost" size="icon"> with Lucide Heart icon.
            Benefits: proper focus ring, accessible button role, consistent hover. */}
        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => e.stopPropagation()} // prevent card navigation
          className="absolute top-3 right-3 w-8 h-8 rounded-full bg-white/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 hover:bg-white transition-opacity duration-200 p-0"
        >
          <Heart className="w-3.5 h-3.5 text-gray-600" />
        </Button>

        {/* ── Add to Cart — slides up on hover ─────────────────────────── */}
        <motion.button
          initial={{ y: "100%" }}
          animate={{ y: hovered ? "0%" : "100%" }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          onClick={handleCart}
          className="absolute bottom-0 left-0 right-0 bg-white text-black text-[10px] uppercase tracking-[0.25em] py-3.5 hover:bg-gray-100 transition-colors"
        >
          Add to Cart
        </motion.button>

        {/* ── Name + Price overlay — above the cart button ─────────────── */}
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

      {/* ── Below-image metadata ─────────────────────────────────────────── */}
      <div className="pt-3 pb-5">
        <p className="text-[10px] uppercase tracking-[0.2em] text-amber-600">
          {brand}{subtitle ? ` · ${subtitle}` : ""}
        </p>
      </div>
    </motion.div>
  );
}

export default ProductCard;
