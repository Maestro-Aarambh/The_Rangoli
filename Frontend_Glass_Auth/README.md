# Frontend_Glass_Auth

Storefront copy of **Frontend_Glass**, wired to **Backend_RAG-with-phone-otp-auth_3** (phone OTP + JWT cookie auth).

## Stack pairing

| Service | Folder | Port |
|---------|--------|------|
| Frontend (this) | `Frontend_Glass_Auth` | **5176** |
| API + OTP auth | `Backend_RAG-with-phone-otp-auth_3` | **3001** |
| Aqua RAG (optional) | `aqua-service` | **8000** |

Original **Frontend_Glass** (:5175) + **Backend_RAG** (:3001) remain unchanged.

## Run locally

**1. Backend (phone auth)**

```bash
cd Backend_RAG-with-phone-otp-auth_3
npm install
npm run dev
```

Ensure `.env` includes:

- `CLIENT_ORIGIN=http://localhost:5175,http://localhost:5176`
- `JWT_SECRET`, `TWILIO_*` for OTP SMS

**2. Frontend**

```bash
cd Frontend_Glass_Auth
npm install
npm run dev
```

Open http://localhost:5176

**3. Aqua (optional, for chat)**

```bash
cd aqua-service
python main.py
```

## Auth + orders

- **Cart checkout** requires OTP sign-in (`POST /api/enquiry` is cookie-protected).
- **My orders** at `/my-orders` — status synced when admin updates orders in `/admin`.

1. `/login` → enter phone → **Send OTP**
2. Enter SMS code (+ name if new account) → **Verify**
3. Backend sets `accessToken` httpOnly cookie; frontend uses `credentials: "include"` on all `/api` calls

API routes: `POST /api/auth/send-otp`, `POST /api/auth/verify-otp`, `GET /api/auth/get-me`, `POST /api/auth/logout`

## What changed vs Frontend_Glass

- Vite dev port **5176** (avoids clash with original storefront)
- `AuthProvider` + `/login` page (Twilio OTP)
- `src/api/http.js` — fetch wrapper with cookies
- Navbar **Sign in** / account / sign out
