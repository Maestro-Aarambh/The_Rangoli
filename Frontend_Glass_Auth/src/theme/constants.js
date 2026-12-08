/** localStorage key for persisted theme choice */
export const STORAGE_KEY = "rangoli-theme";

/** Default theme when nothing valid is stored */
export const DEFAULT_THEME_ID = "glass";

/** Old theme ids mapped to current ids */
export const LEGACY_THEME_MAP = {
  minimal: "original",
};

/** All supported theme ids (must match catalog + themes.css) */
export const VALID_THEME_IDS = [
  "original",
  "glass",
  "liquid-glass",
  "clay",
  "skeuomorphism",
  "neo-brutalism",
  "neomorphism",
  "maximalism",
  "bento-grid",
  "spatial-ui",
];
