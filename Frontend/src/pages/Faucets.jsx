import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { faucetFilters } from "../config/faucetFilters";
import { getProducts } from "../api/products";

export default function Faucets() {
  const fetchFn = useCallback(
    (filters) => getProducts("faucets", filters),
    []
  );

  return (
    <ProductGrid
      category="Faucets"
      apiCategory="faucets"
      filterConfig={faucetFilters}
      fetchFn={fetchFn}
      heroDescription="Precision-engineered faucets with luxury finishes. Each piece marries hydraulic excellence with architectural refinement."
      detailPath="/faucets"
      cardSubtitle={(p) => p.mountingType || ""}
    />
  );
}