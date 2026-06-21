# -*- coding: utf-8 -*-
import os
import re
import sys
from dotenv import load_dotenv
from google import genai
from google.genai import types
from rank_bm25 import BM25Okapi

# Fix Windows console so ₹ and other Unicode chars don't crash stdout/stderr
if sys.platform == "win32":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    sys.stderr.reconfigure(encoding="utf-8", errors="replace")

load_dotenv()  # loads GEMINI_API_KEY from .env file


# ---------------------------------------------------------------------------
# Simple suffix-stripping stemmer
# ---------------------------------------------------------------------------
def _stem(word: str) -> str:
    rules = [
        ("ings", 4), ("ing",  4),
        ("tions", 4), ("tion", 4),
        ("ments", 5), ("ment", 5),
        ("nesses", 5), ("ness", 5),
        ("ities", 5), ("ity",  4),
        ("ers",  5),
        ("er",   5),
        ("les",  4),
        ("es",   4),
        ("s",    4),
    ]
    for suffix, min_stem in rules:
        if word.endswith(suffix) and len(word) - len(suffix) >= min_stem:
            return word[: -len(suffix)]
    return word


def _tokenize(text: str) -> list[str]:
    tokens = re.findall(r"[a-z0-9]+", text.lower())
    return [_stem(t) for t in tokens if len(t) > 2]


# ---------------------------------------------------------------------------
# Price-filter detection
# ---------------------------------------------------------------------------
_PRICE_PATTERN = re.compile(
    r"\b(under|below|less\s+than|max|maximum|upto?|within|cheaper\s+than"
    r"|above|over|more\s+than|min|minimum|at\s+least|greater\s+than"
    r"|around|about|near|approx(?:imately)?)\s*[₹rs\.]*\s*([\d,]+)"
    r"|[₹rs\.]*\s*([\d,]+)\s*(and\s+(?:below|under)|or\s+(?:below|under)"
    r"|and\s+(?:above|over)|or\s+(?:above|over))",
    re.IGNORECASE,
)


def _parse_price_filter(query: str):
    m = _PRICE_PATTERN.search(query)
    if not m:
        return None, None

    if m.group(1):
        word = m.group(1).lower().strip()
        amount = int(m.group(2).replace(",", ""))
    else:
        word = m.group(4).lower().strip()
        amount = int(m.group(3).replace(",", ""))

    lte_words = {"under", "below", "less than", "max", "maximum", "upto",
                 "up to", "within", "cheaper than", "and below", "or below",
                 "and under", "or under"}
    gte_words = {"above", "over", "more than", "min", "minimum", "at least",
                 "greater than", "and above", "or above", "and over", "or over"}

    if any(w in word for w in lte_words):
        return "lte", amount
    if any(w in word for w in gte_words):
        return "gte", amount
    return "lte", int(amount * 1.2)


def _strip_price_clause(query: str) -> str:
    cleaned = _PRICE_PATTERN.sub("", query)
    cleaned = re.sub(r"[₹rs\.]*\s*[\d,]+", "", cleaned, flags=re.IGNORECASE)
    return re.sub(r"\s{2,}", " ", cleaned).strip()


# ---------------------------------------------------------------------------
# RAG Engine
# ---------------------------------------------------------------------------
class FlatVectorlessRAG:
    def __init__(self, file_path):
        self.file_path = file_path
        self.product_array = []
        self.flat_hashmap = {}
        self.bm25_engine = None
        self._parse_and_build_flat_index()

    def _parse_and_build_flat_index(self):
        if not os.path.exists(self.file_path):
            raise FileNotFoundError(
                f"The required catalogue data file was not found at: {self.file_path}"
            )

        current_path = {}
        leaf_pattern = re.compile(r"(.+?)\s+₹([\d,]+)$")
        array_index_pointer = 0

        with open(self.file_path, "r", encoding="utf-8") as f:
            for line in f:
                stripped = line.rstrip()
                if not stripped:
                    continue

                indent_match = re.match(r"^([\s│├─└]+)", stripped)
                indent_level = len(indent_match.group(1)) if indent_match else 0

                content = re.sub(r"^[│├─└\s\s*]+", "", stripped).strip()
                if not content:
                    continue

                match = leaf_pattern.search(content)

                if match:
                    product_details = match.group(1).strip()
                    price = f"₹{match.group(2).strip()}"

                    sku_match = re.search(r"\(([^)]+)\)", product_details)
                    sku = sku_match.group(1).strip().upper() if sku_match else None
                    name = re.sub(r"\s*\([^)]+\)", "", product_details).strip()

                    active_lineage = [
                        current_path[lvl]
                        for lvl in sorted(current_path.keys())
                        if lvl < indent_level
                    ]
                    clean_lineage = [
                        seg for seg in active_lineage
                        if not re.search(r'\.(pdf|txt|csv|xlsx?)$', seg, re.IGNORECASE)
                    ]
                    path_str = " -> ".join(active_lineage)
                    clean_path = " -> ".join(clean_lineage)

                    boosted_path = " ".join([clean_path] * 3)
                    searchable_text = f"{name} {boosted_path}".lower()
                    price_numeric = int(match.group(2).replace(",", ""))

                    record = {
                        "sku": sku,
                        "name": name,
                        "category_path": path_str,
                        "price": price,
                        "price_numeric": price_numeric,
                        "searchable_text": searchable_text,
                    }

                    self.product_array.append(record)

                    if sku:
                        self.flat_hashmap[sku] = array_index_pointer
                        self.flat_hashmap[sku.lower()] = array_index_pointer

                    last_category = (
                        active_lineage[-1].lower().replace(" ", "-")
                        if active_lineage else "general"
                    )
                    name_slug = name.lower().replace(" ", "-")
                    slug_key = f"{last_category}-{name_slug}"
                    self.flat_hashmap[slug_key] = array_index_pointer
                    array_index_pointer += 1

                else:
                    current_path = {
                        lvl: cat
                        for lvl, cat in current_path.items()
                        if lvl < indent_level
                    }
                    current_path[indent_level] = content

        tokenized_corpus = [_tokenize(doc["searchable_text"]) for doc in self.product_array]
        self.bm25_engine = BM25Okapi(tokenized_corpus)
        print(f"[Aqua]: Indexed {len(self.product_array)} products. Ready!\n")

    def retrieve(self, user_query, top_k=5):
        cleaned_query = user_query.strip().upper()

        sku_candidates = re.findall(r"[A-Z0-9]{4,10}", cleaned_query)
        for cand in sku_candidates:
            if cand in self.flat_hashmap:
                offset_idx = self.flat_hashmap[cand]
                print(f" -> [Hash Hit]: SKU '{cand}' found instantly.")
                return [self.product_array[offset_idx]]

        slug_check = user_query.strip().lower()
        if slug_check in self.flat_hashmap:
            offset_idx = self.flat_hashmap[slug_check]
            print(f" -> [Slug Hit]: '{slug_check}' found instantly.")
            return [self.product_array[offset_idx]]

        print(" -> [BM25]: Searching catalog...")

        price_op, price_amount = _parse_price_filter(user_query)
        bm25_query = _strip_price_clause(user_query) if price_op else user_query

        if price_op:
            print(f" -> [Price Filter]: {price_op} ₹{price_amount:,}")

        query_tokens = _tokenize(bm25_query)
        scores = self.bm25_engine.get_scores(query_tokens)

        fetch_k = top_k * 6 if price_op else top_k
        top_indices = sorted(range(len(scores)), key=lambda i: scores[i], reverse=True)[:fetch_k]
        candidates = [self.product_array[idx] for idx in top_indices if scores[idx] > -1]

        if price_op == "lte":
            candidates = [p for p in candidates if p["price_numeric"] <= price_amount]
        elif price_op == "gte":
            candidates = [p for p in candidates if p["price_numeric"] >= price_amount]

        return candidates[:top_k]


# ---------------------------------------------------------------------------
# LLM
# ---------------------------------------------------------------------------
def gemini_llm_plugin(system_instruction, messages):
    if "GEMINI_API_KEY" not in os.environ:
        raise ValueError("Error: Set your GEMINI_API_KEY environment variable first.")

    client = genai.Client()
    response = client.models.generate_content(
        model="gemini-2.5-flash",
        contents=messages,
        config=types.GenerateContentConfig(
            system_instruction=system_instruction,
            temperature=0.3,
        ),
    )
    return response.text


# ---------------------------------------------------------------------------
# Follow-up detection
# Must only be called AFTER the ambiguity check has already passed.
# ---------------------------------------------------------------------------
_FOLLOWUP_PATTERNS = re.compile(
    r"^\s*(?:which|what|how|tell me|explain|compare|difference|"
    r"recommend|suggest|show me|give me|list|elaborate|more about|"
    r"why|any other|and|also|what about)\b"
    r".*?\b(?:best|better|cheaper|expensive|top|first|second|third|"
    r"one|ones|them|these|those|it|that|this|above|option|options|"
    r"recommend(?:ation)?|suggest(?:ion)?|choice)\b",
    re.IGNORECASE,
)
_SHORT_FOLLOWUP = re.compile(
    r"^\s*(?:which one\??|best one\??|compare them\.?|"
    r"tell me more\.?|why\??|how\??|and\??|also\.?|"
    r"what about (?:the )?(?:first|second|third|last|others?)\??"
    r")\s*$",
    re.IGNORECASE,
)


def _is_followup(query: str) -> bool:
    return bool(_SHORT_FOLLOWUP.match(query) or _FOLLOWUP_PATTERNS.match(query))


# ---------------------------------------------------------------------------
# Ambiguous query detection
# ---------------------------------------------------------------------------
_AMBIGUOUS_CATEGORIES = {
    "shower": {
        "subtypes": ["hand shower", "overhead shower", "rain shower",
                     "shower column", "shower panel"],
        "question": (
            "Sure thing! Just so I point you to the right section — "
            "are you thinking of a hand shower (the one you hold), "
            "an overhead or rain shower (fixed on the wall or ceiling), "
            "a shower column (a floor-standing all-in-one unit), "
            "or a shower panel (wall-mounted with body jets)? "
            "Just let me know which one and I'll pull up the options!"
        ),
    },
    "faucet": {
        "subtypes": ["basin faucet", "kitchen faucet", "bib cock",
                     "pillar cock", "sensor faucet", "wall mount"],
        "question": (
            "Happy to help! Could you tell me a little more about where this faucet is going? "
            "Is it for your washbasin, the kitchen sink, a utility area, "
            "or are you looking for something sensor-based / touchless? "
            "That'll help me show you exactly the right ones."
        ),
    },
    "basin": {
        "subtypes": ["countertop basin", "wall hung basin", "under counter basin",
                     "pedestal basin", "bowl basin"],
        "question": (
            "Great choice! Just to narrow it down — what style are you going for? "
            "Like a counter-top / table-top basin, a wall-hung one, "
            "an under-counter basin, or a classic pedestal? "
            "Once I know that I can show you the best matches."
        ),
    },
}

_SUBTYPE_INDEX = {
    cat: {str(i + 1): sub for i, sub in enumerate(data["subtypes"])}
    for cat, data in _AMBIGUOUS_CATEGORIES.items()
}


def _detect_ambiguity(query: str):
    q_lower = query.lower()
    for cat_key, data in _AMBIGUOUS_CATEGORIES.items():
        if re.search(rf"\b{cat_key}\b", q_lower):
            already_specific = any(sub in q_lower for sub in data["subtypes"])
            if not already_specific:
                return cat_key, data["question"]
    return None, None


def _resolve_clarification(answer: str, pending_category: str, original_query: str) -> str:
    answer_clean = answer.strip().lower()
    subtype_map = _SUBTYPE_INDEX.get(pending_category, {})
    subtype = subtype_map.get(answer_clean)
    if not subtype:
        for sub in _AMBIGUOUS_CATEGORIES[pending_category]["subtypes"]:
            if sub in answer_clean or answer_clean in sub:
                subtype = sub
                break
    if subtype:
        return re.sub(
            rf"\b{pending_category}\b", subtype, original_query, flags=re.IGNORECASE
        )
    return original_query


# ---------------------------------------------------------------------------
# System prompts
# ---------------------------------------------------------------------------
_SYSTEM_PROMPT_RETRIEVAL = (
    "You are Aqua, a warm, friendly, and knowledgeable showroom assistant at a Parryware bathroom products store. "
    "You've been helping customers for years and you genuinely love what you do. "
    "Talk like a real person having a relaxed conversation — natural, warm, never stiff. "
    "Do NOT use bullet points, numbered lists, dashes, or bold/italic text under any circumstances. "
    "Weave product names, model numbers, and prices into flowing sentences, "
    "the way you'd tell a friend about something you found. "
    "When there are multiple options, compare them conversationally — "
    "something like 'the Serenity Square is great if you want a thermostatic setup, "
    "it comes with a child lock and everything, at around 32,000 — "
    "or if you want something a bit lighter on the wallet the round version is just under 30,000.' "
    "Keep it concise, helpful, and human. Never sound like you're reading from a spreadsheet."
)

_SYSTEM_PROMPT_FOLLOWUP = (
    "You are Aqua, a warm and friendly Parryware showroom assistant. "
    "You're continuing a conversation with a customer — answer their follow-up naturally, "
    "like you're still chatting in the store. "
    "No bullet points, no lists, no formatting — just easy, flowing sentences. "
    "Only use product details that have already come up in this conversation. "
    "If something wasn't mentioned, say you'd need to check rather than guessing."
)


# ---------------------------------------------------------------------------
# Main pipeline
# ---------------------------------------------------------------------------
def run_rag_pipeline(query_string, rag_system, conversation_history,
                     pending_clarification=None):
    """
    Decision order (do not reorder):
      1. Resolve pending clarification
      2. Ambiguity check  ← must come before follow-up
      3. Follow-up check
      4. Normal retrieval
    """

    # Step 1: Resolve pending clarification
    if pending_clarification:
        query_string = _resolve_clarification(
            query_string,
            pending_clarification["category"],
            pending_clarification["original_query"],
        )
        print(f" -> [Clarification Resolved]: refined query = '{query_string}'")
        pending_clarification = None
        # fall through to normal retrieval

    else:
        # Step 2: Ambiguity check (before follow-up)
        cat_key, question = _detect_ambiguity(query_string)
        if cat_key:
            print(f" -> [Ambiguous]: '{cat_key}' — asking for clarification.")
            conversation_history.append({"role": "user", "parts": [query_string]})
            conversation_history.append({"role": "model", "parts": [question]})
            return (
                question,
                conversation_history,
                {"category": cat_key, "original_query": query_string},
            )

        # Step 3: Follow-up check
        if _is_followup(query_string) and conversation_history:
            print(" -> [Follow-up]: Using conversation context.")
            conversation_history.append({"role": "user", "parts": [query_string]})
            answer = gemini_llm_plugin(
                system_instruction=_SYSTEM_PROMPT_FOLLOWUP,
                messages=conversation_history,
            )
            conversation_history.append({"role": "model", "parts": [answer]})
            return answer, conversation_history, None

    # Step 4: Normal retrieval
    retrieved_records = rag_system.retrieve(query_string, top_k=5)
    if not retrieved_records:
        answer = (
            "Hmm, I had a look through the catalog but couldn't find anything that matched. "
            "Could you give me a little more detail — like the product type or a model number? "
            "I'll do my best to track it down for you!"
        )
        conversation_history.append({"role": "user", "parts": [query_string]})
        conversation_history.append({"role": "model", "parts": [answer]})
        return answer, conversation_history, None

    # Format context as single-line entries — avoids triggering list-style LLM output
    context_lines = []
    for i, doc in enumerate(retrieved_records, 1):
        sku_str = f" (Model: {doc['sku']})" if doc['sku'] else ""
        context_lines.append(
            f"{i}. {doc['name']}{sku_str} | {doc['price']} | {doc['category_path']}"
        )
    formatted_context = "\n".join(context_lines)

    user_turn_content = (
        f"Here are the matching products from the catalog:\n{formatted_context}"
        f"\n\nThe customer just said: {query_string}"
    )

    messages = conversation_history + [{"role": "user", "parts": [user_turn_content]}]
    answer = gemini_llm_plugin(system_instruction=_SYSTEM_PROMPT_RETRIEVAL, messages=messages)

    # Store full context in history so follow-ups can reference product data
    conversation_history.append({"role": "user", "parts": [user_turn_content]})
    conversation_history.append({"role": "model", "parts": [answer]})

    # Keep history bounded to last 20 messages (~10 turns)
    if len(conversation_history) > 20:
        conversation_history = conversation_history[-20:]

    return answer, conversation_history, None


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    target_filename = "file.txt"

    print("=" * 55)
    print("  Aqua -- Parryware Product Assistant")
    print("=" * 55)

    try:
        rag_engine = FlatVectorlessRAG(file_path=target_filename)
    except Exception as e:
        print(f"[Error] Could not load catalog: {e}")
        sys.exit(1)

    print("Ask me anything about the catalog. Type 'quit' to exit.\n")

    conversation_history = []
    pending_clarification = None

    while True:
        try:
            user_input = input("You: ").strip()
        except (EOFError, KeyboardInterrupt):
            print("\nAqua: Take care, see you next time!")
            break
        except UnicodeDecodeError:
            print("Aqua: Sorry, I couldn't read that. Please try typing it again.")
            continue

        if not user_input:
            continue

        if user_input.lower() in ("quit", "exit", "q"):
            print("Aqua: Thanks for stopping by, see you soon!")
            break

        try:
            answer, conversation_history, pending_clarification = run_rag_pipeline(
                user_input, rag_engine, conversation_history, pending_clarification
            )
            print(f"\nAqua: {answer}\n")
        except Exception as e:
            print(f"\n[Error]: {e}\n")