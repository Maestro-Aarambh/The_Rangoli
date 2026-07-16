"""
Deterministic sanitaryware category inference from customer wording.

LLM rewriters sometimes collapse "smart WC" into "Wall Hung WC" — this module
fixes that before Mongo pre-filter runs.

Indian customers often say "wall hung seat" / "wall mount seat" for wall-hung WCs.
Catalogue mounting_type is "Wall Hung"; category_canonical is "Wall Hung WC".
"""

from __future__ import annotations

import re

# Order matters: smart toilet before generic wall-hung / rimless WC.
_SMART_WC_RE = re.compile(
    r"\b(smart\s+wcs?|smart\s+toilets?|smart\s+commodes?|intellectra)\b",
    re.I,
)

# WC / seat nouns customers use for toilets
_WC_NOUN = (
    r"(?:wc|wcs|toilet|toilets|commode|closet|seat|seats|ewc|sanitarywares?|"
    r"sanitary\s*wares?)"
)

# wall hung OR wall mount(ed) + WC noun (either order)
_WALL_HUNG_WC_RE = re.compile(
    rf"\b("
    rf"wall[\s-]?(?:hung|mount(?:ed)?)\s+{_WC_NOUN}"
    rf"|{_WC_NOUN}\s+(?:that\s+is\s+|which\s+is\s+)?wall[\s-]?(?:hung|mount(?:ed)?)"
    rf"|wall[\s-]?(?:hung|mount(?:ed)?)\s+ewc"
    rf")\b",
    re.I,
)

# Bare "wall hung" in a showroom chat almost always means wall-hung WC/seat
_BARE_WALL_HUNG_RE = re.compile(r"^\s*wall[\s-]?hung\s*[.!]?\s*$", re.I)

_FLOOR_COUPLED_WC_RE = re.compile(
    r"\b(floor[\s-]?(?:mounted\s+)?(?:coupled\s+)?(?:wc|wcs|toilet|closet|seat)s?|"
    r"coupled\s+closet|s[\s-]?(?:110|230|305))\b",
    re.I,
)
_ONE_PIECE_WC_RE = re.compile(
    r"\b(one[\s-]?piece\s+(?:wc|wcs|toilet|closet|seat)s?)\b",
    re.I,
)
_SQUAT_RE = re.compile(r"\b(squat(?:ting)?\s+pan|squat\s+toilet)\b", re.I)

_CATEGORY_TO_COLLECTION = {
    "Smart Toilet": "sanitarywares",
    "Wall Hung WC": "sanitarywares",
    "Floor Mounted Coupled WC": "sanitarywares",
    "One-Piece WC": "sanitarywares",
    "Squatting Pan": "sanitarywares",
}


def infer_sanitaryware_category(query: str) -> str | None:
    """Return category_canonical when the query names a specific WC sub-type."""
    if not query or not query.strip():
        return None
    if _SMART_WC_RE.search(query):
        return "Smart Toilet"
    if _SQUAT_RE.search(query):
        return "Squatting Pan"
    if _ONE_PIECE_WC_RE.search(query):
        return "One-Piece WC"
    if _FLOOR_COUPLED_WC_RE.search(query) and not _WALL_HUNG_WC_RE.search(query):
        return "Floor Mounted Coupled WC"
    if _WALL_HUNG_WC_RE.search(query) or _BARE_WALL_HUNG_RE.search(query):
        return "Wall Hung WC"
    return None


def apply_sanitaryware_category(
    query: str,
    mongo_filters: dict,
    *,
    rewritten_query: str | None = None,
) -> tuple[dict, str | None]:
    """
    Override wrong WC category filters. Returns (filters, updated_rewritten_query).
    """
    category = infer_sanitaryware_category(query)
    if not category:
        return mongo_filters, rewritten_query

    updated = dict(mongo_filters)
    updated["source_collection"] = {"$eq": _CATEGORY_TO_COLLECTION[category]}
    updated["category_canonical"] = {"$eq": category}
    # Never use faucet-style "Wall Mounted" mounting filter on sanitaryware —
    # catalogue values are "Wall Hung" / "Floor Mounted" and a mismatch returns 0 hits.
    updated.pop("mounting_type", None)

    rq = rewritten_query or query
    if category == "Smart Toilet" and not re.search(r"\bsmart\b", rq, re.I):
        rq = f"smart toilet WC technology automated {rq}"
    if category == "Wall Hung WC":
        # Embeddings say "Wall Hung"; customers often say "wall mount seat"
        if not re.search(r"\bwall[\s-]?hung\b", rq, re.I):
            rq = f"wall hung WC toilet seat {rq}"
        if not re.search(r"\b(wc|toilet|seat|commode)\b", rq, re.I):
            rq = f"{rq} wall hung WC toilet"

    return updated, rq
