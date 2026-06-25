/**
 * Theme module — single entry point for theme logic across the site.
 *
 *   bootstrapTheme()   → call in main.jsx before React mount
 *   ThemeProvider      → wrap app in App.jsx
 *   useTheme()         → read / change theme in any component
 *   THEME_CATALOG      → theme metadata for UI
 *
 * CSS tokens: src/styles/themes.css (driven by html[data-theme])
 */

export { STORAGE_KEY, DEFAULT_THEME_ID, VALID_THEME_IDS } from "./constants";
export { THEME_CATALOG, getThemeById, isValidThemeId } from "./catalog";
export {
  resolveThemeId,
  loadStoredThemeId,
  saveThemeId,
  applyThemeToDocument,
  bootstrapTheme,
} from "./storage";
export { ThemeProvider, useTheme } from "./ThemeContext";
export { default as ThemeSwatch } from "./ThemeSwatch";
