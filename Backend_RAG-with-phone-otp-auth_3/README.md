# Backend_RAG

Ecommerce catalog API for **Frontend_Glass**. Same routes as `Backend_V1.1`, but all product data is read from **`RangoliRAG.products`** (shared with the RAG pipeline).

## Setup

1. Copy `.env.example` → `.env`
2. Set `MONGO_URI` to the **same value** as `showroom-scripts/.env`
3. Set **Twilio Verify** vars for phone login OTP:
   - `TWILIO_ACCOUNT_SID` / `TWILIO_AUTH_TOKEN` — [Twilio Console](https://console.twilio.com/) → Account → API keys
   - `TWILIO_VERIFY_SERVICE_SID` — Verify → Services → create a service → copy SID (`VA…`)
4. `npm install`
5. `npm run dev` (listens on **:3001** by default)

**Production:** `.env` on the server is not deployed by Git — SSH in and add the same Twilio vars under `~/rangoli-aqua/Backend_RAG-with-phone-otp-auth_3/.env`, then `sudo systemctl restart rangoli-backend`.

## API (unchanged)

- `GET /api/faucets`, `/api/basins`, `/api/showers`, `/api/sanitaryware`
- `GET /api/:category/filters`, `/api/:category/:id`
- `GET /api/search?q=...`

Each category route scopes `products` with `source_collection` (`sanitaryware` → `sanitarywares`).

## Frontend_Glass

Vite proxies `/api` → `http://localhost:3001`. Restart both dev servers after changing env.
