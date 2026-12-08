/** Shared spring / easing presets for mobile interactions */

export const springSnappy = { type: "spring", stiffness: 420, damping: 34, mass: 0.85 };
export const springSoft = { type: "spring", stiffness: 280, damping: 32, mass: 0.95 };
export const springSheet = { type: "spring", stiffness: 340, damping: 36, mass: 0.9 };

export const easeOutExpo = [0.22, 1, 0.36, 1];

export const DRAG_DISMISS_OFFSET = 96;
export const DRAG_DISMISS_VELOCITY = 520;
