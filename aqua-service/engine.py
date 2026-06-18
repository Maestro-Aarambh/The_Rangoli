"""One-turn Aqua chat logic — mirrors showroom-scripts/chat.py without modifying it."""
from __future__ import annotations

from typing import Any

from rag.guardrails import check_input, trim_history
from rag.router import route
from rag.advisor import advise

from products import products_for_ui


def handle_turn(message: str, history: list[dict[str, str]] | None = None) -> dict[str, Any]:
    """
    Process a single customer message.

    Returns:
        reply: str — assistant text for this turn
        history: list — updated OpenAI-style message list
        meta: dict — guard/route flags useful for debugging or UI
    """
    user_input = (message or "").strip()
    history = list(history or [])

    if not user_input:
        return {
            "reply": "",
            "history": history,
            "products": [],
            "meta": {"empty": True},
        }

    guard = check_input(user_input, conversation_history=history)

    if guard["blocked"] or guard.get("greeting_only"):
        response = guard["response"]
        history.append({"role": "user", "content": user_input})
        history.append({"role": "assistant", "content": response})
        return {
            "reply": response,
            "history": trim_history(history),
            "products": [],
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
    response = advise(
        route_output,
        conversation_history=advise_history,
        standalone=guard["standalone"],
    )

    ui_products = products_for_ui(
        route_output.get("product_results"),
        reply=response,
    )

    history.append({"role": "user", "content": user_input})
    history.append({"role": "assistant", "content": response})

    return {
        "reply": response,
        "history": trim_history(history),
        "products": ui_products,
        "meta": {
            "blocked": False,
            "standalone": guard["standalone"],
            "catalog_browse": guard.get("catalog_browse", False),
            "curated_bundle": guard.get("curated_bundle", False),
            "query_type": route_output.get("query_type"),
            "needs_clarification": route_output.get("needs_clarification", False),
            "product_count": len(ui_products),
            "retrieved_count": len(route_output.get("product_results") or []),
        },
    }
