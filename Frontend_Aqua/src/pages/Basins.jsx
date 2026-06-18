import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { basinFilters } from "../config/basinFilters";
import { getProducts } from "../api/products";
import Footer from "../sections/Footer";

export default function Basins() {
  const fetchFn = useCallback(
    (filters, page) => getProducts("basins", filters, page),
    []
  );

  return (
    <>
      <ProductGrid
        category="Basins"
        apiCategory="basins"
        filterConfig={basinFilters}
        fetchFn={fetchFn}
        heroDescription={
          <>
            Thoughtfully crafted basins for every bathroom style.
            <br />
            From wall-hung to freestanding, built for beauty and function.
          </>
        }
        detailPath="/basins"
        cardSubtitle={(p) => p.collection || ""}
      />
      <Footer withTopRule />
    </>
  );
}