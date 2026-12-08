"""
Step 1 — Chunking.

Drop your article files into a folder named `knowledge_articles/` next to this
script — one file per article, .md or .txt, plain text or markdown. The
filename (without extension) is used as the article title unless the file's
first line is a markdown heading (# Title), in which case that's used instead.

Run:
    python chunk_articles.py

Output:
    chunks.json — a list of chunks ready for Step 2 (embedding). Inspect this
    file before moving on — chunking is free, embedding costs API calls, so
    catch problems here first.
"""
import os
import json
import re

ARTICLES_DIR = "knowledge_articles"
OUTPUT_FILE  = "chunks.json"

CHUNK_WORDS   = 220   # ~ 250-300 tokens
OVERLAP_WORDS = 40    # ~ 50 tokens of overlap between consecutive chunks


def get_title(filename: str, text: str) -> str:
    first_line = text.strip().split("\n", 1)[0].strip()
    if first_line.startswith("#"):
        return first_line.lstrip("#").strip()
    return os.path.splitext(filename)[0].replace("_", " ").replace("-", " ").title()


def chunk_text(text: str, chunk_words: int, overlap_words: int) -> list[str]:
    # Strip a leading markdown heading line if present — already used as title
    text = text.strip()
    if text.startswith("#"):
        text = text.split("\n", 1)[1] if "\n" in text else ""

    words = text.split()
    if not words:
        return []

    chunks = []
    start = 0
    while start < len(words):
        end = min(start + chunk_words, len(words))
        chunk = " ".join(words[start:end])
        chunks.append(chunk.strip())
        if end == len(words):
            break
        start = end - overlap_words  # step back for overlap
    return chunks


def main():
    if not os.path.isdir(ARTICLES_DIR):
        print(f"Folder '{ARTICLES_DIR}' not found. Create it and add your article files.")
        return

    files = [f for f in os.listdir(ARTICLES_DIR) if f.endswith((".md", ".txt"))]
    if not files:
        print(f"No .md or .txt files found in '{ARTICLES_DIR}'.")
        return

    all_chunks = []
    chunk_id = 0

    for filename in sorted(files):
        path = os.path.join(ARTICLES_DIR, filename)
        with open(path, "r", encoding="utf-8") as f:
            text = f.read()

        title = get_title(filename, text)
        pieces = chunk_text(text, CHUNK_WORDS, OVERLAP_WORDS)

        print(f"\n[{filename}] -> title: '{title}' -> {len(pieces)} chunk(s)")

        for i, piece in enumerate(pieces, 1):
            chunk_id += 1
            all_chunks.append({
                "chunk_id":        f"chunk_{chunk_id:03d}",
                "article_title":   title,
                "article_file":    filename,
                "chunk_position":  i,
                "chunk_total":     len(pieces),
                "text":            piece,
                "word_count":      len(piece.split()),
            })
            preview = piece[:90].replace("\n", " ")
            print(f"  chunk {i}/{len(pieces)} ({len(piece.split())} words): {preview}...")

    with open(OUTPUT_FILE, "w", encoding="utf-8") as f:
        json.dump(all_chunks, f, indent=2, ensure_ascii=False)

    print(f"\nTotal chunks: {len(all_chunks)}")
    print(f"Saved to {OUTPUT_FILE} — review it before running the embedding step.")


if __name__ == "__main__":
    main()