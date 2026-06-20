import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Slide-in panel for mobile nav / filters. Hidden at lg+ via caller.
 * @param {"left"|"right"} side — edge the panel slides from (default right)
 * @param {"menu"|"filters"} variant — menu is wider for category subtext
 */
export default function MobileDrawer({ open, onClose, title, children, side = "right", variant = "menu" }) {
  const fromLeft = side === "left";

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const panelX = fromLeft ? "-100%" : "100%";
  const panelWidth =
    variant === "filters"
      ? "w-[min(68vw,15rem)]"
      : "w-[min(94vw,22rem)]";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <motion.div
            role="button"
            tabIndex={-1}
            aria-label="Close panel"
            className="absolute inset-0 bg-ink/40 mobile-drawer-backdrop mobile-drawer-backdrop--open"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
            onKeyDown={(e) => e.key === "Escape" && onClose()}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            initial={{ x: panelX }}
            animate={{ x: 0 }}
            exit={{ x: panelX }}
            transition={{ type: "tween", duration: 0.28, ease: "easeOut" }}
            className={[
              "mobile-drawer-panel absolute top-0 h-full flex flex-col",
              panelWidth,
              fromLeft ? "left-0 mobile-drawer-panel--left" : "right-0",
            ].join(" ")}
          >
            <div className="flex items-center justify-between border-b border-line px-4 py-3.5 shrink-0">
              <p className="text-caption text-ink font-medium">{title}</p>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close"
                onClick={onClose}
              >
                <X className="w-5 h-5" />
              </Button>
            </div>
            <div className="flex-1 overflow-y-auto overflow-x-hidden px-4 py-5">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
