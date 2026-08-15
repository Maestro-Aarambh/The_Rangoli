"""Shared OpenAI client settings for the RAG pipeline."""

from __future__ import annotations

import os


def openai_timeout_seconds() -> float:
    """HTTP timeout for OpenAI API calls (seconds). Default 180s for slow RAG turns."""
    return float(os.getenv("OPENAI_TIMEOUT", "180"))
