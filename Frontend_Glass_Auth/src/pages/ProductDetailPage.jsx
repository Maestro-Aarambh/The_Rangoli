import ProductDetail from "@/pages/ProductDetail";

/** Detail route wrapper — category slug is passed from DynamicCatalogRoutes. */
export default function ProductDetailPage({ apiSlug }) {
  return <ProductDetail category={apiSlug} />;
}
