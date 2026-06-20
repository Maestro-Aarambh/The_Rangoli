import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { faucetFilters } from "../config/faucetFilters";
import { getProducts } from "../api/products";
import Footer from "../sections/Footer";

export default function Faucets() {
  const fetchFn = useCallback(
    (filters, page) => getProducts("faucets", filters, page),
    []
  );

  return (
    <>
      <ProductGrid
        category="Faucets"
        apiCategory="faucets"
        filterConfig={faucetFilters}
        fetchFn={fetchFn}
        heroDescription="Pick the finish and flow that completes your bathroom — without install-day surprises."
        detailPath="/faucets"
        cardSubtitle={(p) => p.collection || ""}
      />
      <Footer withTopRule />
    </>
  );
}
