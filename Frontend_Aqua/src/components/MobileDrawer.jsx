import { useEffect } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { X } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * Slide-in panel for mobile nav / filters. Hidden at lg+ via caller.
 * @param {"left"|"right"} side — edge the panel slides from (default right)
 */
export default function MobileDrawer({ open, onClose, title, children, side = "right" }) {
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
  // Filters (left) stay narrower; menu (right) slightly wider — avoid w-full (fills entire screen)
  const panelWidth = fromLeft
    ? "w-[min(68vw,15rem)]"
    : "w-[min(72vw,17rem)]";

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] lg:hidden">
          <motion.div
            role="button"
            tabIndex={-1}
            aria-label="Close panel"
            className="absolute inset-0 bg-ink/40"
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
              "absolute top-0 h-full bg-white shadow-xl flex flex-col",
              panelWidth,
              fromLeft ? "left-0" : "right-0",
            ].join(" ")}
          >
            <div className="flex items-center justify-between border-b border-line px-3 py-3.5 sm:px-4 sm:py-4 shrink-0">
              <p className="text-[11px] uppercase tracking-[0.25em] text-ink font-medium">
                {title}
              </p>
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
            <div className="flex-1 overflow-y-auto px-3 py-5 sm:px-4 sm:py-6">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
