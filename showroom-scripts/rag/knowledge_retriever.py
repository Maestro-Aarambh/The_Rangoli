"""
Step 5 — Knowledge retriever.

Same shape as rag/retriever.py but targets the knowledge collection and uses
voyage-context-3 for the query embedding (input_type="query"), matching the
model used to embed the article chunks.
"""
import os
from pymongo import MongoClient
from dotenv import load_dotenv
import voyageai

load_dotenv()
_vo  = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])
_col = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]["knowledge"]

INDEX_NAME = "knowledge_vector_index"


def _embed_query(text: str) -> list:
    # contextualized_embed expects List[List[str]] even for a single query —
    # one outer list (one "document"), containing one inner chunk (the query).
    result = _vo.contextualized_embed(
        inputs=[[text]],
        model="voyage-context-3",
        input_type="query",
    )
    return result.results[0].embeddings[0]


def retrieve_knowledge(query: str, top_k: int = 3, candidates: int = 50) -> list[dict]:
    vec = _embed_query(query)

    pipeline = [
        {"$vectorSearch": {
            "index":         INDEX_NAME,
            "path":          "embedding",
            "queryVector":   vec,
            "numCandidates": candidates,
            "limit":         top_k,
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
    return list(_col.aggregate(pipeline))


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