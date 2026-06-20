/**
 * src/components/ui/use-toast.js  — useToast hook
 *
 * Provides a simple toast notification system that wires into the
 * shadcn/ui Toast components (toast.jsx).
 *
 * Architecture:
 *   State is managed in a module-level reducer (outside React) so that
 *   toast() can be called from anywhere — including outside components —
 *   without needing a context provider.
 *
 *   Listeners (one per mounted <Toaster>) subscribe via addToastListener()
 *   and re-render when state changes.
 *
 * API:
 *   const { toast, toasts, dismiss } = useToast();
 *
 *   toast({ title, description, variant, action, duration })
 *     → Shows a toast. Returns { id, dismiss, update }.
 *
 *   dismiss(id?)
 *     → Dismisses one toast (by id) or all toasts.
 *
 *   toasts
 *     → Array of active toast objects for rendering in <Toaster>.
 *
 * Limits:
 *   TOAST_LIMIT = 1 — only 1 toast visible at a time (replace old on new).
 *   TOAST_REMOVE_DELAY = 1 000 000 ms — effectively never auto-removed
 *   from state (Radix handles the exit animation; we remove after it ends).
 *
 * Debug:
 *   Each toast dispatch logs action type + id in DEV mode.
 */

import * as React from "react";

// ── Configuration ─────────────────────────────────────────────────────────
const TOAST_LIMIT        = 1;          // max simultaneous toasts
const TOAST_REMOVE_DELAY = 1_000_000; // ms before removing from state after dismiss

// ── Action types ──────────────────────────────────────────────────────────
const actionTypes = {
  ADD_TOAST:    "ADD_TOAST",
  UPDATE_TOAST: "UPDATE_TOAST",
  DISMISS_TOAST:"DISMISS_TOAST",
  REMOVE_TOAST: "REMOVE_TOAST",
};

// ── ID generator ──────────────────────────────────────────────────────────
let count = 0;
function genId() {
  count = (count + 1) % Number.MAX_SAFE_INTEGER;
  return count.toString();
}

// ── Module-level state (shared across all hook instances) ─────────────────
let memoryState = { toasts: [] };

// Listeners: one per mounted Toaster component
const listeners = [];

function addToastListener(listener) {
  listeners.push(listener);
  return () => {
    const idx = listeners.indexOf(listener);
    if (idx > -1) listeners.splice(idx, 1);
  };
}

// ── Delayed removal map ────────────────────────────────────────────────────
// After a toast is dismissed (open=false), we wait for the exit animation
// before removing it from state entirely.
const toastTimeouts = new Map();

function scheduleRemoval(toastId) {
  // Don't schedule duplicate removal
  if (toastTimeouts.has(toastId)) return;

  const timeout = setTimeout(() => {
    toastTimeouts.delete(toastId);
    dispatch({ type: actionTypes.REMOVE_TOAST, toastId });
  }, TOAST_REMOVE_DELAY);

  toastTimeouts.set(toastId, timeout);
}

// ── Reducer ────────────────────────────────────────────────────────────────
function reducer(state, action) {
  // DEV logging — remove before production if too noisy
  if (import.meta.env.DEV) {
    console.log(`[useToast] action="${action.type}"`, action.toastId ?? "");
  }

  switch (action.type) {
    case actionTypes.ADD_TOAST:
      return {
        ...state,
        // Prepend new toast; trim to TOAST_LIMIT
        toasts: [action.toast, ...state.toasts].slice(0, TOAST_LIMIT),
      };

    case actionTypes.UPDATE_TOAST:
      return {
        ...state,
        toasts: state.toasts.map(t =>
          t.id === action.toast.id ? { ...t, ...action.toast } : t
        ),
      };

    case actionTypes.DISMISS_TOAST: {
      const { toastId } = action;
      // Schedule removal after exit animation for the affected toast(s)
      if (toastId) {
        scheduleRemoval(toastId);
      } else {
        state.toasts.forEach(t => scheduleRemoval(t.id));
      }
      return {
        ...state,
        toasts: state.toasts.map(t =>
          !toastId || t.id === toastId ? { ...t, open: false } : t
        ),
      };
    }

    case actionTypes.REMOVE_TOAST:
      return {
        ...state,
        toasts: action.toastId
          ? state.toasts.filter(t => t.id !== action.toastId)
          : [],
      };

    default:
      return state;
  }
}

// ── Dispatch + notify listeners ────────────────────────────────────────────
function dispatch(action) {
  memoryState = reducer(memoryState, action);
  listeners.forEach(listener => listener(memoryState));
}

// ── Public toast() function ────────────────────────────────────────────────
/**
 * Show a toast notification.
 *
 * @param {object} props
 * @param {string} [props.title]       — bold heading
 * @param {string} [props.description] — supporting text
 * @param {string} [props.variant]     — "default" | "destructive"
 * @param {React.ReactNode} [props.action] — <ToastAction> node
 * @returns {{ id, dismiss, update }}
 */
function toast(props) {
  const id = genId();

  const update  = (updateProps) => dispatch({ type: actionTypes.UPDATE_TOAST, toast: { ...updateProps, id } });
  const dismiss = () => dispatch({ type: actionTypes.DISMISS_TOAST, toastId: id });

  dispatch({
    type: actionTypes.ADD_TOAST,
    toast: {
      ...props,
      id,
      open: true,
      onOpenChange: (open) => { if (!open) dismiss(); },
    },
  });

  return { id, dismiss, update };
}

// ── Hook ───────────────────────────────────────────────────────────────────
/**
 * useToast — access toast state + controls inside a React component.
 *
 * @returns {{ toasts, toast, dismiss }}
 */
function useToast() {
  const [state, setState] = React.useState(memoryState);

  React.useEffect(() => {
    // Subscribe to module-level state changes
    const unsubscribe = addToastListener(setState);
    return unsubscribe; // cleanup on unmount
  }, []);

  return {
    ...state,
    toast,
    dismiss: (toastId) => dispatch({ type: actionTypes.DISMISS_TOAST, toastId }),
  };
}

export { useToast, toast };
