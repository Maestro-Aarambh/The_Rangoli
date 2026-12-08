"""Patch retrieved LangChain documents so LLM context uses sale prices, not baked-in MRP."""

from __future__ import annotations

import re

from langchain_core.documents import Document

_PRICE_LINE_RE = re.compile(r"^Price:\s*.+$", re.MULTILINE)


def enrich_context_docs(context_docs: list) -> list:
    """
    Ensure product documents carry dynamic pricing in both metadata and page_content.

    Vector hits store list/MRP inside advisor_context at seed time; metadata alone
    is not enough because create_stuff_documents_chain feeds page_content to the LLM.
    """
    if not context_docs:
        return []

    from rag.pricing import enrich_product_with_pricing, patch_advisor_context_price_text

    ctx = None
    try:
        from rag.pricing import get_pricing_context
        ctx = get_pricing_context()
    except Exception:
        pass

    for doc in context_docs:
        meta = dict(doc.metadata or {})
        if meta.get("_source") == "knowledge":
            continue
        if meta.get("_source") != "product" and not meta.get("sku"):
            continue

        payload = {**meta, "advisor_context": doc.page_content or ""}
        priced = enrich_product_with_pricing(payload, ctx)

        meta.update({
            "price":             priced.get("effectivePrice"),
            "listPrice":         priced.get("listPrice"),
            "effectivePrice":    priced.get("effectivePrice"),
            "discountPercent":   priced.get("discountPercent", 0),
            "hasDiscount":       priced.get("hasDiscount", False),
            "brand":             priced.get("brand") or meta.get("brand"),
            "source_collection": priced.get("source_collection") or meta.get("source_collection"),
        })

        patched = patch_advisor_context_price_text(doc.page_content or "", priced)
        doc.page_content = patched
        doc.metadata = meta

    return context_docs
