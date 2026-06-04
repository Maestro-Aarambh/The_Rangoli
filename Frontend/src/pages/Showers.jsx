import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { showerFilters } from "../config/showerFilters";
import { getProducts } from "../api/products";

export default function Showers() {
  const fetchFn = useCallback(
    (filters) => getProducts("showers", filters),
    []
  );

  return (
    <ProductGrid
      category="Showers"
      apiCategory="showers"
      filterConfig={showerFilters}
      fetchFn={fetchFn}
      heroDescription="Modern shower systems and premium fittings for the architectural bathroom."
      detailPath="/showers"
      cardSubtitle={(p) => p.mountingType || ""}
    />
  );
}
