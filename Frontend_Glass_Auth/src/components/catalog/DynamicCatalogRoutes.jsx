import { Route } from "react-router-dom";
import { useCatalog } from "@/context/CatalogContext";
import CatalogCategoryPage from "@/pages/CatalogCategoryPage";
import ProductDetailPage from "@/pages/ProductDetailPage";

/**
 * Returns <Route> elements for each catalogue aisle.
 * Must be spread inside <Routes> — not wrapped in a custom component.
 *
 * Always register from current `categories` (fallback or API). Never return null
 * while loading — dropping routes mid-session causes blank / unmatched navigations.
 */
export function useCatalogRouteElements() {
  const { categories } = useCatalog();

  return categories.flatMap((category) => [
    <Route
      key={`${category.apiSlug}-list`}
      path={category.apiSlug}
      element={<CatalogCategoryPage apiSlug={category.apiSlug} />}
    />,
    <Route
      key={`${category.apiSlug}-detail`}
      path={`${category.apiSlug}/:id`}
      element={<ProductDetailPage apiSlug={category.apiSlug} />}
    />,
  ]);
}
