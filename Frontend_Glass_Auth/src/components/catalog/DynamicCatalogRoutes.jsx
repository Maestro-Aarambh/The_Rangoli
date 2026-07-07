import { Route } from "react-router-dom";
import { useCatalog } from "@/context/CatalogContext";
import CatalogCategoryPage from "@/pages/CatalogCategoryPage";
import ProductDetailPage from "@/pages/ProductDetailPage";

/**
 * Returns <Route> elements for each catalogue aisle.
 * Must be spread inside <Routes> — not wrapped in a custom component.
 */
export function useCatalogRouteElements() {
  const { categories, loading } = useCatalog();

  if (loading) return null;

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
