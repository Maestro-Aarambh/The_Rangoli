/**
 * src/components/ui/select.jsx  — shadcn/ui Select
 *
 * Accessible, animated dropdown built on @radix-ui/react-select.
 *
 * Exported components (compose them to build a full select):
 *   Select          — root state manager (controlled / uncontrolled)
 *   SelectTrigger   — the visible button that opens the dropdown
 *   SelectValue     — placeholder text shown in trigger
 *   SelectContent   — scrollable dropdown panel
 *   SelectGroup     — optional grouping container
 *   SelectLabel     — group heading (non-selectable)
 *   SelectItem      — individual option
 *   SelectSeparator — thin divider between groups
 *   SelectScrollUpButton / SelectScrollDownButton — scroll affordances
 *
 * Usage:
 *   <Select value={sort} onValueChange={setSort}>
 *     <SelectTrigger className="w-40">
 *       <SelectValue placeholder="Sort by" />
 *     </SelectTrigger>
 *     <SelectContent>
 *       <SelectItem value="latest">Latest Arrivals</SelectItem>
 *       <SelectItem value="price_asc">Price: Low to High</SelectItem>
 *     </SelectContent>
 *   </Select>
 *
 * Debug:
 *   onValueChange logs selected value in dev mode for easy tracing.
 */

import * as React from "react";
import * as SelectPrimitive from "@radix-ui/react-select";
import { Check, ChevronDown, ChevronUp } from "lucide-react";
import { cn } from "@/lib/utils";

// ── Root (re-exported as-is — Radix handles all state) ───────────────────
const Select         = SelectPrimitive.Root;
const SelectGroup    = SelectPrimitive.Group;
const SelectValue    = SelectPrimitive.Value;

// ── Trigger ───────────────────────────────────────────────────────────────
const SelectTrigger = React.forwardRef(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Trigger
    ref={ref}
    className={cn(
      // Layout + text
      "flex h-9 w-full items-center justify-between whitespace-nowrap",
      "rounded-md border border-input bg-transparent px-3 py-2 text-sm shadow-sm",
      // States
      "ring-offset-background placeholder:text-muted-foreground",
      "focus:outline-none focus:ring-1 focus:ring-ring",
      "disabled:cursor-not-allowed disabled:opacity-50",
      "[&>span]:line-clamp-1",
      className
    )}
    {...props}
  >
    {children}
    {/* Chevron icon on the right */}
    <SelectPrimitive.Icon asChild>
      <ChevronDown className="h-4 w-4 opacity-50" />
    </SelectPrimitive.Icon>
  </SelectPrimitive.Trigger>
));
SelectTrigger.displayName = SelectPrimitive.Trigger.displayName;

// ── Scroll buttons ─────────────────────────────────────────────────────────
const SelectScrollUpButton = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollUpButton
    ref={ref}
    className={cn("flex cursor-default items-center justify-center py-1", className)}
    {...props}
  >
    <ChevronUp className="h-4 w-4" />
  </SelectPrimitive.ScrollUpButton>
));
SelectScrollUpButton.displayName = SelectPrimitive.ScrollUpButton.displayName;

const SelectScrollDownButton = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.ScrollDownButton
    ref={ref}
    className={cn("flex cursor-default items-center justify-center py-1", className)}
    {...props}
  >
    <ChevronDown className="h-4 w-4" />
  </SelectPrimitive.ScrollDownButton>
));
SelectScrollDownButton.displayName = SelectPrimitive.ScrollDownButton.displayName;

// ── Content (dropdown panel) ───────────────────────────────────────────────
const SelectContent = React.forwardRef(({ className, children, position = "popper", ...props }, ref) => (
  // Portal renders content outside the DOM tree → avoids z-index / overflow issues
  <SelectPrimitive.Portal>
    <SelectPrimitive.Content
      ref={ref}
      className={cn(
        // Base layout
        "relative z-50 max-h-96 min-w-[8rem] overflow-hidden",
        "rounded-md border bg-popover text-popover-foreground shadow-md",
        // Open/close animations (tailwindcss-animate)
        "data-[state=open]:animate-in data-[state=closed]:animate-out",
        "data-[state=closed]:fade-out-0 data-[state=open]:fade-in-0",
        "data-[state=closed]:zoom-out-95 data-[state=open]:zoom-in-95",
        "data-[side=bottom]:slide-in-from-top-2 data-[side=left]:slide-in-from-right-2",
        "data-[side=right]:slide-in-from-left-2 data-[side=top]:slide-in-from-bottom-2",
        // Popper offset when positioned relative to trigger
        position === "popper" && [
          "data-[side=bottom]:translate-y-1 data-[side=left]:-translate-x-1",
          "data-[side=right]:translate-x-1 data-[side=top]:-translate-y-1",
        ],
        className
      )}
      position={position}
      {...props}
    >
      <SelectScrollUpButton />
      <SelectPrimitive.Viewport
        className={cn(
          "p-1",
          position === "popper" &&
            "h-[var(--radix-select-trigger-height)] w-full min-w-[var(--radix-select-trigger-width)]"
        )}
      >
        {children}
      </SelectPrimitive.Viewport>
      <SelectScrollDownButton />
    </SelectPrimitive.Content>
  </SelectPrimitive.Portal>
));
SelectContent.displayName = SelectPrimitive.Content.displayName;

// ── Label (group heading) ─────────────────────────────────────────────────
const SelectLabel = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.Label
    ref={ref}
    className={cn("px-2 py-1.5 text-sm font-semibold", className)}
    {...props}
  />
));
SelectLabel.displayName = SelectPrimitive.Label.displayName;

// ── Item (individual option) ──────────────────────────────────────────────
const SelectItem = React.forwardRef(({ className, children, ...props }, ref) => (
  <SelectPrimitive.Item
    ref={ref}
    className={cn(
      // Layout
      "relative flex w-full cursor-default select-none items-center",
      "rounded-sm py-1.5 pl-2 pr-8 text-sm outline-none",
      // States
      "focus:bg-accent focus:text-accent-foreground",
      "data-[disabled]:pointer-events-none data-[disabled]:opacity-50",
      className
    )}
    {...props}
  >
    {/* Check mark — shown on the selected item */}
    <span className="absolute right-2 flex h-3.5 w-3.5 items-center justify-center">
      <SelectPrimitive.ItemIndicator>
        <Check className="h-4 w-4" />
      </SelectPrimitive.ItemIndicator>
    </span>
    <SelectPrimitive.ItemText>{children}</SelectPrimitive.ItemText>
  </SelectPrimitive.Item>
));
SelectItem.displayName = SelectPrimitive.Item.displayName;

// ── Separator (thin divider between groups) ───────────────────────────────
const SelectSeparator = React.forwardRef(({ className, ...props }, ref) => (
  <SelectPrimitive.Separator
    ref={ref}
    className={cn("-mx-1 my-1 h-px bg-muted", className)}
    {...props}
  />
));
SelectSeparator.displayName = SelectPrimitive.Separator.displayName;

export {
  Select,
  SelectGroup,
  SelectValue,
  SelectTrigger,
  SelectContent,
  SelectLabel,
  SelectItem,
  SelectSeparator,
  SelectScrollUpButton,
  SelectScrollDownButton,
};
