import { createContext, useCallback, useContext, useEffect, useMemo, useRef } from "react";

const MobileOverlayContext = createContext(null);

function applyOverlayClass(count) {
  if (typeof document === "undefined") return;
  const root = document.getElementById("app-shell-content");
  if (!root) return;
  root.classList.toggle("mobile-overlay-active", count > 0);
}

export function MobileOverlayProvider({ children }) {
  const countRef = useRef(0);

  const register = useCallback(() => {
    countRef.current += 1;
    applyOverlayClass(countRef.current);
    return () => {
      countRef.current = Math.max(0, countRef.current - 1);
      applyOverlayClass(countRef.current);
    };
  }, []);

  const value = useMemo(() => ({ register }), [register]);

  useEffect(() => () => applyOverlayClass(0), []);

  return (
    <MobileOverlayContext.Provider value={value}>
      {children}
    </MobileOverlayContext.Provider>
  );
}

export function useMobileOverlay(active) {
  const ctx = useContext(MobileOverlayContext);

  useEffect(() => {
    if (!active || !ctx) return undefined;
    const mq = window.matchMedia("(max-width: 1023px)");
    if (!mq.matches) return undefined;
    return ctx.register();
  }, [active, ctx]);
}
