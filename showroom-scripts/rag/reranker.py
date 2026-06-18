import os
import requests
from dotenv import load_dotenv

load_dotenv()

VOYAGE_API_KEY = os.environ["VOYAGE_API_KEY"]
RERANK_URL     = "https://api.voyageai.com/v1/rerank"
RERANK_MODEL   = "rerank-2"


def rerank(query: str, candidates: list[dict], top_k: int = 5) -> list[dict]:
    """
    Re-score retrieval candidates using Voyage rerank-2.

    Args:
        query:      original or rewritten customer query
        candidates: list of dicts from retrieve_for_reranking()
                    must contain 'embedding_text' field
        top_k:      how many to return after reranking

    Returns:
        top_k candidates sorted by rerank score (best first)
    """
    if not candidates:
        return []

    documents = [c.get("embedding_text", c.get("name", "")) for c in candidates]

    response = requests.post(
        RERANK_URL,
        headers={
            "Authorization": f"Bearer {VOYAGE_API_KEY}",
            "Content-Type":  "application/json",
        },
        json={
            "model":     RERANK_MODEL,
            "query":     query,
            "documents": documents,
            "top_k":     top_k,
        }
    )

    if not response.ok:
        print(f"Reranker error {response.status_code}: {response.text}")
        return candidates[:top_k]

    data    = response.json()
    results = data.get("data", [])

    reranked = []
    for r in results:
        idx  = r["index"]
        item = candidates[idx].copy()
        item["rerank_score"] = r["relevance_score"]
        reranked.append(item)

    return reranked


if __name__ == "__main__":
    from rag.retriever import retrieve_for_reranking

    test_cases = [
        ("compact toilet s trap",        None),
        ("white basin for small bathroom", None),
        ("basin mixer under 5000",        {"category_canonical": {"$eq": "Basin Mixer"}}),
    ]

    for query, filters in test_cases:
        print(f"\nQuery: '{query}'")
        candidates = retrieve_for_reranking(query, filters=filters)
        print(f"  Before rerank: {len(candidates)} candidates")

        reranked = rerank(query, candidates, top_k=5)
        print(f"  After rerank  (top 5):")
        for r in reranked:
            print(f"    [{r['source_collection']}] {r['name']} "
                  f"| ₹{r.get('price','?')} "
                  f"| rerank: {r['rerank_score']:.4f}")