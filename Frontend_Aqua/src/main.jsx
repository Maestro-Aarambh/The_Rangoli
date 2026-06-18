/**
 * src/main.jsx  — Application entry point
 *
 * Creates the React root and mounts <App> into the #root div defined
 * in index.html.
 *
 * StrictMode:
 *   Enabled in development only (React strips it in production builds).
 *   Effects:
 *     - Double-invokes render + effect functions to surface side-effect bugs
 *     - Warns about deprecated APIs (findDOMNode, legacy context, etc.)
 *     - Helps detect non-idempotent state initialisation
 *
 * index.css:
 *   Imported here so Tailwind v4 (via @tailwindcss/vite) picks up the
 *   @import "tailwindcss" directive and generates utility classes.
 *   shadcn/ui CSS variable tokens (--background, --primary, etc.) are
 *   also declared in index.css and must load before any component renders.
 */

import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";   // Tailwind v4 + shadcn CSS tokens
import App from "./App.jsx";

// Mount the React application
createRoot(document.getElementById("root")).render(
  <StrictMode>
    <App />
  </StrictMode>
);
