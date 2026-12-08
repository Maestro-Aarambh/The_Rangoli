"""
Web knowledge fetcher — supplements local knowledge articles for query_type
knowledge / both only. Never used for product retrieval.
"""
from __future__ import annotations

import json
import os
import re
import urllib.error
import urllib.request
from pathlib import Path

from dotenv import load_dotenv

_showroom_root = Path(__file__).resolve().parent.parent
_env_file = _showroom_root / ".env"
if _env_file.is_file():
    load_dotenv(_env_file)

_TAVILY_URL = "https://api.tavily.com/search"
_BATHROOM_HINT_RE = re.compile(
    r"\b(bathroom|bath\s*room|plumb|sanitary|faucet|tap|mixer|shower|basin|wc|toilet|"
    r"commode|trap|chrome|valve|diverter|crutch|cpvc|upvc|pvc|pipe)\b",
    re.I,
)


def web_search_enabled() -> bool:
    if os.getenv("WEB_SEARCH_ENABLED", "true").lower() in ("0", "false", "no"):
        return False
    return bool(os.getenv("TAVILY_API_KEY", "").strip())


def build_knowledge_search_query(original_query: str, rewritten_query: str) -> str:
    """English search string biased toward plumbing guidance, not product SKUs."""
    base = (rewritten_query or original_query or "").strip()
    if not _BATHROOM_HINT_RE.search(base):
        base = f"bathroom plumbing {base}"
    if not re.search(r"\b(how|what|why|guide|choose|difference|combo|set)\b", base, re.I):
        base = f"how to choose {base}"
    return base[:240]


def _tavily_search(query: str, max_results: int) -> list[dict]:
    api_key = os.getenv("TAVILY_API_KEY", "").strip()
    if not api_key:
        return []

    payload = {
        "api_key": api_key,
        "query": query,
        "search_depth": os.getenv("WEB_SEARCH_DEPTH", "basic"),
        "max_results": max_results,
        "include_answer": False,
    }
    domains = os.getenv("WEB_SEARCH_INCLUDE_DOMAINS", "").strip()
    if domains:
        payload["include_domains"] = [d.strip() for d in domains.split(",") if d.strip()]

    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        _TAVILY_URL,
        data=body,
        headers={"Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=float(os.getenv("WEB_SEARCH_TIMEOUT", "12"))) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except (urllib.error.URLError, urllib.error.HTTPError, json.JSONDecodeError, TimeoutError):
        return []

    out: list[dict] = []
    for item in data.get("results") or []:
        text = (item.get("content") or "").strip()
        if not text:
            continue
        out.append({
            "source":          "web",
            "article_title":   item.get("title") or "Web result",
            "url":             item.get("url") or "",
            "text":            text[:1200],
            "score":           float(item.get("score") or 0),
        })
    return out


def fetch_web_knowledge(
    original_query: str,
    rewritten_query: str = "",
    top_k: int | None = None,
) -> list[dict]:
    if not web_search_enabled():
        return []
    k = top_k or int(os.getenv("WEB_MAX_RESULTS", "3"))
    q = build_knowledge_search_query(original_query, rewritten_query)
    return _tavily_search(q, max_results=k)


def merge_knowledge(local: list[dict], web: list[dict]) -> list[dict]:
    """Local showroom articles first, then web snippets."""
    merged = list(local or [])
    seen = {c.get("text", "")[:80] for c in merged}
    for w in web or []:
        key = w.get("text", "")[:80]
        if key and key not in seen:
            merged.append(w)
            seen.add(key)
    return merged
