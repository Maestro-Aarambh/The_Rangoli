"""
rag_lc/memory.py

ConversationSummaryBufferMemory — the main genuine advantage of LangChain.
Compresses old turns into a rolling summary instead of hard-truncating.
"""

from __future__ import annotations
import os
from langchain_openai import ChatOpenAI
from langchain.memory import ConversationSummaryBufferMemory

from rag_lc.openai_config import openai_timeout_seconds

_summary_llm = ChatOpenAI(
    model="gpt-4o-mini",
    temperature=0,
    api_key=os.environ["OPENAI_API_KEY"],
    timeout=openai_timeout_seconds(),
)

def create_memory() -> ConversationSummaryBufferMemory:
    """
    Fresh memory instance for one chat session.

    max_token_limit=1500 ≈ 6-8 turns kept verbatim.
    When exceeded, oldest turns are compressed into a rolling summary
    that stays in context permanently — unlike your current 20-message
    hard truncation in trim_history().
    """
    return ConversationSummaryBufferMemory(
        llm=_summary_llm,
        max_token_limit=1500,
        memory_key="chat_history",
        return_messages=True,
        output_key="answer",
    )