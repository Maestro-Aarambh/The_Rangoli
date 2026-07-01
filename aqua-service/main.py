"""
Aqua HTTP API — wraps showroom-scripts RAG pipeline (read-only import).

Run from this directory:
  python main.py

Or:
  uvicorn main:app --host 127.0.0.1 --port 8000
"""
from __future__ import annotations

import os
import socket
import sys
import threading
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path

# ── Import showroom-scripts/rag without editing that package ─────────────────
_AQUA_ROOT = Path(__file__).resolve().parent
_SHOWROOM_SCRIPTS = _AQUA_ROOT.parent / "showroom-scripts"
if not _SHOWROOM_SCRIPTS.is_dir():
    raise RuntimeError(f"showroom-scripts not found at {_SHOWROOM_SCRIPTS}")
if str(_SHOWROOM_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_SHOWROOM_SCRIPTS))
if str(_AQUA_ROOT) not in sys.path:
    sys.path.insert(0, str(_AQUA_ROOT))

from dotenv import load_dotenv

# Prefer showroom-scripts/.env (same keys as chat.py: OPENAI, VOYAGE, MONGO)
_env_showroom = _SHOWROOM_SCRIPTS / ".env"
_env_local = _AQUA_ROOT / ".env"
if _env_showroom.is_file():
    load_dotenv(_env_showroom)
if _env_local.is_file():
    load_dotenv(_env_local, override=False)

from fastapi import FastAPI, HTTPException, Request
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

_handle_turn = None
_pipeline_error: str | None = None
_load_lock = threading.Lock()


def _env_missing() -> list[str]:
    return [
        k for k in ("OPENAI_API_KEY", "VOYAGE_API_KEY", "MONGO_URI")
        if not os.environ.get(k)
    ]


def _port_in_use(host: str, port: int) -> bool:
    """Return True if something is already listening on host:port."""
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as sock:
        sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        try:
            sock.bind((host, port))
        except OSError:
            return True
    return False


def _assert_port_available(host: str, port: int) -> None:
    if not _port_in_use(host, port):
        return
    print(
        f"ERROR: port {port} is already in use on {host}.",
        flush=True,
    )
    print(
        "  Another Aqua instance may still be running. Stop it first, then retry:",
        flush=True,
    )
    if sys.platform == "win32":
        print(f"    netstat -ano | findstr :{port}", flush=True)
        print("    taskkill /PID <pid> /F", flush=True)
    else:
        print(f"    lsof -i :{port}", flush=True)
    print(f"  Or use a different port: set AQUA_PORT={port + 1}", flush=True)
    sys.exit(1)


def _warm_external_connections() -> None:
    """Force real network connections to open during startup, not on the first
    customer request. Each call below is intentionally trivial/cheap."""
    import time

    # 1. MongoDB Atlas — opens the actual TCP/TLS connection + does topology discovery.
    try:
        t0 = time.monotonic()
        from rag_lc.retriever import _db
        _db.command("ping")
        print(f"Aqua: Mongo warm ({time.monotonic() - t0:.2f}s)", flush=True)
    except Exception as exc:
        print(f"Aqua: Mongo warmup failed (non-fatal) — {exc}", flush=True)

    # 2. Voyage embeddings client — TLS handshake to Voyage's API.
    try:
        t0 = time.monotonic()
        from rag_lc.retriever import _product_embeddings
        _product_embeddings.embed_query("warmup")
        print(f"Aqua: Voyage embeddings warm ({time.monotonic() - t0:.2f}s)", flush=True)
    except Exception as exc:
        print(f"Aqua: Voyage embeddings warmup failed (non-fatal) — {exc}", flush=True)

    # 3. Voyage reranker — separate API client/connection from embeddings.
    try:
        t0 = time.monotonic()
        from rag_lc.retriever import _reranker
        from langchain_core.documents import Document
        _reranker.compress_documents(
            [Document(page_content="warmup")], "warmup",
        )
        print(f"Aqua: Voyage reranker warm ({time.monotonic() - t0:.2f}s)", flush=True)
    except Exception as exc:
        print(f"Aqua: Voyage reranker warmup failed (non-fatal) — {exc}", flush=True)

    # 4. OpenAI — TLS handshake, separate from the above.
    try:
        t0 = time.monotonic()
        from rag_lc.chain import _llm
        _llm.invoke("warmup — reply with one word")
        print(f"Aqua: OpenAI warm ({time.monotonic() - t0:.2f}s)", flush=True)
    except Exception as exc:
        print(f"Aqua: OpenAI warmup failed (non-fatal) — {exc}", flush=True)


def get_handle_turn():
    """Load LangChain RAG pipeline once (startup warmup + first chat fallback)."""
    global _handle_turn, _pipeline_error
    if _handle_turn is not None:
        return _handle_turn
    with _load_lock:
        if _handle_turn is not None:
            return _handle_turn
        print("Aqua: loading RAG pipeline...", flush=True)
        try:
            from engine_langchain import handle_turn

            _handle_turn = handle_turn
            _pipeline_error = None
            _warm_external_connections()
            print("Aqua: LangChain pipeline ready", flush=True)
        except Exception as exc:
            _pipeline_error = str(exc)
            print(f"Aqua: pipeline load failed — {exc}", flush=True)
            raise
    return _handle_turn


@asynccontextmanager
async def lifespan(app: FastAPI):
    missing = _env_missing()
    if missing:
        print(f"Aqua: WARNING — missing env vars: {', '.join(missing)}", flush=True)
        print(f"  Add keys to {_env_showroom} or {_env_local}", flush=True)
    else:
        print("Aqua: warming up RAG pipeline...", flush=True)
        try:
            await asyncio.to_thread(get_handle_turn)
            print("Aqua: API ready — pipeline preloaded", flush=True)
        except Exception:
            print("Aqua: API ready — pipeline warmup failed (chat may error until fixed)", flush=True)
    yield


app = FastAPI(
    title="Aqua Chat API",
    description="HTTP wrapper for The Rangoli bathroom advisor (showroom-scripts RAG)",
    version="1.0.0",
    lifespan=lifespan,
)

_chat_rate_limit = os.environ.get("AQUA_CHAT_RATE_LIMIT", "30/minute")
_chat_clear_rate_limit = os.environ.get("AQUA_CHAT_CLEAR_RATE_LIMIT", "20/minute")
limiter = Limiter(key_func=get_remote_address, default_limits=[])
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

_cors_origins = os.environ.get(
    "AQUA_CORS_ORIGINS",
    "http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:3000,"
    "http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175",
).split(",")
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
    action: dict | None = None


@app.get("/")
def root():
    return {
        "service": "Aqua Chat API",
        "status": "running",
        "health": "/health",
        "chat": "POST /v1/chat",
        "docs": "/docs",
    }


@app.get("/health")
def health():
    missing = [
        k for k in ("OPENAI_API_KEY", "VOYAGE_API_KEY", "MONGO_URI")
        if not os.environ.get(k)
    ]
    return {
        "ok": len(missing) == 0,
        "missing_env": missing,
        "pipeline_loaded": _handle_turn is not None,
        "pipeline_error": _pipeline_error,
    }


@app.post("/v1/chat", response_model=ChatResponse)
@limiter.limit(_chat_rate_limit)
def chat_turn(request: Request, body: ChatRequest):
    if not body.message.strip() and not body.history:
        raise HTTPException(status_code=400, detail="message is required")

    history = [{"role": m.role, "content": m.content} for m in body.history]
    try:
        result = get_handle_turn()(body.message, history, body.session_profile)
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
        action=result.get("action"),
    )


@app.post("/v1/chat/clear")
@limiter.limit(_chat_clear_rate_limit)
def chat_clear(request: Request):
    return {"history": []}


if __name__ == "__main__":
    import uvicorn

    host = os.environ.get("AQUA_HOST", "127.0.0.1")
    port = int(os.environ.get("AQUA_PORT", "8000"))
    missing = _env_missing()
    if missing:
        print(f"ERROR: missing environment variables: {', '.join(missing)}", flush=True)
        print(f"  Copy keys into {_env_showroom} or {_env_local}", flush=True)
        sys.exit(1)

    _assert_port_available(host, port)

    use_reload = os.environ.get("AQUA_RELOAD", "").lower() in ("1", "true", "yes")
    if sys.platform == "win32" and "AQUA_RELOAD" not in os.environ:
        use_reload = False

    print(f"Aqua: starting http://{host}:{port}", flush=True)
    if use_reload:
        print("Aqua: reload enabled (set AQUA_RELOAD=0 to disable on Windows)", flush=True)

    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        reload=use_reload,
        log_level="info",
    )
