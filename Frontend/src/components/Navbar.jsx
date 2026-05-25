/**
 * src/components/Navbar.jsx  — Fixed top navigation bar
 *
 * Renders the persistent header present on all pages.
 * Fixed position (z-50) so it stays above page content during scroll.
 *
 * ── shadcn/ui components used ───────────────────────────────────────────────
 *   <Button> (variant="ghost", size="icon")
 *     → Replaces the three raw <button> elements for Search, Cart, and User.
 *       Benefits: consistent focus ring, accessible role, hover state from
 *       design system tokens, and easier to extend (e.g. add onClick, tooltip).
 *
 *   <Separator> (orientation="vertical")
 *     → Optional visual divider between icon buttons if needed in future.
 *       Not yet rendered but imported for convenience.
 *
 * Structure:
 *   [Logo]  ···  [Nav Links: Products | About | Contact]  ···  [Icons: 🔍 🛒 👤]
 *
 * MegaMenu:
 *   Shown on hover of the "Products" nav item.
 *   Controlled by productsOpen state, toggled via onMouseEnter / onMouseLeave
 *   on the parent <li>. The MegaMenu itself is absolutely positioned below the nav.
 *
 * Debug:
 *   productsOpen state changes logged in DEV mode to trace hover behaviour.
 */

import { useState } from "react";
import { Link }     from "react-router-dom";
import { Search, ShoppingCart, User } from "lucide-react";

// shadcn/ui
import { Button } from "@/components/ui/button";

// Local
import MegaMenu from "./MegaMenu";

/** Shared class for all nav text links — underline-on-hover effect */
const linkClass = [
  "text-[11px] uppercase tracking-[0.18em] text-gray-800 no-underline",
  "border-b-2 border-transparent pb-0.5",
  "hover:border-gray-800 transition-all duration-200",
].join(" ");

function Navbar() {
  // Controls MegaMenu visibility (opened on Products hover)
  const [productsOpen, setProductsOpen] = useState(false);

  const handleProductsEnter = () => {
    if (import.meta.env.DEV) console.log("[Navbar] Products mega menu open");
    setProductsOpen(true);
  };
  const handleProductsLeave = () => {
    if (import.meta.env.DEV) console.log("[Navbar] Products mega menu closed");
    setProductsOpen(false);
  };

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 h-18 flex items-center justify-between px-12">

      {/* ── Logo ──────────────────────────────────────────────────────────── */}
      <Link
        to="/"
        className="text-[17px] font-bold tracking-widest uppercase text-black no-underline"
      >
        The Rangoli
      </Link>

      {/* ── Nav links ─────────────────────────────────────────────────────── */}
      <ul className="flex items-center gap-9 list-none m-0 p-0 h-full">

        {/* Products — triggers MegaMenu on hover */}
        <li
          className="relative h-full flex items-center"
          onMouseEnter={handleProductsEnter}
          onMouseLeave={handleProductsLeave}
        >
          <Link to="/products" className={linkClass}>Products</Link>
          {/* MegaMenu is absolutely positioned; opacity/visibility toggled by open prop */}
          <MegaMenu open={productsOpen} />
        </li>

        <li className="h-full flex items-center">
          <Link to="/about"   className={linkClass}>About Us</Link>
        </li>
        <li className="h-full flex items-center">
          <Link to="/contact" className={linkClass}>Contact Us</Link>
        </li>
      </ul>

      {/* ── Icon buttons ──────────────────────────────────────────────────── */}
      {/* ── shadcn Button (ghost + icon) replaces raw <button> elements ─────
          variant="ghost"  → no background, subtle hover
          size="icon"      → square 36px with centred icon
          Lucide icons replace inline SVG strings — easier to update sizes. */}
      <div className="flex items-center gap-2 text-gray-800">

        {/* Search */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Search"
          onClick={() => console.log("[Navbar] search clicked")}
        >
          <Search className="w-5 h-5" strokeWidth={1.8} />
        </Button>

        {/* Cart */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Cart"
          onClick={() => console.log("[Navbar] cart clicked")}
        >
          <ShoppingCart className="w-5 h-5" strokeWidth={1.8} />
        </Button>

        {/* User / account */}
        <Button
          variant="ghost"
          size="icon"
          aria-label="Account"
          onClick={() => console.log("[Navbar] account clicked")}
        >
          <User className="w-5 h-5" strokeWidth={1.8} />
        </Button>
      </div>

    </nav>
  );
}

export default Navbar;
