"""
Aqua HTTP API — wraps showroom-scripts RAG pipeline (read-only import).

Run from this directory:
  set PYTHONPATH=E:\\final_project\\showroom-scripts
  uvicorn main:app --host 127.0.0.1 --port 8000 --reload

Or:
  python main.py
"""
from __future__ import annotations

import os
import sys
from pathlib import Path

# ── Import showroom-scripts/rag without editing that package ─────────────────
_AQUA_ROOT = Path(__file__).resolve().parent
_SHOWROOM_SCRIPTS = _AQUA_ROOT.parent / "showroom-scripts"
if not _SHOWROOM_SCRIPTS.is_dir():
    raise RuntimeError(f"showroom-scripts not found at {_SHOWROOM_SCRIPTS}")
if str(_SHOWROOM_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_SHOWROOM_SCRIPTS))

from dotenv import load_dotenv

# Prefer showroom-scripts/.env (same keys as chat.py: OPENAI, VOYAGE, MONGO)
_env_showroom = _SHOWROOM_SCRIPTS / ".env"
_env_local = _AQUA_ROOT / ".env"
if _env_showroom.is_file():
    load_dotenv(_env_showroom)
if _env_local.is_file():
    load_dotenv(_env_local, override=False)

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

from engine import handle_turn

app = FastAPI(
    title="Aqua Chat API",
    description="HTTP wrapper for The Rangoli bathroom advisor (showroom-scripts RAG)",
    version="1.0.0",
)

_cors_origins = os.environ.get(
    "AQUA_CORS_ORIGINS",
    "http://localhost:5173,http://localhost:5174,http://localhost:3000,"
    "http://127.0.0.1:5173,http://127.0.0.1:5174",
).split(",")
# Any localhost / 127.0.0.1 port (Vite may use 5174, 5175, … when 5173 is taken)
_cors_origin_regex = os.environ.get(
    "AQUA_CORS_ORIGIN_REGEX",
    r"http://(localhost|127\.0\.0\.1):\d+",
)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[o.strip() for o in _cors_origins if o.strip()],
    allow_origin_regex=_cors_origin_regex or None,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class ChatMessage(BaseModel):
    role: str
    content: str


class ChatRequest(BaseModel):
    message: str = Field(..., description="Customer message for this turn")
    history: list[ChatMessage] = Field(
        default_factory=list,
        description="Prior turns [{role, content}, ...] in OpenAI format",
    )
    session_profile: dict = Field(
        default_factory=dict,
        description="Accumulated preferences (finish, basin_type, space, …) from prior turns",
    )


class ChatResponse(BaseModel):
    reply: str
    history: list[ChatMessage]
    products: list[dict] = Field(default_factory=list)
    session_profile: dict = Field(default_factory=dict)
    meta: dict = Field(default_factory=dict)


@app.get("/health")
def health():
    missing = [
        k for k in ("OPENAI_API_KEY", "VOYAGE_API_KEY", "MONGO_URI")
        if not os.environ.get(k)
    ]
    return {
        "ok": len(missing) == 0,
        "showroom_scripts": str(_SHOWROOM_SCRIPTS),
        "missing_env": missing,
    }


@app.post("/v1/chat", response_model=ChatResponse)
def chat_turn(body: ChatRequest):
    if not body.message.strip() and not body.history:
        raise HTTPException(status_code=400, detail="message is required")

    history = [{"role": m.role, "content": m.content} for m in body.history]
    try:
        result = handle_turn(body.message, history, body.session_profile)
    except Exception as exc:
        raise HTTPException(status_code=500, detail=str(exc)) from exc

    out_history = [
        ChatMessage(role=m["role"], content=m["content"])
        for m in result["history"]
    ]
    return ChatResponse(
        reply=result["reply"],
        history=out_history,
        products=result.get("products") or [],
        session_profile=result.get("session_profile") or {},
        meta=result.get("meta") or {},
    )


@app.post("/v1/chat/clear")
def chat_clear():
    return {"history": []}


if __name__ == "__main__":
    import uvicorn

    port = int(os.environ.get("AQUA_PORT", "8000"))
    uvicorn.run("main:app", host="127.0.0.1", port=port, reload=True)
