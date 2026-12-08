import { navCategories } from "@/config/navLinks";
import { basinFilters } from "@/config/basinFilters";
import { faucetFilters } from "@/config/faucetFilters";
import { showerFilters } from "@/config/showerFilters";
import { sanitarywaredFilters } from "@/config/sanitarywaredFilters";
import { accessoryFilters } from "@/config/accessoryFilters";
import { pipeFilters } from "@/config/pipeFilters";

/** Reserved app routes — never treated as catalogue slugs. */
export const RESERVED_APP_ROUTES = new Set([
  "admin",
  "about",
  "aqua",
  "login",
  "my-orders",
  "search",
  "contact",
  "showroom-wc",
]);

const FILTER_FALLBACK = {
  basins: basinFilters,
  faucets: faucetFilters,
  showers: showerFilters,
  sanitaryware: sanitarywaredFilters,
  accessories: accessoryFilters,
  pipes: pipeFilters,
};

const HERO_FALLBACK = {
  basins: "Start and end your day at a basin that fits your space, style, and daily routine.",
  faucets: "Pick the finish and flow that completes your bathroom — without install-day surprises.",
  showers: "Find overhead, hand, and body-jet options that match your pressure and layout.",
  sanitaryware: "Wall-hung, floor-mounted, and smart WCs curated for Indian bathrooms.",
  accessories: "Towel racks, health faucets, connection pipes, and the small parts that complete the install.",
  pipes: "PVC and CPVC plumbing pipes in the sizes and pressure ratings your rough-in needs.",
};

const SOURCE_FALLBACK = {
  basins: "basins",
  faucets: "faucets",
  showers: "showers",
  sanitaryware: "sanitarywares",
  accessories: "accessories",
  pipes: "pipes",
};

/** Offline / API-error fallback — mirrors seeded backend defaults. */
export const FALLBACK_CATALOG_CATEGORIES = navCategories.map((item, index) => {
  const apiSlug = item.to.replace(/^\//, "");
  return {
    apiSlug,
    sourceCollection: SOURCE_FALLBACK[apiSlug] || apiSlug,
    label: item.label,
    outcome: item.outcome || "",
    route: item.to,
    heroDescription: HERO_FALLBACK[apiSlug] || "",
    navOrder: index + 1,
    navVisible: true,
    active: true,
    filterConfig: FILTER_FALLBACK[apiSlug] || [
      { id: "brand", label: "Brand", type: "checkbox", field: "brand" },
      { id: "price", label: "Price", type: "range", field: "price" },
    ],
    behaviors: {
      hideFinish: apiSlug === "pipes",
      hideCollection: apiSlug === "pipes" || apiSlug === "sanitaryware",
      cardSubtitleField: apiSlug === "sanitaryware" || apiSlug === "accessories" || apiSlug === "pipes"
        ? "type"
        : "collection",
    },
  };
});

export function toNavItem(category) {
  return {
    label: category.label,
    to: category.route || `/${category.apiSlug}`,
    outcome: category.outcome || "",
    apiSlug: category.apiSlug,
  };
}

export function cardSubtitleFor(category, product) {
  const field = category?.behaviors?.cardSubtitleField || "collection";
  return product?.[field] || product?.type || product?.collection || "";
}
