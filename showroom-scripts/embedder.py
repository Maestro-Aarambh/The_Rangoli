import os
import time
from pymongo import MongoClient
from dotenv import load_dotenv
import voyageai

load_dotenv()
db  = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]
vo  = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])

MODEL      = "voyage-4"
BATCH_SIZE = 128
col        = db["products"]

docs = list(col.find(
    {"embedding_text": {"$exists": True}},
    {"_id": 1, "embedding_text": 1}
))

print(f"Records to embed: {len(docs)}")

def chunks(lst, n):
    for i in range(0, len(lst), n):
        yield lst[i:i + n]

embedded     = 0
total_tokens = 0

for i, batch in enumerate(chunks(docs, BATCH_SIZE), 1):
    texts  = [d["embedding_text"] for d in batch]
    result = vo.embed(texts, model=MODEL, input_type="document")

    for doc, vec in zip(batch, result.embeddings):
        col.update_one(
            {"_id": doc["_id"]},
            {"$set": {
                "embedding":       vec,
                "embedding_model": MODEL,
            }}
        )

    embedded     += len(batch)
    total_tokens += result.total_tokens
    print(f"  Batch {i}: {len(batch)} embedded (running total: {embedded})")
    time.sleep(0.1)

print(f"\nDone.")
print(f"Total embedded : {embedded}")
print(f"Total tokens   : {total_tokens:,}")
print(f"Model          : {MODEL}")

# ── Spot-check ────────────────────────────────────────────────
print("\n--- Spot-check (one per source_collection) ---")
for src in ["basins", "faucets", "sanitarywares", "showers"]:
    doc = col.find_one({"source_collection": src, "embedding": {"$exists": True}})
    if doc:
        dims = len(doc.get("embedding", []))
        print(f"  {src:15s}: SKU {doc.get('sku'):12s} | dims: {dims}")
    else:
        print(f"  {src:15s}: ⚠ no embedding found")