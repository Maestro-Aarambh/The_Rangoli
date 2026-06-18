/**
 * src/components/ui/button.jsx  — shadcn/ui Button
 *
 * A polymorphic, accessible button with variant + size props.
 *
 * Variants (visual style):
 *   default     → filled black background, white text  (primary CTA)
 *   destructive → red background  (delete / irreversible actions)
 *   outline     → transparent with border              (secondary CTA)
 *   secondary   → light grey fill                      (tertiary CTA)
 *   ghost       → no background, subtle hover          (icon buttons, nav)
 *   link        → looks like a hyperlink
 *
 * Sizes:
 *   default → standard h-9 px-4
 *   sm      → compact  h-8 px-3
 *   lg      → large    h-10 px-8
 *   icon    → square   h-9 w-9  (for icon-only buttons)
 *
 * asChild (from Radix @radix-ui/react-slot):
 *   When true, the Button renders its *child* element instead of a <button>,
 *   merging all props (including className, onClick) onto it.
 *   Use this to make a <Link> or <a> look like a button:
 *     <Button asChild><Link to="/shop">Shop Now</Link></Button>
 *
 * Debug / logging:
 *   All onClick events log variant + size to console in dev mode.
 *   Remove the console.log before production if noisy.
 *
 * Usage:
 *   import { Button } from "@/components/ui/button";
 *   <Button variant="outline" size="sm" onClick={fn}>Click me</Button>
 */

import * as React from "react";
import { Slot } from "@radix-ui/react-slot";
import { cva } from "class-variance-authority";
import { cn } from "@/lib/utils";

// ── Variant definitions using class-variance-authority (cva) ──────────────
// cva generates a function that returns the right class string for each
// combination of variant + size props. It handles the base + variant merge.
const buttonVariants = cva(
  // Base classes applied to every Button regardless of variant
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "rounded-md text-sm font-medium",
    "ring-offset-background transition-colors",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2",
    "disabled:pointer-events-none disabled:opacity-50",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default:     "bg-primary text-primary-foreground hover:bg-primary/90",
        destructive: "bg-destructive text-destructive-foreground hover:bg-destructive/90",
        outline:     "border border-input bg-background hover:bg-accent hover:text-accent-foreground",
        secondary:   "bg-secondary text-secondary-foreground hover:bg-secondary/80",
        ghost:       "hover:bg-accent hover:text-accent-foreground",
        link:        "text-primary underline-offset-4 hover:underline",
      },
      size: {
        default: "h-9 px-4 py-2",
        sm:      "h-8 rounded-md px-3 text-xs",
        lg:      "h-10 rounded-md px-8",
        icon:    "h-9 w-9",
      },
    },
    defaultVariants: {
      variant: "default",
      size:    "default",
    },
  }
);

/**
 * Button component
 *
 * @param {object}   props
 * @param {string}   [props.variant="default"]  — visual style
 * @param {string}   [props.size="default"]     — size preset
 * @param {boolean}  [props.asChild=false]      — render child element instead of <button>
 * @param {string}   [props.className]          — extra Tailwind classes (merged via cn)
 * @param {function} [props.onClick]            — click handler
 */
const Button = React.forwardRef(
  ({ className, variant = "default", size = "default", asChild = false, onClick, ...props }, ref) => {

    // In development, log button interactions for easier debugging
    const handleClick = (e) => {
      if (import.meta.env.DEV) {
        console.log(`[Button] clicked — variant="${variant}" size="${size}"`);
      }
      onClick?.(e);
    };

    // asChild: delegate rendering to child element (e.g. <Link>)
    const Comp = asChild ? Slot : "button";

    return (
      <Comp
        ref={ref}
        className={cn(buttonVariants({ variant, size }), className)}
        onClick={handleClick}
        {...props}
      />
    );
  }
);

Button.displayName = "Button";

export { Button, buttonVariants };
