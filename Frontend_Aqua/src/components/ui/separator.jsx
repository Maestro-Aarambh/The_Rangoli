/**
 * src/components/ui/separator.jsx  — shadcn/ui Separator
 *
 * A thin divider line, built on @radix-ui/react-separator for
 * proper ARIA role="separator" semantics.
 *
 * Props:
 *   orientation  "horizontal" | "vertical"  (default: "horizontal")
 *   decorative   boolean — when true, hidden from screen readers
 *
 * Usage:
 *   import { Separator } from "@/components/ui/separator";
 *   <Separator />                         // full-width horizontal line
 *   <Separator orientation="vertical" />  // vertical divider in flex row
 */

import * as React from "react";
import * as SeparatorPrimitive from "@radix-ui/react-separator";
import { cn } from "@/lib/utils";

const Separator = React.forwardRef(
  ({ className, orientation = "horizontal", decorative = true, ...props }, ref) => (
    <SeparatorPrimitive.Root
      ref={ref}
      decorative={decorative}
      orientation={orientation}
      className={cn(
        "shrink-0 bg-border",
        // Horizontal → full width, 1px tall; Vertical → full height, 1px wide
        orientation === "horizontal" ? "h-[1px] w-full" : "h-full w-[1px]",
        className
      )}
      {...props}
    />
  )
);

Separator.displayName = SeparatorPrimitive.Root.displayName;

export { Separator };
