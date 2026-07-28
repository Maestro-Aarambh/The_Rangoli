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
    port: 5176,
    // Proxy /api → Backend_RAG-with-phone-otp-auth_3 (:3001)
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
    port: 5176,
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
  build: {
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (!id.includes("node_modules")) return undefined;
          if (id.includes("framer-motion")) return "motion";
          if (id.includes("react-markdown") || id.includes("remark") || id.includes("mdast")) {
            return "markdown";
          }
          if (id.includes("@radix-ui")) return "radix";
          if (
            id.includes("react-dom") ||
            id.includes("react-router") ||
            id.includes("/react/") ||
            id.endsWith("/react/index.js")
          ) {
            return "react-vendor";
          }
          return "vendor";
        },
      },
    },
  },
});
