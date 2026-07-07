import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import { fetchCatalogCategories } from "@/api/catalogCategories";
import {
  FALLBACK_CATALOG_CATEGORIES,
  RESERVED_APP_ROUTES,
  toNavItem,
} from "@/lib/catalogDefaults";

const CatalogContext = createContext(null);

export function CatalogProvider({ children }) {
  const [categories, setCategories] = useState(FALLBACK_CATALOG_CATEGORIES);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const refresh = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await fetchCatalogCategories();
      setCategories(data.length ? data : FALLBACK_CATALOG_CATEGORIES);
    } catch (err) {
      setError(err.message || "Failed to load catalogue categories");
      setCategories(FALLBACK_CATALOG_CATEGORIES);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  useEffect(() => {
    const onRefresh = () => refresh();
    window.addEventListener("catalog:refresh", onRefresh);
    return () => window.removeEventListener("catalog:refresh", onRefresh);
  }, [refresh]);

  const navCategories = useMemo(
    () =>
      [...categories]
        .filter((c) => c.navVisible !== false && c.active !== false)
        .sort((a, b) => (a.navOrder ?? 0) - (b.navOrder ?? 0))
        .map(toNavItem),
    [categories],
  );

  const getCategoryBySlug = useCallback(
    (slug) => categories.find((c) => c.apiSlug === String(slug || "").toLowerCase()) || null,
    [categories],
  );

  const isCatalogSlug = useCallback(
    (slug) => {
      const normalized = String(slug || "").toLowerCase();
      if (!normalized || RESERVED_APP_ROUTES.has(normalized)) return false;
      return Boolean(getCategoryBySlug(normalized));
    },
    [getCategoryBySlug],
  );

  const value = useMemo(
    () => ({
      categories,
      navCategories,
      loading,
      error,
      refresh,
      getCategoryBySlug,
      isCatalogSlug,
    }),
    [categories, navCategories, loading, error, refresh, getCategoryBySlug, isCatalogSlug],
  );

  return (
    <CatalogContext.Provider value={value}>
      {children}
    </CatalogContext.Provider>
  );
}

export function useCatalog() {
  const ctx = useContext(CatalogContext);
  if (!ctx) {
    throw new Error("useCatalog must be used within CatalogProvider");
  }
  return ctx;
}
