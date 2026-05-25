/**
 * src/App.jsx  — Application root
 *
 * Responsibilities:
 *   1. Wraps the entire app in <BrowserRouter> for client-side routing
 *   2. Renders <Navbar> (fixed top bar) on all pages
 *   3. Defines all <Routes> mapping URL paths → page components
 *   4. Renders <ChatBubble> (floating help icon) on all pages
 *   5. Renders <Toaster> (shadcn/ui toast portal) — required once at root
 *      so toast() calls from anywhere in the app have a place to display
 *
 * Route structure:
 *   /                → Home (hero + curated aisles + gallery + footer)
 *   /faucets         → Faucets listing page (ProductGrid)
 *   /basins          → Basins listing page  (ProductGrid)
 *   /showers         → Showers listing page (ProductGrid)
 *   /faucets/:id     → Individual faucet detail (ProductDetail)
 *   /basins/:id      → Individual basin detail  (ProductDetail)
 *   /showers/:id     → Individual shower detail (ProductDetail)
 *
 * Note: ProductDetail receives `category` as a prop (not from the URL) so
 * the same component can serve all three detail routes without parsing the
 * pathname itself.
 */

import Navbar     from "./components/Navbar";
import ChatBubble from "./components/ChatBubble";
import { Toaster } from "./components/ui/toaster";
import Home          from "./pages/Home";
import Faucets       from "./pages/Faucets";
import Basins        from "./pages/Basins";
import Showers       from "./pages/Showers";
import ProductDetail from "./pages/ProductDetail";
import { BrowserRouter, Routes, Route } from "react-router-dom";

export default function App() {
  return (
    <BrowserRouter>
      {/* Fixed navigation bar — rendered above all page content */}
      <Navbar />

      {/* Page-level routes */}
      <Routes>
        {/* ── Home ──────────────────────────────────────────────────────── */}
        <Route path="/" element={<Home />} />

        {/* ── Category listing pages ────────────────────────────────────── */}
        <Route path="/faucets" element={<Faucets />} />
        <Route path="/basins"  element={<Basins />} />
        <Route path="/showers" element={<Showers />} />

        {/* ── Product detail pages (category passed as prop) ────────────── */}
        <Route path="/faucets/:id" element={<ProductDetail category="faucets" />} />
        <Route path="/basins/:id"  element={<ProductDetail category="basins"  />} />
        <Route path="/showers/:id" element={<ProductDetail category="showers" />} />
      </Routes>

      {/* Floating chat bubble — fixed bottom-right on all pages */}
      <ChatBubble />

      {/* shadcn/ui toast portal — renders active toasts in bottom-right.
          Must be inside BrowserRouter (Link may render inside Toast action). */}
      <Toaster />
    </BrowserRouter>
  );
}
