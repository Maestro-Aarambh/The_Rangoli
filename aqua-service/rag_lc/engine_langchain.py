"""
engine_langchain.py — Production LangChain engine (used by main.py).

LangChain handles conversation via chat_history in the QA chain, filter extraction
with prior turns, follow-up resolution, and ContextualCompressionRetriever reranking.

Knowledge articles use voyage-context-3 through KnowledgeContextRetriever.
"""

from __future__ import annotations
import os
import re
from typing import Any
from langchain_core.messages import HumanMessage, AIMessage

from rag_lc.filter_extractor import extract_filters, filters_to_mongo, plan_retrieval_for_filters
from rag_lc.context_docs import enrich_context_docs
from rag_lc.follow_up import resolve_follow_up_products, products_to_context_docs
from rag_lc.knowledge_context import append_web_knowledge_docs
from rag_lc.retriever import build_reranking_retriever, _is_knowledge_only
from rag_lc.chain import build_qa_chain, qa_chain_inputs
from rag_lc.session_profile import merge_prefs, prefs_from_filters
from rag_lc.catalog_miss import (
    build_relax_ask_reply,
    build_relax_decline_reply,
    clear_pending_relax_offer,
    filters_from_pending_offer,
    get_pending_relax_offer,
    is_pending_relax_accept,
    is_pending_relax_decline,
    probe_finish_alternatives,
    set_pending_relax_offer,
)
from rag_lc.intent_router import (
    clarify_reply_for_language,
    route_turn_intent,
    should_run_intent_router,
)

# Guardrails and cart — framework-agnostic, reuse as-is
from rag.guardrails import (
    check_input,
    wants_product_cards_only,
    is_product_context_follow_up,
    is_educational_knowledge_query,
)
from rag.affirm_offers import resolve_affirm_offer, is_simplify_explanation_follow_up
from cart_helpers import (
    _detect_cart_intent,
    _detect_view_cart_intent,
    _resolve_cart_product,
    _cart_confirmation,
    _view_cart_reply,
)
from engine import _history_from_products
from products import products_for_ui

# SKU fast-path — alphanumeric (G58277C) and hyphenated (SUP-PVC-90-4KG)
_SKU_TOKEN_RE = re.compile(r"\b[A-Za-z][A-Za-z0-9]{3,12}\b")
_ABOUT_SKU_RE = re.compile(
    r"\b(?:About\s+)?SKU\s+([A-Za-z0-9][A-Za-z0-9._-]{2,40})",
    re.I,
)
_SKU_HYPHEN_RE = re.compile(r"\b([A-Za-z][A-Za-z0-9]*(?:-[A-Za-z0-9]+)+)\b")


def _find_sku_token(query: str):
    q = query or ""
    m = _ABOUT_SKU_RE.search(q)
    if m:
        return m.group(1)
    for m in _SKU_HYPHEN_RE.finditer(q):
        token = m.group(1)
        if any(c.isdigit() for c in token):
            return token
    for m in _SKU_TOKEN_RE.finditer(q):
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
        if meta.get("isVisible") is False or meta.get("is_visible") is False:
            continue
        products.append({
            "sku":                meta.get("sku", ""),
            "name":               meta.get("name", ""),
            "price":              meta.get("effectivePrice") or meta.get("price"),
            "listPrice":          meta.get("listPrice") or meta.get("price"),
            "effectivePrice":     meta.get("effectivePrice") or meta.get("price"),
            "discountPercent":    meta.get("discountPercent") or 0,
            "hasDiscount":        bool(meta.get("hasDiscount")),
            "source_collection":  meta.get("source_collection", ""),
            "category_canonical": meta.get("category_canonical", ""),
            "finish_display":     meta.get("finish_display", ""),
            "finish_canonical":   meta.get("finish_canonical", ""),
            "brand":              meta.get("brand", ""),
            "advisor_context":    doc.page_content,
            "_id":                meta.get("_id"),
            "images":             meta.get("images"),
        })
    return products


def _no_visible_products_reply(filters, user_input: str) -> str:
    from rag.pricing import format_catalogue_brand_list, list_visible_catalogue_brands
    from rag.language import detect_reply_language
    from rag_lc.catalog_miss import category_label, finish_label

    brand = (filters.brand or "").strip()
    alt_brands = list_visible_catalogue_brands(exclude=brand or None)
    alt_label = format_catalogue_brand_list(alt_brands)
    lang = detect_reply_language(user_input, None)
    product = category_label(filters)
    finish = finish_label(getattr(filters, "finish_canonical", None))
    has_category = bool(
        getattr(filters, "source_collection", None)
        or getattr(filters, "category_canonical", None)
    )

    # Finish was constrained — never claim the whole category is missing.
    if getattr(filters, "finish_canonical", None) and has_category:
        if lang == "hindi":
            return (
                f"{finish} में {product} आपकी पसंद के मुताबिक नहीं मिला। "
                f"क्या दूसरे फ़िनिश / विकल्प देखना चाहेंगे? (हाँ / नहीं)"
            )
        if lang == "hinglish":
            return (
                f"{finish.title()} mein {product} aapke preference ke hisaab se nahi mila. "
                f"Dusre finish / options dekhna hai kya? (haan / nahi)"
            )
        return (
            f"I don’t have {product} in {finish} matching your preferences right now. "
            f"Would you like me to show other finishes or related options? (yes / no)"
        )

    # Category browse with no hits — ask, don't hard-claim the category is empty
    if has_category and not brand:
        if lang == "hindi":
            return (
                f"इस फ़िल्टर से {product} नहीं मिले। "
                f"क्या अन्य फ़िनिश / मिलते-जुलते विकल्प दिखाऊँ? (हाँ / नहीं)"
            )
        if lang == "hinglish":
            return (
                f"Is filter se {product} nahi mile. "
                f"Dusre finish / related options dikhau kya? (haan / nahi)"
            )
        return (
            f"I couldn’t find an exact match for {product} with those filters. "
            f"Would you like me to show related options or other finishes? (yes / no)"
        )

    if brand:
        if alt_label:
            return (
                f"We don't currently have any {brand} products available in our showroom catalogue. "
                f"You can ask about {alt_label} options, or visit The Rangoli to check latest availability."
            )
        return (
            f"We don't currently have any {brand} products available in our showroom catalogue. "
            "Visit The Rangoli to check latest availability."
        )

    if alt_label:
        return (
            "I couldn't find a matching product in our current catalogue right now. "
            f"We currently carry {alt_label} — try a different finish or product type, "
            "or ask at the showroom."
        )
    return (
        "I couldn't find a matching product in our current catalogue right now. "
        "Try a different brand, finish, or product type — or ask at the showroom."
    )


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

    if guard["blocked"] or guard.get("greeting_only") or guard.get("instant_response"):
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

    # ── 1b. Pending finish-relax offer (ask first, show only on yes) ─────────
    pending_relax = get_pending_relax_offer(_session_profile)
    if pending_relax and is_pending_relax_decline(user_input):
        _session_profile = clear_pending_relax_offer(_session_profile)
        reply = build_relax_decline_reply(user_input, history)
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": reply})
        return {
            "reply": reply,
            "history": _trim_history(history),
            "products": [],
            "action": None,
            "session_profile": _session_profile,
            "meta": {
                "engine": "langchain",
                "relax_offer": "declined",
            },
        }

    if pending_relax and is_pending_relax_accept(user_input):
        from rag.finish_inference import infer_sticky_filter_keys, filter_products_by_constraints

        relaxed = filters_from_pending_offer(pending_relax)
        _session_profile = clear_pending_relax_offer(_session_profile)
        # Customer accepted other finishes — update sticky finish to first alt
        alts = pending_relax.get("alt_finishes") or []
        if alts:
            _session_profile = merge_prefs(_session_profile, {"finish": alts[0]})

        mongo_filter = filters_to_mongo(relaxed)
        sticky_filter_keys = infer_sticky_filter_keys(
            user_input,
            _history_to_lc(history),
            finish_canonical=None,
            source_collection=relaxed.source_collection,
        )
        retrieval_plan = plan_retrieval_for_filters(
            relaxed, original_query=user_input,
        )
        reranking_retriever = build_reranking_retriever(
            mongo_filter=mongo_filter,
            knowledge_only=False,
            filter_first=retrieval_plan["filter_first"],
            rerank_query=retrieval_plan["rerank_query"],
            sticky_filter_keys=sticky_filter_keys,
        )
        context_docs = reranking_retriever.invoke(retrieval_plan["vector_query"])
        raw_products = filter_products_by_constraints(
            _extract_ui_products(context_docs),
            finish_canonical=None,
            source_collection=relaxed.source_collection,
        )
        ui_products = products_for_ui(raw_products, reply="")
        lc_history = _history_to_lc(history)
        if ui_products:
            result = _qa_chain.invoke(qa_chain_inputs(
                (
                    "The customer agreed to see alternative finishes after their "
                    "preferred finish had no matching products. Briefly introduce "
                    "these options; do not claim the preferred finish is available."
                ),
                lc_history,
                enrich_context_docs(list(context_docs)),
                history,
                session_profile=_session_profile,
            ))
            response = result if isinstance(result, str) else result.get("answer", "")
        else:
            response = _no_visible_products_reply(relaxed, user_input)

        history_content = _assistant_history_content(
            response, ui_products, cards_only=False,
        )
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": history_content})
        return {
            "reply": response,
            "history": _trim_history(history),
            "products": ui_products,
            "action": None,
            "session_profile": _session_profile,
            "meta": {
                "engine": "langchain",
                "relax_offer": "accepted",
                "product_count": len(ui_products),
            },
        }

    # ── 2. Cart — view first (never add), then add-to-cart ───────────────────
    if _detect_view_cart_intent(user_input):
        reply = _view_cart_reply()
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": reply})
        return {
            "reply": reply,
            "history": _trim_history(history),
            "products": [],
            "action": {"type": "OPEN_CART"},
            "session_profile": _session_profile,
            "meta": {"view_cart": True, "engine": "langchain"},
        }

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

    # ── 2a. Structured turn-intent (NLP) for short / ambiguous replies ───────
    turn_intent = None
    intent_meta: dict[str, Any] = {}
    routed_by_intent = False

    if should_run_intent_router(user_input, history, _session_profile):
        turn_intent = route_turn_intent(user_input, history, _session_profile)
        intent_meta = {
            "intent": turn_intent.intent,
            "intent_confidence": turn_intent.confidence,
            "intent_reason": turn_intent.reason,
        }
        routed_by_intent = True

        if turn_intent.intent == "clarify":
            reply = clarify_reply_for_language(
                user_input, history, turn_intent.clarify_question,
            )
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": reply})
            return {
                "reply": reply,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "clarified": True,
                    **intent_meta,
                },
            }

        if turn_intent.intent == "decline":
            from rag.language import detect_reply_language

            had_pending = bool(get_pending_relax_offer(_session_profile))
            _session_profile = clear_pending_relax_offer(_session_profile)
            if had_pending:
                reply = build_relax_decline_reply(user_input, history)
            else:
                lang = detect_reply_language(user_input, history)
                if lang == "hindi":
                    reply = "ठीक है। बताएँ आप क्या देखना चाहते हैं?"
                elif lang == "hinglish":
                    reply = "Theek hai. Batao aap kya dekhna chahte ho?"
                else:
                    reply = "Okay — what would you like to look at instead?"
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": reply})
            return {
                "reply": reply,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "relax_offer": "declined" if had_pending else "declined_generic",
                    **intent_meta,
                },
            }

        if turn_intent.intent == "view_cart":
            reply = _view_cart_reply()
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": reply})
            return {
                "reply": reply,
                "history": _trim_history(history),
                "products": [],
                "action": {"type": "OPEN_CART"},
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "view_cart": True,
                    **intent_meta,
                },
            }

        if turn_intent.intent == "cart":
            cart_product = _resolve_cart_product(user_input, history, [])
            reply = _cart_confirmation(cart_product)
            action = (
                {"type": "ADD_TO_CART", "product": cart_product}
                if cart_product else None
            )
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": reply})
            return {
                "reply": reply,
                "history": _trim_history(history),
                "products": [],
                "action": action,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "affirm_offer": "cart",
                    "cart_action": True,
                    **intent_meta,
                },
            }

        if turn_intent.intent == "affirm_browse":
            from rag.affirm_offers import last_assistant_text

            prior = (last_assistant_text(history) or "").lower()
            miss_cue = bool(
                re.search(
                    r"don.?t have|do not have|couldn.?t find|not\s+(?:in\s+)?(?:the\s+)?catalogue|"
                    r"no\s+matching|nahi\s+mila|available\s+hain|would you like|"
                    r"explore\s+other|other\s+options|dikhau\s+kya|other\s+finish",
                    prior,
                    re.I,
                )
            )
            if miss_cue and _session_profile.get("finish"):
                _session_profile = {
                    k: v for k, v in _session_profile.items() if k != "finish"
                }
                _session_profile = clear_pending_relax_offer(_session_profile)
            user_input = (
                "Show other catalogue product options for what the customer asked "
                "(e.g. wall hung basins if they asked for basins). Prefer available "
                "finishes in stock. Do not give installation tips unless they asked."
            )
            # Fall through to SKU / filters with rewritten query

        elif turn_intent.intent == "affirm_advice":
            from rag.affirm_offers import last_assistant_text
            from rag.ordinal import resolve_shown_products

            shown = resolve_shown_products(history) or []
            lc_history = _history_to_lc(history)
            context_docs = enrich_context_docs(products_to_context_docs(shown))
            prior = last_assistant_text(history) or ""
            reranking_retriever = build_reranking_retriever(
                mongo_filter={},
                knowledge_only=True,
                filter_first=False,
                rerank_query="installation fittings tips plumbing " + prior[:200],
            )
            knowledge_docs = reranking_retriever.invoke(
                "installation fittings how to install"
            )
            context_docs = list(context_docs) + list(knowledge_docs or [])
            context_docs, web_knowledge_used = append_web_knowledge_docs(
                context_docs,
                "installation fittings tips",
                prior or user_input,
                "knowledge",
            )
            qa_message = (
                "The customer accepted your offer for installation / practical tips. "
                "Give clear, safe advice. Do not show product cards unless essential.\n\n"
                f"Customer's short reply: \"{user_input}\"\n"
                f"Your previous message (for context):\n{prior[:1200]}"
            )
            result = _qa_chain.invoke(qa_chain_inputs(
                qa_message, lc_history, context_docs, history,
                session_profile=_session_profile,
            ))
            response = result if isinstance(result, str) else result.get("answer", "")
            history_content = _assistant_history_content(response, [], cards_only=False)
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": history_content})
            return {
                "reply": response,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "affirm_offer": "advice",
                    "follow_up": True,
                    "product_count": 0,
                    "web_knowledge_used": web_knowledge_used,
                    **intent_meta,
                },
            }

        elif turn_intent.intent == "simplify" and not _find_sku_token(user_input):
            from rag.affirm_offers import _SIMPLIFY_PROMPT, last_assistant_text

            lc_history = _history_to_lc(history)
            prev = last_assistant_text(history)
            qa_message = (
                f"{_SIMPLIFY_PROMPT}\n\n"
                f"Customer's request: \"{user_input}\"\n\n"
                f"Your previous explanation to simplify:\n{(prev or '')[:2000]}"
            )
            result = _qa_chain.invoke(qa_chain_inputs(
                qa_message, lc_history, [], history,
                session_profile=_session_profile,
            ))
            response = result if isinstance(result, str) else result.get("answer", "")
            history_content = _assistant_history_content(response, [], cards_only=False)
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": history_content})
            return {
                "reply": response,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "simplify_follow_up": True,
                    "follow_up": True,
                    "product_count": 0,
                    "knowledge_only": True,
                    **intent_meta,
                },
            }

        elif turn_intent.intent == "knowledge":
            # Force educational path below via a lightweight marker
            pass

    # ── 2b. Offer-aware short affirm (regex fallback when router skipped) ────
    affirm = None
    if not routed_by_intent:
        affirm = resolve_affirm_offer(user_input, history)
    if affirm:
        offer = affirm["offer"]

        if offer == "cart":
            cart_product = _resolve_cart_product(user_input, history, [])
            reply = _cart_confirmation(cart_product)
            action = (
                {"type": "ADD_TO_CART", "product": cart_product}
                if cart_product else None
            )
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": reply})
            return {
                "reply": reply,
                "history": _trim_history(history),
                "products": [],
                "action": action,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "affirm_offer": "cart",
                    "cart_action": True,
                },
            }

        if offer == "browse":
            # After a "no match / explore other options" offer, drop sticky finish
            # so "sure" can surface real alternatives (e.g. white wall-hung basins).
            prior = (affirm.get("assistant_text") or "").lower()
            miss_cue = bool(
                re.search(
                    r"don.?t have|do not have|couldn.?t find|not\s+(?:in\s+)?(?:the\s+)?catalogue|"
                    r"no\s+matching|nahi\s+mila|available\s+hain|would you like|"
                    r"explore\s+other|other\s+options|dikhau\s+kya",
                    prior,
                    re.I,
                )
            )
            if miss_cue and _session_profile.get("finish"):
                _session_profile = {
                    k: v for k, v in _session_profile.items() if k != "finish"
                }
                _session_profile = clear_pending_relax_offer(_session_profile)
            # Continue as a fresh browse — do not re-dump the exact same list wording.
            user_input = (
                "Show other catalogue product options for what the customer asked "
                "(e.g. wall hung basins if they asked for basins). Prefer available "
                "finishes in stock. Do not give installation tips unless they asked."
            )
            # Fall through to SKU / filters with rewritten query
        else:
            # advice | detail | unknown → answer without re-showing the same cards
            from rag.ordinal import resolve_shown_products

            shown = resolve_shown_products(history) or []
            lc_history = _history_to_lc(history)
            context_docs = enrich_context_docs(products_to_context_docs(shown))

            if offer == "advice":
                reranking_retriever = build_reranking_retriever(
                    mongo_filter={},
                    knowledge_only=True,
                    filter_first=False,
                    rerank_query=(
                        "installation fittings tips plumbing "
                        + (affirm.get("assistant_text") or "")[:200]
                    ),
                )
                knowledge_docs = reranking_retriever.invoke(
                    "installation fittings how to install"
                )
                context_docs = list(context_docs) + list(knowledge_docs or [])
                context_docs, web_knowledge_used = append_web_knowledge_docs(
                    context_docs,
                    "installation fittings tips",
                    affirm.get("assistant_text") or user_input,
                    "knowledge",
                )
            else:
                web_knowledge_used = False

            qa_message = (
                f"{affirm['prompt']}\n\n"
                f"Customer's short reply: \"{user_input}\"\n"
                f"Your previous message (for context):\n"
                f"{(affirm.get('assistant_text') or '')[:1200]}"
            )
            result = _qa_chain.invoke(qa_chain_inputs(
                qa_message, lc_history, context_docs, history,
                session_profile=_session_profile,
            ))
            response = result if isinstance(result, str) else result.get("answer", "")
            history_content = _assistant_history_content(response, [], cards_only=False)
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": history_content})
            return {
                "reply": response,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "affirm_offer": offer,
                    "follow_up": True,
                    "product_count": 0,
                    "web_knowledge_used": web_knowledge_used,
                },
            }

    # ── 2c. "Not clear / simpler explanation" — advice rewrite, no product cards ─
    # Skip when router already handled simplify, or turn is about a SKU.
    if (
        not routed_by_intent
        and is_simplify_explanation_follow_up(user_input, history)
        and not _find_sku_token(user_input)
    ):
        from rag.affirm_offers import _SIMPLIFY_PROMPT, last_assistant_text

        lc_history = _history_to_lc(history)
        prev = last_assistant_text(history)
        # No catalogue docs — rewrite prior advice only; never re-emit product cards.
        qa_message = (
            f"{_SIMPLIFY_PROMPT}\n\n"
            f"Customer's request: \"{user_input}\"\n\n"
            f"Your previous explanation to simplify:\n{prev[:2000]}"
        )
        result = _qa_chain.invoke(qa_chain_inputs(
            qa_message, lc_history, [], history,
            session_profile=_session_profile,
        ))
        response = result if isinstance(result, str) else result.get("answer", "")
        history_content = _assistant_history_content(response, [], cards_only=False)
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": history_content})
        return {
            "reply": response,
            "history": _trim_history(history),
            "products": [],
            "action": None,
            "session_profile": _session_profile,
            "meta": {
                "engine": "langchain",
                "simplify_follow_up": True,
                "follow_up": True,
                "product_count": 0,
                "knowledge_only": True,
            },
        }

    # ── 3. SKU fast-path ─────────────────────────────────────────────────────
    sku_token = _find_sku_token(user_input)
    if sku_token:
        from rag.retriever import fetch_product_by_sku
        doc = fetch_product_by_sku(sku_token.upper())
        if doc:
            lc_history = _history_to_lc(history)
            context_text = doc.get("advisor_context", "")
            sku_doc = type("Doc", (), {
                "page_content": context_text,
                "metadata": {
                    "_source": "product",
                    **{k: doc.get(k) for k in (
                        "sku", "name", "price", "listPrice", "effectivePrice",
                        "brand", "source_collection", "category_canonical", "finish_display",
                    )},
                },
            })()
            enrich_context_docs([sku_doc])
            result = _qa_chain.invoke(qa_chain_inputs(
                user_input, lc_history,
                [sku_doc],
                history,
                session_profile=_session_profile,
            ))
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
                    **intent_meta,
                },
            }

    # ── 3b. Educational / troubleshooting knowledge — KB + Tavily, no cards ──
    # Skip when grounded on a SKU / specific product ("explain more about this…").
    from rag.affirm_offers import _PRODUCT_DETAIL_EXPLAIN_RE
    force_knowledge = bool(turn_intent and turn_intent.intent == "knowledge")
    if (
        (force_knowledge or is_educational_knowledge_query(user_input))
        and not _find_sku_token(user_input)
        and not _PRODUCT_DETAIL_EXPLAIN_RE.search(user_input)
    ):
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
        result = _qa_chain.invoke(qa_chain_inputs(
            user_input, lc_history, context_docs, history,
            session_profile=_session_profile,
        ))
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
                **intent_meta,
            },
        }

    # ── 3c. Follow-up — reload product card(s) already discussed ─────────────
    follow_up = resolve_follow_up_products(user_input, history)
    if follow_up:
        follow_up_products, follow_meta = follow_up
        lc_history = _history_to_lc(history)
        context_docs = enrich_context_docs(products_to_context_docs(follow_up_products))
        result = _qa_chain.invoke(qa_chain_inputs(
            user_input, lc_history, context_docs, history,
            session_profile=_session_profile,
        ))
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
                **intent_meta,
            },
        }

    # ── 4. Filter extraction — pass history so prior preferences carry forward ──
    lc_history = _history_to_lc(history)
    filters = extract_filters(
        user_input,
        chat_history=lc_history,
        session_profile=_session_profile,
    )
    _session_profile = merge_prefs(_session_profile, prefs_from_filters(filters))

    if filters.needs_clarification or filters.query_type == "out_of_scope":
        bare_wall_mount = bool(
            re.search(r"^\s*wall[\s-]?mount(?:ed)?\s*[.!]?\s*$", user_input, re.I)
        )
        from rag.finish_inference import infer_source_collection
        from rag.guardrails import _NAMES_OWN_PRODUCT_RE

        # Safety net: never show the generic "basin or faucet?" prompt when they
        # already named a product family — fall through to retrieval instead.
        if (
            filters.needs_clarification
            and not bare_wall_mount
            and (
                filters.source_collection
                or infer_source_collection(user_input)
                or _NAMES_OWN_PRODUCT_RE.search(user_input)
            )
        ):
            filters.needs_clarification = False
            if filters.query_type == "out_of_scope":
                filters.query_type = "product"
        elif bare_wall_mount and filters.needs_clarification:
            clarification = (
                "Are you looking for a wall-mounted faucet/tap, a wall-hung basin, "
                "or a wall-hung toilet (seat)? Tell me which one and I’ll show options."
            )
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": clarification})
            return {
                "reply": clarification,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "query_type": filters.query_type,
                    "clarification": True,
                },
            }
        elif filters.needs_clarification or filters.query_type == "out_of_scope":
            clarification = (
                "What are you looking for — a basin, faucet, toilet, shower, "
                "or accessories like towel racks? A bit more detail helps me pick options."
                if filters.needs_clarification
                else (
                    "I'm Rangoli AI at The Rangoli — I help with bathroom products, "
                    "fittings, and interiors. What are you looking for?"
                )
            )
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": clarification})
            return {
                "reply": clarification,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "query_type": filters.query_type,
                    "clarification": True,
                },
            }

    # ── 5. Retrieval with reranking ──────────────────────────────────────────
    mongo_filter   = filters_to_mongo(filters)
    from rag.finish_inference import infer_sticky_filter_keys, filter_products_by_constraints

    sticky_filter_keys = infer_sticky_filter_keys(
        user_input,
        lc_history,
        finish_canonical=filters.finish_canonical,
        source_collection=filters.source_collection,
    )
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
        sticky_filter_keys=sticky_filter_keys,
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
    raw_products = filter_products_by_constraints(
        raw_products,
        finish_canonical=filters.finish_canonical,
        source_collection=filters.source_collection,
    )

    product_browse = (
        filters.query_type in ("product", "both")
        or bool(filters.brand)
        or guard.get("catalog_browse", False)
    )
    if (
        not raw_products
        and product_browse
        and not knowledge_only
        and filters.query_type != "knowledge"
    ):
        # Sticky finish / category miss → ask before showing other finishes
        alt_offer = probe_finish_alternatives(filters, _session_profile)
        if alt_offer:
            response = build_relax_ask_reply(
                filters,
                alt_offer,
                user_input=user_input,
                history=history,
            )
            _session_profile = set_pending_relax_offer(_session_profile, alt_offer)
            history.append({"role": "user", "content": user_input})
            history.append({"role": "assistant", "content": response})
            return {
                "reply": response,
                "history": _trim_history(history),
                "products": [],
                "action": None,
                "session_profile": _session_profile,
                "meta": {
                    "engine": "langchain",
                    "query_type": filters.query_type,
                    "no_catalog_hits": True,
                    "relax_offer": "asked",
                    "requested_finish": alt_offer.get("requested_finish"),
                    "alt_finishes": alt_offer.get("alt_finishes"),
                    "session_profile_keys": sorted(
                        k for k in _session_profile.keys() if k != "pending_relax_offer"
                    ),
                    **intent_meta,
                },
            }

        response = _no_visible_products_reply(filters, user_input)
        # Soft pending so "yes/sure/haan" still shows other finishes, not install tips.
        profile_finish = (_session_profile or {}).get("finish")
        effective_finish = filters.finish_canonical or profile_finish
        if effective_finish and (
            filters.source_collection or filters.category_canonical
        ):
            _session_profile = set_pending_relax_offer(
                _session_profile,
                {
                    "type": "finish",
                    "requested_finish": str(effective_finish).strip().lower(),
                    "alt_finishes": [],
                    "source_collection": filters.source_collection,
                    "category_canonical": filters.category_canonical,
                    "price_max": filters.price_max,
                    "price_min": filters.price_min,
                    "space_constraint": filters.space_constraint,
                    "trap_type": filters.trap_type,
                    "brand": filters.brand,
                    "product_type": filters.product_type,
                    "rewritten_query": filters.rewritten_query,
                    "include_concealed": bool(filters.include_concealed),
                },
            )
        elif filters.source_collection or filters.category_canonical:
            # Category browse miss without finish — still allow yes → show category
            _session_profile = set_pending_relax_offer(
                _session_profile,
                {
                    "type": "finish",
                    "requested_finish": None,
                    "alt_finishes": [],
                    "source_collection": filters.source_collection,
                    "category_canonical": filters.category_canonical,
                    "price_max": filters.price_max,
                    "price_min": filters.price_min,
                    "space_constraint": filters.space_constraint,
                    "trap_type": filters.trap_type,
                    "brand": filters.brand,
                    "product_type": filters.product_type,
                    "rewritten_query": filters.rewritten_query,
                    "include_concealed": bool(filters.include_concealed),
                },
            )
        else:
            _session_profile = clear_pending_relax_offer(_session_profile)
        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": response})
        return {
            "reply":    response,
            "history":  _trim_history(history),
            "products": [],
            "action":   None,
            "session_profile": _session_profile,
            "meta": {
                "engine":          "langchain",
                "query_type":      filters.query_type,
                "knowledge_only":  knowledge_only,
                "filter_first":    retrieval_plan["filter_first"],
                "vector_query":    vector_query,
                "no_catalog_hits": True,
                "brand":           filters.brand,
                "docs_total":      len(context_docs),
                "web_knowledge_used": web_knowledge_used,
                "relax_offer": "asked_soft",
                **intent_meta,
            },
        }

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
        llm_docs = enrich_context_docs(list(context_docs))
        result = _qa_chain.invoke(qa_chain_inputs(
            user_input, lc_history, llm_docs, history,
            session_profile=_session_profile,
        ))
        response = result if isinstance(result, str) else result.get("answer", "")

    # ── 7. Format products for UI ────────────────────────────────────────────
    ui_products = products_for_ui(raw_products, reply=response)
    if filters.query_type == "knowledge":
        ui_products = []

    cards_first = (
        bool(ui_products)
        and len(ui_products) == 1
        and not cards_only
        and filters.query_type == "product"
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
            "session_profile_keys": sorted(_session_profile.keys()),
            **intent_meta,
        },
    }