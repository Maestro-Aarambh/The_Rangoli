import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Palette } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ThemeSwatch, useTheme } from "@/theme";

function useMenuPosition(open, anchorRef) {
  const [pos, setPos] = useState(null);

  const update = useCallback(() => {
    const el = anchorRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setPos({
      top: rect.bottom + 8,
      right: Math.max(8, window.innerWidth - rect.right),
    });
  }, [anchorRef]);

  useEffect(() => {
    if (!open) {
      setPos(null);
      return;
    }
    update();
    window.addEventListener("resize", update);
    window.addEventListener("scroll", update, true);
    return () => {
      window.removeEventListener("resize", update);
      window.removeEventListener("scroll", update, true);
    };
  }, [open, update]);

  return pos;
}

/** Navbar dropdown — pick a site-wide theme (portaled to avoid nav clipping). */
export default function ThemeSwitcher() {
  const { theme, currentTheme, setTheme, themes } = useTheme();
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);
  const menuPos = useMenuPosition(open, rootRef);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      const menu = document.getElementById("theme-switcher-menu");
      if (
        !rootRef.current?.contains(e.target) &&
        !menu?.contains(e.target)
      ) {
        setOpen(false);
      }
    };
    const onKey = (e) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const menu =
    open &&
    menuPos &&
    createPortal(
      <div
        id="theme-switcher-menu"
        role="listbox"
        aria-label="Select theme"
        style={{ top: menuPos.top, right: menuPos.right }}
        className="theme-switcher-menu theme-dropdown elevation-popover fixed z-[100] w-52 py-1"
      >
        {themes.map((t) => (
          <button
            key={t.id}
            type="button"
            role="option"
            aria-selected={theme === t.id}
            onClick={() => {
              setTheme(t.id);
              setOpen(false);
            }}
            className={[
              "theme-switcher-option w-full text-left px-3 py-2.5 flex items-start gap-2.5 transition-colors",
              theme === t.id
                ? "bg-brand/10 text-ink"
                : "text-muted hover:bg-surface hover:text-ink",
            ].join(" ")}
          >
            <ThemeSwatch colors={t.swatch} />
            <span className="min-w-0">
              <span className="block text-[11px] font-medium tracking-wide text-ink">
                {t.label}
              </span>
              <span className="block text-[10px] text-muted-light mt-0.5">{t.hint}</span>
            </span>
          </button>
        ))}
      </div>,
      document.body
    );

  return (
    <>
      <div ref={rootRef} className="relative">
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-label="Change theme"
          aria-expanded={open}
          aria-haspopup="listbox"
          onClick={() => setOpen((v) => !v)}
          className="gap-1.5 text-[10px] uppercase tracking-[0.12em] px-2"
        >
          <Palette className="w-4 h-4 shrink-0" strokeWidth={1.8} />
          <span className="hidden sm:inline max-w-[5.5rem] truncate">
            {currentTheme?.label ?? "Theme"}
          </span>
        </Button>
      </div>
      {menu}
    </>
  );
}

/** Inline list for mobile drawer */
export function ThemePickerList({ onSelect, inDrawer = false }) {
  const { theme, setTheme, themes } = useTheme();

  return (
    <div className="theme-picker-scroll">
      <ul className="list-none p-0 m-0 flex flex-col gap-0.5">
        {themes.map((t, index) => (
          <li
            key={t.id}
            className="mobile-drawer-stagger"
            style={{ animationDelay: `${index * 40}ms` }}
          >
            <button
              type="button"
              role="option"
              aria-selected={theme === t.id}
              onClick={() => {
                setTheme(t.id);
                onSelect?.();
              }}
              className={[
                "theme-switcher-option w-full text-left py-2.5 px-2 rounded flex items-start gap-2.5 transition-colors",
                inDrawer ? "mobile-drawer-theme-option" : "",
                theme === t.id ? "mobile-drawer-theme-option--active" : "",
              ].join(" ")}
            >
              <ThemeSwatch colors={t.swatch} />
              <span className="min-w-0 flex-1">
                <span className={inDrawer ? "mobile-drawer-link-title block" : "text-[12px] tracking-wide block text-ink"}>
                  {t.label}
                </span>
                <span className={inDrawer ? "mobile-drawer-link-desc block mt-1" : "block text-[10px] text-muted-light mt-0.5"}>
                  {t.hint}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}
