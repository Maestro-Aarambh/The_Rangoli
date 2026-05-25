/**
 * showerFilters — filter config for the Showers listing page.
 */
export const showerFilters = [
  {
    id: "mountingType",
    label: "Type",
    type: "checkbox",
    field: "mountingType",
    options: ["Overhead", "Hand Shower", "Body Jets", "Rain Shower", "Thermostatic Panel"],
  },
  {
    id: "finish",
    label: "Finish",
    type: "checkbox",
    field: "attributes.finish",
    options: ["Chrome", "Matte Black", "Brushed Gold", "Brushed Nickel"],
  },
  {
    id: "spray_pattern",
    label: "Spray Pattern",
    type: "pill",
    field: "attributes.spray_pattern",
    options: ["Rain", "Jet", "Mist", "Massage", "Mixed"],
  },
  {
    id: "thermostatic",
    label: "Thermostatic",
    type: "toggle",
    field: "attributes.thermostatic",
  },
  {
    id: "price",
    label: "Price",
    type: "range",
    field: "price",
    min: 0,
    max: 200000,
  },
];
