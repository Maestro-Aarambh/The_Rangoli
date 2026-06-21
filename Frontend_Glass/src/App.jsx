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

import { lazy, Suspense } from "react";
import Navbar      from "./components/Navbar";
import ChatBubble  from "./components/ChatBubble";
import ChatPanel   from "./components/ChatPanel";
import ScrollToTop from "./components/ScrollToTop";
import { Toaster } from "./components/ui/toaster";
import { ThemeProvider } from "@/theme";
import { ChatProvider, useChat } from "@/context/ChatContext";
import { BrowserRouter, Routes, Route, Navigate, useParams, useLocation } from "react-router-dom";

const Home          = lazy(() => import("./pages/Home"));
const Faucets       = lazy(() => import("./pages/Faucets"));
const Basins        = lazy(() => import("./pages/Basins"));
const Showers       = lazy(() => import("./pages/Showers"));
const Sanitaryware  = lazy(() => import("./pages/Sanitaryware"));
const About         = lazy(() => import("./pages/About"));
const Aqua          = lazy(() => import("./pages/Aqua"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));

function PageFallback() {
  return (
    <div className="min-h-screen bg-surface pt-24 px-4 sm:px-6 lg:px-12 animate-pulse">
      <div className="h-4 bg-gray-100 rounded w-48 mb-8" />
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
        {Array.from({ length: 4 }).map((_, i) => (
          <div key={i} className="aspect-square bg-gray-100 rounded" />
        ))}
      </div>
    </div>
  );
}

function RedirectShowroomDetail() {
  const { id } = useParams();
  return <Navigate to={`/sanitaryware/${id}`} replace />;
}

function ChatLayer() {
  const { chatOpen, closeChat } = useChat();
  const { pathname } = useLocation();
  if (pathname === "/aqua") return null;
  return <ChatPanel open={chatOpen} onClose={closeChat} />;
}

function ChatBubbleLayer() {
  const { pathname } = useLocation();
  if (pathname === "/aqua") return null;
  return <ChatBubble />;
}

function AppShell() {
  return (
    <>
      <ScrollToTop />
      <Navbar />

      <Suspense fallback={<PageFallback />}>
        <Routes>
          <Route path="/" element={<Home />} />
          <Route path="/about" element={<About />} />
          <Route path="/aqua" element={<Aqua />} />
          <Route path="/contact" element={<Navigate to="/aqua" replace />} />
          <Route path="/faucets" element={<Faucets />} />
          <Route path="/basins"  element={<Basins />} />
          <Route path="/showers" element={<Showers />} />
          <Route path="/sanitaryware" element={<Sanitaryware />} />
          <Route path="/showroom-wc" element={<Navigate to="/sanitaryware" replace />} />
          <Route path="/faucets/:id" element={<ProductDetail category="faucets" />} />
          <Route path="/basins/:id"  element={<ProductDetail category="basins"  />} />
          <Route path="/showers/:id" element={<ProductDetail category="showers" />} />
          <Route path="/sanitaryware/:id" element={<ProductDetail category="sanitaryware" />} />
          <Route path="/showroom-wc/:id" element={<RedirectShowroomDetail />} />
        </Routes>
      </Suspense>

      <ChatLayer />
      <ChatBubbleLayer />
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ChatProvider>
          <AppShell />
        </ChatProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
