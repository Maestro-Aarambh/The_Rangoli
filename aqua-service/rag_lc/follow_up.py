"""Follow-up product resolution — mirrors showroom-scripts/rag/router.py."""

from __future__ import annotations

from langchain_core.documents import Document


def resolve_follow_up_products(query: str, history: list[dict]) -> tuple[list[dict], dict] | None:
    """Load grounded catalogue products for ordinal / reference / list follow-ups."""
    if not history:
        return None

    from rag.guardrails import (
        is_educational_knowledge_query,
        is_general_mounting_knowledge,
        is_list_comparison_follow_up,
        is_ordinal_follow_up,
        is_product_context_follow_up,
        is_reference_product_follow_up,
    )

    if is_educational_knowledge_query(query):
        return None

    if is_reference_product_follow_up(query, history):
        from rag.ordinal import resolve_referenced_product
        referenced = resolve_referenced_product(history)
        if referenced:
            return [referenced], {"reference_follow_up": True}
    from rag.ordinal import (
        resolve_ordinal_products,
        resolve_referenced_product,
        resolve_shown_products,
    )

    if is_list_comparison_follow_up(query, history):
        resolved = resolve_shown_products(history)
        if resolved:
            return resolved, {"list_comparison_follow_up": True}
        return None

    if is_ordinal_follow_up(query):
        resolved = resolve_ordinal_products(query, history)
        if resolved:
            return resolved, {"ordinal_follow_up": True}

    if (
        not is_general_mounting_knowledge(query)
        and is_product_context_follow_up(query, history)
    ):
        referenced = resolve_referenced_product(history)
        if referenced:
            return [referenced], {"reference_follow_up": True}

    return None


def products_to_context_docs(products: list[dict]) -> list[Document]:
    from rag.pricing import enrich_product_with_pricing, patch_advisor_context_price_text

    docs: list[Document] = []
    for product in products or []:
        priced = enrich_product_with_pricing(dict(product))
        context = priced.get("advisor_context") or product.get("advisor_context") or ""
        context = patch_advisor_context_price_text(context, priced)
        docs.append(
            Document(
                page_content=context,
                metadata={
                    "_source": "product",
                    "sku": priced.get("sku", ""),
                    "name": priced.get("name", ""),
                    "price": priced.get("effectivePrice"),
                    "listPrice": priced.get("listPrice"),
                    "effectivePrice": priced.get("effectivePrice"),
                    "discountPercent": priced.get("discountPercent", 0),
                    "hasDiscount": priced.get("hasDiscount", False),
                    "source_collection": priced.get("source_collection", ""),
                    "category_canonical": priced.get("category_canonical", ""),
                    "finish_display": priced.get("finish_display", ""),
                    "brand": priced.get("brand", ""),
                },
            )
        )
    return docs
