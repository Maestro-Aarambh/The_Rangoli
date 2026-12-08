import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { pipeFilters } from "../config/pipeFilters";
import { getProducts } from "../api/products";
import Footer from "../sections/Footer";

export default function Pipes() {
  const fetchFn = useCallback(
    (filters, page) => getProducts("pipes", filters, page),
    []
  );

  return (
    <>
      <ProductGrid
        category="Pipes"
        apiCategory="pipes"
        filterConfig={pipeFilters}
        fetchFn={fetchFn}
        heroDescription="PVC and CPVC plumbing pipes from Supreme and Astral — sized and pressure-rated for reliable drainage and hot-water lines."
        detailPath="/pipes"
        cardSubtitle={(p) => [p.material, p.size, p.pressure_rating].filter(Boolean).join(" · ")}
      />
      <Footer withTopRule />
    </>
  );
}
