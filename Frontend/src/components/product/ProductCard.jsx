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
 * Fix (back-navigation blank screen):
 *   Removed the `layout` prop from the root <motion.div>. The `layout` prop
 *   caused framer-motion to hold cards at opacity:0 after browser back because
 *   its layout-measurement state from the previous render (navigating away to
 *   the detail page) was never cleaned up — there was no <AnimatePresence>
 *   wrapper to signal exits. The grid is a fixed 4-column CSS grid so cards
 *   never change position; `layout` provided no visual benefit and was the
 *   sole cause of the blank listing after history.back().
 *
 * Fix (image sharpness):
 *   The full-card gradient overlay (inset-0) was sitting over the entire image
 *   making the product look soft/washed out. Replaced with a bottom-only
 *   gradient (bottom 40%) so the product itself is fully clear, and only the
 *   text area at the bottom has a dark scrim for legibility.
 *   Also added p-5 padding to the image so the product has breathing room
 *   inside the square card without being clipped.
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
    e.stopPropagation();
    if (import.meta.env.DEV) {
      console.log(`[ProductCard] add to cart — name="${name}" id="${_id}"`);
    }
    onAddToCart?.({ _id, name, brand, price, image });
  };

  return (
    <motion.div
      // NOTE: `layout` prop intentionally omitted — see fix note in file header.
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
      <div className="relative overflow-hidden bg-white aspect-square">

        {/* Product image — padded so product has breathing room, zooms on hover */}
        <img
          src={image || "https://images.unsplash.com/photo-1585704032915-c3400ca199e7?q=80&w=800&auto=format&fit=crop"}
          alt={name}
          className="w-full h-full object-contain transition-transform duration-700 group-hover:scale-105 p-5"
        />

        {/* Bottom-only gradient — only covers text area, product stays sharp */}
        <div className="absolute inset-x-0 bottom-0 h-2/5 bg-gradient-to-t from-black/75 to-transparent" />

        {tag && (
          <Badge
            className="absolute top-2 left-2 bg-black text-white text-[9px] uppercase tracking-[0.22em] rounded-none px-2 py-0.5 border-0 hover:bg-black"
          >
            {tag}
          </Badge>
        )}

        <Button
          variant="ghost"
          size="icon"
          onClick={(e) => e.stopPropagation()}
          className="absolute top-2 right-2 w-7 h-7 rounded-full bg-white/80 backdrop-blur-sm opacity-0 group-hover:opacity-100 hover:bg-white transition-opacity duration-200 p-0"
        >
          <Heart className="w-3 h-3 text-gray-600" />
        </Button>

        {/* ── Add to Cart — disabled until cart is implemented ────────── */}
        <motion.button
          initial={{ y: "100%" }}
          animate={{ y: hovered ? "0%" : "100%" }}
          transition={{ duration: 0.22, ease: "easeOut" }}
          disabled
          className="absolute bottom-0 left-0 right-0 bg-white text-gray-500 text-[9px] uppercase tracking-[0.25em] py-2.5 cursor-not-allowed"
        >
          Coming Soon
        </motion.button>

        {/* ── Name + Price overlay ─────────────────────────────────────── */}
        <div className="absolute bottom-0 left-0 right-0 px-3 pb-9 pt-4">
          <div className="flex items-end justify-between">
            <h3
              className="text-[15px] font-normal text-white leading-tight max-w-[70%]"
              style={{ fontFamily: "'Playfair Display', serif" }}
            >
              {name}
            </h3>
            <span className="text-[12px] text-amber-700 font-normal shrink-0 ml-2 mb-0.5">
              ₹{price?.toLocaleString("en-IN")}
            </span>
          </div>
        </div>
      </div>

      {/* ── Below-image metadata ─────────────────────────────────────────── */}
      <div className="pt-2 pb-3">
        <p className="text-[9px] uppercase tracking-[0.2em] text-amber-800">
          {brand}{subtitle ? ` · ${subtitle}` : ""}
        </p>
      </div>
    </motion.div>
  );
}

export default ProductCard;