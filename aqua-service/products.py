"""Serialize RAG product hits for chat UI (images + detail links)."""
from __future__ import annotations

import os
import re

from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()

_CATEGORY_ROUTE = {
    "basins": "basins",
    "faucets": "faucets",
    "showers": "showers",
    "sanitarywares": "sanitaryware",
}

_client = MongoClient(os.environ["MONGO_URI"])
_rag_products = _client["RangoliRAG"]["products"]
_catalog_db = _client["Rangoli"]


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
    # Partial: significant words from product name (skip short tokens)
    words = [w for w in re.split(r"\W+", clean_name) if len(w) > 3]
    if len(words) >= 2:
        hits = sum(1 for w in words if w in clean_reply)
        if hits >= max(2, len(words) - 1):
            return True
    return False


def _skus_in_reply(reply: str) -> set[str]:
    return {m.upper() for m in re.findall(r"\b[A-Z]{1,3}[- ]?\d{3,}[A-Z0-9-]*\b", reply or "", re.I)}


def _enrich_from_db(doc: dict) -> dict:
    """Fill missing images / fields from RangoliRAG.products by SKU."""
    sku = (doc.get("sku") or "").strip()
    if not sku:
        return doc

    needs = not doc.get("images") or not doc.get("_id") or not doc.get("name")
    if not needs:
        return doc

    row = _rag_products.find_one(
        {"sku": {"$regex": f"^{re.escape(sku)}$", "$options": "i"}},
        {
            "_id": 1,
            "sku": 1,
            "name": 1,
            "price": 1,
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
        if val is not None and val != "" and val != []:
            merged[key] = val
    return merged


def _catalog_id(doc: dict) -> str:
    """Resolve Mongo _id from the Node catalog DB (Rangoli) for detail-page links."""
    existing = doc.get("_id")
    sku = (doc.get("sku") or "").strip()
    coll = str(doc.get("source_collection") or "")
    if not sku or coll not in _CATEGORY_ROUTE:
        return str(existing) if existing is not None else ""

    if coll not in _catalog_db.list_collection_names():
        return str(existing) if existing is not None else ""

    row = _catalog_db[coll].find_one(
        {"sku": {"$regex": f"^{re.escape(sku)}$", "$options": "i"}},
        {"_id": 1},
    )
    if row and row.get("_id") is not None:
        return str(row["_id"])
    return str(existing) if existing is not None else ""


def products_for_ui(product_results: list | None, reply: str = "", max_items: int = 5) -> list[dict]:
    """
    Build product cards for the chat widget.

    Returns retrieved allowlist items (prioritising those referenced in the reply).
    Re-fetches image/SKU data from Mongo when vector hits are missing fields.
    """
    if not product_results:
        return []

    reply_skus = _skus_in_reply(reply)
    enriched = [_enrich_from_db(dict(p)) for p in product_results]

    mentioned = [
        p for p in enriched
        if _mentioned_in_reply(str(p.get("name", "")), reply)
        or (p.get("sku") or "").upper() in reply_skus
    ]
    picks = mentioned if mentioned else enriched
    picks = picks[:max_items]

    out: list[dict] = []
    for p in picks:
        coll = str(p.get("source_collection") or "")
        route = _CATEGORY_ROUTE.get(coll, coll)
        images = p.get("images") or []
        image = _first_image(p)
        cat_id = _catalog_id(p)

        out.append({
            "id": cat_id,
            "sku": p.get("sku") or "",
            "name": p.get("name") or "",
            "price": p.get("price"),
            "image": image,
            "images": [u for u in images if isinstance(u, str) and u.strip()][:3],
            "category": route,
            "source_collection": coll,
            "finish": p.get("finish_display"),
            "brand": p.get("brand"),
        })
    return out
