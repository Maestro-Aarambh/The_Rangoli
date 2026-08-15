import { useEffect } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion, useDragControls } from "framer-motion";
import { X } from "lucide-react";
import { useMobileOverlay } from "@/context/MobileOverlayContext";
import {
  DRAG_DISMISS_OFFSET,
  DRAG_DISMISS_VELOCITY,
  springSheet,
} from "@/lib/motionPresets";

/**
 * Mobile bottom / edge sheet with spring physics and swipe-to-dismiss.
 * Portaled to document.body so fixed positioning is never broken by ancestors.
 */
export default function MobileSheet({
  open,
  onClose,
  title,
  children,
  side = "bottom",
  fullScreen = false,
  className = "",
  panelClassName = "",
  showHandle = true,
  recedePage = true,
}) {
  const dragControls = useDragControls();
  const dragAxis = side === "bottom" ? "y" : "x";
  useMobileOverlay(open && recedePage);

  useEffect(() => {
    if (!open) return undefined;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, [open]);

  const initial =
    side === "bottom" ? { y: "100%" } : { x: side === "left" ? "-100%" : "100%" };

  const anchor =
    side === "bottom"
      ? "bottom-0 left-0 right-0"
      : side === "left"
        ? "left-0 top-0 h-full"
        : "right-0 top-0 h-full";

  const dismissIfNeeded = (_event, info) => {
    const o = side === "bottom" ? info.offset.y : info.offset.x;
    const v = side === "bottom" ? info.velocity.y : info.velocity.x;
    const dragOut =
      side === "left"
        ? o < -DRAG_DISMISS_OFFSET || v < -DRAG_DISMISS_VELOCITY
        : o > DRAG_DISMISS_OFFSET || v > DRAG_DISMISS_VELOCITY;
    if (dragOut) onClose?.();
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <AnimatePresence>
      {open && (
        <div
          key="mobile-sheet-root"
          className={`fixed inset-0 z-[100] lg:hidden ${className}`}
        >
          <motion.button
            type="button"
            aria-label="Close panel"
            className="absolute inset-0 bg-ink/45 mobile-drawer-backdrop mobile-drawer-backdrop--open"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.22 }}
            onClick={onClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={title}
            drag={dragAxis}
            dragControls={dragControls}
            dragListener={side !== "bottom"}
            dragConstraints={{ top: 0, bottom: 0, left: 0, right: 0 }}
            dragElastic={0.14}
            onDragEnd={dismissIfNeeded}
            initial={initial}
            animate={{ x: 0, y: 0 }}
            exit={initial}
            transition={springSheet}
            className={[
              "mobile-drawer-panel absolute z-10 flex flex-col shadow-2xl bg-surface",
              anchor,
              fullScreen ? "h-[100dvh] max-h-[100dvh] rounded-none" : "",
              side === "bottom" && !fullScreen ? "max-h-[92dvh] rounded-t-2xl" : "",
              side !== "bottom" ? "w-[min(94vw,22rem)] h-full" : "",
              panelClassName,
            ]
              .filter(Boolean)
              .join(" ")}
          >
            {side === "bottom" && showHandle && (
              <div
                className="flex justify-center pt-2 pb-1 shrink-0 cursor-grab active:cursor-grabbing touch-none"
                onPointerDown={(e) => dragControls.start(e)}
              >
                <span className="w-10 h-1 rounded-full bg-line" aria-hidden />
              </div>
            )}

            {title && (
              <div className="flex items-center justify-between border-b border-line px-4 py-3 shrink-0">
                <p className="text-caption text-ink font-medium">{title}</p>
                <button
                  type="button"
                  onClick={onClose}
                  className="p-2 -mr-1 text-muted hover:text-ink ui-press"
                  aria-label="Close"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>
            )}

            <div className="flex-1 min-h-0 flex flex-col overflow-hidden">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
