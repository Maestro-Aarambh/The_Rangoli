/**
 * src/lib/utils.js
 *
 * Utility helpers shared across the application.
 *
 * ── cn() ───────────────────────────────────────────────────────────────────
 * The canonical class-name merger used by every shadcn/ui component.
 *
 * Combines two libraries:
 *   - clsx          → merges arrays / objects / conditional class strings
 *   - tailwind-merge → deduplicates conflicting Tailwind utility classes
 *                      e.g. cn("px-2", "px-4") → "px-4"  (last wins)
 *
 * Usage:
 *   cn("base-class", condition && "conditional-class", "override")
 *   cn(baseVariants({ variant }), className)  // used inside shadcn components
 *
 * Why both?
 *   clsx alone keeps duplicates → layout bugs from conflicting utilities.
 *   tailwind-merge alone lacks conditional/array support.
 *   Together they cover all edge cases cleanly.
 */

import { clsx } from "clsx";
import { twMerge } from "tailwind-merge";

/**
 * Merge Tailwind class names, resolving conflicts intelligently.
 *
 * @param {...(string|string[]|Record<string,boolean>|null|undefined)} inputs
 * @returns {string} Merged, deduplicated Tailwind class string
 */
export function cn(...inputs) {
  return twMerge(clsx(inputs));
}
