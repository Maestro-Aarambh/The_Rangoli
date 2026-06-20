import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { THEME_CATALOG, getThemeById, isValidThemeId } from "./catalog";
import {
  applyThemeToDocument,
  loadStoredThemeId,
  saveThemeId,
} from "./storage";

const ThemeContext = createContext(null);

/**
 * Provides theme state site-wide. Wrap the app once in App.jsx.
 *
 * Usage:
 *   const { theme, currentTheme, setTheme, themes } = useTheme();
 */
export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(loadStoredThemeId);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemeId(theme);
  }, [theme]);

  const setTheme = (id) => {
    if (isValidThemeId(id)) setThemeState(id);
  };

  const value = useMemo(
    () => ({
      /** Active theme id (e.g. "glass") */
      theme,
      /** Full catalog entry for the active theme */
      currentTheme: getThemeById(theme),
      setTheme,
      /** All themes for pickers */
      themes: THEME_CATALOG,
    }),
    [theme],
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const ctx = useContext(ThemeContext);
  if (!ctx) {
    throw new Error("useTheme must be used within ThemeProvider");
  }
  return ctx;
}
