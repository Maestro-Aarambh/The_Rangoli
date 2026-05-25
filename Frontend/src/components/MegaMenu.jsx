/**
 * src/components/MegaMenu.jsx  — Products mega-menu dropdown
 *
 * Shown when hovering the "Products" nav link in Navbar.jsx.
 * Absolutely positioned below the navbar, centred on the Products link.
 *
 * ── shadcn/ui components used ───────────────────────────────────────────────
 *   <Separator>
 *     → Vertical divider between the Categories and Featured columns.
 *       Adds proper ARIA role="separator" and uses --border CSS token.
 *
 * Visibility:
 *   Controlled by the `open` prop from Navbar (toggled on mouse enter/leave).
 *   CSS opacity + visibility + translateY transition provides a smooth
 *   fade-and-slide animation without any JS animation library.
 *
 * Data:
 *   categories and featured are static arrays defined in this file.
 *   If these become dynamic (CMS-driven), move them to a config file or
 *   fetch from an API and pass as props.
 *
 * Debug:
 *   open prop changes are logged by Navbar; nothing logged here to avoid
 *   duplicate noise on every hover.
 */

import { Link }      from "react-router-dom";
import { Separator } from "@/components/ui/separator";

// ── Static navigation data ────────────────────────────────────────────────
const categories = [
  { label: "Basins",      to: "/basins"      },
  { label: "Faucets",     to: "/faucets"     },
  { label: "Showers",     to: "/showers"     },
  { label: "Showroom WC", to: "/showroom-wc" },
];

const featured = [
  "New Arrivals",
  "Best Sellers",
  "Architectural Series",
];

/** Shared class for links inside the mega menu */
const menuLinkClass = [
  "text-[11px] uppercase tracking-[0.15em] text-gray-600",
  "no-underline hover:text-black transition",
].join(" ");

function MegaMenu({ open }) {
  return (
    <div
      className={[
        // Positioning
        "absolute top-18 left-1/2 -translate-x-1/2",
        // Layout
        "w-105 bg-white border border-gray-100 shadow-lg px-8 py-8",
        "flex gap-0 items-start",
        // Visibility animation (CSS only — no JS needed for this)
        "transition-all duration-300",
        open ? "opacity-100 visible translate-y-0" : "opacity-0 invisible translate-y-2",
      ].join(" ")}
      // Prevent hover leaving the menu when mouse is over it
      role="menu"
      aria-hidden={!open}
    >
      {/* ── Categories column ──────────────────────────────────────────── */}
      <div className="flex-1">
        <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-4">
          Categories
        </p>
        <ul className="flex flex-col gap-3 list-none p-0 m-0">
          {categories.map(item => (
            <li key={item.label} role="none">
              <Link to={item.to} className={menuLinkClass} role="menuitem">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* ── shadcn Separator (vertical divider between columns) ───────────
          orientation="vertical" → h-full w-[1px].
          mx-4 adds breathing room on both sides of the line. */}
      <Separator orientation="vertical" className="self-stretch mx-4" />

      {/* ── Featured column ────────────────────────────────────────────── */}
      <div className="flex-1">
        <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-4">
          Featured
        </p>
        <ul className="flex flex-col gap-3 list-none p-0 m-0">
          {featured.map(item => (
            <li key={item} role="none">
              <Link
                to={`/products/${item.toLowerCase().replace(" ", "-")}`}
                className={menuLinkClass}
                role="menuitem"
              >
                {item}
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

export default MegaMenu;
