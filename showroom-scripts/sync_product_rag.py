#!/usr/bin/env python3
"""
Sync one catalog product: normalize fields, build RAG text, embed with voyage-4.

Usage:
    python sync_product_rag.py --sku G3314A1
"""

from __future__ import annotations

import argparse
import json
import os
import sys
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

_showroom = Path(__file__).resolve().parent
sys.path.insert(0, str(_showroom))
sys.path.insert(0, str(_showroom / "rag"))

_env = _showroom / ".env"
if _env.is_file():
    load_dotenv(_env)

from rag.product_builder import build_rag_fields, normalize_product_doc  # noqa: E402


def sync_sku(sku: str) -> dict:
    sku = sku.strip().upper()
    if not sku:
        return {"ok": False, "error": "SKU is required"}

    mongo_uri = os.environ.get("MONGO_URI")
    voyage_key = os.environ.get("VOYAGE_API_KEY")
    if not mongo_uri:
        return {"ok": False, "error": "MONGO_URI not configured"}
    if not voyage_key:
        return {"ok": False, "error": "VOYAGE_API_KEY not configured"}

    col = MongoClient(mongo_uri)["RangoliRAG"]["products"]
    doc = col.find_one({"sku": sku})
    if not doc:
        doc = col.find_one({"sku": {"$regex": f"^{sku.replace('-', '[- ]?')}$", "$options": "i"}})
    if not doc:
        return {"ok": False, "error": f"Product SKU {sku} not found in products collection"}

    source = doc.get("source_collection") or "faucets"
    normalized = normalize_product_doc(doc, source)
    rag = build_rag_fields(normalized, source)

    import voyageai

    vo = voyageai.Client(api_key=voyage_key)
    result = vo.embed([rag["embedding_text"]], model="voyage-4", input_type="document")
    vector = result.embeddings[0]

    now = datetime.now(timezone.utc)
    update = {
        **{k: normalized[k] for k in ("finish", "finish_canonical", "finish_display", "category_canonical") if k in normalized},
        "embedding_text": rag["embedding_text"],
        "advisor_context": rag["advisor_context"],
        "embedding": vector,
        "embedding_model": "voyage-4",
        "rag_sync_status": "ready",
        "rag_synced_at": now,
        "rag_sync_error": None,
    }
    col.update_one({"_id": doc["_id"]}, {"$set": update})

    return {
        "ok": True,
        "sku": normalized.get("sku") or sku,
        "embedding_dims": len(vector),
        "rag_sync_status": "ready",
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Sync RAG embedding for one product SKU")
    parser.add_argument("--sku", required=True, help="Product SKU")
    args = parser.parse_args()
    out = sync_sku(args.sku)
    print(json.dumps(out))
    sys.exit(0 if out.get("ok") else 1)


if __name__ == "__main__":
    main()
