import { useRef, useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { ShoppingCart, Menu, LayoutDashboard, User, LogOut, Package } from "lucide-react";
import { useCart } from "@/context/CartContext";
import { useAuth } from "@/context/AuthContext";
import { Button } from "@/components/ui/button";
import MegaMenu from "./MegaMenu";
import MobileDrawer from "./MobileDrawer";
import SearchBar from "./SearchBar";
import { useCatalog } from "@/context/CatalogContext";
import { prefetchCartDrawer, prefetchRoute } from "@/lib/prefetchRoute";

function navLinkClass(active) {
  return ["nav-ghost-link", active ? "nav-ghost-link--active" : ""].filter(Boolean).join(" ");
}

const mobileLinkClass =
  "mobile-drawer-link block w-full py-3 px-3 rounded text-left no-underline transition-colors";

function mobileNavClass(active) {
  return [
    mobileLinkClass,
    active ? "mobile-drawer-link--active" : "",
  ].join(" ");
}

function Navbar() {
  const { pathname } = useLocation();
  const [productsOpen, setProductsOpen] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const productsCloseTimer = useRef(null);

  const openProductsMenu = () => {
    if (productsCloseTimer.current) {
      clearTimeout(productsCloseTimer.current);
      productsCloseTimer.current = null;
    }
    setProductsOpen(true);
  };

  const scheduleCloseProductsMenu = () => {
    productsCloseTimer.current = setTimeout(() => setProductsOpen(false), 150);
  };

  const closeProductsMenu = () => {
    if (productsCloseTimer.current) {
      clearTimeout(productsCloseTimer.current);
      productsCloseTimer.current = null;
    }
    setProductsOpen(false);
  };

  const closeMobile = () => setMobileOpen(false);
  const { itemCount, openCart } = useCart();
  const { user, isAuthenticated, isAdmin, canAssistCustomers, signOut } = useAuth();
  const showCartNav = !isAdmin || canAssistCustomers;
  const { navCategories } = useCatalog();
  const isProductsActive = navCategories.some((c) => pathname.startsWith(c.to));
  const isAdminActive = pathname.startsWith("/admin");
  const isLoginActive = pathname === "/login";
  const isMyOrdersActive = pathname.startsWith("/my-orders");
  const isHomeActive = pathname === "/";
  const isAquaPage = pathname === "/aqua";

  return (
    <>
      <nav
        className={[
          "fixed top-0 left-0 right-0 z-50 h-[4.5rem] flex items-center gap-2 min-w-0 px-3 sm:px-6 lg:px-12",
          isAquaPage
            ? "aqua-page-nav bg-canvas border-b-0"
            : "theme-panel-strong border-b border-line nav-ambient-blur",
          !isAquaPage && productsOpen ? "nav-ambient-blur--deep" : "",
        ].join(" ")}
        aria-label="Main navigation"
      >
        <Link
          to="/"
          className="font-display text-display text-[16px] sm:text-[18px] lg:text-[22px] font-medium tracking-[0.08em] sm:tracking-[0.1em] uppercase text-ink no-underline shrink min-w-0 max-w-[38%] sm:max-w-none truncate focus-ring rounded-sm relative z-10"
        >
          The Rangoli
        </Link>

        <ul className="hidden lg:flex items-center gap-6 xl:gap-8 list-none m-0 p-0 h-full absolute left-1/2 top-0 -translate-x-1/2 z-20 max-w-[calc(100vw-17rem)] xl:max-w-[calc(100vw-19rem)] justify-center">
          <li className="h-full flex items-center">
            <Link
              to="/"
              className={navLinkClass(isHomeActive)}
              onMouseEnter={() => prefetchRoute("/")}
              onFocus={() => prefetchRoute("/")}
            >
              Home
            </Link>
          </li>
          <li
            className="relative h-full flex items-center"
            onMouseEnter={openProductsMenu}
            onMouseLeave={scheduleCloseProductsMenu}
          >
            <span
              className={navLinkClass(productsOpen || isProductsActive)}
              aria-haspopup="true"
              aria-expanded={productsOpen}
            >
              Products
            </span>
          </li>
          <li className="h-full flex items-center">
            <Link
              to="/about"
              className={navLinkClass(pathname === "/about")}
              onMouseEnter={() => prefetchRoute("/about")}
              onFocus={() => prefetchRoute("/about")}
            >
              About Us
            </Link>
          </li>
          <li className="h-full flex items-center">
            <Link
              to="/aqua"
              className={navLinkClass(pathname === "/aqua")}
              title="Chat with Rangoli AI, our bathroom advisor"
              onMouseEnter={() => prefetchRoute("/aqua")}
              onFocus={() => prefetchRoute("/aqua")}
            >
              Rangoli AI
            </Link>
          </li>
        </ul>

        <div className="flex items-center gap-0.5 sm:gap-1 text-ink/80 relative z-10 ml-auto shrink-0">
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="lg:hidden ui-press shrink-0"
            aria-label="Open menu"
            title="Menu"
            onClick={() => setMobileOpen(true)}
          >
            <Menu className="w-5 h-5" strokeWidth={1.8} />
          </Button>

          <SearchBar />
          <SearchBar.MobileLauncher />

          {showCartNav && (
            <Button
              variant="ghost"
              size="icon"
              className="ui-press relative shrink-0 lg:hidden"
              aria-label="Shopping cart"
              title={itemCount > 0 ? `Cart (${itemCount} items)` : "Open cart"}
              onClick={openCart}
              onMouseEnter={prefetchCartDrawer}
              onFocus={prefetchCartDrawer}
            >
              <ShoppingCart className="w-5 h-5" strokeWidth={1.8} />
              {itemCount > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-ink text-white text-[10px] flex items-center justify-center font-semibold">
                  {itemCount > 9 ? "9+" : itemCount}
                </span>
              )}
            </Button>
          )}

          {!isAuthenticated && (
            <Button
              variant="ghost"
              size="sm"
              className={`ui-press shrink-0 text-xs lg:hidden px-2 ${isLoginActive ? "text-brand" : ""}`}
              asChild
            >
              <Link to="/login">Sign in</Link>
            </Button>
          )}

          <div className="hidden lg:flex items-center gap-0.5 sm:gap-1">
            {showCartNav && (
              <Button
                variant="ghost"
                size="icon"
                className="ui-press relative shrink-0"
                aria-label="Shopping cart"
                title={itemCount > 0 ? `Cart (${itemCount} items)` : "Open cart"}
                onClick={openCart}
                onMouseEnter={prefetchCartDrawer}
                onFocus={prefetchCartDrawer}
              >
                <ShoppingCart className="w-5 h-5" strokeWidth={1.8} />
                {itemCount > 0 && (
                  <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-ink text-white text-[10px] flex items-center justify-center font-semibold">
                    {itemCount > 9 ? "9+" : itemCount}
                  </span>
                )}
              </Button>
            )}
            {isAuthenticated ? (
              <>
                {!isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`ui-press shrink-0 ${isMyOrdersActive ? "text-brand" : ""}`}
                    aria-label="My orders"
                    title="My orders"
                    asChild
                  >
                    <Link to="/my-orders">
                      <Package className="w-5 h-5" strokeWidth={1.8} />
                    </Link>
                  </Button>
                )}
                {isAdmin && (
                  <Button
                    variant="ghost"
                    size="icon"
                    className={`ui-press shrink-0 ${isAdminActive ? "text-brand" : ""}`}
                    aria-label="Admin orders"
                    title="Admin orders"
                    asChild
                  >
                    <Link to="/admin">
                      <LayoutDashboard className="w-5 h-5" strokeWidth={1.8} />
                    </Link>
                  </Button>
                )}
                <Button
                  variant="ghost"
                  size="icon"
                  className="ui-press shrink-0"
                  aria-label={`Signed in as ${user?.name}`}
                  title={user?.name || "Account"}
                  asChild
                >
                  <Link to="/login">
                    <User className="w-5 h-5" strokeWidth={1.8} />
                  </Link>
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="ui-press shrink-0"
                  aria-label="Sign out"
                  title="Sign out"
                  onClick={() => signOut()}
                >
                  <LogOut className="w-5 h-5" strokeWidth={1.8} />
                </Button>
              </>
            ) : (
              <Button
                variant="ghost"
                size="sm"
                className={`ui-press shrink-0 text-xs ${isLoginActive ? "text-brand" : ""}`}
                asChild
              >
                <Link to="/login">Sign in</Link>
              </Button>
            )}
          </div>
        </div>
      </nav>

      <MegaMenu
        open={productsOpen}
        onMouseEnter={openProductsMenu}
        onMouseLeave={scheduleCloseProductsMenu}
        onNavigate={closeProductsMenu}
      />

      <MobileDrawer open={mobileOpen} onClose={closeMobile} title="Menu" variant="menu">
        <p className="mobile-drawer-section-label mb-3">Find your fit</p>
        <ul className="list-none p-0 m-0 mb-8 flex flex-col gap-0.5">
          {navCategories.map((item, index) => (
            <li
              key={item.to}
              className="mobile-drawer-stagger"
              style={{ animationDelay: `${index * 45}ms` }}
            >
              <Link
                to={item.to}
                className={mobileNavClass(pathname.startsWith(item.to))}
                onClick={closeMobile}
              >
                <span className="mobile-drawer-link-title">{item.label}</span>
                {item.outcome && (
                  <span className="mobile-drawer-link-desc">{item.outcome}</span>
                )}
              </Link>
            </li>
          ))}
        </ul>

        <div className="border-t border-line pt-6 flex flex-col gap-0.5">
          <Link
            to="/"
            className={mobileNavClass(isHomeActive)}
            onClick={closeMobile}
          >
            <span className="mobile-drawer-link-title">Home</span>
          </Link>
          <Link
            to="/about"
            className={mobileNavClass(pathname === "/about")}
            onClick={closeMobile}
          >
            <span className="mobile-drawer-link-title">About Us</span>
          </Link>
          <Link
            to="/contact"
            className={mobileNavClass(pathname === "/contact")}
            onClick={closeMobile}
          >
            <span className="mobile-drawer-link-title">Contact Us</span>
          </Link>
        </div>

        <div className="border-t border-line pt-6 mt-6 flex flex-col gap-0.5">
          {showCartNav && (
            <button
              type="button"
              className={mobileNavClass(false)}
              onClick={() => {
                openCart();
                closeMobile();
              }}
            >
              <span className="mobile-drawer-link-title">
                Cart{itemCount > 0 ? ` (${itemCount})` : ""}
              </span>
            </button>
          )}
          {isAuthenticated && (
            <>
              {!isAdmin && (
                <Link
                  to="/my-orders"
                  className={mobileNavClass(isMyOrdersActive)}
                  onClick={closeMobile}
                >
                  <span className="mobile-drawer-link-title flex items-center gap-2">
                    <Package className="w-4 h-4" />
                    My orders
                  </span>
                </Link>
              )}
              {isAdmin && (
                <Link
                  to="/admin"
                  className={mobileNavClass(isAdminActive)}
                  onClick={closeMobile}
                >
                  <span className="mobile-drawer-link-title flex items-center gap-2">
                    <LayoutDashboard className="w-4 h-4" />
                    Orders dashboard
                  </span>
                </Link>
              )}
              <Link
                to="/login"
                className={mobileNavClass(isLoginActive)}
                onClick={closeMobile}
              >
                <span className="mobile-drawer-link-title flex items-center gap-2">
                  <User className="w-4 h-4" />
                  Account{user?.name ? ` (${user.name})` : ""}
                </span>
              </Link>
              <button
                type="button"
                className={mobileNavClass(false)}
                onClick={() => {
                  signOut();
                  closeMobile();
                }}
              >
                <span className="mobile-drawer-link-title flex items-center gap-2">
                  <LogOut className="w-4 h-4" />
                  Sign out ({user?.name})
                </span>
              </button>
            </>
          )}
        </div>
      </MobileDrawer>
    </>
  );
}

export default Navbar;
