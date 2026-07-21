import { useEffect } from "react";
import { useLocation } from "react-router-dom";

/** Scroll window to top whenever the route pathname changes. */
export default function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
    // Clear stuck mobile “page recede” overlay after navigation
    const root = document.getElementById("app-shell-content");
    root?.classList.remove("mobile-overlay-active");
  }, [pathname]);

  return null;
}
