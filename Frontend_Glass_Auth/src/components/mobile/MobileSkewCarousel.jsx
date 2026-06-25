import { useRef } from "react";
import { motion, useScroll, useTransform } from "framer-motion";

/**
 * Horizontal within-page carousel with edge skew (pseudo-3D ring feel).
 */
export default function MobileSkewCarousel({ children, className = "" }) {
  const ref = useRef(null);
  const { scrollXProgress } = useScroll({ container: ref });

  return (
    <div
      ref={ref}
      className={[
        "flex gap-4 overflow-x-auto snap-x snap-mandatory pb-2 -mx-4 px-4",
        "scrollbar-none overscroll-x-contain mobile-skew-carousel",
        className,
      ].join(" ")}
      style={{ WebkitOverflowScrolling: "touch" }}
    >
      {Array.isArray(children)
        ? children.map((child, i) => (
            <CarouselItem key={i} index={i} total={children.length} scrollXProgress={scrollXProgress}>
              {child}
            </CarouselItem>
          ))
        : children}
    </div>
  );
}

function CarouselItem({ children, index, total, scrollXProgress }) {
  const center = total <= 1 ? 0.5 : index / (total - 1);
  const skew = useTransform(scrollXProgress, (p) => {
    const dist = Math.abs(p - center);
    return `${Math.min(8, dist * 22) * (p > center ? -1 : 1)}deg`;
  });
  const scale = useTransform(scrollXProgress, (p) => {
    const dist = Math.abs(p - center);
    return 1 - Math.min(0.06, dist * 0.14);
  });

  return (
    <motion.div
      style={{ skewY: skew, scale }}
      className="snap-center shrink-0 w-[min(82vw,18rem)] origin-center"
    >
      {children}
    </motion.div>
  );
}
