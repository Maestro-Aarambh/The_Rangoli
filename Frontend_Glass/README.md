# Frontend Glass — The Rangoli

Same app as `Frontend_V1`, with a **theme switcher** and a premium palette: white, gray, chrome, black, and water-inspired blue (no purple gradients).

## Themes

| Theme | Style |
|-------|--------|
| **Original** | Warm showroom (`Frontend_V1` look) |
| **Glass** | Frosted panels (default) |
| **Liquid glass** | Flowing wet lens (motion + refraction) |
| **Clay** | Soft rounded shadows |
| **Skeuomorphic** | Chrome gradients & depth |
| **Neo brutalism** | Bold borders & hard shadows |

Choice is saved in `localStorage` (`rangoli-theme`).

## Backend (Backend_V1.1)

Product listings, search, filters, and detail pages call **Backend_V1.1** (`/api` on port **3000**). No changes to the backend are required — Vite proxies API requests in dev.

**Terminal 1 — backend**

```bash
cd Backend_V1.1
npm install
npm run dev
```

**Terminal 2 — frontend**

```bash
cd Frontend_Glass
npm install
npm run dev
```

Open http://localhost:5175 — browse **Faucets**, **Basins**, **Showers**, **Sanitaryware**, or use **Search**.

Optional: copy `.env.example` to `.env` to override `VITE_API_BASE_URL` (default `/api` uses the proxy).

## Run (frontend only)

```bash
cd Frontend_Glass
npm install
npm run dev
```

http://localhost:5175 — use the **palette icon** in the navbar (or **Theme** in the mobile menu).

## Files

```
src/theme/
  index.js           — public API (import from @/theme)
  constants.js       — storage key, default id, valid ids
  catalog.js         — theme labels, hints, swatches
  storage.js         — localStorage + document data-theme
  ThemeContext.jsx   — ThemeProvider + useTheme()
  ThemeSwatch.jsx    — palette preview dots

src/styles/themes.css — CSS variables per theme
src/styles/ux.css     — typography, states, elevation, nav affordances
src/components/ThemeSwitcher.jsx — navbar + mobile pickers
```
