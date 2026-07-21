"""
When sticky filters (esp. finish) return no catalogue hits, probe softer
alternatives and ASK before showing them — never auto-dump other finishes.
"""

from __future__ import annotations

import os
import re
from collections import Counter
from typing import Any

from pymongo import MongoClient

from rag.language import detect_reply_language

_FINISH_LABELS = {
    "matte_black": "matte black",
    "shiny_black": "shiny black",
    "aztec_black": "aztec black",
    "chrome": "chrome",
    "white": "white",
    "ivory": "ivory",
    "deep_rose_gold": "deep rose gold",
    "gun_metal": "gun metal",
    "ss_brushed": "brushed steel",
    "stainless_steel": "stainless steel",
    "black": "black",
    "green": "green",
}

_PENDING_KEY = "pending_relax_offer"

_ACCEPT_PENDING_RE = re.compile(
    r"^\s*("
    r"yes|yep|yeah|yup|sure|ok|okay|please|"
    r"haan+|ha\b|han\b|ji|haan\s*ji|"
    r"theek\s*hai|thik\s*hai|sahi|"
    r"dikhao|dikha\s*do|dikha\s*dena|batao|bata\s*do|"
    r"show\s+(?:them|those|it|karo|kar\s*do)|"
    r"haan\s*dikhao|yes\s*dikhao|"
    r"हाँ|हां|जी|ठीक\s*है|सही|"
    r"दिखाओ|दिखा\s*दो|बताओ"
    r")\s*[!.।]*\s*$",
    re.I,
)

_DECLINE_PENDING_RE = re.compile(
    r"^\s*("
    r"no|nope|nah|nahi|nahin|mat|no\s*thanks|not\s*now|"
    r"नहीं|ना|मत|रहने\s*दो|नहीं\s*चाहिए"
    r")\s*[!.।]*\s*$",
    re.I,
)


def finish_label(canonical: str | None) -> str:
    if not canonical:
        return "that finish"
    key = str(canonical).strip().lower()
    return _FINISH_LABELS.get(key, key.replace("_", " "))


def category_label(filters: Any) -> str:
    cat = (getattr(filters, "category_canonical", None) or "").strip()
    if cat:
        return cat
    coll = (getattr(filters, "source_collection", None) or "").strip()
    labels = {
        "basins": "basins",
        "faucets": "faucets / taps",
        "sanitarywares": "toilets / WC",
        "showers": "showers",
        "accessories": "accessories",
        "pipes": "pipes",
    }
    return labels.get(coll, "products")


def _flatten_mongo_filter(mongo: dict) -> dict:
    out: dict = {}
    for key, val in (mongo or {}).items():
        if isinstance(val, dict) and "$eq" in val:
            out[key] = val["$eq"]
        else:
            out[key] = val
    # Visible catalogue only
    if "is_visible" not in out:
        out["is_visible"] = {"$ne": False}
    return out


def probe_finish_alternatives(filters: Any, session_profile: dict | None = None) -> dict | None:
    """
    If finish is constrained and that combo has 0 hits, see whether the same
    category/collection exists in other finishes. Does not return product cards.

    Also probes when finish is only in the session profile, or when a category
    exists in the catalogue with no finish constraint (so we can ask before showing).
    """
    finish = getattr(filters, "finish_canonical", None)
    if not finish and session_profile and session_profile.get("finish"):
        from rag_lc.session_profile import _FINISH_TO_CANONICAL

        finish = _FINISH_TO_CANONICAL.get(
            str(session_profile["finish"]).lower().strip(),
            str(session_profile["finish"]).strip().lower(),
        )

    has_category = bool(
        getattr(filters, "source_collection", None)
        or getattr(filters, "category_canonical", None)
    )
    if not has_category:
        return None

    from rag_lc.filter_extractor import filters_to_mongo

    try:
        mongo = dict(filters_to_mongo(filters))
        mongo.pop("finish_canonical", None)
        query = _flatten_mongo_filter(mongo)

        # Case-insensitive category match (catalogue labels vary slightly)
        cat = getattr(filters, "category_canonical", None)
        if cat:
            query.pop("category_canonical", None)
            query["category_canonical"] = {
                "$regex": f"^{re.escape(str(cat).strip())}$",
                "$options": "i",
            }

        col = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]["products"]
        rows = list(
            col.find(
                query,
                {
                    "finish_canonical": 1,
                    "finish_display": 1,
                    "sku": 1,
                    "name": 1,
                    "category_canonical": 1,
                },
            ).limit(80)
        )

        # Soften: wall-hung basin miss often means slight category label mismatch
        if not rows and cat and re.search(r"wall[\s-]?hung", str(cat), re.I):
            soft = {
                "source_collection": getattr(filters, "source_collection", None) or "basins",
                "is_visible": {"$ne": False},
                "is_concealed_part": {"$ne": True},
                "$or": [
                    {"category_canonical": {"$regex": r"wall[\s-]?hung", "$options": "i"}},
                    {"name": {"$regex": r"wall[\s-]?hung", "$options": "i"}},
                ],
            }
            rows = list(
                col.find(
                    soft,
                    {
                        "finish_canonical": 1,
                        "finish_display": 1,
                        "sku": 1,
                        "name": 1,
                        "category_canonical": 1,
                    },
                ).limit(80)
            )
    except Exception:
        return None

    if not rows:
        return None

    counts: Counter[str] = Counter()
    for row in rows:
        canon = (row.get("finish_canonical") or "").strip().lower()
        if not canon:
            display = str(row.get("finish_display") or "").strip().lower()
            if "white" in display:
                canon = "white"
            elif "matte" in display and "black" in display:
                canon = "matte_black"
            elif "chrome" in display:
                canon = "chrome"
            else:
                continue
        if finish and canon == str(finish).strip().lower():
            continue
        counts[canon] += 1

    # No finish constraint but category has stock → still offer to show
    if not counts and not finish:
        for row in rows:
            canon = (row.get("finish_canonical") or "").strip().lower()
            if not canon:
                display = str(row.get("finish_display") or "").strip().lower()
                if "white" in display:
                    canon = "white"
                elif "matte" in display and "black" in display:
                    canon = "matte_black"
                else:
                    continue
            counts[canon] += 1

    if not counts:
        return None

    alt_finishes = [f for f, _ in counts.most_common(3)]
    return {
        "type": "finish",
        "requested_finish": str(finish).strip().lower() if finish else None,
        "alt_finishes": alt_finishes,
        "alt_count": sum(counts.values()),
        "source_collection": getattr(filters, "source_collection", None),
        "category_canonical": getattr(filters, "category_canonical", None),
        "price_max": getattr(filters, "price_max", None),
        "price_min": getattr(filters, "price_min", None),
        "space_constraint": getattr(filters, "space_constraint", None),
        "trap_type": getattr(filters, "trap_type", None),
        "brand": getattr(filters, "brand", None),
        "product_type": getattr(filters, "product_type", None),
        "rewritten_query": getattr(filters, "rewritten_query", None),
        "include_concealed": bool(getattr(filters, "include_concealed", False)),
    }


def build_relax_ask_reply(
    filters: Any,
    offer: dict,
    *,
    user_input: str,
    history: list | None = None,
) -> str:
    """Ask whether to show alternatives — never auto-list them."""
    lang = detect_reply_language(user_input, history)
    product = category_label(filters)
    wanted_raw = offer.get("requested_finish")
    alts = [finish_label(f) for f in (offer.get("alt_finishes") or [])]
    alt_text = ", ".join(alts) if alts else "other finishes"

    if not wanted_raw:
        # Category exists (e.g. white wall-hung) but exact ask missed
        if lang == "hindi":
            return (
                f"कैटलॉग में {product} {alt_text} में उपलब्ध हैं। "
                f"क्या मैं वे दिखाऊँ? (हाँ / नहीं)"
            )
        if lang == "hinglish":
            return (
                f"Catalogue mein {product} {alt_text} mein available hain — "
                f"dikhau kya? (haan / nahi)"
            )
        return (
            f"I do have {product} in {alt_text} in the catalogue. "
            f"Would you like me to show those? (yes / no)"
        )

    wanted = finish_label(wanted_raw)

    if lang == "hindi":
        return (
            f"आपकी पसंद के अनुसार {wanted} में {product} अभी कैटलॉग में नहीं मिला। "
            f"{alt_text} में विकल्प उपलब्ध हैं — क्या मैं वे दिखाऊँ? "
            f"(हाँ / नहीं)"
        )
    if lang == "hinglish":
        return (
            f"{wanted.title()} mein {product} aapke preference ke hisaab se nahi mila. "
            f"{alt_text} mein options available hain — dikhau kya? "
            f"(haan / nahi)"
        )
    return (
        f"I don’t have {product} in {wanted} matching your preferences right now. "
        f"We do have {product} in {alt_text} — would you like me to show those? "
        f"(yes / no)"
    )


def build_relax_decline_reply(
    user_input: str,
    history: list | None = None,
) -> str:
    lang = detect_reply_language(user_input, history)
    if lang == "hindi":
        return "ठीक है — आपकी फ़िनिश पसंद वैसी ही रखता हूँ। और कुछ चाहिए हो तो बताएँ।"
    if lang == "hinglish":
        return "Theek hai — finish preference same rehne deta hoon. Aur kuch chahiye to batao."
    return "Okay — I’ll keep your finish preference as is. Tell me if you’d like something else."


def is_pending_relax_accept(query: str) -> bool:
    q = (query or "").strip()
    if not q or len(q) > 64:
        return False
    return bool(_ACCEPT_PENDING_RE.match(q))


def is_pending_relax_decline(query: str) -> bool:
    q = (query or "").strip()
    if not q or len(q) > 64:
        return False
    return bool(_DECLINE_PENDING_RE.match(q))


def get_pending_relax_offer(profile: dict | None) -> dict | None:
    if not profile:
        return None
    offer = profile.get(_PENDING_KEY)
    return offer if isinstance(offer, dict) and offer.get("type") == "finish" else None


def set_pending_relax_offer(profile: dict, offer: dict) -> dict:
    merged = dict(profile or {})
    merged[_PENDING_KEY] = offer
    return merged


def clear_pending_relax_offer(profile: dict | None) -> dict:
    merged = dict(profile or {})
    merged.pop(_PENDING_KEY, None)
    return merged


def filters_from_pending_offer(offer: dict):
    """Build QueryFilters with finish relaxed (other constraints kept)."""
    from rag_lc.filter_extractor import QueryFilters

    alts = offer.get("alt_finishes") or []
    # Prefer first alt as soft rewrite hint; do not hard-filter finish so all alts can show
    rq = (offer.get("rewritten_query") or "").strip()
    if alts:
        hint = " ".join(finish_label(f) for f in alts[:2])
        if hint and hint.lower() not in rq.lower():
            rq = f"{rq} {hint}".strip()

    return QueryFilters(
        rewritten_query=rq or "bathroom products",
        query_type="product",
        source_collection=offer.get("source_collection"),
        category_canonical=offer.get("category_canonical"),
        finish_canonical=None,  # relaxed
        price_max=offer.get("price_max"),
        price_min=offer.get("price_min"),
        space_constraint=offer.get("space_constraint"),
        trap_type=offer.get("trap_type"),
        brand=offer.get("brand"),
        product_type=offer.get("product_type"),
        include_concealed=bool(offer.get("include_concealed", False)),
        needs_clarification=False,
    )
