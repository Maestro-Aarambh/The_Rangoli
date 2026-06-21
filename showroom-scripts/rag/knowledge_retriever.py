"""
Step 5 — Knowledge retriever.

Same shape as rag/retriever.py but targets the knowledge collection and uses
voyage-context-3 for the query embedding (input_type="query"), matching the
model used to embed the article chunks.
"""
import os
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

INDEX_NAME = "knowledge_vector_index"


def _voyage_client():
    global _vo
    if _vo is None:
        import voyageai
        _vo = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])
    return _vo


def _knowledge_col():
    global _col
    if _col is None:
        _col = MongoClient(os.environ["MONGO_URI"], **_MONGO_OPTS)["RangoliRAG"]["knowledge"]
    return _col


def _embed_query(text: str) -> list:
    # contextualized_embed expects List[List[str]] even for a single query —
    # one outer list (one "document"), containing one inner chunk (the query).
    result = _voyage_client().contextualized_embed(
        inputs=[[text]],
        model="voyage-context-3",
        input_type="query",
    )
    return result.results[0].embeddings[0]


def retrieve_knowledge(query: str, top_k: int = 4, candidates: int = 15) -> list[dict]:
    """Vector search the knowledge collection, then rerank for precision —
    same Voyage rerank-2 step already used for products, since the failure
    mode (right content found, wrong rank order) is identical here."""
    vec = _embed_query(query)

    pipeline = [
        {"$vectorSearch": {
            "index":         INDEX_NAME,
            "path":          "embedding",
            "queryVector":   vec,
            "numCandidates": candidates * 10,
            "limit":         candidates,
        }},
        {"$project": {
            "_id":            0,
            "chunk_id":       1,
            "article_title":  1,
            "article_file":   1,
            "chunk_position": 1,
            "chunk_total":    1,
            "text":           1,
            "score": {"$meta": "vectorSearchScore"},
        }}
    ]
    raw_candidates = list(_knowledge_col().aggregate(pipeline))
    if not raw_candidates:
        return []

    # rag.reranker.rerank() reads "embedding_text" — map our "text" field
    # into that key so we can reuse it without touching the shared module.
    for c in raw_candidates:
        c["embedding_text"] = c["text"]

    from rag.reranker import rerank
    return rerank(query, raw_candidates, top_k=top_k)


if __name__ == "__main__":
    test_queries = [
        "difference between wall mount and deck mount faucet",
        "what is a concealed body",
        "how to clean matte black fittings",
        "make a small bathroom feel bigger design tips",
        "S-trap vs P-trap how to tell which one I have",
    ]

    for q in test_queries:
        print(f"\nQuery: '{q}'")
        results = retrieve_knowledge(q, top_k=3)
        for r in results:
            print(f"  [{r['article_title']}] chunk {r['chunk_position']}/{r['chunk_total']} | score: {r['score']:.4f}")
            preview = r["text"][:120].replace("\n", " ")
            print(f"    {preview}...")
