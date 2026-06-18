/**
 * src/components/ui/badge.jsx  — shadcn/ui Badge
 *
 * Small inline label for status, tags, counts, or metadata.
 *
 * Variants:
 *   default     → filled (primary colour)
 *   secondary   → muted grey fill
 *   destructive → red — for errors, warnings, "out of stock"
 *   outline     → border only, transparent fill
 *
 * Usage:
 *   import { Badge } from "@/components/ui/badge";
 *   <Badge>NEW</Badge>
 *   <Badge variant="outline">Limited</Badge>
 *   <Badge variant="destructive">Out of Stock</Badge>
 */

import * as React from "react";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

// Badge variants — same pattern as Button using cva
const badgeVariants = cva(
  // Base — applied to all badges
  "inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2",
  {
    variants: {
      variant: {
        default:     "border-transparent bg-primary text-primary-foreground hover:bg-primary/80",
        secondary:   "border-transparent bg-secondary text-secondary-foreground hover:bg-secondary/80",
        destructive: "border-transparent bg-destructive text-destructive-foreground hover:bg-destructive/80",
        outline:     "text-foreground",
      },
    },
    defaultVariants: { variant: "default" },
  }
);

/**
 * Badge component
 *
 * @param {object} props
 * @param {string} [props.variant="default"] — visual style
 * @param {string} [props.className]         — additional Tailwind classes
 */
function Badge({ className, variant, ...props }) {
  return (
    <div className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}

export { Badge, badgeVariants };
