import { useState } from "react";
import { Link } from "react-router-dom";
import { Search, ShoppingCart, User, Menu, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import MegaMenu from "./MegaMenu";
import MobileDrawer from "./MobileDrawer";
import SearchBar from "./SearchBar";
import { navCategories } from "@/config/navLinks";

const linkClass = [
  "text-[11px] uppercase tracking-[0.18em] text-ink/80 no-underline",
  "border-b-2 border-transparent pb-0.5",
  "hover:border-brand transition-all duration-200",
].join(" ");

const mobileLinkClass =
  "text-[12px] uppercase tracking-[0.15em] text-ink/80 no-underline py-2 block hover:text-ink";

function Navbar() {
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileOpen,   setMobileOpen]   = useState(false);
  const [searchOpen,   setSearchOpen]   = useState(false);

  const closeMobile = () => setMobileOpen(false);

  return (
    <>
      <nav className="fixed top-0 left-0 right-0 z-50 bg-canvas/90 backdrop-blur-md border-b border-line h-18 flex items-center justify-between px-4 sm:px-6 lg:px-12">
        <Link
          to="/"
          className="font-display text-[18px] sm:text-[22px] font-medium tracking-[0.12em] uppercase text-ink no-underline shrink-0"
        >
          The Rangoli
        </Link>

        {/* Desktop nav */}
        <ul className="hidden lg:flex items-center gap-9 list-none m-0 p-0 h-full">
          <li
            className="relative h-full flex items-center"
            onMouseEnter={() => setProductsOpen(true)}
            onMouseLeave={() => setProductsOpen(false)}
          >
            <span className={`${linkClass} cursor-default`} aria-haspopup="true">
              Products
            </span>
            <MegaMenu open={productsOpen} />
          </li>
          <li className="h-full flex items-center">
            <Link to="/about" className={linkClass}>About Us</Link>
          </li>
          <li className="h-full flex items-center">
            <Link to="/contact" className={linkClass}>Contact Us</Link>
          </li>
        </ul>

        <div className="flex items-center gap-1 sm:gap-2 text-ink/80">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden"
            aria-label="Open menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="w-5 h-5" strokeWidth={1.8} />
          </Button>

          {/* Search — toggles inline SearchBar */}
          {searchOpen ? (
            <SearchBar onClose={() => setSearchOpen(false)} />
          ) : (
            <Button
              variant="ghost"
              size="icon"
              aria-label="Search"
              onClick={() => setSearchOpen(true)}
            >
              <Search className="w-5 h-5" strokeWidth={1.8} />
            </Button>
          )}

          <Button variant="ghost" size="icon" aria-label="Cart">
            <ShoppingCart className="w-5 h-5" strokeWidth={1.8} />
          </Button>
          <Button variant="ghost" size="icon" aria-label="Account">
            <User className="w-5 h-5" strokeWidth={1.8} />
          </Button>
        </div>
      </nav>

      <MobileDrawer open={mobileOpen} onClose={closeMobile} title="Menu">
        <p className="text-[10px] uppercase tracking-[0.25em] text-brand mb-3">
          Categories
        </p>
        <ul className="list-none p-0 m-0 mb-8 flex flex-col gap-1">
          {navCategories.map((item) => (
            <li key={item.to}>
              <Link to={item.to} className={mobileLinkClass} onClick={closeMobile}>
                {item.label}
              </Link>
            </li>
          ))}
        </ul>

        <div className="border-t border-line pt-6 flex flex-col gap-1">
          <Link to="/about" className={mobileLinkClass} onClick={closeMobile}>
            About Us
          </Link>
          <Link to="/contact" className={mobileLinkClass} onClick={closeMobile}>
            Contact Us
          </Link>
        </div>
      </MobileDrawer>
    </>
  );
}

export default Navbar;