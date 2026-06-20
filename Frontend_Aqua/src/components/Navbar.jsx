import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { Search, Menu } from "lucide-react";
import { Button } from "@/components/ui/button";
import MegaMenu from "./MegaMenu";
import MobileDrawer from "./MobileDrawer";
import SearchBar from "./SearchBar";
import NavOverflowMenu from "./NavOverflowMenu";
import { navCategories } from "@/config/navLinks";

function navLinkClass(active) {
  return ["nav-ghost-link", active ? "nav-ghost-link--active" : ""].filter(Boolean).join(" ");
}

const mobileLinkClass =
  "nav-ghost-link w-full justify-start py-3 px-3 text-[12px] tracking-[0.15em]";

function Navbar() {
  const { pathname } = useLocation();
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);

  const closeMobile = () => setMobileOpen(false);
  const isProductsActive = navCategories.some((c) => pathname.startsWith(c.to));

  return (
    <>
      <nav
        className="mobile-top-minimal fixed top-0 left-0 right-0 z-50 bg-canvas/90 backdrop-blur-md border-b border-line h-18 flex items-center justify-between px-4 sm:px-6 lg:px-12"
        aria-label="Main navigation"
      >
        <Link
          to="/"
          className="font-display text-display text-[18px] sm:text-[22px] font-medium tracking-[0.1em] uppercase text-ink no-underline shrink-0 focus-ring rounded-sm"
        >
          The Rangoli
        </Link>

        <ul className="hidden lg:flex items-center gap-8 xl:gap-10 list-none m-0 p-0 h-full">
          <li
            className="relative h-full flex items-center"
            onMouseEnter={() => setProductsOpen(true)}
            onMouseLeave={() => setProductsOpen(false)}
          >
            <span
              className={navLinkClass(productsOpen || isProductsActive)}
              aria-haspopup="true"
              aria-expanded={productsOpen}
            >
              Products
            </span>
            <MegaMenu open={productsOpen} />
          </li>
          <li className="h-full flex items-center">
            <Link to="/about" className={navLinkClass(pathname === "/about")}>
              About Us
            </Link>
          </li>
          <li className="h-full flex items-center">
            <Link
              to="/contact"
              className={navLinkClass(pathname === "/contact")}
              title="Contact our showroom"
            >
              Contact Us
            </Link>
          </li>
        </ul>

        <div className="mobile-top-actions flex items-center gap-1 sm:gap-2 text-ink/80">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden ui-press touch-target"
            aria-label="Open menu"
            title="Menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="w-5 h-5" strokeWidth={1.8} />
          </Button>

          {searchOpen ? (
            <SearchBar onClose={() => setSearchOpen(false)} />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              className="hidden lg:inline-flex ui-press touch-target"
              aria-label="Search products"
              title="Search products"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="w-5 h-5" strokeWidth={1.8} />
            </Button>
          )}

          <div className="hidden lg:block">
            <NavOverflowMenu />
          </div>
        </div>
      </nav>

      <MobileDrawer open={mobileOpen} onClose={closeMobile} title="Menu">
        <p className="text-caption text-brand mb-3">Categories</p>
        <ul className="list-none p-0 m-0 mb-8 flex flex-col gap-1">
          {navCategories.map((item) => (
            <li key={item.to}>
              <Link
                to={item.to}
                className={`${mobileLinkClass} ${pathname.startsWith(item.to) ? "nav-ghost-link--active" : ""}`}
                onClick={closeMobile}
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="border-t border-line pt-6 flex flex-col gap-1">
          <Link
            to="/about"
            className={`${mobileLinkClass} ${pathname === "/about" ? "nav-ghost-link--active" : ""}`}
            onClick={closeMobile}
          >
            About Us
          </Link>
          <Link
            to="/contact"
            className={`${mobileLinkClass} ${pathname === "/contact" ? "nav-ghost-link--active" : ""}`}
            onClick={closeMobile}
          >
            Contact Us
          </Link>
        </div>
      </MobileDrawer>
    </>
  );
}

export default Navbar;
