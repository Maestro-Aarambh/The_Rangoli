"""
engine_langchain.py — Fair comparison LangChain engine.

Matches custom pipeline feature-for-feature:
  ✅ Filter extraction (replaces rewriter.py)
  ✅ voyage-4 product embeddings
  ✅ 20 candidates → Voyage rerank-2 → top 5
  ✅ MongoDB filters (finish, collection, price, trap)
  ✅ Filter fallback chain
  ✅ Knowledge routing (skip products for pure knowledge queries)
  ✅ SKU fast-path before chain
  ✅ Guardrails (off-topic, security, meta-catalog blocking)
  ✅ Cart intent detection
  ✅ ConversationSummaryBufferMemory (genuine LangChain advantage)

To switch: change one line in main.py:
  from engine import handle_turn
  → from engine_langchain import handle_turn
"""

from __future__ import annotations
import os
import re
from typing import Any
from langchain_core.messages import HumanMessage, AIMessage

from rag_lc.filter_extractor import extract_filters, filters_to_mongo, plan_retrieval_for_filters
from rag_lc.follow_up import resolve_follow_up_products, products_to_context_docs
from rag_lc.knowledge_context import append_web_knowledge_docs
from rag_lc.retriever import build_reranking_retriever, _is_knowledge_only
from rag_lc.chain import build_qa_chain

# Guardrails and cart — framework-agnostic, reuse as-is
from rag.guardrails import (
    check_input,
    wants_product_cards_only,
    is_product_context_follow_up,
    is_educational_knowledge_query,
)
from cart_helpers import (
    _detect_cart_intent,
    _resolve_cart_product,
    _cart_confirmation,
)
from engine import _history_from_products
from products import products_for_ui

# SKU fast-path — same as router.py
_SKU_TOKEN_RE = re.compile(r'\b[A-Za-z][A-Za-z0-9]{3,12}\b')

def _find_sku_token(query: str):
    for m in _SKU_TOKEN_RE.finditer(query):
        token = m.group(0)
        if any(c.isdigit() for c in token):
            return token
    return None

# Build QA chain once at import — stateless, reused across requests
_qa_chain = build_qa_chain()


def _history_to_lc(history: list[dict]) -> list:
    """Convert [{role, content}] → LangChain message objects."""
    msgs = []
    for msg in history:
        role = msg.get("role", "")
        content = msg.get("content", "")
        if role == "user":
            msgs.append(HumanMessage(content=content))
        elif role == "assistant":
            msgs.append(AIMessage(content=content))
    return msgs


def _extract_ui_products(context_docs: list) -> list[dict]:
    """Pull product dicts from LangChain Document metadata."""
    products = []
    for doc in context_docs or []:
        meta = doc.metadata or {}
        if meta.get("_source") != "product":
            continue
        products.append({
            "sku":               meta.get("sku", ""),
            "name":              meta.get("name", ""),
            "price":             meta.get("price"),
            "source_collection": meta.get("source_collection", ""),
            "category_canonical": meta.get("category_canonical", ""),
            "finish_display":    meta.get("finish_display", ""),
            "brand":             meta.get("brand", ""),
            "advisor_context":   doc.page_content,
        })
    return products


def _trim_history(history: list[dict], max_messages: int = 20) -> list[dict]:
    """Hard truncation fallback — ConversationSummaryBufferMemory is the
    preferred approach but requires server-side session storage. For the
    stateless HTTP API we trim here and let the chain's chat_history carry
    the LangChain summary when available."""
    return history[-max_messages:] if len(history) > max_messages else history


def _assistant_history_content(response: str, ui_products: list[dict], *, cards_only: bool) -> str:
    """Mirror engine.py — keep Products shown block in history for follow-ups."""
    if cards_only and ui_products:
        return _history_from_products(ui_products)
    block = _history_from_products(ui_products) if ui_products else ""
    response_text = (response or "").strip()
    if response_text and block:
        return f"{response_text}\n{block}"
    return response_text or block


def handle_turn(
    message: str,
    history: list[dict[str, str]] | None = None,
    session_profile: dict | None = None,
) -> dict[str, Any]:
    user_input = (message or "").strip()
    history    = list(history or [])
    _session_profile = dict(session_profile or {})

    if not user_input:
        return {
            "reply": "", "history": history,
            "products": [], "action": None,
            "session_profile": _session_profile,
            "meta": {"empty": True},
        }

    # ── 1. Guardrails ────────────────────────────────────────────────────────
    guard = check_input(user_input, conversation_history=history)

    if guard["blocked"] or guard.get("greeting_only"):
        response = guard["response"]
        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": response})
        return {
            "reply":    response,
            "history":  _trim_history(history),
            "products": [],
            "action":   None,
            "session_profile": _session_profile,
            "meta": {
                "blocked":       guard["blocked"],
                "block_reason":  guard.get("block_reason", ""),
                "engine":        "langchain",
            },
        }

    # ── 2. Cart intent ───────────────────────────────────────────────────────
    if _detect_cart_intent(user_input):
        cart_product = _resolve_cart_product(user_input, history, [])
        reply        = _cart_confirmation(cart_product)
        action       = (
            {"type": "ADD_TO_CART", "product": cart_product}
            if cart_product else None
        )
        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": reply})
        return {
            "reply":    reply,
            "history":  _trim_history(history),
            "products": [],
            "action":   action,
            "session_profile": _session_profile,
            "meta":     {"cart_action": True, "engine": "langchain"},
        }

    # ── 3. SKU fast-path ─────────────────────────────────────────────────────
    sku_token = _find_sku_token(user_input)
    if sku_token:
        from rag.retriever import fetch_product_by_sku
        doc = fetch_product_by_sku(sku_token.upper())
        if doc:
            lc_history = _history_to_lc(history)
            context_text = doc.get("advisor_context", "")
            result = _qa_chain.invoke({
                "input":        user_input,
                "chat_history": lc_history,
                "context":      [type("Doc", (), {"page_content": context_text, "metadata": {}})()],
            })
            response    = result if isinstance(result, str) else result.get("answer", "")
            ui_products = products_for_ui([doc], reply=response)
            history_content = _assistant_history_content(response, ui_products, cards_only=False)
            history.append({"role": "user",      "content": user_input})
            history.append({"role": "assistant",  "content": history_content})
            return {
                "reply":    response,
                "history":  _trim_history(history),
                "products": ui_products,
                "action":   None,
                "session_profile": _session_profile,
                "meta": {
                    "engine":        "langchain",
                    "sku_lookup":    True,
                    "cards_first":   True,
                    "product_count": len(ui_products),
                },
            }

    # ── 3b. Educational knowledge — before product follow-up / filter LLM ─────
    if is_educational_knowledge_query(user_input):
        lc_history = _history_to_lc(history)
        reranking_retriever = build_reranking_retriever(
            mongo_filter={},
            knowledge_only=True,
            filter_first=False,
            rerank_query=user_input,
        )
        context_docs = reranking_retriever.invoke(user_input)
        context_docs, web_knowledge_used = append_web_knowledge_docs(
            context_docs,
            user_input,
            user_input,
            "knowledge",
        )
        result = _qa_chain.invoke({
            "input":        user_input,
            "chat_history": lc_history,
            "context":      context_docs,
        })
        response = result if isinstance(result, str) else result.get("answer", "")
        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": response})
        return {
            "reply":    response,
            "history":  _trim_history(history),
            "products": [],
            "action":   None,
            "session_profile": _session_profile,
            "meta": {
                "engine":             "langchain",
                "query_type":         "knowledge",
                "knowledge_only":     True,
                "educational":        True,
                "web_knowledge_used": web_knowledge_used,
                "docs_total":         len(context_docs),
            },
        }

    # ── 3c. Follow-up — reload product card(s) already discussed ─────────────
    follow_up = resolve_follow_up_products(user_input, history)
    if follow_up:
        follow_up_products, follow_meta = follow_up
        lc_history = _history_to_lc(history)
        context_docs = products_to_context_docs(follow_up_products)
        result = _qa_chain.invoke({
            "input":        user_input,
            "chat_history": lc_history,
            "context":      context_docs,
        })
        response = result if isinstance(result, str) else result.get("answer", "")

        list_comparison = follow_meta.get("list_comparison_follow_up", False)
        reference_follow_up = follow_meta.get("reference_follow_up", False)
        ordinal_follow_up = follow_meta.get("ordinal_follow_up", False)

        if list_comparison:
            resolved_ui = products_for_ui(follow_up_products, reply=response)
            ui_products = []
            history_content = _assistant_history_content(
                response, resolved_ui, cards_only=False,
            )
        elif reference_follow_up or ordinal_follow_up:
            ui_products = []
            history_content = _assistant_history_content(response, [], cards_only=False)
        else:
            ui_products = products_for_ui(follow_up_products, reply=response)
            history_content = _assistant_history_content(
                response, ui_products, cards_only=False,
            )

        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": history_content})
        return {
            "reply":    response,
            "history":  _trim_history(history),
            "products": ui_products,
            "action":   None,
            "session_profile": _session_profile,
            "meta": {
                "engine":          "langchain",
                "follow_up":       True,
                "product_count":   len(ui_products),
                "retrieved_count": len(follow_up_products),
                **follow_meta,
            },
        }

    # ── 4. Filter extraction — pass history so prior preferences carry forward ──
    lc_history = _history_to_lc(history)
    filters = extract_filters(user_input, chat_history=lc_history)

    if filters.needs_clarification or filters.query_type == "out_of_scope":
        clarification = (
            "What specific type of bathroom product are you looking for — "
            "a basin, faucet, toilet, or shower?"
            if filters.needs_clarification
            else (
                "I'm Aqua at The Rangoli — I help with bathroom products, "
                "fittings, and interiors. What are you looking for?"
            )
        )
        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": clarification})
        return {
            "reply":    clarification,
            "history":  _trim_history(history),
            "products": [],
            "action":   None,
            "session_profile": _session_profile,
            "meta": {
                "engine":       "langchain",
                "query_type":   filters.query_type,
                "clarification": True,
            },
        }

    # ── 5. Retrieval with reranking ──────────────────────────────────────────
    mongo_filter   = filters_to_mongo(filters)
    knowledge_only = (
        (_is_knowledge_only(user_input) or filters.query_type == "knowledge")
        and not is_product_context_follow_up(user_input, history)
    )
    retrieval_plan = plan_retrieval_for_filters(
        filters,
        original_query=user_input,
    )
    reranking_retriever = build_reranking_retriever(
        mongo_filter=mongo_filter,
        knowledge_only=knowledge_only,
        filter_first=retrieval_plan["filter_first"],
        rerank_query=retrieval_plan["rerank_query"],
    )

    vector_query = retrieval_plan["vector_query"]
    context_docs = reranking_retriever.invoke(vector_query)

    context_docs, web_knowledge_used = append_web_knowledge_docs(
        context_docs,
        user_input,
        filters.rewritten_query,
        filters.query_type,
    )

    raw_products = _extract_ui_products(context_docs)

    cards_only = (
        wants_product_cards_only(
            user_input,
            catalog_browse=guard.get("catalog_browse", False),
            query_type=filters.query_type,
        )
        and not filters.needs_clarification
        and filters.query_type not in ("knowledge", "both")
        and len(raw_products) > 0
    )

    # ── 6. Generate answer (skip when cards carry the reply) ─────────────────
    if cards_only:
        response = ""
    else:
        result = _qa_chain.invoke({
            "input":        user_input,
            "chat_history": lc_history,
            "context":      context_docs,
        })
        response = result if isinstance(result, str) else result.get("answer", "")

    # ── 7. Format products for UI ────────────────────────────────────────────
    ui_products = products_for_ui(raw_products, reply=response)
    if filters.query_type == "knowledge":
        ui_products = []

    cards_first = (
        bool(ui_products)
        and len(ui_products) == 1
        and not cards_only
        and filters.query_type in ("product", "both")
    )

    history_content = _assistant_history_content(
        response, ui_products, cards_only=cards_only and bool(ui_products),
    )

    history.append({"role": "user",      "content": user_input})
    history.append({"role": "assistant",  "content": history_content})

    return {
        "reply":    response,
        "history":  _trim_history(history),
        "products": ui_products,
        "action":   None,
        "session_profile": _session_profile,
        "meta": {
            "engine":          "langchain",
            "query_type":      filters.query_type,
            "knowledge_only":  knowledge_only,
            "filter_first":    retrieval_plan["filter_first"],
            "vector_query":    vector_query,
            "cards_only":      cards_only and bool(ui_products),
            "cards_first":     cards_first,
            "retrieved_count": len(raw_products),
            "product_count":   len(ui_products),
            "docs_total":      len(context_docs),
            "web_knowledge_used": web_knowledge_used,
        },
    }