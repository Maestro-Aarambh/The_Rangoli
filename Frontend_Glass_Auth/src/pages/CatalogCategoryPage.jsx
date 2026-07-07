import { useCallback } from "react";
import { Navigate } from "react-router-dom";
import ProductGrid from "@/components/product/ProductGrid";
import { getProducts } from "@/api/products";
import Footer from "@/sections/Footer";
import { useCatalog } from "@/context/CatalogContext";
import { cardSubtitleFor } from "@/lib/catalogDefaults";

/**
 * Single listing page for every catalogue aisle — config comes from the API.
 */
export default function CatalogCategoryPage({ apiSlug }) {
  const { getCategoryBySlug, loading } = useCatalog();
  const category = getCategoryBySlug(apiSlug);

  const fetchFn = useCallback(
    (filters, page) => getProducts(apiSlug, filters, page),
    [apiSlug],
  );

  if (!loading && !category) {
    return <Navigate to="/" replace />;
  }

  if (!category) {
    return (
      <div className="min-h-screen bg-surface pt-24 px-4 animate-pulse">
        <div className="h-8 bg-gray-100 rounded w-48 mb-8" />
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div key={i} className="aspect-square bg-gray-100 rounded" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <>
      <ProductGrid
        category={category.label}
        apiCategory={category.apiSlug}
        filterConfig={category.filterConfig || []}
        fetchFn={fetchFn}
        heroDescription={category.heroDescription || `Browse ${category.label} at The Rangoli.`}
        detailPath={category.route || `/${category.apiSlug}`}
        cardSubtitle={(product) => cardSubtitleFor(category, product)}
      />
      <Footer withTopRule />
    </>
  );
}
