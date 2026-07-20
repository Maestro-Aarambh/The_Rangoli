import re
from rag.rewriter import rewrite
from rag.retriever import retrieve_for_reranking
from rag.reranker import rerank
from rag.guardrails import (
    SHOWCASE_COLLECTIONS,
    bundle_categories_mentioned,
    should_diversify_products,
    is_ordinal_follow_up,
    is_product_context_follow_up,
    is_list_comparison_follow_up,
    is_general_mounting_knowledge,
    _ALL_BUNDLE_COLLECTIONS,
)

from typing import Optional

from rag.retrieval_strategy import filter_fallback_chain

KNOWLEDGE_READY = True

# ── Deterministic SKU detection (Spec 1: SKU dead-end fix) ────────────────────
# Alphanumeric (G58277C) and hyphenated pipe/accessory codes (SUP-PVC-90-4KG).
_SKU_TOKEN_RE = re.compile(r"\b[A-Za-z][A-Za-z0-9]{3,12}\b")
_ABOUT_SKU_RE = re.compile(
    r"\b(?:About\s+)?SKU\s+([A-Za-z0-9][A-Za-z0-9._-]{2,40})",
    re.I,
)
_SKU_HYPHEN_RE = re.compile(r"\b([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+)\b")


def _find_sku_token(query: str) -> Optional[str]:
    q = query or ""
    m = _ABOUT_SKU_RE.search(q)
    if m:
        return m.group(1)
    for m in _SKU_HYPHEN_RE.finditer(q):
        token = m.group(1)
        if any(c.isdigit() for c in token):
            return token
    for m in _SKU_TOKEN_RE.finditer(q):
        token = m.group(0)
        if any(c.isdigit() for c in token):
            return token
    return None


_MOUNTING_REQUEST_MAP = [
    (re.compile(r"\bfloor[\s-]?mount(?:ed)?\b", re.I), "Floor Mounted"),
    (re.compile(r"\bwall[\s-]?hung\b", re.I), "Wall Hung"),
    (re.compile(r"\bwall[\s-]?mount(?:ed)?\b", re.I), "Wall Mounted"),
    (re.compile(r"\bcounter[\s-]?top\b", re.I), "Counter Top"),
]

_PRICE_CEILING_RE = re.compile(
    r"\b(?:under|below|less\s+than|up\s+to|max(?:imum)?)\s*(?:₹|rs\.?|inr)?\s*"
    r"(\d+(?:,\d+)?)\s*(k|thousand|lakh)?\b", re.I,
)


def _extract_price_ceiling(query: str) -> Optional[int]:
    """Best-effort: 'under 20k' / 'below ₹15,000' / 'up to 2 lakh' -> integer INR."""
    m = _PRICE_CEILING_RE.search(query)
    if not m:
        return None
    num = float(m.group(1).replace(",", ""))
    unit = (m.group(2) or "").lower()
    if unit in ("k", "thousand"):
        num *= 1_000
    elif unit == "lakh":
        num *= 100_000
    return int(num)


def _infer_requested_mounting(query: str) -> Optional[str]:
    for pattern, canonical in _MOUNTING_REQUEST_MAP:
        if pattern.search(query):
            return canonical
    return None


def _detect_sku_mismatches(query: str, doc: dict) -> list[dict]:
    """
    Customer named a SKU AND another detail (finish/category/mounting/price) in
    the same message. A SKU uniquely identifies one exact product, so that other
    detail is either confirmed or contradicted by the record — never just ignored.
    Returns a list of {"attribute", "requested", "actual"} dicts; empty if no
    extra detail was mentioned, or everything mentioned matches.

    Deliberately narrow and heuristic (regex-based, no LLM call) so a SKU lookup
    stays fast and deterministic. False negatives (a mismatch we don't catch) are
    an acceptable cost here; the bar is "better than silently ignoring it", not
    exhaustive parsing.
    """
    from rag.guardrails import _FINISH_WORDS_RE, _MOUNTING_TERMS_RE
    from rag.rewriter import _canonical_finish

    mismatches = []

    # Finish
    finish_match = _FINISH_WORDS_RE.search(query)
    if finish_match:
        requested = _canonical_finish(finish_match.group(0))
        actual = doc.get("finish_canonical")
        if requested and actual and requested != actual:
            mismatches.append({
                "attribute": "finish",
                "requested": finish_match.group(0),
                "actual":    doc.get("finish_display") or actual,
            })

    # Category / product family (basin vs faucet vs shower vs WC)
    categories = bundle_categories_mentioned(query)
    actual_collection = doc.get("source_collection")
    if categories and actual_collection and actual_collection not in categories:
        mismatches.append({
            "attribute": "category",
            "requested": categories[0],
            "actual":    actual_collection,
        })

    # Mounting type
    if _MOUNTING_TERMS_RE.search(query):
        requested_mount = _infer_requested_mounting(query)
        actual_mount = doc.get("mounting_type")
        if requested_mount and actual_mount and requested_mount != actual_mount:
            mismatches.append({
                "attribute": "mounting",
                "requested": requested_mount,
                "actual":    actual_mount,
            })

    # Price ceiling named by the customer
    price_max = _extract_price_ceiling(query)
    actual_price = doc.get("price")
    if price_max and actual_price and actual_price > price_max:
        mismatches.append({
            "attribute": "price",
            "requested": f"under ₹{price_max:,}",
            "actual":    f"₹{int(actual_price):,}",
        })

    return mismatches

COMPACT_BASIN_PREFER = {"Wall Hung Basin", "Counter Top Basin", "Table-Top Basin"}
COMPACT_BASIN_AVOID  = {"Pedestal Basin", "Half Pedestal Basin", "Free Standing Basin"}

_BUNDLE_SEARCH_QUERIES = {
    "basins": (
        "wall hung compact basin white small bathroom space saving minimal footprint Parryware"
    ),
    "faucets": (
        "wall mounted basin mixer compact chrome small bathroom Parryware"
    ),
    "sanitarywares": (
        "wall hung compact toilet WC small bathroom space saving Parryware"
    ),
    "showers": (
        "hand shower overhead shower chrome compact bathroom Parryware"
    ),
}

_STYLE_CATEGORY_SUFFIX = {
    "basins":        "modern contemporary sleek wall hung basin wash basin",
    "faucets":       "modern contemporary basin mixer faucet tap chrome",
    "showers":       "modern shower hand shower overhead panel rainfall",
    "sanitarywares": "modern smart toilet rimless wall hung WC technology",
}

# Sub-type search strings for broad single-family browse (one pick per sub-type).
_COLLECTION_DIVERSIFY_QUERIES = {
    "faucets": [
        "basin mixer chrome Parryware",
        "wall mixer chrome Parryware",
        "pillar cock chrome Parryware",
        "sink mixer chrome Parryware",
        "bib cock wall tap chrome",
    ],
    "basins": [
        "wall hung basin white Parryware",
        "counter top basin white Parryware",
        "pedestal basin white Parryware",
        "table top basin white Parryware",
    ],
    "showers": [
        "overhead shower chrome Parryware",
        "hand shower chrome Parryware",
        "shower panel chrome Parryware",
        "rain shower chrome Parryware",
    ],
    "sanitarywares": [
        "smart toilet intellectra automated WC Parryware",
        "wall hung WC toilet Parryware",
        "floor mounted water closet Parryware",
        "one piece WC toilet Parryware",
        "rimless wall hung WC Parryware",
    ],
}


def _retrieval_query(rewritten_query: str, space_constraint: Optional[str]) -> str:
    if space_constraint != "compact":
        return rewritten_query
    return (
        f"{rewritten_query} compact space-saving small bathroom "
        "minimal footprint wall hung counter top"
    )


def _apply_space_constraint(results: list[dict], space_constraint: Optional[str]) -> list[dict]:
    if space_constraint != "compact" or not results:
        return results

    preferred = [r for r in results if r.get("category_canonical") in COMPACT_BASIN_PREFER]
    neutral   = [
        r for r in results
        if r.get("category_canonical") not in COMPACT_BASIN_PREFER
        and r.get("category_canonical") not in COMPACT_BASIN_AVOID
    ]
    avoided   = [r for r in results if r.get("category_canonical") in COMPACT_BASIN_AVOID]

    ordered = preferred + neutral + avoided
    return ordered


def _fetch_products(
    rewritten_query: str,
    filters: dict,
    include_concealed: bool = False,
    space_constraint: Optional[str] = None,
    top_k: int = 5,
    vector_query: Optional[str] = None,
    rerank_query: Optional[str] = None,
    retrieval_limits: Optional[dict] = None,
) -> list[dict]:
    limits = retrieval_limits or {"candidates": 75, "top_k": 10}
    vq = vector_query or _retrieval_query(rewritten_query, space_constraint)
    rq = rerank_query or vq
    rerank_k = top_k * 2 if space_constraint else top_k

    candidates = []
    for attempt_filters in filter_fallback_chain(filters):
        candidates = retrieve_for_reranking(
            vq,
            filters=attempt_filters or None,
            include_concealed=include_concealed,
            candidates=limits["candidates"],
            top_k=limits["top_k"],
        )
        if candidates:
            break

    if not candidates:
        return []

    reranked = rerank(rq, candidates, top_k=rerank_k)
    reranked = _apply_space_constraint(reranked, space_constraint)
    return reranked[:top_k]


def _fetch_diverse_in_collection(
    collection: str,
    rewritten_query: str,
    include_concealed: bool = False,
    space_constraint: Optional[str] = None,
    max_total: int = 5,
) -> list[dict]:
    """One top pick per sub-type within a single product family."""
    sample_queries = _COLLECTION_DIVERSIFY_QUERIES.get(collection)
    if not sample_queries:
        return _fetch_products(
            rewritten_query,
            {"source_collection": {"$eq": collection}},
            include_concealed=include_concealed,
            space_constraint=space_constraint,
            top_k=max_total,
        )

    combined: list[dict] = []
    seen_keys: set[str] = set()
    filters = {"source_collection": {"$eq": collection}}

    for sample_q in sample_queries:
        if len(combined) >= max_total:
            break
        search_query = _retrieval_query(sample_q, space_constraint)
        candidates = retrieve_for_reranking(
            search_query,
            filters=filters,
            include_concealed=include_concealed,
        )
        if not candidates:
            continue
        reranked = rerank(search_query, candidates, top_k=3)
        reranked = _apply_space_constraint(reranked, space_constraint)
        for item in reranked:
            key = item.get("category_canonical") or item.get("name") or item.get("sku")
            if key and key not in seen_keys:
                combined.append(item)
                seen_keys.add(key)
                break

    if len(combined) < max_total:
        extras = _fetch_products(
            rewritten_query,
            filters,
            include_concealed=include_concealed,
            space_constraint=space_constraint,
            top_k=max_total,
        )
        for item in extras:
            key = item.get("category_canonical") or item.get("name") or item.get("sku")
            if key and key not in seen_keys:
                combined.append(item)
                seen_keys.add(key)
            if len(combined) >= max_total:
                break

    return combined[:max_total]


def _category_search_query(
    base: str,
    collection: str,
    space_constraint: Optional[str],
    style_mode: bool = False,
) -> str:
    if style_mode:
        q = f"{base} {_STYLE_CATEGORY_SUFFIX.get(collection, '')}"
    else:
        q = _BUNDLE_SEARCH_QUERIES.get(collection, base)
    return _retrieval_query(q, space_constraint)


def _fetch_multi_category(
    rewritten_query: str,
    categories: list[str] | None = None,
    include_concealed: bool = False,
    space_constraint: Optional[str] = None,
    per_category: int = 1,
    style_mode: bool = False,
) -> list[dict]:
    """One top pick per product family — avoids five toilets from one vector search."""
    if not categories:
        categories = list(_ALL_BUNDLE_COLLECTIONS)

    combined = []
    seen_collections = set()

    for collection in categories:
        sample_query = _category_search_query(
            rewritten_query, collection, space_constraint, style_mode=style_mode,
        )
        filters = {"source_collection": {"$eq": collection}}
        candidates = retrieve_for_reranking(
            sample_query,
            filters=filters,
            include_concealed=include_concealed,
        )
        if not candidates:
            continue
        rerank_k = per_category * 2 if space_constraint == "compact" else per_category
        reranked = rerank(sample_query, candidates, top_k=rerank_k)
        reranked = _apply_space_constraint(reranked, space_constraint)
        for item in reranked:
            coll = item.get("source_collection", collection)
            if coll not in seen_collections:
                combined.append(item)
                seen_collections.add(coll)
                break

    return combined[:5]


def _fetch_showcase(include_concealed: bool = False, per_category: int = 1) -> list[dict]:
    """One top product per collection — for 'show me various categories' requests."""
    combined = []
    seen_collections = set()

    for collection, sample_query in SHOWCASE_COLLECTIONS:
        filters = {"source_collection": {"$eq": collection}}
        candidates = retrieve_for_reranking(
            sample_query,
            filters=filters,
            include_concealed=include_concealed,
        )
        if not candidates:
            continue
        reranked = rerank(sample_query, candidates, top_k=per_category)
        for item in reranked:
            coll = item.get("source_collection", collection)
            if coll not in seen_collections:
                combined.append(item)
                seen_collections.add(coll)
                break

    return combined[:5]


def _fetch_curated_bundle(
    query: str,
    rewritten_query: str,
    include_concealed: bool = False,
    space_constraint: Optional[str] = None,
    per_category: int = 1,
) -> list[dict]:
    """One coordinated pick per named product family for bundle requests."""
    categories = bundle_categories_mentioned(query) or list(_ALL_BUNDLE_COLLECTIONS)
    return _fetch_multi_category(
        rewritten_query,
        categories=categories,
        include_concealed=include_concealed,
        space_constraint=space_constraint,
        per_category=per_category,
        style_mode=False,
    )


def _fetch_knowledge(
    rewritten_query: str,
    original_query: str,
    query_type: str,
) -> tuple[list[dict], bool]:
    """Local KB + optional web. Web is never used for query_type product."""
    if query_type == "product":
        return [], False

    local: list[dict] = []
    if KNOWLEDGE_READY:
        from rag.knowledge_retriever import retrieve_knowledge
        local = retrieve_knowledge(rewritten_query, top_k=4)

    if query_type not in ("knowledge", "both"):
        return local, False

    from rag.web_knowledge import fetch_web_knowledge, merge_knowledge, web_search_enabled
    if not web_search_enabled():
        return local, False

    web = fetch_web_knowledge(original_query, rewritten_query)
    return merge_knowledge(local, web), bool(web)


def route(
    query: str,
    conversation_history: list = None,
    catalog_browse: bool = False,
    curated_bundle: bool = False,
) -> dict:
    # ── SKU short-circuit (Spec 1) — runs BEFORE the rewriter LLM call ────────
    # Previously this check ran after rewrite(), so a query like "price of
    # G58277C" — no recognizable product noun, nothing in the rewriter's
    # prompt telling it a SKU code is in-scope — got classified out_of_scope
    # by the LLM and route() returned the generic redirect before this code
    # ever ran. Resolving it deterministically up front means a bare SKU
    # lookup never depends on the LLM's classification at all, and skips an
    # API call in the common case.
    _is_ordinal = bool(conversation_history) and is_ordinal_follow_up(query)
    _sku_token = None if _is_ordinal else _find_sku_token(query)
    if _sku_token:
        from rag.retriever import fetch_product_by_sku
        _doc = fetch_product_by_sku(_sku_token.upper())
        if _doc:
            return {
                "original_query":         query,
                "needs_clarification":    False,
                "clarification_question": None,
                "query_type":             "product",
                "rewritten_query":        query,
                "space_constraint":       None,
                "catalog_browse":         False,
                "curated_bundle":         False,
                "multi_category":         False,
                "ordinal_follow_up":      False,
                "single_product_lookup":  True,
                "sku_mismatches":         _detect_sku_mismatches(query, _doc),
                "product_results":        [_doc],
                "knowledge_results":      [],
            }
        # SKU-shaped token but not found in DB — falls through to the normal
        # flow below. Today that means the rewriter decides what happens next
        # (often still a generic redirect). A dedicated "SKU not found, here
        # are the nearest options" reply is intentionally a separate spec.

    rewriter_output = rewrite(
        query,
        conversation_history=conversation_history,
        catalog_browse=catalog_browse,
        curated_bundle=curated_bundle,
    )

    if rewriter_output.get("query_type") == "out_of_scope":
        return {
            "original_query":         query,
            "needs_clarification":    True,
            "clarification_question": rewriter_output.get("clarification_question"),
            "query_type":             "out_of_scope",
            "rewritten_query":        rewriter_output.get("rewritten_query", query),
            "space_constraint":       None,
            "catalog_browse":         False,
            "product_results":        [],
            "knowledge_results":      [],
        }

    if rewriter_output["needs_clarification"]:
        return {
            "original_query":         query,
            "needs_clarification":    True,
            "clarification_question": rewriter_output["clarification_question"],
            "query_type":             rewriter_output["query_type"],
            "rewritten_query":        rewriter_output["rewritten_query"],
            "space_constraint":       rewriter_output.get("space_constraint"),
            "catalog_browse":         catalog_browse,
            "product_results":        [],
            "knowledge_results":      [],
        }

    q_type   = rewriter_output["query_type"]
    rq       = rewriter_output["rewritten_query"]
    filters  = rewriter_output["filters"]
    include_concealed = rewriter_output.get("include_concealed", False)
    space_constraint  = rewriter_output.get("space_constraint")
    excluded_collections = set(rewriter_output.get("excluded_categories") or [])

    product_results   = []
    knowledge_results  = []
    web_knowledge_used = False
    diversify = False
    ordinal_follow_up = False
    reference_follow_up = False
    list_comparison_follow_up = False

    if is_list_comparison_follow_up(query, conversation_history):
        from rag.ordinal import resolve_shown_products
        resolved = resolve_shown_products(conversation_history)
        if resolved:
            product_results = resolved
            q_type = "product"
            list_comparison_follow_up = True
        else:
            return {
                "original_query":         query,
                "needs_clarification":    True,
                "clarification_question": (
                    "I don't have the previous product list in this chat anymore — "
                    "please ask for the products again (e.g. \"sink mixers in chrome\"), "
                    "then say compare them."
                ),
                "query_type":             "product",
                "rewritten_query":        rq,
                "space_constraint":       space_constraint,
                "catalog_browse":         catalog_browse,
                "curated_bundle":         curated_bundle,
                "multi_category":         False,
                "broad_category_browse":  False,
                "combo_browse":           False,
                "list_comparison_follow_up": False,
                "web_knowledge_used":     False,
                "ordinal_follow_up":      False,
                "product_results":        [],
                "knowledge_results":      [],
                "detected_preferences":   rewriter_output.get("detected_preferences", {}),
            }

    if (
        not list_comparison_follow_up
        and is_ordinal_follow_up(query)
        and conversation_history
    ):
        from rag.ordinal import resolve_ordinal_products
        resolved = resolve_ordinal_products(query, conversation_history)
        if resolved:
            product_results = resolved
            q_type = "product"
            ordinal_follow_up = True

    if (
        not ordinal_follow_up
        and not reference_follow_up
        and not list_comparison_follow_up
        and not is_general_mounting_knowledge(query)
        and is_product_context_follow_up(query, conversation_history)
        and conversation_history
    ):
        from rag.ordinal import resolve_referenced_product
        referenced = resolve_referenced_product(conversation_history)
        if referenced:
            product_results = [referenced]
            q_type = "product"
            reference_follow_up = True

    if not ordinal_follow_up and not reference_follow_up and not list_comparison_follow_up and q_type in ("product", "both"):
        diversify = should_diversify_products(
            query, conversation_history, filters, rewriter_output,
        )
        if curated_bundle or rewriter_output.get("curated_bundle"):
            product_results = _fetch_curated_bundle(
                query,
                rq,
                include_concealed=include_concealed,
                space_constraint=space_constraint,
            )
            if excluded_collections:
                product_results = [
                    r for r in product_results
                    if r.get("source_collection") not in excluded_collections
                ]
            curated_bundle = True
        elif diversify:
            product_results = _fetch_multi_category(
                rq,
                include_concealed=include_concealed,
                space_constraint=space_constraint,
                style_mode=True,
            )
            if excluded_collections:
                product_results = [
                    r for r in product_results
                    if r.get("source_collection") not in excluded_collections
                ]
        elif catalog_browse or rewriter_output.get("catalog_browse"):
            product_results = _fetch_showcase(include_concealed=include_concealed)
            if excluded_collections:
                product_results = [
                    r for r in product_results
                    if r.get("source_collection") not in excluded_collections
                ]
            catalog_browse = True
        elif rewriter_output.get("combo_browse"):
            collection = (filters or {}).get("source_collection", {}).get("$eq")
            if not collection:
                _combo_cats = bundle_categories_mentioned(query)
                collection = _combo_cats[0] if _combo_cats else "faucets"
            product_results = _fetch_diverse_in_collection(
                collection,
                rq,
                include_concealed=include_concealed,
                space_constraint=space_constraint,
            )
            if excluded_collections:
                product_results = [
                    r for r in product_results
                    if r.get("source_collection") not in excluded_collections
                ]
        else:
            if rewriter_output.get("broad_category_browse"):
                collection = (filters or {}).get("source_collection", {}).get("$eq")
                if collection:
                    product_results = _fetch_diverse_in_collection(
                        collection,
                        rq,
                        include_concealed=include_concealed,
                        space_constraint=space_constraint,
                    )
                else:
                    product_results = _fetch_products(
                        rq, filters,
                        include_concealed=include_concealed,
                        space_constraint=space_constraint,
                        vector_query=rewriter_output.get("vector_query"),
                        rerank_query=rewriter_output.get("rerank_query"),
                        retrieval_limits=rewriter_output.get("retrieval_limits"),
                    )
            else:
                product_results = _fetch_products(
                    rq, filters,
                    include_concealed=include_concealed,
                    space_constraint=space_constraint,
                    vector_query=rewriter_output.get("vector_query"),
                    rerank_query=rewriter_output.get("rerank_query"),
                    retrieval_limits=rewriter_output.get("retrieval_limits"),
                )
            if excluded_collections:
                product_results = [
                    r for r in product_results
                    if r.get("source_collection") not in excluded_collections
                ]

    if q_type in ("knowledge", "both"):
        knowledge_results, web_knowledge_used = _fetch_knowledge(rq, query, q_type)

    return {
        "original_query":         query,
        "needs_clarification":    False,
        "clarification_question": None,
        "query_type":             q_type,
        "rewritten_query":        rq,
        "vector_query":           rewriter_output.get("vector_query"),
        "rerank_query":           rewriter_output.get("rerank_query"),
        "filter_first":           rewriter_output.get("filter_first", False),
        "space_constraint":       space_constraint,
        "catalog_browse":         catalog_browse,
        "curated_bundle":         curated_bundle,
        "multi_category":         diversify if not ordinal_follow_up else False,
        "broad_category_browse":  rewriter_output.get("broad_category_browse", False),
        "combo_browse":           rewriter_output.get("combo_browse", False),
        "list_comparison_follow_up": list_comparison_follow_up,
        "web_knowledge_used":     web_knowledge_used,
        "ordinal_follow_up":      ordinal_follow_up,
        "product_results":        product_results,
        "knowledge_results":      knowledge_results,
        "detected_preferences":   rewriter_output.get("detected_preferences", {}),
    }


if __name__ == "__main__":
    test_queries = [
        "white basin for small bathroom",
        "basin mixer under 5k matte black",
        "S-230 floor mounted coupled closet S-trap",
        "white stains on my chrome tap",
        "something for bathroom",
        "concealed diverter body for shower",
    ]

    for q in test_queries:
        print(f"\nQuery: '{q}'")
        result = route(q)

        if result["needs_clarification"]:
            print(f"  → ASK: {result['clarification_question']}")
        else:
            print(f"  type     : {result['query_type']}")
            print(f"  rewritten: {result['rewritten_query'][:80]}...")
            print(f"  products : {len(result['product_results'])} results")
            for r in result["product_results"]:
                print(f"    {r['name']} | ₹{r.get('price','?')} | rerank: {r['rerank_score']:.4f}")
            print(f"  knowledge: {len(result['knowledge_results'])} results")