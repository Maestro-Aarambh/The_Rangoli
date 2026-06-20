"""
Simple local chat UI for testing Aqua before frontend integration.

Run from aqua-service/:
  pip install -r requirements.txt
  python ui.py

Opens a browser chat at http://127.0.0.1:7860 (uses engine.handle_turn directly).
"""
from __future__ import annotations

import json
import os
import sys
from pathlib import Path

# Same showroom-scripts bootstrap as main.py (must run before engine import).
_AQUA_ROOT = Path(__file__).resolve().parent
_SHOWROOM_SCRIPTS = _AQUA_ROOT.parent / "showroom-scripts"
if not _SHOWROOM_SCRIPTS.is_dir():
    raise RuntimeError(f"showroom-scripts not found at {_SHOWROOM_SCRIPTS}")
if str(_SHOWROOM_SCRIPTS) not in sys.path:
    sys.path.insert(0, str(_SHOWROOM_SCRIPTS))

from dotenv import load_dotenv

_env_showroom = _SHOWROOM_SCRIPTS / ".env"
_env_local = _AQUA_ROOT / ".env"
if _env_showroom.is_file():
    load_dotenv(_env_showroom)
if _env_local.is_file():
    load_dotenv(_env_local, override=False)

import gradio as gr

from engine import handle_turn

_openai_history: list[dict[str, str]] = []
_session_profile: dict = {}


def _append_turn(
    chat_history: list[dict[str, str]], user_text: str, assistant_text: str
) -> list[dict[str, str]]:
    """Gradio 6+ Chatbot expects {role, content} messages, not (user, bot) tuples."""
    return chat_history + [
        {"role": "user", "content": user_text},
        {"role": "assistant", "content": assistant_text},
    ]


def _respond(message: str, chat_history: list[dict[str, str]]) -> tuple:
    global _openai_history, _session_profile
    text = (message or "").strip()
    if not text:
        return chat_history, "", _format_meta({})

    try:
        result = handle_turn(text, _openai_history, _session_profile)
    except Exception as exc:
        err = f"Error: {exc}"
        return (
            _append_turn(chat_history, text, err),
            "",
            _format_meta({"error": str(exc)}),
        )

    _openai_history = result["history"]
    _session_profile = result.get("session_profile") or {}
    return (
        _append_turn(chat_history, text, result["reply"]),
        "",
        _format_meta(result.get("meta") or {}),
    )


def _clear() -> tuple:
    global _openai_history, _session_profile
    _openai_history = []
    _session_profile = {}
    return [], "", _format_meta({})


def _format_meta(meta: dict) -> str:
    return json.dumps(meta, indent=2)


def main() -> None:
    with gr.Blocks(title="Aqua — Test UI") as demo:
        gr.Markdown(
            "# Aqua — The Rangoli Bathroom Advisor\n"
            "Local test UI (same pipeline as `POST /v1/chat`). "
            "Use **Clear** to start a new conversation."
        )
        chatbot = gr.Chatbot(label="Chat", height=420)
        msg = gr.Textbox(
            label="Your message",
            placeholder="e.g. I need a wall mount basin tap for a small bathroom",
            lines=2,
        )
        meta = gr.Code(label="Meta (debug)", language="json", lines=8)
        with gr.Row():
            send = gr.Button("Send", variant="primary")
            clear = gr.Button("Clear")

        msg.submit(_respond, [msg, chatbot], [chatbot, msg, meta])
        send.click(_respond, [msg, chatbot], [chatbot, msg, meta])
        clear.click(_clear, outputs=[chatbot, msg, meta])

    port = int(os.environ.get("AQUA_UI_PORT", "7860"))
    demo.launch(server_name="127.0.0.1", server_port=port, show_error=True)


if __name__ == "__main__":
    main()
