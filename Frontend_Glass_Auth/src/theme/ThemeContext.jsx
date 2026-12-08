import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { fetchSiteTheme, updateSiteTheme } from "@/api/siteThemeApi";
import { THEME_CATALOG, getThemeById, isValidThemeId } from "./catalog";
import {
  applyThemeToDocument,
  loadStoredThemeId,
  saveThemeId,
} from "./storage";

const ThemeContext = createContext(null);

export function ThemeProvider({ children }) {
  const [theme, setThemeState] = useState(loadStoredThemeId);
  const [syncing, setSyncing] = useState(false);

  useEffect(() => {
    applyThemeToDocument(theme);
    saveThemeId(theme);
  }, [theme]);

  useEffect(() => {
    let cancelled = false;
    fetchSiteTheme()
      .then(({ theme: serverTheme }) => {
        if (!cancelled && isValidThemeId(serverTheme)) {
          setThemeState(serverTheme);
        }
      })
      .catch(() => {
        /* keep bootstrap/local theme */
      });
    return () => {
      cancelled = true;
    };
  }, []);

  const setTheme = useCallback(async (id) => {
    if (!isValidThemeId(id)) return;
    setThemeState(id);
    setSyncing(true);
    try {
      await updateSiteTheme(id);
    } catch (err) {
      console.warn("[theme] failed to save storefront theme:", err);
    } finally {
      setSyncing(false);
    }
  }, []);

  const value = useMemo(
    () => ({
      theme,
      currentTheme: getThemeById(theme),
      setTheme,
      themes: THEME_CATALOG,
      syncing,
    }),
    [theme, syncing, setTheme],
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
