"""OpenAI settings for LangChain Aqua engine."""

from __future__ import annotations

import os


def openai_timeout_seconds() -> float:
    return float(os.getenv("OPENAI_TIMEOUT", "20"))


def openai_max_retries() -> int:
    return int(os.getenv("OPENAI_MAX_RETRIES", "2"))
