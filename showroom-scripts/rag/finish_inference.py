"""
Deterministic finish and collection inference from customer text.

Shared by LangChain filter extraction and retrieval guardrails so queries like
"basin dikhao black mein" keep matte_black + basins instead of falling back to
white catalogue hits.
"""

from __future__ import annotations

import re
from typing import Any, Optional

VALID_FINISHES = frozenset({
    "white", "chrome", "matte_black", "shiny_black", "aztec_black", "ivory",
    "deep_rose_gold", "green", "gun_metal", "ss_brushed", "stainless_steel", "black",
})

FINISH_ALIASES = {
    "rose_gold": "deep_rose_gold",
    "gold": "deep_rose_gold",
    "golden": "deep_rose_gold",
    "cp": "chrome",
    "silver": "chrome",
    "nickel": "chrome",
    "chrome_plated": "chrome",
    "matteblack": "matte_black",
    "shinyblack": "shiny_black",
    "aztecblack": "aztec_black",
    "gunmetal": "gun_metal",
    "cream": "ivory",
    "off_white": "white",
    "kala": "matte_black",
    "kaala": "matte_black",
    "kaale": "matte_black",
    "kaali": "matte_black",
    "safed": "white",
}

_BLACK_FINISHES = frozenset({"matte_black", "black", "shiny_black", "aztec_black"})

_FINISH_LABELS = {
    "white": "white",
    "chrome": "chrome",
    "matte_black": "matte black",
    "shiny_black": "shiny black",
    "aztec_black": "aztec black",
    "deep_rose_gold": "rose gold",
    "gun_metal": "gun metal",
    "ivory": "ivory",
    "black": "black",
}


def canonical_finish(raw: str | None) -> str | None:
    if not raw:
        return None
    key = re.sub(r"[\s\-]+", "_", str(raw).strip().lower())
    if key in VALID_FINISHES:
        return key
    return FINISH_ALIASES.get(key)


def _history_user_text(chat_history: list | None) -> str:
    parts: list[str] = []
    for msg in chat_history or []:
        if hasattr(msg, "content"):
            role = getattr(msg, "type", None) or getattr(msg, "role", None)
            if role in ("human", "user"):
                parts.append(str(msg.content or ""))
        elif isinstance(msg, dict) and msg.get("role") == "user":
            parts.append(str(msg.get("content", "")))
    return " ".join(parts)


def combined_user_text(query: str, chat_history: list | None = None) -> str:
    return f"{query or ''} {_history_user_text(chat_history)}".strip()


def infer_finish_from_text(text: str) -> str | None:
    """Map finish words (English + common Hindi roman) to catalogue canonical."""
    lower = (text or "").lower()
    if not lower:
        return None

    if re.search(r"\brose\s*[-]?\s*gold\b|\bdeep\s*rose\s*gold\b", lower) or re.search(
        r"\bgold(?:en|tone)?\b", lower,
    ):
        return "deep_rose_gold"
    if re.search(r"\b(silver|nickel|cp\b|chrome\s*plated)\b", lower):
        return "chrome"
    if re.search(r"\b(?:shiny|polished)\s*black\b", lower):
        return "shiny_black"
    if re.search(r"\baztec\s*black\b", lower):
        return "aztec_black"
    if re.search(r"\b(?:matte\s*)?black\b|\b(?:kala|kaala|kaale|kaali)\b", lower):
        return "matte_black"
    if re.search(r"\b(cream|off[\s-]?white|ivory)\b", lower):
        return "ivory"
    if re.search(r"\bwhite\b|\bsafed\b", lower):
        return "white"
    if re.search(r"\b(brass|bronze)\b", lower):
        return "gun_metal"
    return None


def infer_source_collection(text: str) -> str | None:
    """Infer catalogue collection when the customer names a product family."""
    lower = (text or "").lower()
    if not lower:
        return None

    if re.search(
        r"\b(basin\s+(?:tap|mixer|faucet|cock)|basin\s+tap|basin\s+mixer)\b",
        lower,
    ):
        return "faucets"
    if re.search(r"\b(basin|wash\s*basin|washbasin)\b", lower):
        return "basins"
    if re.search(r"\b(smart\s+(?:wc|wcs|toilet|commode)|intellectra)\b", lower):
        return "sanitarywares"
    if re.search(
        r"\b(wc|toilet|commode|closet|ewc|seat|seats|sanitarywares?|sanitary\s*wares?)\b",
        lower,
    ):
        return "sanitarywares"
    # Bare "wall hung" in showroom chat → wall-hung WC/seat
    if re.search(r"^\s*wall[\s-]?hung\s*$", lower):
        return "sanitarywares"
    if re.search(r"\b(shower|hand\s*shower|overhead|body\s*jet)\b", lower):
        return "showers"
    if re.search(r"\b(faucet|tap|mixer|cock)\b", lower):
        return "faucets"
    if re.search(r"\b(towel|soap\s*dish|health\s*faucet|accessories)\b", lower):
        return "accessories"
    if re.search(r"\b(pvc|cpvc|pipe|pipes)\b", lower):
        return "pipes"
    return None


def enrich_rewritten_query_for_finish(
    rewritten_query: str,
    finish_canonical: str,
    *,
    source_collection: str | None = None,
) -> str:
    rq = (rewritten_query or "").strip()
    label = _FINISH_LABELS.get(finish_canonical, finish_canonical.replace("_", " "))
    if label and label not in rq.lower():
        rq = f"{rq} {label} finish".strip()
    if finish_canonical in _BLACK_FINISHES and re.search(r"\bwhite\b", rq, re.I):
        rq = re.sub(r"\bwhite\b", label, rq, flags=re.I)
    if source_collection == "basins" and "basin" not in rq.lower():
        rq = f"{rq} basin washbasin".strip()
    return rq


def infer_sticky_filter_keys(
    query: str,
    chat_history: list | None,
    *,
    finish_canonical: str | None = None,
    source_collection: str | None = None,
) -> frozenset[str]:
    combined = combined_user_text(query, chat_history)
    sticky: set[str] = set()
    if finish_canonical or infer_finish_from_text(combined):
        sticky.add("finish_canonical")
    if source_collection or infer_source_collection(combined):
        sticky.add("source_collection")
    return frozenset(sticky)


def _product_finish_canonical(meta: dict[str, Any]) -> str | None:
    direct = canonical_finish(meta.get("finish_canonical"))
    if direct:
        return direct
    display = str(meta.get("finish_display") or meta.get("finish") or "").lower()
    if not display:
        return None
    if "matte black" in display or display == "black":
        return "matte_black"
    if "shiny black" in display:
        return "shiny_black"
    if "aztec" in display and "black" in display:
        return "aztec_black"
    if "chrome" in display:
        return "chrome"
    if "rose gold" in display or display == "gold":
        return "deep_rose_gold"
    if "white" in display:
        return "white"
    if "ivory" in display or "cream" in display:
        return "ivory"
    if "gun metal" in display:
        return "gun_metal"
    return canonical_finish(display)


def finish_matches_requested(requested: str | None, product_meta: dict[str, Any]) -> bool:
    if not requested:
        return True
    actual = _product_finish_canonical(product_meta)
    if not actual:
        return False
    if requested == actual:
        return True
    if requested in _BLACK_FINISHES and actual in _BLACK_FINISHES:
        return True
    return False


def collection_matches_requested(requested: str | None, product_meta: dict[str, Any]) -> bool:
    if not requested:
        return True
    actual = product_meta.get("source_collection")
    return actual == requested


def filter_products_by_constraints(
    products: list[dict[str, Any]],
    *,
    finish_canonical: str | None = None,
    source_collection: str | None = None,
) -> list[dict[str, Any]]:
    if not products:
        return []
    out = products
    if finish_canonical:
        matched = [p for p in out if finish_matches_requested(finish_canonical, p)]
        if matched:
            out = matched
    if source_collection:
        matched = [p for p in out if collection_matches_requested(source_collection, p)]
        if matched:
            out = matched
    return out
