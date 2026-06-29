import { useCallback } from "react";
import ProductGrid from "../components/product/ProductGrid";
import { accessoryFilters } from "../config/accessoryFilters";
import { getProducts } from "../api/products";
import Footer from "../sections/Footer";

export default function Accessories() {
  const fetchFn = useCallback(
    (filters, page) => getProducts("accessories", filters, page),
    []
  );

  return (
    <>
      <ProductGrid
        category="Accessories"
        apiCategory="accessories"
        filterConfig={accessoryFilters}
        fetchFn={fetchFn}
        heroDescription="Finish the install with connection pipes, health faucets, gratings, and the small parts that hold a bathroom together."
        detailPath="/accessories"
        cardSubtitle={(p) => p.collection || p.type || ""}
      />
      <Footer withTopRule />
    </>
  );
}
