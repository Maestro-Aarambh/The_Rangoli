import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { showerFilters } from "../config/showerFilters";
import { getProducts } from "../api/products";
import Footer from "../sections/Footer";

export default function Showers() {
  const fetchFn = useCallback(
    (filters, page) => getProducts("showers", filters, page),
    []
  );

  return (
    <>
      <ProductGrid
        category="Showers"
        apiCategory="showers"
        filterConfig={showerFilters}
        fetchFn={fetchFn}
        heroDescription={
          <>
            Precision-engineered shower systems for the modern bathroom.
            <br />
            Each piece crafted for performance and lasting elegance.
          </>
        }
        detailPath="/showers"
        cardSubtitle={(p) => p.collection || ""}
      />
      <Footer withTopRule />
    </>
  );
}