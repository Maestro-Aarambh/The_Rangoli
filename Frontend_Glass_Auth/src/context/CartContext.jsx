import { createContext, useCallback, useContext, useMemo, useState } from "react";

const CartContext = createContext(null);
const STORAGE_KEY = "rangoli_cart";

function loadStoredItems() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

function normalizeProduct(product) {
  const sku = product?.sku || product?.productCode;
  if (!sku) return null;
  const productId = product._id || product.id || product.productId || "";
  return {
    sku: String(sku).toUpperCase(),
    name: product.name || sku,
    price: Number(product.effectivePrice ?? product.price) || 0,
    listPrice: Number(product.listPrice ?? product.price) || 0,
    effectivePrice: Number(product.effectivePrice ?? product.price) || 0,
    discountPercent: product.discountPercent || 0,
    hasDiscount: Boolean(product.hasDiscount),
    qty: 1,
    category: product.category || product.source_collection || "",
    image: product.image || product.images?.[0] || "",
    productId: productId ? String(productId) : "",
  };
}

function skuKey(sku) {
  return sku ? String(sku).toUpperCase() : "";
}

export function CartProvider({ children }) {
  const [items, setItems] = useState(loadStoredItems);
  const [drawerOpen, setDrawerOpen] = useState(false);

  const getQty = useCallback(
    (sku) => {
      const key = skuKey(sku);
      if (!key) return 0;
      return items.find((i) => i.sku === key)?.qty ?? 0;
    },
    [items]
  );

  const addItem = useCallback((product, { openDrawer = true } = {}) => {
    const entry = normalizeProduct(product);
    if (!entry) return;

    setItems((prev) => {
      const existing = prev.find((i) => i.sku === entry.sku);
      const next = existing
        ? prev.map((i) =>
            i.sku === entry.sku
              ? { ...i, qty: i.qty + 1, productId: i.productId || entry.productId }
              : i
          )
        : [...prev, entry];
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
    if (openDrawer) setDrawerOpen(true);
  }, []);

  const removeItem = useCallback((sku) => {
    const key = skuKey(sku);
    if (!key) return;
    setItems((prev) => {
      const next = prev.filter((i) => i.sku !== key);
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const updateQty = useCallback((sku, qty) => {
    const key = skuKey(sku);
    if (!key) return;
    setItems((prev) => {
      const next =
        qty < 1
          ? prev.filter((i) => i.sku !== key)
          : prev.map((i) => (i.sku === key ? { ...i, qty } : i));
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        /* ignore */
      }
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch {
      /* ignore */
    }
  }, []);
  const openCart = useCallback(() => setDrawerOpen(true), []);
  const closeCart = useCallback(() => setDrawerOpen(false), []);

  const total = useMemo(
    () => items.reduce((sum, i) => sum + (i.price || 0) * i.qty, 0),
    [items]
  );
  const itemCount = useMemo(
    () => items.reduce((sum, i) => sum + i.qty, 0),
    [items]
  );

  const value = useMemo(
    () => ({
      items,
      total,
      itemCount,
      drawerOpen,
      getQty,
      addItem,
      removeItem,
      updateQty,
      clearCart,
      openCart,
      closeCart,
    }),
    [
      items,
      total,
      itemCount,
      drawerOpen,
      getQty,
      addItem,
      removeItem,
      updateQty,
      clearCart,
      openCart,
      closeCart,
    ]
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used within CartProvider");
  return ctx;
}
