"""Merge Tavily web snippets into LangChain context documents."""

from __future__ import annotations

from langchain_core.documents import Document


def append_web_knowledge_docs(
    context_docs: list,
    original_query: str,
    rewritten_query: str,
    query_type: str,
) -> tuple[list, bool]:
    """Add web guidance for query_type knowledge / both (mirrors router._fetch_knowledge)."""
    if query_type not in ("knowledge", "both"):
        return context_docs, False

    from rag.web_knowledge import fetch_web_knowledge, web_search_enabled

    if not web_search_enabled():
        return context_docs, False

    web = fetch_web_knowledge(original_query, rewritten_query)
    if not web:
        return context_docs, False

    docs = list(context_docs or [])
    for item in web:
        title = item.get("article_title") or "Web guidance"
        url = item.get("url") or ""
        text = (item.get("text") or "").strip()
        if not text:
            continue
        header = f"[Web — {title}]"
        if url:
            header += f"\nSource: {url}"
        docs.append(
            Document(
                page_content=f"{header}\n{text}",
                metadata={"_source": "web", "url": url, "title": title},
            )
        )
    return docs, True
