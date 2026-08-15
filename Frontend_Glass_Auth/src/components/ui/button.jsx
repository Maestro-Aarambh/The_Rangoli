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
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "rounded-md text-sm font-medium",
    "transition-all duration-150",
    "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-brand/40 focus-visible:ring-offset-2 focus-visible:ring-offset-transparent",
    "disabled:pointer-events-none disabled:opacity-45 disabled:cursor-not-allowed",
    "active:scale-[0.98] active:duration-75",
    "[&_svg]:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        default:
          "bg-ink text-white hover:bg-ink/90 shadow-sm hover:shadow-md",
        destructive:
          "bg-error text-white hover:bg-error/90",
        outline:
          "border border-line bg-canvas text-ink hover:bg-surface hover:border-brand/40",
        secondary:
          "bg-surface text-ink border border-line hover:bg-canvas",
        ghost:
          "text-ink/80 hover:text-ink hover:bg-surface/80",
        link:
          "text-brand underline-offset-4 hover:underline hover:text-brand-dark",
      },
      size: {
        default: "h-9 px-4 py-2 min-w-[4.5rem]",
        sm:      "h-8 rounded-md px-3 text-xs min-w-[3.5rem]",
        lg:      "h-11 rounded-md px-8 min-w-[5.5rem]",
        icon:    "h-9 w-9 min-w-0",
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
