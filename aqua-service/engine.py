"""One-turn Aqua chat logic — mirrors showroom-scripts/chat.py without modifying it."""
from __future__ import annotations

from typing import Any

from rag.guardrails import check_input, trim_history, wants_product_cards_only
from rag.router import route
from rag.advisor import advise

from products import products_for_ui


def _history_from_products(products: list[dict]) -> str:
    """Compact assistant turn for follow-ups when UI shows cards only."""
    if not products:
        return ""
    lines = [
        f"- {p.get('name') or 'Product'}"
        + (f" (SKU {p['sku']})" if p.get("sku") else "")
        + (
            f" ₹{int(p.get('effectivePrice') or p['price']):,}"
            + (
                f" (was ₹{int(p['listPrice']):,})"
                if p.get("hasDiscount") and p.get("listPrice")
                else ""
            )
            if isinstance(p.get("effectivePrice") or p.get("price"), (int, float))
            else ""
        )
        for p in products
    ]
    return "Products shown:\n" + "\n".join(lines)


def _merge_prefs(profile: dict, new_prefs: dict) -> dict:
    """Accumulate preferences — never overwrite with null, allow explicit updates."""
    merged = dict(profile)
    for key, val in new_prefs.items():
        if val and str(val).lower() not in ("null", "none", ""):
            merged[key] = val
    return merged


def handle_turn(
    message: str,
    history: list[dict[str, str]] | None = None,
    session_profile: dict | None = None,
) -> dict[str, Any]:
    """
    Process a single customer message.

    Returns:
        reply: str — assistant text for this turn
        history: list — updated OpenAI-style message list
        meta: dict — guard/route flags useful for debugging or UI
    """
    user_input = (message or "").strip()
    history = list(history or [])

    # Accumulate session preferences from rewriter output
    _session_profile: dict = dict(session_profile or {})

    if not user_input:
        return {
            "reply": "",
            "history": history,
            "products": [],
            "session_profile": _session_profile,
            "meta": {"empty": True},
        }

    guard = check_input(user_input, conversation_history=history)

    if guard["blocked"] or guard.get("greeting_only") or guard.get("instant_response"):
        response = guard["response"]
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": response})
        return {
            "reply": response,
            "history": trim_history(history),
            "products": [],
            "session_profile": _session_profile,
            "meta": {
                "blocked": guard["blocked"],
                "greeting_only": guard.get("greeting_only", False),
                "block_reason": guard.get("block_reason", ""),
                "standalone": guard.get("standalone", False),
            },
        }

    advise_history: list[dict[str, str]] = [] if guard["standalone"] else history
    route_output = route(
        user_input,
        conversation_history=advise_history,
        catalog_browse=guard["catalog_browse"],
        curated_bundle=guard.get("curated_bundle", False),
    )

    new_prefs = route_output.get("detected_preferences", {})
    if new_prefs:
        _session_profile = _merge_prefs(_session_profile, new_prefs)

    list_comparison = route_output.get("list_comparison_follow_up", False)

    cards_only = (
        wants_product_cards_only(
            user_input,
            catalog_browse=guard.get("catalog_browse", False),
            broad_category_browse=route_output.get("broad_category_browse", False),
            combo_browse=route_output.get("combo_browse", False),
            query_type=route_output.get("query_type", "product"),
            list_comparison_follow_up=list_comparison,
        )
        and not route_output.get("needs_clarification")
        and route_output.get("query_type") not in ("knowledge", "both")
        and not list_comparison
    )

    if list_comparison and route_output.get("product_results"):
        response = advise(
            route_output,
            conversation_history=advise_history,
            standalone=guard["standalone"],
            session_profile=_session_profile if _session_profile else None,
        )
        resolved_ui = products_for_ui(
            route_output.get("product_results"),
            reply=response,
        )
        ui_products = []
        block = _history_from_products(resolved_ui)
        response_text = (response or "").strip()
        history_content = (
            f"{response_text}\n{block}" if response_text and block else (response_text or block)
        )
        cards_only = False
    elif cards_only and route_output.get("product_results"):
        ui_products = products_for_ui(route_output.get("product_results"), reply="")
        response = ""
        history_content = _history_from_products(ui_products)
    else:
        response = advise(
            route_output,
            conversation_history=advise_history,
            standalone=guard["standalone"],
            session_profile=_session_profile if _session_profile else None,
        )
        ui_products = products_for_ui(
            route_output.get("product_results"),
            reply=response,
        )
        if route_output.get("query_type") == "knowledge":
            ui_products = []
        history_content = response
        if ui_products and not list_comparison:
            block = _history_from_products(ui_products)
            if block:
                response_text = (response or "").strip()
                history_content = (
                    f"{response_text}\n{block}" if response_text else block
                )
        cards_only = False

    history.append({"role": "user", "content": user_input})
    history.append({"role": "assistant", "content": history_content})

    return {
        "reply": response,
        "history": trim_history(history),
        "products": ui_products,
        "session_profile": _session_profile,
        "meta": {
            "blocked": False,
            "standalone": guard["standalone"],
            "catalog_browse": guard.get("catalog_browse", False),
            "curated_bundle": guard.get("curated_bundle", False),
            "cards_only": cards_only and bool(ui_products),
            "query_type": route_output.get("query_type"),
            "filter_first": route_output.get("filter_first", False),
            "needs_clarification": route_output.get("needs_clarification", False),
            "product_count": len(ui_products),
            "retrieved_count": len(route_output.get("product_results") or []),
            "web_knowledge_used": route_output.get("web_knowledge_used", False),
            "combo_browse": route_output.get("combo_browse", False),
            "list_comparison_follow_up": route_output.get("list_comparison_follow_up", False),
        },
    }
