import { useEffect, useState } from "react";
import { AnimatePresence, motion, useMotionValue, useTransform } from "framer-motion";
import { X } from "lucide-react";

/**
 * Variable-height bottom sheet with swipe-to-dismiss.
 * Backdrop parallax: foreground 100%, base layer ~35% on drag.
 */
export default function MobileBottomSheet({
  open,
  onClose,
  title,
  children,
  fullScreen = false,
  ariaLabel,
}) {
  const dragY = useMotionValue(0);
  const backdropShift = useTransform(dragY, [0, 280], [0, 98]);
  const backdropOpacity = useTransform(dragY, [0, 280], [1, 0.35]);
  const [depthBlur, setDepthBlur] = useState(false);

  useEffect(() => {
    if (!open) return;
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    setDepthBlur(true);
    return () => {
      document.body.style.overflow = prev;
      setDepthBlur(false);
      dragY.set(0);
    };
  }, [open, dragY]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="lg:hidden">
          <motion.button
            type="button"
            aria-label="Close sheet"
            className={[
              "mobile-sheet-backdrop",
              depthBlur ? "mobile-sheet-backdrop--depth" : "",
            ].join(" ")}
            style={{ opacity: backdropOpacity, x: backdropShift }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            onClick={onClose}
          />

          <motion.div
            role="dialog"
            aria-modal="true"
            aria-label={ariaLabel || title}
            className={[
              "mobile-sheet-panel",
              fullScreen ? "mobile-sheet-panel--full" : "",
            ].join(" ")}
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            transition={{ type: "spring", damping: 32, stiffness: 340 }}
            drag="y"
            dragConstraints={{ top: 0, bottom: 0 }}
            dragElastic={{ top: 0.05, bottom: 0.35 }}
            style={{ y: dragY }}
            onDragEnd={(_, info) => {
              if (info.offset.y > 100 || info.velocity.y > 400) onClose();
            }}
          >
            {!fullScreen && <div className="mobile-sheet-handle" aria-hidden="true" />}

            {title && (
              <div className="mobile-sheet-header">
                <p className="text-caption text-ink font-medium normal-case tracking-[0.08em]">
                  {title}
                </p>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close"
                  className="touch-target flex items-center justify-center text-muted hover:text-ink ui-press focus-ring"
                >
                  <X className="w-5 h-5" strokeWidth={1.8} />
                </button>
              </div>
            )}

            <div className="mobile-sheet-body">{children}</div>
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
