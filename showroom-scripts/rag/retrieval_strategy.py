"""
Hybrid retrieval planning — shared by custom router and LangChain engine.

When structured filters are strong, vector search uses a short focused query
(filter-first) and Mongo pre-filter does the heavy lifting. Reranking always
uses the full rewritten query for semantic precision.

When filters are weak (browse, style, multi-category), vector search uses the
full rewritten query.
"""

from __future__ import annotations

from typing import Any, Optional

# Order: relax least-critical constraints first; keep category/collection longest.
FILTER_RELAX_ORDER = (
    "finish_canonical",
    "price",
    "brand",
    "mounting_type",
    "trap_type",
    "category_canonical",
    "source_collection",
)

_FINISH_LABELS = {
    "white": "white",
    "chrome": "chrome",
    "matte_black": "matte black",
    "shiny_black": "shiny black",
    "deep_rose_gold": "rose gold",
    "gun_metal": "gun metal",
}

_COLLECTION_HINTS = {
    "basins": "basin wash basin",
    "faucets": "faucet tap mixer",
    "showers": "shower",
    "sanitarywares": "toilet WC sanitaryware",
}


def _eq(mongo_filter: dict, key: str) -> Optional[str]:
    val = mongo_filter.get(key)
    if isinstance(val, dict) and "$eq" in val:
        return val["$eq"]
    return None


def filter_fallback_chain(
    filters: dict | None,
    *,
    sticky_keys: frozenset[str] | None = None,
) -> list[dict]:
    """Progressively relax Mongo pre-filters when strict combos return no hits."""
    if not filters:
        return [{}]

    sticky = sticky_keys or frozenset()
    chain = [dict(filters)]
    relaxed = dict(filters)
    for key in FILTER_RELAX_ORDER:
        if key in relaxed and key not in sticky:
            relaxed = {k: v for k, v in relaxed.items() if k != key}
            if relaxed not in chain:
                chain.append(dict(relaxed))
    if not sticky and {} not in chain:
        chain.append({})
    return chain


def should_filter_first(
    mongo_filter: dict,
    *,
    query_type: str = "product",
    catalog_browse: bool = False,
    multi_category: bool = False,
) -> bool:
    """True when hard filters should drive retrieval (short vector query)."""
    if query_type in ("knowledge", "out_of_scope"):
        return False
    if catalog_browse or multi_category:
        return False
    if not mongo_filter:
        return False

    if _eq(mongo_filter, "category_canonical"):
        return True

    score = 0
    if _eq(mongo_filter, "source_collection"):
        score += 1
    if _eq(mongo_filter, "finish_canonical"):
        score += 1
    if mongo_filter.get("price"):
        score += 1
    if _eq(mongo_filter, "trap_type"):
        score += 1
    if _eq(mongo_filter, "mounting_type"):
        score += 1
    return score >= 2


def _append_space(text: str, space_constraint: Optional[str]) -> str:
    if space_constraint != "compact":
        return text
    return (
        f"{text} compact space-saving small bathroom "
        "minimal footprint wall hung counter top"
    )


def build_vector_query(
    rewritten_query: str,
    mongo_filter: dict,
    *,
    space_constraint: Optional[str] = None,
    filter_first: bool = False,
) -> str:
    """Query embedded for MongoDB vector search."""
    if not filter_first:
        return _append_space(rewritten_query, space_constraint)

    parts: list[str] = []
    category = _eq(mongo_filter, "category_canonical")
    collection = _eq(mongo_filter, "source_collection")
    finish = _eq(mongo_filter, "finish_canonical")

    if category:
        parts.append(category)
    elif collection:
        parts.append(_COLLECTION_HINTS.get(collection, collection))

    if finish:
        parts.append(_FINISH_LABELS.get(finish, finish.replace("_", " ")))

    if space_constraint == "compact":
        parts.append("compact space saving")

    if parts:
        return " ".join(parts)
    return _append_space(rewritten_query, space_constraint)


def build_rerank_query(
    rewritten_query: str,
    *,
    space_constraint: Optional[str] = None,
    original_query: str = "",
) -> str:
    """Query passed to Voyage rerank-2 — always semantically rich."""
    base = (rewritten_query or original_query or "").strip()
    return _append_space(base, space_constraint)


def retrieval_limits(filter_first: bool) -> dict[str, int]:
    """Smaller candidate pools when filters already narrow the catalogue."""
    if filter_first:
        return {"candidates": 80, "top_k": 12}
    return {"candidates": 75, "top_k": 10}


def plan_retrieval(
    *,
    rewritten_query: str,
    mongo_filters: dict,
    space_constraint: Optional[str] = None,
    query_type: str = "product",
    catalog_browse: bool = False,
    multi_category: bool = False,
    original_query: str = "",
) -> dict[str, Any]:
    """Single entry point for both pipelines."""
    filter_first = should_filter_first(
        mongo_filters,
        query_type=query_type,
        catalog_browse=catalog_browse,
        multi_category=multi_category,
    )
    limits = retrieval_limits(filter_first)
    return {
        "filter_first": filter_first,
        "vector_query": build_vector_query(
            rewritten_query,
            mongo_filters,
            space_constraint=space_constraint,
            filter_first=filter_first,
        ),
        "rerank_query": build_rerank_query(
            rewritten_query,
            space_constraint=space_constraint,
            original_query=original_query,
        ),
        "limits": limits,
    }
