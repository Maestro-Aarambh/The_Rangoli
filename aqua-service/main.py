"""
Aqua HTTP API — wraps showroom-scripts RAG pipeline (read-only import).

Run locally:
  python main.py

Production (recommended — behind nginx on the same host):
  uvicorn main:app --host 127.0.0.1 --port ${PORT:-8000} --proxy-headers --forwarded-allow-ips 127.0.0.1

Override bind address: HOST or AQUA_HOST (default 127.0.0.1).
"""
from __future__ import annotations

import os
import sys
import threading
import traceback
import asyncio
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any, Literal

# ── Import showroom-scripts/rag without editing that package ─────────────────
_AQUA_ROOT = Path(__file__).resolve().parent
_SHOWROOM_SCRIPTS = _AQUA_ROOT.parent / "showroom-scripts"
if not _SHOWROOM_SCRIPTS.is_dir():
    raise RuntimeError(f"showroom-scripts not found at {_SHOWROOM_SCRIPTS}")
if str(_SHOWROOM_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_SHOWROOM_SCRIPTS))
if str(_AQUA_ROOT) not in sys.path:
    sys.path.insert(0, str(_AQUA_ROOT))

# Anaconda's pyOpenSSL breaks MongoDB Atlas TLS on Windows — force stdlib ssl first.
try:
    import pymongo.ssl_support as _ssl_support
    if getattr(_ssl_support, "HAVE_PYSSL", False):
        _ssl_support.HAVE_PYSSL = False
except Exception:
    pass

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
from pydantic import BaseModel, Field, field_validator
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.errors import RateLimitExceeded
from slowapi.util import get_remote_address

_handle_turn = None
_pipeline_error: str | None = None
_load_lock = threading.Lock()

_SESSION_PROFILE_KEYS = frozenset({
    "finish",
    "basin_type",
    "space",
    "category",
    "budget",
    "budget_max",
    "mounting",
    "style",
    "trap_type",
    "pending_relax_offer",
    "last_shown_skus",
    "last_category",
    "mount",
    "shape",
    "brand",
})

_is_prod = os.environ.get("AQUA_ENV", "dev") == "prod"


def _env_missing() -> list[str]:
    return [
        k for k in ("OPENAI_API_KEY", "VOYAGE_API_KEY", "MONGO_URI")
        if not os.environ.get(k)
    ]


def _warm_external_connections() -> None:
    """Force real network connections to open during startup, not on the first
    customer request. Each call below is intentionally trivial/cheap."""
    import time

    # 1. MongoDB Atlas — opens the actual TCP/TLS connection + does topology discovery.
    #    Retry a few times: Windows/Anaconda often fails the first handshake to one shard.
    last_mongo_err = None
    for attempt in range(1, 4):
        try:
            t0 = time.monotonic()
            from rag_lc.retriever import _db
            _db.command("ping")
            print(
                f"Aqua: Mongo warm ({time.monotonic() - t0:.2f}s"
                + (f", attempt {attempt}" if attempt > 1 else "")
                + ")",
                flush=True,
            )
            last_mongo_err = None
            break
        except Exception as exc:
            last_mongo_err = exc
            print(f"Aqua: Mongo warmup attempt {attempt}/3 failed — {exc}", flush=True)
            time.sleep(1.5 * attempt)
    if last_mongo_err is not None:
        print(f"Aqua: Mongo warmup failed (non-fatal) — {last_mongo_err}", flush=True)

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
    docs_url=None if _is_prod else "/docs",
    redoc_url=None,
    openapi_url=None if _is_prod else "/openapi.json",
)

_chat_rate_limit = os.environ.get("AQUA_CHAT_RATE_LIMIT", "30/minute")
_chat_clear_rate_limit = os.environ.get("AQUA_CHAT_CLEAR_RATE_LIMIT", "20/minute")
limiter = Limiter(
    key_func=get_remote_address,
    default_limits=[],
    storage_uri=os.environ.get("AQUA_RATELIMIT_REDIS", "memory://"),
)
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

_cors_origins = os.environ.get(
    "AQUA_CORS_ORIGINS",
    "http://localhost:5173,http://localhost:5174,http://localhost:5175,http://localhost:3000,"
    "http://127.0.0.1:5173,http://127.0.0.1:5174,http://127.0.0.1:5175",
).split(",")
# Production must pin origins via AQUA_CORS_ORIGINS and leave regex empty.
_cors_origin_regex = os.environ.get(
    "AQUA_CORS_ORIGIN_REGEX",
    "" if _is_prod else r"http://(localhost|127\.0\.0\.1):\d+",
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
    role: Literal["user", "assistant"]
    content: str = Field(..., max_length=4000)


class ChatRequest(BaseModel):
    message: str = Field(..., max_length=2000, description="Customer message for this turn")
    history: list[ChatMessage] = Field(
        default_factory=list,
        max_length=30,
        description="Prior turns [{role, content}, ...] in OpenAI format",
    )
    session_profile: dict[str, Any] = Field(
        default_factory=dict,
        description="Accumulated preferences (finish, basin_type, space, …) from prior turns",
    )

    @field_validator("session_profile")
    @classmethod
    def _trim_session_profile(cls, value: dict[str, Any]) -> dict[str, Any]:
        if not isinstance(value, dict):
            return {}
        out: dict[str, Any] = {}
        for key, raw in value.items():
            if key not in _SESSION_PROFILE_KEYS:
                continue
            out[key] = raw
        return out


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
        **({} if _is_prod else {"docs": "/docs"}),
    }


@app.get("/health")
def health():
    missing = [
        k for k in ("OPENAI_API_KEY", "VOYAGE_API_KEY", "MONGO_URI")
        if not os.environ.get(k)
    ]
    payload = {
        "ok": len(missing) == 0 and _pipeline_error is None,
        "pipeline_loaded": _handle_turn is not None,
    }
    if not _is_prod:
        payload["missing_env"] = missing
        payload["pipeline_error"] = _pipeline_error
    return payload


@app.post("/v1/chat", response_model=ChatResponse)
@limiter.limit(_chat_rate_limit)
def chat_turn(request: Request, body: ChatRequest):
    if not body.message.strip() and not body.history:
        raise HTTPException(status_code=400, detail="message is required")

    history = [{"role": m.role, "content": m.content} for m in body.history]
    try:
        result = get_handle_turn()(body.message, history, body.session_profile)
    except Exception:
        traceback.print_exc()
        raise HTTPException(
            status_code=500,
            detail="Chat service error. Please try again.",
        )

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

    missing = _env_missing()
    if missing:
        print(f"ERROR: missing environment variables: {', '.join(missing)}", flush=True)
        print(f"  Copy keys into {_env_showroom} or {_env_local}", flush=True)
        sys.exit(1)

    host = os.environ.get("HOST", os.environ.get("AQUA_HOST", "127.0.0.1"))
    port = int(os.environ.get("PORT", os.environ.get("AQUA_PORT", "8000")))

    print(f"Aqua: starting http://{host}:{port}", flush=True)
    uvicorn.run(
        "main:app",
        host=host,
        port=port,
        log_level="info",
        proxy_headers=True,
        forwarded_allow_ips="127.0.0.1",
    )
