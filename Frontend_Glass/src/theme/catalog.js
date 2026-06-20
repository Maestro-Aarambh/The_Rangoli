import { VALID_THEME_IDS } from "./constants";

/**
 * Theme catalog — metadata for the switcher UI.
 * Visual tokens live in src/styles/themes.css ([data-theme="…"]).
 */
export const THEME_CATALOG = [
  {
    id: "original",
    label: "Original",
    hint: "Warm showroom",
    swatch: ["#faf8f5", "#9a7b4f", "#1a1918"],
  },
  {
    id: "glass",
    label: "Glass",
    hint: "Frosted panels",
    swatch: ["#eef2f5", "#5a8fa8", "#ffffff"],
  },
  {
    id: "liquid-glass",
    label: "Liquid glass",
    hint: "Flowing wet lens",
    swatch: ["#cce0ea", "#4a8fad", "#ffffff"],
  },
  {
    id: "clay",
    label: "Clay",
    hint: "Soft & rounded",
    swatch: ["#eef2f4", "#6a909e", "#f8fafb"],
  },
  {
    id: "skeuomorphism",
    label: "Skeuomorphic",
    hint: "Chrome depth",
    swatch: ["#e8eaec", "#708090", "#fafbfc"],
  },
  {
    id: "neo-brutalism",
    label: "Neo brutalism",
    hint: "Bold blocks",
    swatch: ["#ffffff", "#1a1918", "#5a8fa8"],
  },
];

export function isValidThemeId(id) {
  return VALID_THEME_IDS.includes(id);
}

export function getThemeById(id) {
  return THEME_CATALOG.find((t) => t.id === id) ?? null;
}
