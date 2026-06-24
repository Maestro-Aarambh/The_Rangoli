import os
import re
from pathlib import Path
from pymongo import MongoClient
from dotenv import load_dotenv

_showroom_root = Path(__file__).resolve().parent.parent
_env_file = _showroom_root / ".env"
if _env_file.is_file():
    load_dotenv(_env_file)

_MONGO_OPTS = {"serverSelectionTimeoutMS": 8000, "connectTimeoutMS": 8000}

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
        _col = MongoClient(os.environ["MONGO_URI"], **_MONGO_OPTS)["RangoliRAG"]["products"]
    return _col


INDEX_NAME = "products_vector_index"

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

    vector_search = {
        "index":         INDEX_NAME,
        "path":          "embedding",
        "queryVector":   vec,
        "numCandidates": candidates,
        "limit":         top_k,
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
            "advisor_context":    1,
            "embedding_text":     1,
            "score": {"$meta": "vectorSearchScore"},
        }}
    ]

    return list(_products_col().aggregate(pipeline))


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
    """Load one product by SKU for ordinal follow-ups."""
    if not sku:
        return None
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
            "advisor_context": 1,
        },
    )
    return doc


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