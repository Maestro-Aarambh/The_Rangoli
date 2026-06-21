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
| **Neomorphism** | Soft extruded surfaces |
| **Maximalism** | Rich layers & bold contrast |
| **Bento grid** | Modular tile layout |
| **Spatial UI** | Layered depth & floating panels |

Choice is saved in `localStorage` (`rangoli-theme`).

## Backend (Backend_RAG + Aqua chat)

| Service | Port | Role |
|---------|------|------|
| **Backend_RAG** | 3001 | Product API → `RangoliRAG.products` |
| **aqua-service** | 8000 | RAG advisor chat (`/v1/chat`) |

Vite proxies `/api` → `:3001` and `/aqua-api` → `:8000`.

**Terminal 1 — catalog API**

```bash
cd Backend_RAG
npm install
npm run dev
```

**Terminal 2 — Aqua RAG chat**

```bash
cd aqua-service
pip install -r requirements.txt
python main.py
```

Uses the same `MONGO_URI`, `OPENAI_API_KEY`, and `VOYAGE_API_KEY` as `showroom-scripts/.env`.

**Terminal 3 — frontend**

```bash
cd Frontend_Glass
npm install
npm run dev
```

Open http://localhost:5175 — browse categories, **Search**, or click the **chat bubble** (bottom-right) to talk to Aqua.

Optional: copy `.env.example` to `.env` for `VITE_API_BASE_URL` and `VITE_AQUA_API_URL` (defaults `/api` and `/aqua-api` use the proxy).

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
src/styles/theme-layouts.css — bento / spatial layout modifiers
src/styles/ux.css     — typography, states, elevation, nav affordances
src/components/ThemeSwitcher.jsx — navbar + mobile pickers
```
