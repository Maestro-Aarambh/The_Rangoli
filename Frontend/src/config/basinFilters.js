/**
 * basinFilters — filter config for the Basins listing page.
 */
export const basinFilters = [
  {
    id: "mountingType",
    label: "Mounting Type",
    type: "checkbox",
    field: "mountingType",
    options: ["Pedestal", "Wall Mounted", "Countertop", "Under Counter", "Semi-Recessed"],
  },
  {
    id: "shape",
    label: "Shape",
    type: "pill",
    field: "attributes.shape",
    options: ["Rectilinear", "Oval", "Organic", "Round", "Square"],
  },
  {
    id: "material",
    label: "Material",
    type: "checkbox",
    field: "attributes.material",
    options: ["Ceramic", "Vitreous China", "Stone", "Glass", "Solid Surface"],
  },
  {
    id: "tap_holes",
    label: "Tap Holes",
    type: "pill",
    field: "attributes.tap_holes",
    options: ["0", "1", "2", "3"],
  },
  {
    id: "price",
    label: "Price",
    type: "range",
    field: "price",
    min: 0,
    max: 150000,
  },
];
