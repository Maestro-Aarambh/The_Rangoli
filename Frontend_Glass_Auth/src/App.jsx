/**
 * src/App.jsx  — Application root
 */

import { Suspense, useEffect, useState } from "react";
import Navbar      from "./components/Navbar";
import ChatBubble  from "./components/ChatBubble";
import ScrollToTop from "./components/ScrollToTop";
import RouteErrorBoundary from "./components/RouteErrorBoundary";
import { Toaster } from "./components/ui/toaster";
import { ThemeProvider } from "@/theme";
import { ChatProvider, useChat } from "@/context/ChatContext";
import { CartProvider, useCart } from "@/context/CartContext";
import { AuthProvider, useAuth } from "@/context/AuthContext";
import { CatalogProvider } from "@/context/CatalogContext";
import { MobileOverlayProvider } from "@/context/MobileOverlayContext";
import ProtectedRoute from "@/components/ProtectedRoute";
import AdminRoute from "@/components/AdminRoute";
import { useCatalogRouteElements } from "@/components/catalog/DynamicCatalogRoutes";
import { lazyWithRetry } from "@/lib/lazyWithRetry";
import {
  BrowserRouter,
  Routes,
  Route,
  Navigate,
  useParams,
  useLocation,
} from "react-router-dom";

const Home          = lazyWithRetry(() => import("./pages/Home"));
const About         = lazyWithRetry(() => import("./pages/About"));
const Aqua          = lazyWithRetry(() => import("./pages/Aqua"));
const AdminShell = lazyWithRetry(() => import("./admin/pages/AdminShell"));
const Login = lazyWithRetry(() => import("./pages/Login"));
const MyOrdersPage = lazyWithRetry(() => import("./account/pages/MyOrdersPage"));
const ChatPanel = lazyWithRetry(() => import("./components/ChatPanel"));
const CartDrawer = lazyWithRetry(() => import("./components/CartDrawer"));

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

/** Mount chat chunk only after first open — keeps storefront JS lighter. */
function ChatLayer() {
  const { chatOpen, closeChat } = useChat();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (chatOpen) setReady(true);
  }, [chatOpen]);

  if (!ready) return null;

  return (
    <Suspense fallback={null}>
      <ChatPanel open={chatOpen} onClose={closeChat} />
    </Suspense>
  );
}

/** Mount cart drawer after first open. */
function CartLayer() {
  const { drawerOpen } = useCart();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (drawerOpen) setReady(true);
  }, [drawerOpen]);

  if (!ready) return null;

  return (
    <Suspense fallback={null}>
      <CartDrawer />
    </Suspense>
  );
}

/** Admin SSE/toasts only load for admins — not in guest storefront bundle path. */
function OptionalAdminNotifications({ children }) {
  const { isAdmin } = useAuth();
  const [Gate, setGate] = useState(null);

  useEffect(() => {
    if (!isAdmin) {
      setGate(null);
      return undefined;
    }
    let cancelled = false;
    import("@/admin/components/notifications/AdminOrderNotificationsGate")
      .then((mod) => {
        if (!cancelled) setGate(() => mod.default);
      })
      .catch(() => {
        /* non-fatal */
      });
    return () => {
      cancelled = true;
    };
  }, [isAdmin]);

  if (!isAdmin || !Gate) return children;
  return <Gate>{children}</Gate>;
}

function AppRoutes() {
  const catalogRoutes = useCatalogRouteElements();

  return (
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
      <Route path="/showroom-wc" element={<Navigate to="/sanitaryware" replace />} />
      <Route path="/showroom-wc/:id" element={<RedirectShowroomDetail />} />
      {catalogRoutes}
    </Routes>
  );
}

function RoutedPages() {
  const { pathname } = useLocation();
  return (
    <RouteErrorBoundary resetKey={pathname}>
      <Suspense fallback={<PageFallback />}>
        <AppRoutes />
      </Suspense>
    </RouteErrorBoundary>
  );
}

function AppShell() {
  return (
    <MobileOverlayProvider>
      <div id="app-shell" className="min-h-screen">
        <ScrollToTop />
        <Navbar />

        <div id="app-shell-content" className="min-h-screen">
          <RoutedPages />
        </div>

        <ChatLayer />
        <CartLayer />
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
        <CatalogProvider>
          <ChatProvider>
            <AuthProvider>
              <OptionalAdminNotifications>
                <CartProvider>
                  <AppShell />
                </CartProvider>
              </OptionalAdminNotifications>
            </AuthProvider>
          </ChatProvider>
        </CatalogProvider>
      </BrowserRouter>
    </ThemeProvider>
  );
}
