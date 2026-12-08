/**
 * Prefetch lazy route modules on hover/focus so navigation feels instant.
 */
const routeImporters = {
  "/": () => import("@/pages/Home"),
  "/about": () => import("@/pages/About"),
  "/aqua": () => import("@/pages/Aqua"),
  "/login": () => import("@/pages/Login"),
  "/my-orders": () => import("@/account/pages/MyOrdersPage"),
  "/admin": () => import("@/admin/pages/AdminShell"),
};

const prefetched = new Set();

export function prefetchRoute(to) {
  if (!to || typeof to !== "string") return;
  const path = to.split("?")[0].split("#")[0];
  if (prefetched.has(path)) return;

  const exact = routeImporters[path];
  if (exact) {
    prefetched.add(path);
    void exact().catch(() => {
      prefetched.delete(path);
    });
    return;
  }

  // Catalogue aisles are already in the main route graph (static import).
  // Prefetching CatalogCategoryPage is a no-op for chunking.
}

export function prefetchChatPanel() {
  if (prefetched.has("chat-panel")) return;
  prefetched.add("chat-panel");
  void import("@/components/ChatPanel").catch(() => {
    prefetched.delete("chat-panel");
  });
}

export function prefetchCartDrawer() {
  if (prefetched.has("cart-drawer")) return;
  prefetched.add("cart-drawer");
  void import("@/components/CartDrawer").catch(() => {
    prefetched.delete("cart-drawer");
  });
}
