from rag.rewriter import rewrite
from rag.retriever import retrieve_for_reranking
from rag.reranker import rerank
from rag.guardrails import (
    SHOWCASE_COLLECTIONS,
    bundle_categories_mentioned,
    should_diversify_products,
    is_ordinal_follow_up,
    is_product_context_follow_up,
    _ALL_BUNDLE_COLLECTIONS,
)

from typing import Optional

KNOWLEDGE_READY = True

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


def _filter_fallback_chain(filters: dict) -> list[dict]:
    """Progressively relax filters when strict combinations return no hits."""
    if not filters:
        return [{}]

    chain = [filters]
    relaxed = dict(filters)
    for key in ("mounting_type", "category_canonical", "finish_canonical", "brand"):
        if key in relaxed:
            relaxed = {k: v for k, v in relaxed.items() if k != key}
            if relaxed not in chain:
                chain.append(relaxed)
    if {} not in chain:
        chain.append({})
    return chain


def _fetch_products(
    rewritten_query: str,
    filters: dict,
    include_concealed: bool = False,
    space_constraint: Optional[str] = None,
    top_k: int = 5,
) -> list[dict]:
    search_query = _retrieval_query(rewritten_query, space_constraint)
    rerank_k = top_k * 2 if space_constraint else top_k

    candidates = []
    for attempt_filters in _filter_fallback_chain(filters):
        candidates = retrieve_for_reranking(
            search_query,
            filters=attempt_filters or None,
            include_concealed=include_concealed,
        )
        if candidates:
            break

    if not candidates:
        return []

    reranked = rerank(search_query, candidates, top_k=rerank_k)
    reranked = _apply_space_constraint(reranked, space_constraint)
    return reranked[:top_k]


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


def _fetch_knowledge(rewritten_query: str) -> list[dict]:
    if not KNOWLEDGE_READY:
        return []
    from rag.knowledge_retriever import retrieve_knowledge
    return retrieve_knowledge(rewritten_query, top_k=4)


def route(
    query: str,
    conversation_history: list = None,
    catalog_browse: bool = False,
    curated_bundle: bool = False,
) -> dict:
    import re as _re

    # SKU fast-path — detect bare product codes BEFORE calling the rewriter.
    # A query like "price of G58277C" has no product noun the rewriter
    # recognises, so it would be classified as out_of_scope and return a
    # redirect before the SKU lookup could ever run. Intercepting here means
    # SKU queries are always handled, regardless of surrounding phrasing.
    _sku_match = _re.search(r'\b([A-Z][A-Z0-9]{3,12})\b', query)
    if _sku_match:
        from rag.retriever import fetch_product_by_sku
        _doc = fetch_product_by_sku(_sku_match.group(1).upper())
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
                "product_results":        [_doc],
                "knowledge_results":      [],
                "detected_preferences":   {},
            }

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
    include_concealed  = rewriter_output.get("include_concealed", False)
    space_constraint   = rewriter_output.get("space_constraint")
    excluded_categories = rewriter_output.get("excluded_categories") or []

    # Enforce finish preference from session profile in retrieval filters —
    # if the customer stated matte black earlier, don't surface chrome products.
    # Only apply if the rewriter didn't already set a finish filter.
    if (
        conversation_history
        and not filters.get("finish_canonical")
    ):
        # Look for finish in the last few assistant turns' rewriter outputs
        # via the session profile passed through the conversation context.
        # This is a lightweight signal — we only apply it if very clear.
        for msg in reversed(conversation_history or []):
            if msg.get("role") == "user":
                import re as _re2
                _f = _re2.search(
                    r'\b(matte.?black|chrome|shiny.?black|rose.?gold|gun.?metal|white)\b',
                    msg.get("content", ""), _re2.I
                )
                if _f:
                    _finish_map = {
                        "matte black": "matte_black", "matteblack": "matte_black",
                        "chrome": "chrome", "shiny black": "shiny_black",
                        "shinyblack": "shiny_black", "rose gold": "deep_rose_gold",
                        "gun metal": "gun_metal", "white": "white",
                    }
                    _key = _re2.sub(r'\s+', ' ', _f.group(0).lower().strip())
                    _canonical = _finish_map.get(_key)
                    if _canonical:
                        filters["finish_canonical"] = {"$eq": _canonical}
                    break

    product_results   = []
    knowledge_results  = []
    diversify = False
    ordinal_follow_up = False
    reference_follow_up = False

    if is_ordinal_follow_up(query) and conversation_history:
        from rag.ordinal import resolve_ordinal_products
        resolved = resolve_ordinal_products(query, conversation_history)
        if resolved:
            product_results = resolved
            q_type = "product"
            ordinal_follow_up = True

    import re as _re
    _sku_match = _re.search(r'\b([A-Z][A-Z0-9]{3,12})\b', query)
    if not ordinal_follow_up and _sku_match:
        from rag.retriever import fetch_product_by_sku
        _doc = fetch_product_by_sku(_sku_match.group(1).upper())
        if _doc:
            product_results     = [_doc]
            q_type              = "product"
            reference_follow_up = True

    if (
        not ordinal_follow_up
        and not reference_follow_up
        and is_product_context_follow_up(query, conversation_history)
        and conversation_history
    ):
        from rag.ordinal import resolve_referenced_product
        referenced = resolve_referenced_product(conversation_history)
        if referenced:
            product_results = [referenced]
            q_type = "product"
            reference_follow_up = True

    if not ordinal_follow_up and not reference_follow_up and q_type in ("product", "both"):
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
            curated_bundle = True
        elif diversify:
            product_results = _fetch_multi_category(
                rq,
                include_concealed=include_concealed,
                space_constraint=space_constraint,
                style_mode=True,
            )
        elif catalog_browse or rewriter_output.get("catalog_browse"):
            product_results = _fetch_showcase(include_concealed=include_concealed)
            catalog_browse = True
        else:
            product_results = _fetch_products(
                rq, filters,
                include_concealed=include_concealed,
                space_constraint=space_constraint,
            )

    if q_type in ("knowledge", "both"):
        knowledge_results = _fetch_knowledge(rq)

    return {
        "original_query":         query,
        "needs_clarification":    False,
        "clarification_question": None,
        "query_type":             q_type,
        "rewritten_query":        rq,
        "space_constraint":       space_constraint,
        "catalog_browse":         catalog_browse,
        "curated_bundle":         curated_bundle,
        "multi_category":         diversify if not ordinal_follow_up else False,
        "ordinal_follow_up":      ordinal_follow_up,
        "product_results":        product_results,
        "knowledge_results":      knowledge_results,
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