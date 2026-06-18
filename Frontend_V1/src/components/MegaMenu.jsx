import { Link } from "react-router-dom";
import { navCategories } from "@/config/navLinks";

const ITEMS_PER_COLUMN = 4;

const menuLinkClass = [
  "text-[11px] uppercase tracking-[0.15em] text-muted",
  "no-underline hover:text-ink transition",
].join(" ");

function chunkItems(items, size) {
  const columns = [];
  for (let i = 0; i < items.length; i += size) {
    columns.push(items.slice(i, i + size));
  }
  return columns;
}

function MegaMenu({ open }) {
  const columns = chunkItems(navCategories, ITEMS_PER_COLUMN);

  return (
    <div
      className={[
        "hidden lg:flex flex-col",
        "absolute top-18 left-1/2 -translate-x-1/2",
        "w-max min-w-64 bg-canvas border border-line shadow-lg px-8 py-8",
        "transition-all duration-300",
        open ? "opacity-100 visible translate-y-0" : "opacity-0 invisible translate-y-2",
      ].join(" ")}
      role="menu"
      aria-hidden={!open}
    >
      <p className="text-[10px] uppercase tracking-[0.25em] text-brand mb-4">
        Categories
      </p>

      <div className="flex items-start gap-10">
        {columns.map((columnItems, colIndex) => (
          <ul
            key={colIndex}
            className="flex flex-col gap-3 list-none p-0 m-0 min-w-[7.5rem]"
            role="none"
          >
            {columnItems.map((item) => (
              <li key={item.to} role="none">
                <Link to={item.to} className={menuLinkClass} role="menuitem">
                  {item.label}
                </Link>
              </li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

export default MegaMenu;
