import ProductGrid from "../components/product/ProductGrid";
import { faucetFilters } from "../config/faucetFilters";
import { getProducts } from "../api/products";

export default function Faucets() {
  return (
    <ProductGrid
      category="Faucets"
      filterConfig={faucetFilters}
      fetchFn={(filters) => getProducts("faucets", filters)}
      heroDescription="Precision-engineered faucets with luxury finishes. Each piece marries hydraulic excellence with architectural refinement."
      detailPath="/faucets"
      cardSubtitle={(p) => p.mountingType || ""}
    />
  );
}
