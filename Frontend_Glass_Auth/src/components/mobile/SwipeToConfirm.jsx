import { useRef, useState } from "react";
import { motion, useMotionValue, useTransform, animate } from "framer-motion";
import { ChevronRight } from "lucide-react";
import { springSnappy } from "@/lib/motionPresets";

/**
 * Horizontal swipe-to-confirm — intentional friction for high-impact actions.
 * Includes tap fallback (interface duality).
 */
export default function SwipeToConfirm({
  label = "Slide to confirm",
  fallbackLabel = "Tap to confirm instead",
  onConfirm,
  disabled = false,
  busy = false,
}) {
  const trackRef = useRef(null);
  const x = useMotionValue(0);
  const [confirmed, setConfirmed] = useState(false);
  const progress = useTransform(x, (v) => {
    const w = trackRef.current?.offsetWidth ?? 280;
    return Math.min(1, Math.max(0, v / (w - 52)));
  });
  const labelOpacity = useTransform(progress, [0, 0.35], [1, 0.2]);

  const reset = () => {
    animate(x, 0, springSnappy);
    setConfirmed(false);
  };

  const complete = async () => {
    if (disabled || busy || confirmed) return;
    setConfirmed(true);
    const w = trackRef.current?.offsetWidth ?? 280;
    await animate(x, w - 52, springSnappy);
    onConfirm?.();
    setTimeout(reset, 600);
  };

  return (
    <div className="space-y-2">
      <div
        ref={trackRef}
        className={`relative h-12 rounded-full border-2 border-ink/20 bg-canvas overflow-hidden select-none ${
          disabled || busy ? "opacity-50 pointer-events-none" : ""
        }`}
      >
        <motion.div
          className="absolute inset-0 bg-brand/10 origin-left"
          style={{ scaleX: progress }}
        />
        <motion.p
          style={{ opacity: labelOpacity }}
          className="absolute inset-0 flex items-center justify-center text-xs font-semibold tracking-wide text-ink pointer-events-none"
        >
          {busy ? "Sending…" : label}
        </motion.p>
        <motion.button
          type="button"
          drag="x"
          dragConstraints={trackRef}
          dragElastic={0.08}
          dragMomentum={false}
          style={{ x }}
          onDragEnd={(_, info) => {
            const w = trackRef.current?.offsetWidth ?? 280;
            if (info.offset.x > w * 0.62 || info.velocity.x > 400) complete();
            else animate(x, 0, springSnappy);
          }}
          className="absolute left-1 top-1 bottom-1 w-10 rounded-full bg-ink text-white flex items-center justify-center shadow-md touch-none"
          aria-label={label}
        >
          <ChevronRight className="w-5 h-5" />
        </motion.button>
      </div>
      <button
        type="button"
        disabled={disabled || busy}
        onClick={complete}
        className="w-full text-[11px] text-muted hover:text-ink underline-offset-2 hover:underline disabled:opacity-40"
      >
        {fallbackLabel}
      </button>
    </div>
  );
}
