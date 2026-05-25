import { useState } from "react";
import { Link } from "react-router-dom";
import MegaMenu from "./MegaMenu";

const linkClass = "text-[11px] uppercase tracking-[0.18em] text-gray-800 no-underline border-b-2 border-transparent pb-0.5 hover:border-gray-800 transition-all duration-200";

function Navbar() {
  const [productsOpen, setProductsOpen] = useState(false);

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 bg-white border-b border-gray-200 h-18 flex items-center justify-between px-12">

      {/* Logo */}
      <Link to="/" className="text-[17px] font-bold tracking-widest uppercase text-black no-underline">
        The Rangoli
      </Link>

      {/* Nav Links */}
      <ul className="flex items-center gap-9 list-none m-0 p-0 h-full">

        <li
          className="relative h-full flex items-center"
          onMouseEnter={() => setProductsOpen(true)}
          onMouseLeave={() => setProductsOpen(false)}
        >
          <Link to="/products" className={linkClass}>Products</Link>
          <MegaMenu open={productsOpen} />
        </li>

        <li className="h-full flex items-center">
          <Link to="/about" className={linkClass}>About Us</Link>
        </li>
        <li className="h-full flex items-center">
          <Link to="/contact" className={linkClass}>Contact Us</Link>
        </li>
      </ul>

      {/* Icons */}
      <div className="flex items-center gap-5 text-gray-800">

        {/* Search */}
        <button className="hover:opacity-60 transition">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
        </button>

        {/* Cart */}
        <button className="hover:opacity-60 transition">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <circle cx="9" cy="21" r="1" />
            <circle cx="20" cy="21" r="1" />
            <path d="M1 1h4l2.68 13.39a2 2 0 0 0 2 1.61h9.72a2 2 0 0 0 2-1.61L23 6H6" />
          </svg>
        </button>

        {/* User */}
        <button className="hover:opacity-60 transition">
          <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth="1.8">
            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
            <circle cx="12" cy="7" r="4" />
          </svg>
        </button>

      </div>

    </nav>
  );
}

export default Navbar;