"""Serialize RAG product hits for chat UI (images + detail links)."""
from __future__ import annotations

import os
import re
from pathlib import Path

from pymongo import MongoClient
from dotenv import load_dotenv

_aqua_root = Path(__file__).resolve().parent
_showroom_env = _aqua_root.parent / "showroom-scripts" / ".env"
_local_env = _aqua_root / ".env"
if _showroom_env.is_file():
    load_dotenv(_showroom_env)
if _local_env.is_file():
    load_dotenv(_local_env, override=False)

_MONGO_OPTS = {"serverSelectionTimeoutMS": 8000, "connectTimeoutMS": 8000}

_CATEGORY_ROUTE = {
    "basins": "basins",
    "faucets": "faucets",
    "showers": "showers",
    "sanitarywares": "sanitaryware",
}

# Never overwrite computed sale prices when filling gaps from MongoDB.
_PRICING_KEYS = frozenset({
    "price", "listPrice", "effectivePrice", "discountPercent", "hasDiscount", "pricingSource",
})

_client = None
_rag_products = None


def _products_col():
    """Reuse the pooled Mongo client from the RAG retriever when available."""
    global _client, _rag_products
    if _rag_products is None:
        try:
            from rag_lc.retriever import _db
            _rag_products = _db["products"]
        except Exception:
            _client = MongoClient(os.environ["MONGO_URI"], **_MONGO_OPTS)
            _rag_products = _client["RangoliRAG"]["products"]
    return _rag_products


def _apply_catalog_pricing(docs: list[dict]) -> list[dict]:
    """Resolve dynamic discounts — same rules as storefront checkout."""
    if not docs:
        return []
    from rag.pricing import enrich_products_with_pricing
    return enrich_products_with_pricing(docs)


def _first_image(doc: dict) -> str | None:
    images = doc.get("images") or []
    if not images:
        return None
    first = images[0]
    return first if isinstance(first, str) and first.strip() else None


def _strip_markdown(text: str) -> str:
    return re.sub(r"[*_`]", "", text or "")


def _mentioned_in_reply(name: str, reply: str) -> bool:
    if not name or not reply:
        return False
    clean_reply = _strip_markdown(reply).lower()
    clean_name = name.strip().lower()
    if clean_name in clean_reply:
        return True
    words = [w for w in re.split(r"\W+", clean_name) if len(w) > 3]
    if len(words) >= 2:
        hits = sum(1 for w in words if w in clean_reply)
        if hits >= max(2, len(words) - 1):
            return True
    return False


def _skus_in_reply(reply: str) -> set[str]:
    return {m.upper() for m in re.findall(r"\b[A-Z]{1,3}[- ]?\d{3,}[A-Z0-9-]*\b", reply or "", re.I)}


def _enrich_from_db(doc: dict) -> dict:
    """Fill missing images / id / name from Mongo — never clobber sale pricing."""
    sku = (doc.get("sku") or "").strip()
    if not sku:
        return doc

    needs = not doc.get("images") or not doc.get("_id") or not doc.get("name")
    if not needs:
        return doc

    row = _products_col().find_one(
        {"sku": {"$regex": f"^{re.escape(sku)}$", "$options": "i"}},
        {
            "_id": 1,
            "sku": 1,
            "name": 1,
            "images": 1,
            "source_collection": 1,
            "finish_display": 1,
            "brand": 1,
        },
    )
    if not row:
        return doc

    merged = dict(doc)
    for key, val in row.items():
        if key in _PRICING_KEYS:
            continue
        if val is not None and val != "" and val != []:
            merged[key] = val
    return merged


def _catalog_id(doc: dict) -> str:
    existing = doc.get("_id")
    return str(existing) if existing is not None else ""


def _ui_product_payload(p: dict) -> dict:
    coll = str(p.get("source_collection") or "")
    route = _CATEGORY_ROUTE.get(coll, coll)
    images = p.get("images") or []
    image = _first_image(p)
    effective = p.get("effectivePrice") if p.get("effectivePrice") is not None else p.get("price")
    list_price = p.get("listPrice") if p.get("listPrice") is not None else p.get("price")

    return {
        "id": _catalog_id(p),
        "sku": p.get("sku") or "",
        "name": p.get("name") or "",
        "price": effective,
        "listPrice": list_price,
        "effectivePrice": effective,
        "discountPercent": p.get("discountPercent") or 0,
        "hasDiscount": bool(p.get("hasDiscount")),
        "image": image,
        "images": [u for u in images if isinstance(u, str) and u.strip()][:3],
        "category": route,
        "source_collection": coll,
        "finish": p.get("finish") or p.get("finish_display"),
        "brand": p.get("brand"),
    }


def products_for_ui(product_results: list | None, reply: str = "", max_items: int = 5) -> list[dict]:
    """
    Build product cards for the chat widget.

    Returns retrieved allowlist items (prioritising those referenced in the reply).
    Applies dynamic pricing from pricing_rules / product_overrides.
    """
    if not product_results:
        return []

    reply_skus = _skus_in_reply(reply)
    merged = [_enrich_from_db(dict(p)) for p in product_results]
    enriched = _apply_catalog_pricing(merged)

    mentioned = [
        p for p in enriched
        if _mentioned_in_reply(str(p.get("name", "")), reply)
        or (p.get("sku") or "").upper() in reply_skus
    ]
    picks = mentioned if mentioned else enriched
    picks = picks[:max_items]

    return [_ui_product_payload(p) for p in picks]
