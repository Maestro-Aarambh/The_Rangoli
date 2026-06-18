# Frontend Aqua — The Rangoli + Aqua chat

Copy of `Frontend_V1` with the **Aqua bathroom advisor** chat widget wired to `aqua-service`.

## Run locally

**Terminal 1 — Aqua API** (required for chat):

```powershell
cd E:\final_project\aqua-service
python main.py
```

**Terminal 2 — This frontend**:

```powershell
cd E:\final_project\Frontend_Aqua
npm install
npm run dev
```

Open the Vite URL (usually http://localhost:5173). Use the chat bubble bottom-right.

## Configuration

Copy `.env.example` to `.env` if you need a non-default API URL:

```
VITE_AQUA_API_URL=http://127.0.0.1:8000
```

CORS on aqua-service already allows `http://localhost:5173`.

## What changed vs Frontend_V1

| File | Change |
|------|--------|
| `src/api/chat.js` | `POST /v1/chat` client |
| `src/components/ChatPanel.jsx` | Chat window UI |
| `src/components/ChatBubble.jsx` | Opens/closes panel |

Product pages and Node backend (`localhost:3000`) are unchanged — only chat calls aqua-service directly.

## Original site

`Frontend_V1` is untouched. Merge chat into production after testing here.
