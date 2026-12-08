"""
Dynamic pricing + visibility — mirrors Backend pricing.util.js for RAG/Aqua.
"""

from __future__ import annotations

import os
import re
import time
from datetime import datetime, timezone
from pathlib import Path

from dotenv import load_dotenv
from rag.mongo_util import make_mongo_client

_showroom_root = Path(__file__).resolve().parent.parent
_env_file = _showroom_root / ".env"
if _env_file.is_file():
    load_dotenv(_env_file)

CACHE_TTL_SEC = 30
_EMPTY_CTX = {"active_rules": [], "override_by_sku": {}}

_cache: dict | None = None
_cache_at: float = 0
_db = None


def _get_db():
    global _db
    if _db is None:
        try:
            from rag_lc.retriever import _db as aqua_db
            _db = aqua_db
        except Exception:
            _db = make_mongo_client()["RangoliRAG"]
    return _db


def _normalize_sku(sku: str | None) -> str:
    return (sku or "").strip().upper()


def _normalize_brand(brand: str | None) -> str:
    return (brand or "").strip()


def _round_inr(n) -> int:
    try:
        return max(0, int(round(float(n))))
    except (TypeError, ValueError):
        return 0


def _apply_percent(list_price: int, percent: float) -> int:
    p = min(100.0, max(0.0, float(percent or 0)))
    return _round_inr(list_price * (1 - p / 100))


def _rule_active(rule: dict, now: datetime | None = None) -> bool:
    if not rule.get("active", True):
        return False
    now = now or datetime.now(timezone.utc)

    def _as_utc(dt):
        if dt is None:
            return None
        if getattr(dt, "tzinfo", None) is None:
            return dt.replace(tzinfo=timezone.utc)
        return dt.astimezone(timezone.utc)

    now = _as_utc(now)
    starts = _as_utc(rule.get("startsAt"))
    ends = _as_utc(rule.get("endsAt"))
    if starts and now < starts:
        return False
    if ends and now > ends:
        return False
    return True


def invalidate_pricing_cache() -> None:
    global _cache, _cache_at
    _cache = None
    _cache_at = 0


def get_pricing_context() -> dict:
    global _cache, _cache_at
    now_ts = time.time()
    if _cache and now_ts - _cache_at < CACHE_TTL_SEC:
        return _cache

    try:
        db = _get_db()
        rules = list(db["pricing_rules"].find({"active": True}))
        overrides = list(db["product_overrides"].find({}))
        now = datetime.now(timezone.utc)
        active_rules = [r for r in rules if _rule_active(r, now)]
        override_by_sku = {
            _normalize_sku(o.get("sku")): o for o in overrides if o.get("sku")
        }
        _cache = {"active_rules": active_rules, "override_by_sku": override_by_sku}
        _cache_at = now_ts
        return _cache
    except Exception as exc:
        # Atlas/pyOpenSSL TLS blips must not 500 the chat — fall back to list prices.
        print(f"[pricing] context load failed (using list prices): {exc}", flush=True)
        _cache = dict(_EMPTY_CTX)
        # Retry sooner than a full TTL so a transient SSL error recovers quickly.
        _cache_at = now_ts - CACHE_TTL_SEC + 5
        return _cache


def _product_brand(product: dict) -> str:
    return _normalize_brand(product.get("brand"))


def _norm_key(value) -> str:
    """Same as normKey() in Backend ruleMatch.util.js: trim, single spaces, lower-case."""
    return re.sub(r"\s+", " ", str(value or "").strip()).lower()


def _newer(a: dict | None, b: dict) -> dict:
    if a is None:
        return b
    ta = a.get("updatedAt") or datetime.min.replace(tzinfo=timezone.utc)
    tb = b.get("updatedAt") or datetime.min.replace(tzinfo=timezone.utc)
    if getattr(ta, "tzinfo", None) is None:
        ta = ta.replace(tzinfo=timezone.utc)
    if getattr(tb, "tzinfo", None) is None:
        tb = tb.replace(tzinfo=timezone.utc)
    return b if tb > ta else a


def _pick_brand_rule(product: dict, ctx: dict):
    """Most specific rule wins: brand+line+type > brand+line > whole brand.
    Brand, line and type are compared case/space-insensitively (mirrors pricing.util.js)."""
    brand = _norm_key(_product_brand(product))
    if not brand:
        return None

    coll = _norm_key(product.get("source_collection") or product.get("category"))
    ptype = _norm_key(product.get("type"))

    type_match = line_match = brand_match = None
    for r in ctx["active_rules"]:
        if _norm_key(r.get("brand")) != brand:
            continue
        scope = r.get("scope")
        if scope == "brand_line":
            if _norm_key(r.get("source_collection")) != coll:
                continue
            rtype = _norm_key(r.get("product_type"))
            if rtype:
                if rtype == ptype:
                    type_match = _newer(type_match, r)
            else:
                line_match = _newer(line_match, r)
        elif scope == "brand":
            brand_match = _newer(brand_match, r)

    return type_match or line_match or brand_match


def resolve_product_pricing(product: dict, ctx: dict | None = None) -> dict:
    ctx = ctx or get_pricing_context()
    sku = _normalize_sku(product.get("sku"))
    override = ctx["override_by_sku"].get(sku)
    list_price = _round_inr(product.get("listPrice") if product.get("listPrice") is not None else product.get("price"))
    is_visible = override.get("isVisible", True) if override else True

    effective = list_price
    discount_pct = 0
    source = "list"

    if override and override.get("salePrice") is not None and override.get("salePrice") >= 0:
        effective = _round_inr(override["salePrice"])
        discount_pct = round((1 - effective / list_price) * 100) if list_price > 0 else 0
        source = "sku_fixed"
    elif override and override.get("discountPercent") is not None and override.get("discountPercent") > 0:
        discount_pct = int(override["discountPercent"])
        effective = _apply_percent(list_price, discount_pct)
        source = "sku_percent"
    else:
        rule = _pick_brand_rule(product, ctx)
        if rule and rule.get("discountPercent", 0) > 0:
            discount_pct = int(rule["discountPercent"])
            effective = _apply_percent(list_price, discount_pct)
            source = rule.get("scope") or "brand"

    if effective > list_price:
        effective = list_price
        discount_pct = 0

    return {
        "listPrice": list_price,
        "effectivePrice": effective,
        "discountPercent": discount_pct if discount_pct > 0 else 0,
        "isVisible": is_visible,
        "hasDiscount": effective < list_price,
        "pricingSource": source,
    }


_COLLECTION_LABEL = {
    "faucets": "faucets",
    "sanitarywares": "sanitaryware",
    "showers": "showers",
    "basins": "basins",
}


def pricing_offer_note(product: dict) -> str | None:
    """Factual one-liner for why a product shows below list/MRP — for LLM context."""
    pricing = resolve_product_pricing(product)
    if not pricing.get("hasDiscount"):
        return None

    pct = pricing["discountPercent"]
    brand = _product_brand(product)
    coll = product.get("source_collection") or product.get("category") or ""
    coll_label = _COLLECTION_LABEL.get(coll, coll.replace("_", " "))
    source = pricing.get("pricingSource") or ""

    if source == "brand_line" and brand and coll_label:
        return (
            f"Offer: Current showroom price at The Rangoli — {pct}% off list/MRP "
            f"on {brand} {coll_label}. This is the price at checkout; confirm offer "
            f"details at the showroom."
        )
    if source in ("brand", "brand_line") and brand:
        return (
            f"Offer: Current showroom price at The Rangoli — {pct}% off list/MRP "
            f"on {brand}. This is the price at checkout; confirm offer details at "
            f"the showroom."
        )
    if source in ("sku_fixed", "sku_percent"):
        return (
            f"Offer: Special showroom price on this SKU at The Rangoli — {pct}% off "
            f"list/MRP. Confirm at the showroom."
        )
    return (
        f"Offer: Current showroom price at The Rangoli — {pct}% off list/MRP. "
        f"Confirm offer details at the showroom."
    )


def enrich_product_with_pricing(product: dict, ctx: dict | None = None) -> dict:
    if not product:
        return product
    out = dict(product)
    pricing = resolve_product_pricing(out, ctx)
    out["listPrice"] = pricing["listPrice"]
    out["effectivePrice"] = pricing["effectivePrice"]
    out["discountPercent"] = pricing["discountPercent"]
    out["hasDiscount"] = pricing["hasDiscount"]
    out["isVisible"] = pricing["isVisible"]
    out["price"] = pricing["effectivePrice"]
    if out.get("advisor_context"):
        out["advisor_context"] = patch_advisor_context_price_text(out["advisor_context"], out)
    return out


def enrich_products_with_pricing(products: list[dict]) -> list[dict]:
    if not products:
        return []
    ctx = get_pricing_context()
    visible = []
    for p in products:
        enriched = enrich_product_with_pricing(p, ctx)
        if enriched.get("isVisible", True):
            visible.append(enriched)
    return visible


def _sku_catalog_visible(product: dict, ctx: dict) -> bool:
    if product.get("is_visible") is False:
        return False
    sku = _normalize_sku(product.get("sku"))
    override = ctx["override_by_sku"].get(sku)
    if override and override.get("isVisible") is False:
        return False
    return True


def list_visible_catalogue_brands(
    exclude: str | None = None,
    limit: int = 6,
) -> list[str]:
    """Distinct brands with at least one visible, non-concealed catalogue SKU."""
    ctx = get_pricing_context()
    db = _get_db()
    exclude_lower = _normalize_brand(exclude).lower() if exclude else ""

    seen: dict[str, str] = {}
    for row in db["products"].find(
        {
            "brand": {"$exists": True, "$nin": [None, ""]},
            "is_concealed_part": {"$ne": True},
            "is_visible": {"$ne": False},
        },
        {"sku": 1, "brand": 1, "is_visible": 1},
    ):
        if not _sku_catalog_visible(row, ctx):
            continue
        brand = _normalize_brand(row.get("brand"))
        if not brand:
            continue
        key = brand.lower()
        if exclude_lower and key == exclude_lower:
            continue
        seen.setdefault(key, brand)

    return sorted(seen.values(), key=str.lower)[:limit]


def format_catalogue_brand_list(brands: list[str]) -> str:
    """Natural-language list: A; A or B; A, B, or C."""
    if not brands:
        return ""
    if len(brands) == 1:
        return brands[0]
    if len(brands) == 2:
        return f"{brands[0]} or {brands[1]}"
    return ", ".join(brands[:-1]) + f", or {brands[-1]}"


def format_price_display(product: dict, ctx: dict | None = None) -> str:
    """Allowlist / advisor price string."""
    pricing = resolve_product_pricing(product, ctx)
    eff = pricing["effectivePrice"]
    lst = pricing["listPrice"]
    if not eff:
        return "contact showroom"
    if pricing["hasDiscount"] and lst > eff:
        return f"₹{eff:,} ({pricing['discountPercent']}% off, was ₹{lst:,})"
    return f"₹{eff:,}"


def patch_advisor_context_price_text(
    text: str,
    product: dict,
    ctx: dict | None = None,
) -> str:
    """
    Replace baked-in MRP inside advisor_context so LLM replies quote sale price.

    Seeded advisor_context lines look like: Price: ₹89,990
    """
    if not text:
        return text
    try:
        # Prefer already-enriched fields to avoid a second Mongo round-trip.
        if (
            product.get("effectivePrice") is not None
            and product.get("listPrice") is not None
            and product.get("pricingSource") is not None
        ):
            pricing = {
                "listPrice": product["listPrice"],
                "effectivePrice": product["effectivePrice"],
                "discountPercent": product.get("discountPercent", 0),
                "hasDiscount": product.get("hasDiscount", False),
                "pricingSource": product.get("pricingSource"),
            }
        else:
            pricing = resolve_product_pricing(product, ctx)
    except Exception as exc:
        print(f"[pricing] patch advisor context failed: {exc}", flush=True)
        return text

    eff = pricing["effectivePrice"]
    if not eff:
        return text
    try:
        new_line = f"Price: {format_price_display(product, ctx)}"
    except Exception:
        new_line = f"Price: ₹{int(eff):,}"
    if _PRICE_LINE_RE.search(text):
        text = _PRICE_LINE_RE.sub(new_line, text, count=1)
    else:
        text = f"{text.rstrip()}\n{new_line}"

    try:
        offer = pricing_offer_note(product) if pricing.get("hasDiscount") else None
    except Exception:
        offer = None
    if offer and "Offer:" not in text:
        text = f"{text.rstrip()}\n{offer}"
    return text


_PRICE_LINE_RE = re.compile(r"^Price:\s*.+$", re.MULTILINE)