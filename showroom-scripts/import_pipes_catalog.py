#!/usr/bin/env python3
"""
Import Supreme/Astral pipes from filtered JSON into RangoliRAG.products.

Normalizes CPVC pressure_rating "SDR 11" → "11kg" (matches PVC 4kg/6kg style).

Usage:
    python import_pipes_catalog.py
    python import_pipes_catalog.py --json path/to/file.json --sync-rag
"""

from __future__ import annotations

import argparse
import json
import os
import re
import subprocess
import sys
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from pymongo import MongoClient

_showroom = Path(__file__).resolve().parent
_env = _showroom / ".env"
if _env.is_file():
    load_dotenv(_env)

DEFAULT_JSON = _showroom / "data" / "pipes_supreme_astral_without_net_price_filtered.json"

BRAND_CODES = {
    "supreme": "SUP",
    "astral": "AST",
}


def normalize_pressure(raw: str) -> str:
    text = (raw or "").strip()
    if not text:
        return text
    if re.search(r"sdr\s*11", text, re.I):
        return "11kg"
    m = re.match(r"(\d+)\s*kg", text, re.I)
    if m:
        return f"{m.group(1)}kg"
    return text.lower()


def pipe_type(material: str) -> str:
    mat = (material or "").strip().upper()
    if mat == "CPVC":
        return "CPVC Pipe"
    return "PVC Pipe"


def size_num(size: str) -> str:
    m = re.search(r"(\d+)", size or "")
    return m.group(1) if m else "0"


def pressure_sku_part(pressure: str) -> str:
    m = re.match(r"(\d+)kg", pressure, re.I)
    return f"{m.group(1)}KG" if m else re.sub(r"\s+", "", pressure).upper()


def build_sku(brand: str, material: str, size: str, pressure: str) -> str:
    code = BRAND_CODES.get((brand or "").strip().lower(), "PIP")
    mat = (material or "PVC").strip().upper()
    return f"{code}-{mat}-{size_num(size)}-{pressure_sku_part(pressure)}"


def row_to_doc(row: dict) -> dict:
    material = (row.get("material") or "").strip()
    size = (row.get("size") or "").strip()
    pressure = normalize_pressure(row.get("pressure_rating") or "")
    ptype = pipe_type(material)
    sku = build_sku(row.get("brand", ""), material, size, pressure)
    attrs = [
        {"k": "type", "v": ptype},
        {"k": "material", "v": material},
        {"k": "size", "v": size},
        {"k": "pressure_rating", "v": pressure},
    ]
    return {
        "sku": sku,
        "name": (row.get("name") or "").strip(),
        "brand": (row.get("brand") or "").strip(),
        "source_collection": "pipes",
        "type": ptype,
        "category_canonical": "Pipe",
        "material": material,
        "size": size,
        "pressure_rating": pressure,
        "price": int(row.get("price") or 0),
        "finish": "N/A",
        "finish_canonical": "n/a",
        "finish_display": "N/A",
        "collection": "",
        "description": "",
        "images": [],
        "is_visible": True,
        "is_concealed_part": False,
        "attributes": attrs,
        "rag_sync_status": "pending",
        "imported_at": datetime.now(timezone.utc),
    }


def load_rows(path: Path) -> list[dict]:
    with path.open(encoding="utf-8") as f:
        data = json.load(f)
    if not isinstance(data, list):
        raise ValueError("JSON root must be an array")
    return data


def import_pipes(json_path: Path, sync_rag: bool = False) -> dict:
    mongo_uri = os.environ.get("MONGO_URI")
    if not mongo_uri:
        return {"ok": False, "error": "MONGO_URI not configured"}

    rows = load_rows(json_path)
    col = MongoClient(mongo_uri)["RangoliRAG"]["products"]

    inserted = 0
    updated = 0
    skus: list[str] = []

    for row in rows:
        doc = row_to_doc(row)
        sku = doc["sku"]
        skus.append(sku)
        existing = col.find_one({"sku": sku})
        if existing:
            col.update_one(
                {"_id": existing["_id"]},
                {"$set": {k: v for k, v in doc.items() if k != "imported_at"}},
            )
            updated += 1
        else:
            col.insert_one(doc)
            inserted += 1

    sync_results = []
    if sync_rag:
        sync_script = _showroom / "sync_product_rag.py"
        for sku in skus:
            proc = subprocess.run(
                [sys.executable, str(sync_script), "--sku", sku],
                capture_output=True,
                text=True,
                cwd=str(_showroom),
            )
            sync_results.append(
                {"sku": sku, "ok": proc.returncode == 0, "stdout": proc.stdout.strip(), "stderr": proc.stderr.strip()}
            )

    return {
        "ok": True,
        "total": len(rows),
        "inserted": inserted,
        "updated": updated,
        "skus": skus,
        "sync": sync_results if sync_rag else None,
    }


def main() -> None:
    parser = argparse.ArgumentParser(description="Import pipes catalogue into MongoDB")
    parser.add_argument("--json", type=Path, default=DEFAULT_JSON, help="Filtered pipes JSON")
    parser.add_argument("--sync-rag", action="store_true", help="Run sync_product_rag.py per SKU")
    args = parser.parse_args()

    if not args.json.is_file():
        print(json.dumps({"ok": False, "error": f"File not found: {args.json}"}, indent=2))
        sys.exit(1)

    result = import_pipes(args.json, sync_rag=args.sync_rag)
    print(json.dumps(result, indent=2, default=str))
    sys.exit(0 if result.get("ok") else 1)


if __name__ == "__main__":
    main()
