"""
Step 2 — Embedding with voyage-context-3.

Reads chunks.json (from Step 1), groups chunks by their source article so
each chunk's embedding is computed WITH awareness of the other chunks from
the same article, then stores everything in RangoliRAG.knowledge.

Run:
    python embed_knowledge.py
"""
import os
import json
from collections import defaultdict
from pymongo import MongoClient
from dotenv import load_dotenv
import voyageai

load_dotenv()
vo  = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])
db  = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]
col = db["knowledge"]

with open("chunks.json", "r", encoding="utf-8") as f:
    chunks = json.load(f)

# Group by source article, preserve chunk order within each article —
# this is what lets voyage-context-3 see each chunk in its full document context
by_article = defaultdict(list)
for c in chunks:
    by_article[c["article_file"]].append(c)
for file in by_article:
    by_article[file].sort(key=lambda c: c["chunk_position"])

article_files = list(by_article.keys())
inputs = [[c["text"] for c in by_article[f]] for f in article_files]

print(f"Embedding {len(chunks)} chunks across {len(article_files)} article files with voyage-context-3...")

result = vo.contextualized_embed(
    inputs=inputs,
    model="voyage-context-3",
    input_type="document",
)

# NOTE: if this next line errors with an attribute error, the SDK response
# shape may differ slightly from what's assumed here — paste the error and
# we'll adjust. Print the raw result first if needed: print(dir(result))
doc_results = result.results

col.delete_many({})  # clear documents without dropping the collection —
                      # dropping destroys the underlying collection object,
                      # which orphans any Atlas Search/Vector index already
                      # attached to it. delete_many keeps the collection
                      # (and its index) intact across re-runs.

inserted = 0
for file, doc_result in zip(article_files, doc_results):
    article_chunks = by_article[file]
    for chunk, vector in zip(article_chunks, doc_result.embeddings):
        col.insert_one({
            "chunk_id":        chunk["chunk_id"],
            "article_title":   chunk["article_title"],
            "article_file":    chunk["article_file"],
            "chunk_position":  chunk["chunk_position"],
            "chunk_total":     chunk["chunk_total"],
            "text":            chunk["text"],
            "embedding":       vector,
            "embedding_model": "voyage-context-3",
        })
        inserted += 1

print(f"\nInserted {inserted} chunks into RangoliRAG.knowledge")

total_tokens = getattr(result, "total_tokens", None)
if total_tokens:
    print(f"Total tokens used: {total_tokens}")

# Spot check one chunk per article file
print("\n--- Spot check (one chunk per article) ---")
for file in article_files:
    sample = col.find_one({"article_file": file})
    if sample:
        dims = len(sample["embedding"])
        print(f"  [{file}] '{sample['article_title']}' | "
              f"chunk {sample['chunk_position']}/{sample['chunk_total']} | dims: {dims}")