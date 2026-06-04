/**
 * faucetFilters — filter structure for the Faucets listing page.
 *
 * No hardcoded options or min/max values here.
 * Options are fetched from GET /api/faucets/filters and merged in
 * by ProductGrid before being passed to SidebarFilters.
 */
export const faucetFilters = [
  {
    id:    "mountingType",
    label: "Mounting Type",
    type:  "checkbox",
    field: "mountingType",
  },
  {
    id:    "brand",
    label: "Brand",
    type:  "checkbox",
    field: "brand",
  },
  {
    id:    "collectionname",
    label: "Collection",
    type:  "checkbox",
    field: "collectionname",
  },
  {
    id:    "finish",
    label: "Finish",
    type:  "checkbox",
    field: "attributes.finish",
  },
  {
    id:    "handle_type",
    label: "Handle Type",
    type:  "pill",
    field: "attributes.handle_type",
  },
  {
    id:    "material",
    label: "Material",
    type:  "checkbox",
    field: "attributes.material",
  },
  {
    id:    "isMixture",
    label: "Mixer Only",
    type:  "toggle",
    field: "isMixture",
  },
  {
    id:    "price",
    label: "Price",
    type:  "range",
    field: "price",
  },
];