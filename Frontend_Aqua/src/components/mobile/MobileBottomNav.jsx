import { Link, useLocation } from "react-router-dom";
import { Home, LayoutGrid, Search, MessageSquare } from "lucide-react";
import { useMobileShell } from "@/context/MobileShellContext";

const ITEMS = [
  { id: "home", label: "Home", to: "/", icon: Home, match: (p) => p === "/" },
  { id: "browse", label: "Browse", to: "/browse", icon: LayoutGrid, match: (p) => p === "/browse" },
  { id: "search", label: "Search", action: "search", icon: Search },
  { id: "aqua", label: "Aqua", action: "chat", icon: MessageSquare },
];

export default function MobileBottomNav() {
  const { pathname } = useLocation();
  const { openSearch, openChat, chatOpen, searchOpen } = useMobileShell();

  const isCategory = ["/faucets", "/basins", "/showers", "/sanitaryware"].some((p) =>
    pathname.startsWith(p)
  );

  if (searchOpen || chatOpen) return null;

  return (
    <nav className="mobile-bottom-nav lg:hidden" aria-label="Primary">
      {ITEMS.map(({ id, label, to, icon: Icon, action, match }) => {
        const active =
          action === "chat"
            ? chatOpen
            : action === "search"
              ? false
              : (match ? match(pathname) : false) || (id === "browse" && isCategory);

        const className = [
          "mobile-bottom-nav-item",
          active ? "mobile-bottom-nav-item--active" : "",
        ].join(" ");

        if (action === "search") {
          return (
            <button
              key={id}
              type="button"
              className={className}
              aria-label="Search products"
              onClick={openSearch}
            >
              <Icon className="w-5 h-5" strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          );
        }

        if (action === "chat") {
          return (
            <button
              key={id}
              type="button"
              className={className}
              aria-label="Open Aqua advisor"
              aria-expanded={chatOpen}
              onClick={openChat}
            >
              <Icon className="w-5 h-5" strokeWidth={1.8} />
              <span>{label}</span>
            </button>
          );
        }

        return (
          <Link key={id} to={to} className={className} aria-current={active ? "page" : undefined}>
            <Icon className="w-5 h-5" strokeWidth={1.8} />
            <span>{label}</span>
          </Link>
        );
      })}
    </nav>
  );
}
