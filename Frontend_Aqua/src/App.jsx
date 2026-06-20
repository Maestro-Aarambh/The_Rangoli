/**
 * src/App.jsx  — Application root
 */

import { lazy, Suspense } from "react";
import Navbar from "./components/Navbar";
import ChatPanel from "./components/ChatPanel";
import ChatBubble from "./components/ChatBubble";
import ScrollToTop from "./components/ScrollToTop";
import MobileBottomNav from "./components/mobile/MobileBottomNav";
import MobileSearchSheet from "./components/mobile/MobileSearchSheet";
import { MobileShellProvider, useMobileShell } from "./context/MobileShellContext";
import { Toaster } from "./components/ui/toaster";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";

const Home = lazy(() => import("./pages/Home"));
const BrowseIndex = lazy(() => import("./pages/BrowseIndex"));
const Faucets = lazy(() => import("./pages/Faucets"));
const Basins = lazy(() => import("./pages/Basins"));
const Showers = lazy(() => import("./pages/Showers"));
const Sanitaryware = lazy(() => import("./pages/Sanitaryware"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));

function PageFallback() {
  return (
    <div className="min-h-screen bg-surface pt-24 px-4 sm:px-6 lg:px-12 animate-pulse mobile-page-shell">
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
  const { chatOpen, closeChat } = useMobileShell();
  return <ChatPanel open={chatOpen} onClose={closeChat} />;
}

function AppRoutes() {
  return (
    <>
      <ScrollToTop />
      <Navbar />

      <div className="mobile-page-shell">
        <Suspense fallback={<PageFallback />}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/browse" element={<BrowseIndex />} />
            <Route path="/faucets" element={<Faucets />} />
            <Route path="/basins" element={<Basins />} />
            <Route path="/showers" element={<Showers />} />
            <Route path="/sanitaryware" element={<Sanitaryware />} />
            <Route path="/showroom-wc" element={<Navigate to="/sanitaryware" replace />} />
            <Route path="/faucets/:id" element={<ProductDetail category="faucets" />} />
            <Route path="/basins/:id" element={<ProductDetail category="basins" />} />
            <Route path="/showers/:id" element={<ProductDetail category="showers" />} />
            <Route path="/sanitaryware/:id" element={<ProductDetail category="sanitaryware" />} />
            <Route path="/showroom-wc/:id" element={<RedirectShowroomDetail />} />
          </Routes>
        </Suspense>
      </div>

      <ChatLayer />
      <ChatBubble />
      <MobileSearchSheet />
      <MobileBottomNav />
      <Toaster />
    </>
  );
}

export default function App() {
  return (
    <BrowserRouter>
      <MobileShellProvider>
        <AppRoutes />
      </MobileShellProvider>
    </BrowserRouter>
  );
}
