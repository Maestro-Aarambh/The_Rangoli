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
        heroDescription={
          <>
            Precision-engineered faucets with luxury finishes.
            <br />
            Each piece marries hydraulic excellence with architectural
            <br />
            refinement.
          </>
        }
        detailPath="/faucets"
        cardSubtitle={(p) => p.collection || ""}
      />
      <Footer withTopRule />
    </>
  );
}
