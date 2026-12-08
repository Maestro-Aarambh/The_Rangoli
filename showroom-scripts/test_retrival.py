import os
from pymongo import MongoClient
from dotenv import load_dotenv
import voyageai

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]
vo = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])

def search(query, top_k=5, filters=None):
    vec = vo.embed([query], model="voyage-4", input_type="query").embeddings[0]

    pipeline = [{
        "$vectorSearch": {
            "index":       "products_vector_index",
            "path":        "embedding",
            "queryVector": vec,
            "numCandidates": top_k * 10,
            "limit":       top_k,
            **({"filter": filters} if filters else {})
        }
    }, {
        "$project": {
            "name": 1, "sku": 1, "category_canonical": 1,
            "price": 1, "source_collection": 1,
            "score": {"$meta": "vectorSearchScore"}
        }
    }]

    results = list(db["products"].aggregate(pipeline))
    print(f"\nQuery: '{query}'")
    print(f"Filter: {filters}")
    print("-" * 50)
    for r in results:
        print(f"  [{r['source_collection']}] {r['name']} | {r['category_canonical']} | ₹{r.get('price','?')} | score: {r['score']:.4f}")

# Test 1 — no filter, open query
search("white basin for small bathroom")

# Test 2 — category filter
search("basin mixer", filters={"category_canonical": {"$eq": "Basin Mixer"}})

# Test 3 — the sink mixer bleed test
search("mixer for wash basin", filters={"source_collection": {"$eq": "faucets"}})

# Test 4 — sanitaryware with trap type
search("s trap floor mounted toilet")