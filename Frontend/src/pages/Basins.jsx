import ProductGrid from "../components/product/ProductGrid";
import { basinFilters } from "../config/basinFilters";
import { getProducts } from "../api/products";

export default function Basins() {
  return (
    <ProductGrid
      category="Basins"
      filterConfig={basinFilters}
      fetchFn={(filters) => getProducts("basins", filters)}
      heroDescription="Premium ceramic and designer basins. Selected for technical precision and aesthetic purity."
      detailPath="/basins"
      cardSubtitle={(p) => p.mountingType || ""}
    />
  );
}
