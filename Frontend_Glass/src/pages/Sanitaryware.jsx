import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { sanitarywaredFilters } from "../config/sanitarywaredFilters";
import { getProducts } from "../api/products";
import Footer from "../sections/Footer";

export default function Sanitaryware() {
  const fetchFn = useCallback(
    (filters, page) => getProducts("sanitaryware", filters, page),
    []
  );

  return (
    <>
      <ProductGrid
        category="Sanitaryware"
        apiCategory="sanitaryware"
        filterConfig={sanitarywaredFilters}
        fetchFn={fetchFn}
        heroDescription="Choose WC suites that stay quiet, clean, and dependable — year after year."
        detailPath="/sanitaryware"
        cardSubtitle={(p) => p.collection || ""}
      />
      <Footer withTopRule />
    </>
  );
}