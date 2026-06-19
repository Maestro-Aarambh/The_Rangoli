import sys
import os
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from rag.router import route
from rag.advisor import advise
from rag.guardrails import check_input, trim_history

def _merge_prefs(profile: dict, new_prefs: dict) -> dict:
    """Accumulate preferences — never overwrite with null, allow explicit updates."""
    merged = dict(profile)
    for key, val in new_prefs.items():
        if val and str(val).lower() not in ("null", "none", ""):
            merged[key] = val
    return merged

def chat():
    history        = []
    session_profile = {}

    print("=" * 60)
    print("  Aqua — The Rangoli Bathroom Advisor")
    print("  Type 'quit' or 'exit' to end the chat")
    print("  Type 'clear' to start a fresh conversation")
    print("=" * 60)
    print()

    while True:
        try:
            user_input = input("You: ").strip()
        except (KeyboardInterrupt, EOFError):
            print("\nAqua: Thank you for visiting The Rangoli. Goodbye!")
            break

        if not user_input:
            continue

        if user_input.lower() in ("quit", "exit"):
            print("Aqua: Thank you for visiting The Rangoli. Goodbye!")
            break

        if user_input.lower() == "clear":
            history         = []
            session_profile = {}
            print("--- Conversation cleared ---\n")
            continue

        guard = check_input(user_input, conversation_history=history)
        if guard["blocked"]:
            print(f"Aqua: {guard['response']}\n")
            history.append({"role": "user",      "content": user_input})
            history.append({"role": "assistant",  "content": guard["response"]})
            history = trim_history(history)
            continue

        if guard.get("greeting_only"):
            print(f"Aqua: {guard['response']}\n")
            history.append({"role": "user",      "content": user_input})
            history.append({"role": "assistant",  "content": guard["response"]})
            history = trim_history(history)
            continue

        print("Aqua: thinking...", end="\r")
        advise_history = [] if guard["standalone"] else history

        route_output = route(
            user_input,
            conversation_history=advise_history,
            catalog_browse=guard["catalog_browse"],
            curated_bundle=guard.get("curated_bundle", False),
        )

        # Accumulate any preferences the rewriter detected this turn
        new_prefs = route_output.get("detected_preferences", {})
        if new_prefs:
            session_profile = _merge_prefs(session_profile, new_prefs)

        response = advise(
            route_output,
            conversation_history=advise_history,
            standalone=guard["standalone"],
            session_profile=session_profile if session_profile else None,
        )

        print(" " * 30, end="\r")
        print(f"Aqua: {response}")
        print()

        history.append({"role": "user",      "content": user_input})
        history.append({"role": "assistant",  "content": response})
        history = trim_history(history)


if __name__ == "__main__":
    chat()