import os
from pymongo import MongoClient
from dotenv import load_dotenv
import voyageai

load_dotenv()
vo  = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])
col = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]["knowledge"]

print("1. Document count in RangoliRAG.knowledge:", col.count_documents({}))

sample = col.find_one({})
if sample:
    print("2. Sample doc fields:", list(sample.keys()))
    print("   embedding field length:", len(sample.get("embedding", [])))
else:
    print("2. NO DOCUMENTS FOUND IN COLLECTION — stop here, re-run embed_knowledge.py")
    exit()

print("\n3. Running raw $vectorSearch (no project, no rerank, no filters)...")

result = vo.contextualized_embed(
    inputs=[["concealed body"]],
    model="voyage-context-3",
    input_type="query",
)
vec = result.results[0].embeddings[0]
print("   query vector length:", len(vec))

pipeline = [
    {"$vectorSearch": {
        "index":         "knowledge_vector_index",
        "path":          "embedding",
        "queryVector":   vec,
        "numCandidates": 50,
        "limit":         5,
    }},
]

raw = list(col.aggregate(pipeline))
print(f"\n4. Raw $vectorSearch returned {len(raw)} documents")
for r in raw:
    print(f"   - {r.get('article_title')} | chunk {r.get('chunk_position')} | score: {r.get('score', 'N/A')}")