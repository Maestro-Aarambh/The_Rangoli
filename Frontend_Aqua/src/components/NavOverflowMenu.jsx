import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { EllipsisVertical, ShoppingCart, User, MapPin } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function NavOverflowMenu() {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    if (!open) return;
    const onDoc = (e) => {
      if (!rootRef.current?.contains(e.target)) setOpen(false);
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

  const close = () => setOpen(false);

  return (
    <div ref={rootRef} className="relative">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        className="ui-press"
        aria-label="More options"
        aria-expanded={open}
        aria-haspopup="menu"
        title="More options"
        onClick={() => setOpen((v) => !v)}
      >
        <EllipsisVertical className="w-5 h-5" strokeWidth={1.8} />
      </Button>

      {open && (
        <div
          role="menu"
          aria-label="Account and utilities"
          className="overflow-menu elevation-popover"
        >
          <button
            type="button"
            role="menuitem"
            disabled
            title="Cart — coming soon"
            className="overflow-menu-item"
          >
            <ShoppingCart className="w-4 h-4 shrink-0" strokeWidth={1.8} />
            <span>
              Cart
              <span className="block text-[10px] text-muted-light normal-case tracking-normal">
                Coming soon
              </span>
            </span>
          </button>

          <button
            type="button"
            role="menuitem"
            disabled
            title="Sign in — coming soon"
            className="overflow-menu-item"
          >
            <User className="w-4 h-4 shrink-0" strokeWidth={1.8} />
            <span>
              Sign in
              <span className="block text-[10px] text-muted-light normal-case tracking-normal">
                Coming soon
              </span>
            </span>
          </button>

          <Link
            to="/contact"
            role="menuitem"
            onClick={close}
            className="overflow-menu-item no-underline"
          >
            <MapPin className="w-4 h-4 shrink-0" strokeWidth={1.8} />
            Visit showroom
          </Link>
        </div>
      )}
    </div>
  );
}
