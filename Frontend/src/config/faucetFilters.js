/**
 * faucetFilters — filter config for the Faucets listing page.
 *
 * Each object describes one filter block in the sidebar.
 * SidebarFilters reads this and renders the right UI automatically.
 *
 * field: "mountingType"          → top-level schema field
 * field: "attributes.finish"     → inside attributes[] array (backend handles the query)
 */
export const faucetFilters = [
  {
    id: "mountingType",
    label: "Mounting Type",
    type: "checkbox",
    field: "mountingType",
    options: ["Wall Mounted", "Deck Mounted", "Floor Mounted", "Concealed"],
  },
  {
    id: "finish",
    label: "Finish",
    type: "checkbox",
    field: "attributes.finish",
    options: ["Chrome", "Matte Black", "Brushed Gold", "Brushed Nickel", "Rose Gold"],
  },
  {
    id: "handle_type",
    label: "Handle Type",
    type: "pill",
    field: "attributes.handle_type",
    options: ["Single Lever", "Dual Handle", "Knob", "Sensor"],
  },
  {
    id: "material",
    label: "Material",
    type: "checkbox",
    field: "attributes.material",
    options: ["Brass", "Stainless Steel", "Zinc Alloy"],
  },
  {
    id: "isMixture",
    label: "Mixer Only",
    type: "toggle",
    field: "isMixture",
  },
  {
    id: "price",
    label: "Price",
    type: "range",
    field: "price",
    min: 0,
    max: 100000,
  },
];
