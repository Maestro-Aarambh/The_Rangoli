/**
 * src/App.jsx  — Application root
 */

import { lazy, Suspense } from "react";
import Navbar      from "./components/Navbar";
import ChatBubble  from "./components/ChatBubble";
import ChatPanel   from "./components/ChatPanel";
import ScrollToTop from "./components/ScrollToTop";
import { Toaster } from "./components/ui/toaster";
import { ThemeProvider } from "@/theme";
import { ChatProvider, useChat } from "@/context/ChatContext";
import { CartProvider } from "@/context/CartContext";
import { AuthProvider } from "@/context/AuthContext";
import AdminOrderNotificationsGate from "@/admin/components/notifications/AdminOrderNotificationsGate";
import { MobileOverlayProvider } from "@/context/MobileOverlayContext";
import CartDrawer from "@/components/CartDrawer";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import { BrowserRouter, Routes, Route, Navigate, useParams } from "react-router-dom";

const Home          = lazy(() => import("./pages/Home"));
const Faucets       = lazy(() => import("./pages/Faucets"));
const Basins        = lazy(() => import("./pages/Basins"));
const Showers       = lazy(() => import("./pages/Showers"));
const Sanitaryware  = lazy(() => import("./pages/Sanitaryware"));
const Accessories   = lazy(() => import("./pages/Accessories"));
const Pipes         = lazy(() => import("./pages/Pipes"));
const About         = lazy(() => import("./pages/About"));
const Aqua          = lazy(() => import("./pages/Aqua"));
const ProductDetail = lazy(() => import("./pages/ProductDetail"));
const AdminShell = lazy(() => import("./admin/pages/AdminShell"));
const Login = lazy(() => import("./pages/Login"));
const MyOrdersPage = lazy(() => import("./account/pages/MyOrdersPage"));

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
  return <ChatPanel open={chatOpen} onClose={closeChat} />;
}

function AppShell() {
  return (
    <MobileOverlayProvider>
      <div id="app-shell" className="min-h-screen">
        <ScrollToTop />
        <Navbar />

        <div id="app-shell-content" className="min-h-screen">
          <Suspense fallback={<PageFallback />}>
            <Routes>
              <Route path="/" element={<Home />} />
              <Route path="/about" element={<About />} />
              <Route path="/aqua" element={<Aqua />} />
              <Route path="/login" element={<Login />} />
              <Route
                path="/my-orders"
                element={(
                  <ProtectedRoute excludeAdmin>
                    <MyOrdersPage />
                  </ProtectedRoute>
                )}
              />
              <Route
                path="/admin/*"
                element={(
                  <AdminRoute>
                    <AdminShell />
                  </AdminRoute>
                )}
              />
              <Route path="/faucets" element={<Faucets />} />
              <Route path="/basins"  element={<Basins />} />
              <Route path="/showers" element={<Showers />} />
              <Route path="/sanitaryware" element={<Sanitaryware />} />
              <Route path="/accessories" element={<Accessories />} />
              <Route path="/pipes" element={<Pipes />} />
              <Route path="/showroom-wc" element={<Navigate to="/sanitaryware" replace />} />
              <Route path="/faucets/:id" element={<ProductDetail category="faucets" />} />
              <Route path="/basins/:id"  element={<ProductDetail category="basins"  />} />
              <Route path="/showers/:id" element={<ProductDetail category="showers" />} />
              <Route path="/sanitaryware/:id" element={<ProductDetail category="sanitaryware" />} />
              <Route path="/accessories/:id" element={<ProductDetail category="accessories" />} />
              <Route path="/pipes/:id" element={<ProductDetail category="pipes" />} />
              <Route path="/showroom-wc/:id" element={<RedirectShowroomDetail />} />
            </Routes>
          </Suspense>
        </div>

        <ChatLayer />
        <CartDrawer />
        <ChatBubble />
        <Toaster />
      </div>
    </MobileOverlayProvider>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <BrowserRouter>
        <ChatProvider>
          <AuthProvider>
            <AdminOrderNotificationsGate>
              <CartProvider>
                <AppShell />
              </CartProvider>
            </AdminOrderNotificationsGate>
          </AuthProvider>
        </ChatProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
