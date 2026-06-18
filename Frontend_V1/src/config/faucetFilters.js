/**
 * faucetFilters — filter structure for the Faucets listing page.
 *
 * Filter IDs must match exactly what the backend accepts as query params
 * AND match the keys returned by GET /api/faucets/filters.
 */
export const faucetFilters = [
  { id: "brand",         label: "Brand",          type: "checkbox", field: "brand" },
  {
    id:    "type",
    label: "Product Type",
    type:  "checkbox",
    field: "type",
  },
  {
    id:    "mounting_type",
    label: "Mounting Type",
    type:  "checkbox",
    field: "mounting_type",
  },
  {
    id:    "collection",
    label: "Collection",
    type:  "checkbox",
    field: "collection",
  },
  {
    id:    "finish",
    label: "Finish",
    type:  "checkbox",
    field: "finish",
  },
  {
    id:    "handle_type",
    label: "Handle Type",
    type:  "pill",
    field: "handle_type",
  },
  {
    id:    "body_type",
    label: "Body Type",
    type:  "pill",
    field: "body_type",
  },
  {
    id:    "configuration",
    label: "Configuration",
    type:  "checkbox",
    field: "configuration",
  },
  {
    id:    "price",
    label: "Price",
    type:  "range",
    field: "price",
  },
];
