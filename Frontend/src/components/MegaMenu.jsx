import { Link } from "react-router-dom";

const categories = [
  { label: "Basins", to: "/basins" },
  { label: "Faucets", to: "/faucets" },
  { label: "Showers", to: "/showers" },
  { label: "Showroom WC", to: "/showroom-wc" },
];
const featured = ["New Arrivals", "Best Sellers", "Architectural Series"];

function MegaMenu({ open }) {
  return (
    <div
      className={`absolute top-18 left-1/2 -translate-x-1/2 w-105 bg-white border border-gray-100 shadow-lg px-8 py-8 grid grid-cols-2 gap-8 transition-all duration-300 ${
        open ? "opacity-100 visible translate-y-0" : "opacity-0 invisible translate-y-2"
      }`}
    >
      {/* Categories */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-4">
          Categories
        </p>
        <ul className="flex flex-col gap-3 list-none p-0 m-0">
          {categories.map((item) => (
            <li key={item.label}>
              <Link
                to={item.to}
                className="text-[11px] uppercase tracking-[0.15em] text-gray-600 no-underline hover:text-black transition"
              >
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      </div>

      {/* Featured */}
      <div>
        <p className="text-[10px] uppercase tracking-[0.25em] text-amber-600 mb-4">
          Featured
        </p>
        <ul className="flex flex-col gap-3 list-none p-0 m-0">
          {featured.map((item) => (
            <li key={item}>
              <Link
                to={`/products/${item.toLowerCase().replace(" ", "-")}`}
                className="text-[11px] uppercase tracking-[0.15em] text-gray-600 no-underline hover:text-black transition"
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