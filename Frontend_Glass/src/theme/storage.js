import { DEFAULT_THEME_ID, LEGACY_THEME_MAP, STORAGE_KEY } from "./constants";
import { isValidThemeId } from "./catalog";

/** Normalize stored / legacy ids to a valid theme id */
export function resolveThemeId(id) {
  if (!id) return DEFAULT_THEME_ID;
  const mapped = LEGACY_THEME_MAP[id] ?? id;
  return isValidThemeId(mapped) ? mapped : DEFAULT_THEME_ID;
}

/** Read theme id from localStorage (browser only) */
export function loadStoredThemeId() {
  if (typeof window === "undefined") return DEFAULT_THEME_ID;
  return resolveThemeId(localStorage.getItem(STORAGE_KEY));
}

/** Persist theme id */
export function saveThemeId(id) {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, id);
}

/** Set data-theme on <html> — CSS tokens in themes.css react to this */
export function applyThemeToDocument(id) {
  if (typeof document === "undefined") return;
  document.documentElement.setAttribute("data-theme", resolveThemeId(id));
}

/**
 * Call before React mount to avoid a flash of the wrong theme.
 * ThemeProvider keeps document + storage in sync after that.
 */
export function bootstrapTheme() {
  applyThemeToDocument(loadStoredThemeId());
}
