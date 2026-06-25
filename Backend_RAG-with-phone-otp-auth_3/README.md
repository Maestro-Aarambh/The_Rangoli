# Backend_RAG

Ecommerce catalog API for **Frontend_Glass**. Same routes as `Backend_V1.1`, but all product data is read from **`RangoliRAG.products`** (shared with the RAG pipeline).

## Setup

1. Copy `.env.example` → `.env`
2. Set `MONGO_URI` to the **same value** as `showroom-scripts/.env`
3. `npm install`
4. `npm run dev` (listens on **:3001** by default)

## API (unchanged)

- `GET /api/faucets`, `/api/basins`, `/api/showers`, `/api/sanitaryware`
- `GET /api/:category/filters`, `/api/:category/:id`
- `GET /api/search?q=...`

Each category route scopes `products` with `source_collection` (`sanitaryware` → `sanitarywares`).

## Frontend_Glass

Vite proxies `/api` → `http://localhost:3001`. Restart both dev servers after changing env.
