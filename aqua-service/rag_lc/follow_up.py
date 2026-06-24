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
    docs: list[Document] = []
    for product in products or []:
        docs.append(
            Document(
                page_content=product.get("advisor_context") or "",
                metadata={
                    "_source": "product",
                    "sku": product.get("sku", ""),
                    "name": product.get("name", ""),
                    "price": product.get("price"),
                    "source_collection": product.get("source_collection", ""),
                    "category_canonical": product.get("category_canonical", ""),
                    "finish_display": product.get("finish_display", ""),
                    "brand": product.get("brand", ""),
                },
            )
        )
    return docs
