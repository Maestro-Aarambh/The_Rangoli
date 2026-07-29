import os
import re
from pathlib import Path
from dotenv import load_dotenv

from rag.mongo_util import make_mongo_client, prefer_stdlib_ssl

_showroom_root = Path(__file__).resolve().parent.parent
_env_file = _showroom_root / ".env"
if _env_file.is_file():
    load_dotenv(_env_file)

prefer_stdlib_ssl()

_vo = None
_col = None


def _voyage_client():
    global _vo
    if _vo is None:
        import voyageai
        _vo = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])
    return _vo


def _products_col():
    global _col
    if _col is None:
        # Prefer the Aqua pooled client (same TLS settings) when available.
        try:
            from rag_lc.retriever import _db
            _col = _db["products"]
        except Exception:
            _col = make_mongo_client()["RangoliRAG"]["products"]
    return _col


INDEX_NAME = "products_vector_index"


def _is_catalog_visible(doc: dict) -> bool:
    """Post-filter: is_visible is not on the Atlas vector index as a filter field."""
    return doc.get("is_visible") is not False


def _embed_query(text: str) -> list:
    result = _voyage_client().embed([text], model="voyage-4", input_type="query")
    return result.embeddings[0]


def retrieve(query, filters=None, top_k=5, candidates=50, include_concealed=False):
    """
    Run vector search against RangoliRAG.products.

    include_concealed: if False (default), excludes internal mechanism parts
                        (concealed diverter bodies, concealed mixer bodies etc.)
                        Set True only when query explicitly asks for concealed parts.
    """
    vec = _embed_query(query)

    combined_filters = dict(filters) if filters else {}

    if not include_concealed:
        combined_filters["is_concealed_part"] = {"$ne": True}

    # is_visible is applied after search — not indexed on products_vector_index
    fetch_limit = min(max(top_k * 4, top_k + 5), candidates)

    vector_search = {
        "index":         INDEX_NAME,
        "path":          "embedding",
        "queryVector":   vec,
        "numCandidates": candidates,
        "limit":         fetch_limit,
    }
    if combined_filters:
        vector_search["filter"] = combined_filters

    pipeline = [
        {"$vectorSearch": vector_search},
        {"$project": {
            "_id":                0,
            "sku":                1,
            "name":               1,
            "price":              1,
            "source_collection":  1,
            "category_canonical": 1,
            "finish_display":     1,
            "brand":              1,
            "is_visible":         1,
            "advisor_context":    1,
            "embedding_text":     1,
            "score": {"$meta": "vectorSearchScore"},
        }}
    ]

    from rag.pricing import enrich_products_with_pricing
    raw = list(_products_col().aggregate(pipeline))
    visible = [r for r in raw if _is_catalog_visible(r)][:top_k]
    return enrich_products_with_pricing(visible)


def retrieve_for_reranking(
    query,
    filters=None,
    include_concealed=False,
    *,
    candidates: int = 150,
    top_k: int = 20,
):
    return retrieve(
        query,
        filters=filters,
        top_k=top_k,
        candidates=candidates,
        include_concealed=include_concealed,
    )


def fetch_product_by_sku(sku: str) -> dict | None:
    """Load one product by SKU for ordinal follow-ups.

    Returns None on miss *or* transient Mongo/TLS failures so chat can fall
    back to history-parsed product cards instead of 500ing.
    """
    if not sku:
        return None
    try:
        doc = _products_col().find_one(
            {"sku": {"$regex": f"^{re.escape(sku)}$", "$options": "i"}},
            {
                "_id": 0,
                "sku": 1,
                "name": 1,
                "price": 1,
                "source_collection": 1,
                "category_canonical": 1,
                "finish_canonical": 1,
                "finish_display": 1,
                "mounting_type": 1,
                "brand": 1,
                "is_visible": 1,
                "advisor_context": 1,
            },
        )
    except Exception as exc:
        print(f"[retriever] fetch_product_by_sku({sku!r}) failed: {exc}", flush=True)
        return None
    if not doc:
        return None
    if doc.get("is_visible") is False:
        return None
    try:
        from rag.pricing import enrich_product_with_pricing
        enriched = enrich_product_with_pricing(doc)
    except Exception as exc:
        print(f"[retriever] pricing enrich failed for {sku!r}: {exc}", flush=True)
        return doc
    if not enriched.get("isVisible", True):
        return None
    return enriched


if __name__ == "__main__":
    print("Test 1 — open query:")
    results = retrieve("white basin for small bathroom", top_k=5)
    for r in results:
        print(f"  [{r['source_collection']}] {r['name']} | {r['category_canonical']} | ₹{r.get('price','?')} | {r['score']:.4f}")

    print("\nTest 2 — basin mixer matte black (should exclude concealed):")
    results = retrieve(
        "basin mixer matte black",
        filters={"category_canonical": {"$eq": "Basin Mixer"}},
        top_k=5
    )
    for r in results:
        print(f"  [{r['source_collection']}] {r['name']} | {r['category_canonical']} | ₹{r.get('price','?')} | {r['score']:.4f}")

    print("\nTest 3 — explicit concealed search:")
    results = retrieve(
        "concealed basin mixer body",
        include_concealed=True,
        top_k=5
    )
    for r in results:
        print(f"  [{r['source_collection']}] {r['name']} | {r['category_canonical']} | ₹{r.get('price','?')} | {r['score']:.4f}")