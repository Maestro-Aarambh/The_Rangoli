"""
embed_new_knowledge.py

Embeds ONLY articles that don't already exist in RangoliRAG.knowledge.
Safe to run any time you add new .md files — never touches existing chunks.

Usage:
    python embed_new_knowledge.py                    # embeds all new files
    python embed_new_knowledge.py design_v2.md       # embeds one specific file
"""

import os
import sys
import json
from collections import defaultdict
from pymongo import MongoClient
from dotenv import load_dotenv
import voyageai

load_dotenv()
vo  = voyageai.Client(api_key=os.environ["VOYAGE_API_KEY"])
col = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]["knowledge"]

ARTICLES_DIR = "knowledge_articles"
CHUNK_WORDS  = 220
OVERLAP_WORDS = 40


# ── Chunking (same logic as chunk_articles.py) ────────────────────────────────

def get_title(filename: str, text: str) -> str:
    first_line = text.strip().split("\n", 1)[0].strip()
    if first_line.startswith("#"):
        return first_line.lstrip("#").strip()
    return os.path.splitext(filename)[0].replace("_", " ").replace("-", " ").title()


def chunk_text(text: str) -> list[str]:
    text = text.strip()
    if text.startswith("#"):
        text = text.split("\n", 1)[1] if "\n" in text else ""
    words = text.split()
    if not words:
        return []
    chunks, start = [], 0
    while start < len(words):
        end = min(start + CHUNK_WORDS, len(words))
        chunks.append(" ".join(words[start:end]).strip())
        if end == len(words):
            break
        start = end - OVERLAP_WORDS
    return chunks


# ── Which files are already embedded? ────────────────────────────────────────

def already_embedded_files() -> set[str]:
    """Return set of article_file values already in the knowledge collection."""
    return {
        doc["article_file"]
        for doc in col.find({}, {"article_file": 1, "_id": 0})
        if doc.get("article_file")
    }


# ── Main ──────────────────────────────────────────────────────────────────────

def main():
    # Optional: pass a specific filename as argument
    target_file = sys.argv[1] if len(sys.argv) > 1 else None

    if not os.path.isdir(ARTICLES_DIR):
        print(f"Folder '{ARTICLES_DIR}' not found.")
        return

    all_files = sorted(f for f in os.listdir(ARTICLES_DIR) if f.endswith((".md", ".txt")))
    if not all_files:
        print(f"No .md or .txt files found in '{ARTICLES_DIR}'.")
        return

    already_done = already_embedded_files()
    print(f"Already embedded: {sorted(already_done)}")

    # Filter to only new files (or the specific file if passed)
    if target_file:
        to_process = [target_file] if target_file in all_files else []
        if not to_process:
            print(f"File '{target_file}' not found in {ARTICLES_DIR}/")
            return
        if target_file in already_done:
            print(f"'{target_file}' is already embedded. Use --force to re-embed.")
            # Check for --force flag
            if "--force" not in sys.argv:
                return
            else:
                print("--force detected: deleting existing chunks for this file...")
                col.delete_many({"article_file": target_file})
    else:
        to_process = [f for f in all_files if f not in already_done]

    if not to_process:
        print("No new files to embed. All articles are already in the knowledge base.")
        return

    print(f"\nNew files to embed: {to_process}\n")

    # ── Chunk all new files ───────────────────────────────────────────────────
    by_article: dict[str, list[dict]] = defaultdict(list)

    # Find the highest existing chunk_id number so we don't collide
    last_chunk = col.find_one(
        {"chunk_id": {"$exists": True}},
        sort=[("chunk_id", -1)],
    )
    if last_chunk and last_chunk.get("chunk_id", "").startswith("chunk_"):
        try:
            chunk_counter = int(last_chunk["chunk_id"].split("_")[1]) + 1
        except (ValueError, IndexError):
            chunk_counter = col.count_documents({}) + 1
    else:
        chunk_counter = col.count_documents({}) + 1

    for filename in to_process:
        path = os.path.join(ARTICLES_DIR, filename)
        with open(path, "r", encoding="utf-8") as f:
            text = f.read()

        title  = get_title(filename, text)
        pieces = chunk_text(text)

        print(f"[{filename}] -> '{title}' -> {len(pieces)} chunks")

        for i, piece in enumerate(pieces, 1):
            by_article[filename].append({
                "chunk_id":       f"chunk_{chunk_counter:03d}",
                "article_title":  title,
                "article_file":   filename,
                "chunk_position": i,
                "chunk_total":    len(pieces),
                "text":           piece,
                "word_count":     len(piece.split()),
            })
            chunk_counter += 1

    # ── Embed with voyage-context-3 (contextual, grouped by article) ─────────
    article_files = list(by_article.keys())
    inputs        = [[c["text"] for c in by_article[f]] for f in article_files]

    print(f"\nEmbedding {sum(len(v) for v in by_article.values())} new chunks "
          f"across {len(article_files)} file(s) with voyage-context-3...")

    result      = vo.contextualized_embed(
        inputs=inputs,
        model="voyage-context-3",
        input_type="document",
    )
    doc_results = result.results

    # ── Insert (never delete existing) ───────────────────────────────────────
    inserted = 0
    for file, doc_result in zip(article_files, doc_results):
        chunks  = by_article[file]
        docs_to_insert = []
        for chunk, vector in zip(chunks, doc_result.embeddings):
            docs_to_insert.append({
                **chunk,
                "embedding":       vector,
                "embedding_model": "voyage-context-3",
            })
        col.insert_many(docs_to_insert)
        inserted += len(docs_to_insert)
        print(f"  Inserted {len(docs_to_insert)} chunks for '{file}'")

    total_tokens = getattr(result, "total_tokens", None)
    print(f"\nTotal new chunks inserted: {inserted}")
    if total_tokens:
        print(f"Tokens used: {total_tokens}")
    print(f"Total chunks in collection now: {col.count_documents({})}")
    print("\nDone — existing chunks were not touched.")


if __name__ == "__main__":
    main()