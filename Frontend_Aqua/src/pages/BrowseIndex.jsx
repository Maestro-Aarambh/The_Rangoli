import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import Footer from "../sections/Footer";
import { navCategories } from "@/config/navLinks";

const SECONDARY = [
  { label: "About Us", to: "/about" },
  { label: "Contact / Visit", to: "/contact" },
];

export default function BrowseIndex() {
  return (
    <div className="min-h-screen bg-surface mobile-page-shell">
      <header className="pt-20 pb-6 px-4 border-b border-line">
        <p className="text-caption text-brand mb-2">Catalogue index</p>
        <h1 className="font-display text-title text-ink">Browse</h1>
        <p className="mobile-body-sm text-muted mt-2 max-w-md">
          Pick one category — filters and products open in a focused view.
        </p>
      </header>

      <nav className="px-4 py-2" aria-label="Product categories">
        <ul className="list-none p-0 m-0">
          {navCategories.map((item) => (
            <li key={item.to} className="border-b border-line">
              <Link
                to={item.to}
                className="flex items-center justify-between gap-3 py-4 no-underline text-ink touch-target ui-press focus-ring"
              >
                <span className="mobile-body font-medium">{item.label}</span>
                <ChevronRight className="w-5 h-5 text-muted shrink-0" strokeWidth={1.8} />
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      <div className="px-4 py-6 mobile-group">
        <p className="text-caption text-muted mb-3">Showroom</p>
        <ul className="list-none p-0 m-0">
          {SECONDARY.map((item) => (
            <li key={item.to} className="border-b border-line">
              <Link
                to={item.to}
                className="flex items-center justify-between gap-3 py-4 no-underline text-ink touch-target ui-press focus-ring"
              >
                <span className="mobile-body-sm">{item.label}</span>
                <ChevronRight className="w-5 h-5 text-muted shrink-0" strokeWidth={1.8} />
              </Link>
            </li>
          ))}
        </ul>
      </div>

      <Footer />
    </div>
  );
}
