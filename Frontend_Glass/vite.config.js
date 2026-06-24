/**
 * vite.config.js
 *
 * Vite build configuration for The Rangoli frontend.
 *
 * Plugins:
 *  - @vitejs/plugin-react  → Babel-based React fast-refresh + JSX transform
 *  - @tailwindcss/vite     → Tailwind v4 first-party Vite plugin
 *                            (replaces postcss + tailwind.config.js approach)
 *
 * Path alias:
 *  - "@" maps to "./src"
 *    Required by shadcn/ui — all component imports use "@/components/ui/..."
 *    so Vite needs to resolve "@" → the src directory at build time.
 *
 * Note: shadcn/ui components live at src/components/ui/ and are imported
 * throughout the app as "@/components/ui/<component>".
 */

import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";
import path from "path";
import { fileURLToPath } from "url";

// __dirname equivalent in ESM
const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  plugins: [
    react(),        // React fast-refresh + JSX transform
    tailwindcss(),  // Tailwind v4 — reads CSS @import "tailwindcss" directly
  ],
  server: {
    port: 5175,
    // Proxy /api → Backend_RAG (:3001) — RangoliRAG.products catalog
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/aqua-api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        timeout: 180_000,
        proxyTimeout: 180_000,
        rewrite: (path) => path.replace(/^\/aqua-api/, ""),
      },
    },
  },
  preview: {
    port: 5175,
    proxy: {
      "/api": {
        target: "http://localhost:3001",
        changeOrigin: true,
      },
      "/aqua-api": {
        target: "http://127.0.0.1:8000",
        changeOrigin: true,
        timeout: 180_000,
        proxyTimeout: 180_000,
        rewrite: (path) => path.replace(/^\/aqua-api/, ""),
      },
    },
  },
  resolve: {
    alias: {
      // "@" → "./src"  (needed for shadcn/ui component paths)
      "@": path.resolve(__dirname, "./src"),
    },
  },
});
