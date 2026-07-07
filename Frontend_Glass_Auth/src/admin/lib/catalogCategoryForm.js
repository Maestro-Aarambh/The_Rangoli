/** Shared helpers for the owner-friendly category admin form. */

export const FILTER_PRESETS = [
  { key: "brand", label: "Brand", type: "checkbox", field: "brand" },
  { key: "price", label: "Price", type: "range", field: "price" },
  { key: "finish", label: "Finish / colour", type: "checkbox", field: "finish" },
  { key: "collection", label: "Collection / range", type: "checkbox", field: "collection" },
  { key: "type", label: "Product type", type: "checkbox", field: "type" },
  { key: "mounting_type", label: "Mounting type", type: "checkbox", field: "mounting_type" },
  { key: "material", label: "Material", type: "checkbox", field: "material" },
  { key: "shape", label: "Shape", type: "pill", field: "shape" },
  { key: "dimensions", label: "Size / dimensions", type: "checkbox", field: "dimensions" },
  { key: "handle_type", label: "Handle type", type: "pill", field: "handle_type" },
  { key: "flow_type", label: "Flow type", type: "checkbox", field: "flow_type" },
];

export const SPEC_FIELD_SUGGESTIONS = [
  "Mounting type",
  "Shape",
  "Dimensions",
  "Material",
  "Product type",
  "Finish",
  "Collection",
];

const SPEC_FIELD_LABELS = {
  mounting_type: "Mounting type",
  shape: "Shape",
  dimensions: "Dimensions",
  material: "Material",
  type: "Product type",
  finish: "Finish",
  collection: "Collection",
  tap_hole: "Tap holes",
  tier: "Range / tier",
  placement_type: "Placement",
  handle_type: "Handle type",
  body_type: "Body type",
  configuration: "Configuration",
  installation_type: "Installation type",
  flow_type: "Flow type",
  control_type: "Control type",
  trap_type: "Trap type",
  rim_type: "Rim type",
  flushing_system: "Flushing system",
  rough_in_distance: "Rough-in distance",
  length: "Length",
  size: "Size",
};

export function slugifyUrl(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .replace(/-+/g, "-");
}

export function slugifyField(text) {
  return String(text || "")
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "")
    .replace(/_+/g, "_");
}

export function humanizeFieldKey(key) {
  const normalized = String(key || "").trim();
  if (!normalized) return "";
  if (SPEC_FIELD_LABELS[normalized]) return SPEC_FIELD_LABELS[normalized];
  return normalized
    .split("_")
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

const FILTER_DISPLAY_LABELS = {
  brand: "Brand",
  price: "Price",
  finish: "Finish",
  collection: "Collection",
  type: "Product type",
  mounting_type: "Mounting type",
  material: "Material",
  shape: "Shape",
  dimensions: "Size / dimensions",
  handle_type: "Handle type",
  flow_type: "Flow type",
};

export function buildFilterConfig(selectedKeys, customFilters = []) {
  const presetFilters = FILTER_PRESETS.filter((preset) => selectedKeys.includes(preset.key)).map(
    (preset) => ({
      id: preset.field,
      label: FILTER_DISPLAY_LABELS[preset.field] || preset.label,
      type: preset.type,
      field: preset.field,
    }),
  );

  const custom = (customFilters || [])
    .map((row) => {
      const label = String(row.label || "").trim();
      if (!label) return null;
      const field = slugifyField(label);
      if (!field) return null;
      return {
        id: field,
        label,
        type: row.type || "checkbox",
        field,
      };
    })
    .filter(Boolean);

  return [...presetFilters, ...custom];
}

export function splitFilterConfig(filterConfig = []) {
  const selectedKeys = [];
  const customFilters = [];

  for (const filter of filterConfig) {
    const matchingPreset = FILTER_PRESETS.find(
      (preset) => preset.field === filter.field && preset.type === filter.type,
    );
    if (matchingPreset) {
      if (!selectedKeys.includes(matchingPreset.key)) selectedKeys.push(matchingPreset.key);
      continue;
    }
    customFilters.push({
      label: filter.label || humanizeFieldKey(filter.field),
      type: filter.type || "checkbox",
    });
  }

  return { selectedKeys, customFilters };
}

export function buildPayloadFromSimpleForm(form) {
  const label = String(form.label || "").trim();
  if (!label) throw new Error("Please enter a category name.");

  const apiSlug = String(form.apiSlug || slugifyUrl(label)).trim().toLowerCase();
  if (!apiSlug) throw new Error("Could not create a web address from that name. Try a simpler name.");

  const sourceCollection = String(form.sourceCollection || apiSlug.replace(/-/g, "_")).trim().toLowerCase();
  const filterConfig = buildFilterConfig(form.selectedFilters || [], form.customFilters || []);
  const specFields = (form.specFieldLabels || [])
    .map((item) => slugifyField(item))
    .filter(Boolean);

  return {
    apiSlug,
    sourceCollection,
    label,
    outcome: String(form.outcome || "").trim(),
    heroDescription: String(form.heroDescription || "").trim(),
    navOrder: Number(form.navOrder) || 0,
    navVisible: Boolean(form.navVisible),
    active: Boolean(form.active),
    specFields,
    filterConfig,
    behaviors: {
      hideFinish: Boolean(form.hideFinish),
      hideCollection: !form.selectedFilters?.includes("collection"),
      cardSubtitleField: form.selectedFilters?.includes("collection") ? "collection" : "type",
    },
  };
}

export function categoryToSimpleForm(category) {
  if (!category) {
    return {
      label: "",
      outcome: "",
      heroDescription: "",
      navOrder: 0,
      navVisible: true,
      active: true,
      selectedFilters: ["brand", "price"],
      customFilters: [],
      specFieldLabels: [],
      hideFinish: false,
      apiSlug: "",
      sourceCollection: "",
      slugLocked: false,
    };
  }

  const { selectedKeys, customFilters } = splitFilterConfig(category.filterConfig || []);

  return {
    label: category.label || "",
    outcome: category.outcome || "",
    heroDescription: category.heroDescription || "",
    navOrder: category.navOrder ?? 0,
    navVisible: category.navVisible !== false,
    active: category.active !== false,
    selectedFilters: selectedKeys.length ? selectedKeys : ["brand", "price"],
    customFilters,
    specFieldLabels: (category.specFields || []).map(humanizeFieldKey),
    hideFinish: Boolean(category.behaviors?.hideFinish),
    apiSlug: category.apiSlug || "",
    sourceCollection: category.sourceCollection || "",
    slugLocked: true,
  };
}
