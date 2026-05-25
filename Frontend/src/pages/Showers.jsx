import ProductGrid from "../components/product/ProductGrid";
import { showerFilters } from "../config/showerFilters";
import { getProducts } from "../api/products";

export default function Showers() {
  return (
    <ProductGrid
      category="Showers"
      filterConfig={showerFilters}
      fetchFn={(filters) => getProducts("showers", filters)}
      heroDescription="Modern shower systems and premium fittings for the architectural bathroom."
      detailPath="/showers"
      cardSubtitle={(p) => p.mountingType || ""}
    />
  );
}
