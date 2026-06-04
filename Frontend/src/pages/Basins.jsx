import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { basinFilters } from "../config/basinFilters";
import { getProducts } from "../api/products";

export default function Basins() {
  const fetchFn = useCallback(
    (filters) => getProducts("basins", filters),
    []
  );

  return (
    <ProductGrid
      category="Basins"
      apiCategory="basins"
      filterConfig={basinFilters}
      fetchFn={fetchFn}
      heroDescription="Premium ceramic and designer basins. Selected for technical precision and aesthetic purity."
      detailPath="/basins"
      cardSubtitle={(p) => p.mountingType || ""}
    />
  );
}
