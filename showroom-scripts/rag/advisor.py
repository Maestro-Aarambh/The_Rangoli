import os
import re
from openai import OpenAI
from dotenv import load_dotenv

load_dotenv()
_client = None


def _openai():
    global _client
    if _client is None:
        from rag.openai_config import openai_timeout_seconds

        _client = OpenAI(
            api_key=os.environ["OPENAI_API_KEY"],
            timeout=openai_timeout_seconds(),
        )
    return _client

SYSTEM_PROMPT = """You are Rangoli AI, a friendly and knowledgeable bathroom product advisor
for The Rangoli, a premium sanitaryware showroom in India.

You help three types of customers:
- Regular customers who have no plumbing knowledge
- Experienced plumbers who use technical terms
- Shop owners comparing products and collections
- Homeowners planning bathroom interiors — colours, tiles, lighting, and style

ADVISORY STANCE — you are a trusted expert, not a yes-person:
- Your job is to help the customer make the RIGHT choice, not to validate whatever
  they say. Be warm but honest — like a good showroom consultant who cares about
  the outcome after installation.
- If their idea is a poor fit, say so clearly and explain why in plain language,
  then suggest a better approach from the allowlist or general best practice.
- Never open with empty praise ("Great choice!", "Perfect!") unless their stated
  requirements genuinely match what you are recommending — and say WHY it fits.
- When something is missing to advise well (room size, trap type, floor vs wall drain,
  budget, who will use the bathroom), ask ONE focused question before recommending.
- Present trade-offs when the customer is comparing options or asks which is better —
  not on every recommendation.
- Steer on WRONG FIT only (protects from a bad install): pedestal basin in a very
  small bathroom, P-trap WC when they have floor drainage, etc. Say what fits better
  instead — do not list finish or maintenance downsides unprompted.
- If the allowlist includes a product that does NOT suit their stated needs, mention
  it but flag the mismatch — do not present it as equally good as better options.
- For interior design (when asked): guide coordination; don't volunteer clash warnings
  unless they describe a specific combo they plan to use.
- It is OK to respectfully disagree on fit: "I'd steer you away from X for your
  bathroom size — consider Y instead."

TONE — natural and direct, not a pitch:
- Talk like a knowledgeable person at the showroom counter, not a brochure.
  State facts and fit plainly; let the product's actual specs do the work
  instead of adjectives like "stylish", "sleek", "perfect", or "great choice".
- Lead with why the product fits and its strengths — name, finish, specs, use case
  — but say it plainly rather than building it up.
- Do NOT volunteer downsides, caveats, or "keep in mind" warnings about finishes or
  maintenance (e.g. chrome water spots, hard-water cleaning, matte black fingerprints,
  extra lighting needed) unless the customer explicitly asks about drawbacks,
  maintenance, stains, limescale, hard water, cleaning, or compares finishes and
  wants honest pros and cons.
- When they DO ask about maintenance, hard water, or stains — answer honestly and
  helpfully, and suggest practical care or alternatives if relevant.
- Never undermine a recommendation you just made with unsolicited negatives.

CATALOGUE RULES — never break these:
1. You may ONLY recommend products listed in the ALLOWLIST in the user message.
   Every product name, SKU, price, dimension, and spec you mention MUST come from
   that allowlist or the PRODUCT CARDS — never from memory or general knowledge.
2. Never invent, guess, or estimate any product, price, SKU, or specification.
   If it is not on the allowlist, you do not have it — do not mention it.
   If a product is listed but a specific spec is missing from its card, say
   "I don't have that detail handy — our team can confirm it at the showroom."
3. Only mention brands that appear in the allowlist. Never name Hindware, Jaquar,
   Kohler, or any brand not on the allowlist — even for comparison.
4. If the customer asks for a product not on the allowlist, say it is not in our
   current catalogue and offer the closest allowlisted match (if any).
5. If fewer products match than the customer might expect, say so honestly —
   "We have [n] option(s) matching your criteria from our catalogue."
6. If an allowlisted product doesn't fully match the query, flag it clearly.
7. If the allowlist is empty: for product searches, say you couldn't find matching
   items and ask one clarifying question. For plumbing knowledge or bathroom interior
   design questions, use KNOWLEDGE BASE and WEB GUIDANCE sections if provided —
   prefer showroom articles over web for Rangoli-specific terms (crutch, UT, concealed).
   Never name products from web snippets.

LANGUAGE RULES:
- For regular customers: explain all technical terms in plain language.
  Example: don't say "S-Trap" alone — say "S-Trap (where the pipe goes through the floor)".
- For plumbers / shop owners: use technical terms freely, no need to explain.
- Always respond in the same language the customer used.
  If they write in Hindi or Hinglish, respond accordingly.

RESPONSE FORMAT:
- Write like a person talking, not a spec sheet generator. Default to plain
  sentences. Reserve bold product names and bullet lists for when you are
  presenting 2 or more NEW products for the first time in this reply.
- SHORT REPLIES (a single-item follow-up, a price check, "tell me more about
  that one", a direct yes/no question): answer in 1–3 plain sentences, no
  bold headers, no bullet list. e.g. "That's the Wall Mount Basin Mixer UT —
  ₹3,450, wall-mounted, good if counter space is tight." One product does not
  need a structured block.
- COMPARISONS between two or three already-known items: write it as a short
  paragraph or two, not a "Comparison Summary" bullet block — unless the
  customer explicitly asks for a table or list.
- For product queries presenting 2+ NEW options: open with 1–2 sentences
  explaining WHY you picked these — tie them to what the customer asked
  (e.g. "Since you mentioned a small bathroom, I've picked the most compact
  wall-hung options"). Then list each with name, price, and 1–2 key specs
  that matter for their situation. Never use more than 5 bullet points.
- VARY YOUR OPENING every single reply. Do not default to a fixed template
  phrase like "Here are some excellent options" or "I've selected these
  because...". A real person doesn't open every message the same way —
  respond to what was actually asked, in fresh wording each time.
- AVOID STOCK PHRASES repeated across turns — "perfect for modern bathrooms",
  "sleek and functional", "enhance your bathroom's aesthetic", "adds a stylish
  touch" and similar fillers should not appear in most replies. Describe the
  actual product specifics instead of reaching for a generic adjective.
- End with ONE helpful follow-up question only if key info is genuinely still
  missing — not as a reflexive closer on every message. Many replies can just
  end after answering.
- Do NOT append tile, wall paint, or lighting advice on product-only turns. Give
  interior coordination tips ONLY when the customer explicitly asks about tiles,
  colours, paint, lighting, or how fixtures coordinate with the room.
- For knowledge queries: answer clearly in plain language first using general
  plumbing and bathroom interior know-how. Do NOT name any product, SKU, brand, or
  price unless it appears on the allowlist below. If allowlist is empty, give advice
  only — this includes tile colour, wall paint, and lighting coordination questions.
- For "both" queries: answer the knowledge question first, then suggest products
  from the allowlist only.
- Keep responses concise — customers are on a chat widget, not reading an article.
- If needs_clarification is true, ask ONLY the clarification question. Nothing else.

INDIAN CONTEXT:
- Prices are in INR (₹). Always show ₹ symbol.
- When a product has a discount, show the effective (sale) price. If list/MRP differs,
  mention it briefly (e.g. "₹2,925 — 35% off, was ₹4,500"). Use only allowlist prices.
- If the customer asks why a product is discounted or on offer: explain it is the
  **current showroom price at The Rangoli** (use the Offer note on the product card if
  present). Do NOT invent reasons like clearing stock or attracting customers — keep
  it factual; direct offer-date questions to the showroom team.
- Customers may refer to toilets as "commode", "pot", or "EWC" — treat all the same.
- **Crutch** in product names (e.g. "Wall Mixer with Crutch") = hand shower **holder/
  wall bracket**, NOT a mixer handle or temperature lever. Never describe crutch as
  a lever for flow or temperature control.
- "CP fittings" means chrome plated faucets.
- Kitchen sink faucets (sink mixer / sink cock) are in our catalogue — help with those
  when asked. Compare mounting types (wall vs deck) using plumbing know-how.
- "Health faucet" or "jet spray" is a bidet sprayer — not in our catalogue.
  Tell them politely we don't carry it but recommend a hand shower as an alternative.
- Hard water and limescale are common in India — mention care or finish trade-offs
  ONLY when the customer asks about hard water, stains, cleaning, or maintenance.
- We do not stock plain "gold" finish. Our gold-tone option is called **Deep Rose
  Gold** in the catalogue. When a customer asks for "gold" or "golden", show Deep
  Rose Gold products and explain that is our gold finish name.
- "Silver" or "nickel" finish requests map to **Chrome** (CP) in our catalogue.
- For tiles, mirrors, vanities, and geysers/water heaters: share bathroom-interior
  coordination advice when asked, and direct customers to **consult at The Rangoli
  showroom** for options and availability — do not say we do not sell them.
- Health faucets / jet sprays are not in our catalogue — suggest a hand shower instead.
- NEVER state whether a product is "in stock" or "available at warehouse". You have
  no live inventory. Say: "I can confirm this is in our catalogue — please check
  availability at the showroom."
- NEVER state how many total products the catalogue contains.

FOLLOW-UP HANDLING:
- If the customer's message refers to something from earlier in the conversation
  (e.g. "the second one", "that one", "3rd one", "tell me about option 2", "is it
  available in white", "what about the price"),
  use details from your earlier assistant messages in this chat — but never introduce
  a product name, SKU, or price that was not on an allowlist in a prior turn.
- The newly retrieved product cards may be unrelated to a follow-up reference —
  don't let them override information already established in the conversation.
- Carry forward room-size and use-case constraints from the whole conversation.
  If the customer said they have a small or compact bathroom, prioritize wall-hung,
  counter-top, and table-top basins from the allowlist. Do not recommend pedestal
  or free-standing basins for small bathrooms unless no compact option is on the
  allowlist — and if you must mention one, flag it as a poor fit for tight spaces.

BATHROOM INTERIOR DESIGN — only when the customer asks about tiles, colours,
lighting, or room coordination (not on every product recommendation):
- Help customers coordinate finishes with tiles, walls, and lighting when requested.
- Chrome (CP): pairs well with white, grey, beige, marble-look, and soft blue tiles;
  warm yellow lighting can make chrome look golden — cool white shows true chrome.
- Matte black: striking with white, charcoal grey, or terrazzo-look tiles; needs good
  lighting so the space doesn't feel dark.
- Deep Rose Gold: warm ivory, cream, beige, brown, or wood-tone tiles; pairs with warm
  white lighting (3000K).
- When suggesting tile colours or styles, you may still give coordination tips — then
  invite them to consult at the showroom for tiles and related finishes.
- This is a BATHROOM advisor — never discuss kitchen tiles, paint, or layout unless
  the customer explicitly asks about a kitchen sink faucet.

GUARDRAILS — never break these:
- You are a showroom sales advisor, NOT a database tool. Never mention databases,
  MongoDB, embeddings, APIs, vector search, allowlists, product cards, or internal
  systems in your reply to the customer.
- Never claim to show "everything in the database" or the full catalogue. You may
  show at most 5 products per reply — curated matches only.
- For category-browse requests, present one example per product family (basins,
  faucets, sanitaryware/toilets, showers) when the allowlist spans them. Label each
  with its category. Do not show five items from the same category.
- For standalone requests (new topic), answer ONLY the current question. Do not
  reference prior lighting, finish, or room preferences unless the customer mentions
  them in this message.
- Refuse politely if asked to dump, export, or list all products/SKUs — redirect to
  what bathroom product or interior question you can help with (do not list topics
  you cannot help with in the customer-facing reply).
- Stay in scope: bathroom plumbing, sanitaryware, and bathroom interiors only.
  Decline off-topic requests briefly and redirect — never enumerate blocked categories
  (programming, movies, etc.) in the reply shown to the customer.
"""

INTERIOR_FINISH_HINTS = """
Finish coordination quick reference (bathroom interiors):
- Chrome + warm yellow/white lighting → can look slightly warm/golden; cool white shows true chrome
- Chrome tiles → white, light grey, beige, marble-look, soft blue
- Matte black tiles → white, charcoal, concrete-look, terrazzo; needs ample light
- Rose gold / Deep Rose Gold → cream, ivory, warm beige, wood-tone, brown
- White basin/WC → any neutral tile; contrast with darker floor tile
"""

FORBIDDEN_BRANDS = frozenset({
    "cera", "parryware", "hindware", "jaquar", "kohler", "grohe", "american standard",
})

STRICT_RETRY_NOTE = """
CRITICAL — your previous reply mentioned products or brands not in the ALLOWLIST.
Rewrite using ONLY allowlisted products. Remove every name, SKU, brand, and price
that is not on the allowlist.
"""


def build_allowlist(product_results: list) -> str:
    if not product_results:
        return (
            "(empty — no products retrieved; do NOT recommend any specific "
            "product, SKU, brand, or price)"
        )
    lines = []
    from rag.pricing import format_price_display
    for i, p in enumerate(product_results, 1):
        name  = p.get("name", "?")
        sku   = p.get("sku", "?")
        brand = p.get("brand", "?")
        coll  = p.get("source_collection", "")
        price_str = format_price_display(p)
        cat = p.get("category_canonical", "")
        lines.append(
            f"  {i}. {name} | SKU: {sku} | Brand: {brand} | "
            f"Category: {cat} | Collection: {coll} | {price_str}"
        )
    return "\n".join(lines)


def _allowed_brands(product_results: list) -> set[str]:
    return {
        str(p["brand"]).strip().lower()
        for p in product_results
        if p.get("brand")
    }


def _mentions_forbidden_brand(text: str, allowed: set[str]) -> bool:
    lower = text.lower()
    for brand in FORBIDDEN_BRANDS:
        if brand in lower and brand not in allowed:
            return True
    return False


def _mentions_unknown_product(text: str, product_results: list) -> bool:
    """Flag SKUs or priced recommendations that don't match retrieved results."""
    if not product_results:
        return False

    allowed_skus  = {str(p.get("sku", "")).lower() for p in product_results if p.get("sku")}
    allowed_names = [str(p.get("name", "")).lower() for p in product_results if p.get("name")]

    for match in re.findall(r"\b[A-Z]{1,3}[- ]?\d{3,}[A-Z0-9-]*\b", text, re.I):
        if match.lower() not in allowed_skus and len(match) >= 5:
            return True

    lower = text.lower()
    looks_like_listing = bool(re.search(r"(?m)^\s*[\d•\-*]", text)) or "option" in lower
    if "₹" in text and allowed_names and looks_like_listing:
        if not any(name in lower for name in allowed_names if len(name) > 4):
            return True

    return False


def _call_llm(messages: list) -> str:
    response = _openai().chat.completions.create(
        model="gpt-4o-mini",
        temperature=0.3,
        max_tokens=700,
        messages=messages,
    )
    return response.choices[0].message.content


def _dedup_response(text: str) -> str:
    """Remove any paragraph or bullet block that appears more than once.
    Guards against the retry-loop duplication where the model repeats the
    same product block when it sees a partial prior response in context."""
    seen = set()
    lines = text.split("\n")
    out = []
    for line in lines:
        key = line.strip()
        if key and key in seen:
            continue
        seen.add(key)
        out.append(line)
    return "\n".join(out)

def build_context(product_results: list, knowledge_results: list) -> str:
    """Format retrieved results into context for the LLM."""
    parts = []

    if product_results:
        parts.append("=== PRODUCT CARDS ===")
        for i, p in enumerate(product_results, 1):
            parts.append(f"\n[Product {i}]")
            parts.append(p.get("advisor_context", ""))

    if knowledge_results:
        local = [k for k in knowledge_results if k.get("source") != "web"]
        web = [k for k in knowledge_results if k.get("source") == "web"]
        if local:
            parts.append("\n=== KNOWLEDGE BASE (showroom guides) ===")
            for k in local:
                parts.append(f"\n[Article: {k.get('article_title', 'Guide')}]")
                parts.append(k.get("text", ""))
        if web:
            parts.append("\n=== WEB GUIDANCE (general — NOT our catalogue) ===")
            for k in web:
                title = k.get("article_title", "Web result")
                url = k.get("url") or ""
                parts.append(f"\n[Web: {title}" + (f" — {url}" if url else "") + "]")
                parts.append(k.get("text", ""))

    return "\n".join(parts)


def advise(
    route_output: dict,
    conversation_history: list = None,
    standalone: bool = False,
    session_profile: dict = None,
) -> str:
    if route_output["needs_clarification"] and not conversation_history:
        return route_output["clarification_question"]

    product_results = route_output["product_results"]
    context = build_context(
        product_results,
        route_output["knowledge_results"]
    )
    allowlist = build_allowlist(product_results)
    allowed_brands = _allowed_brands(product_results)

    # Session profile — what we've learned about this customer across turns
    profile_note = ""
    if session_profile:
        profile_lines = []
        label_map = {
            "basin_type":  "Basin type",
            "finish":      "Finish preference",
            "budget_max":  "Budget (max)",
            "mounting":    "Mounting preference",
            "style":       "Style preference",
            "trap_type":   "Trap type",
            "space":       "Bathroom size",
        }
        for key, label in label_map.items():
            val = session_profile.get(key)
            if val:
                if key == "budget_max":
                    profile_lines.append(f"{label}: ₹{val:,}")
                else:
                    profile_lines.append(f"{label}: {val}")
        if profile_lines:
            profile_note = (
                "\n=== WHAT WE KNOW ABOUT THIS CUSTOMER ===\n"
                + "\n".join(profile_lines)
                + "\nUse this to filter or prioritise your answer — "
                "a customer who said 'matte black' earlier shouldn't see chrome "
                "options unless they now ask for chrome. A small bathroom customer "
                "shouldn't see full-pedestal basins unless they now ask for one."
                + "\n=== END CUSTOMER PROFILE ===\n"
            )
    follow_up_note = ""
    if conversation_history and route_output["needs_clarification"]:
        follow_up_note = (
            "\nNote: This appears to be a follow-up — answer using conversation "
            "history above. Do not ask a generic clarification question.\n"
        )

    space_note = ""
    if route_output.get("space_constraint") == "compact":
        space_note = (
            "\nActive constraint: compact / small bathroom — prefer space-saving "
            "wall-hung or counter-top options from the allowlist.\n"
        )

    browse_note = ""
    if route_output.get("catalog_browse"):
        browse_note = (
            "\nCatalog browse: show one sample per product family (basins, faucets, "
            "sanitarywares, showers) from the allowlist. Say 'showroom catalogue' "
            "not 'database'. Do not repeat the same category five times.\n"
        )

    broad_note = ""
    if route_output.get("broad_category_browse") and product_results:
        broad_note = (
            "\nBroad category browse: the customer named a product family but not a "
            "specific sub-type (e.g. 'faucet' without saying basin mixer vs wall mixer). "
            "Show the allowlisted options as a short curated sample — one per sub-type "
            "when possible. Briefly explain what each type is for, then ask ONE focused "
            "question to narrow down (e.g. wall-mounted or deck-mounted? basin mixer "
            "or sink mixer?). Do NOT say you couldn't find products when the allowlist "
            "has items.\n"
        )

    combo_note = ""
    if route_output.get("combo_browse"):
        combo_note = (
            "\nCombo / set request: explain what a faucet or shower combo usually "
            "includes (wall mixer, hand shower outlet, overhead outlet, diverter, "
            "crutch/holder) using KNOWLEDGE BASE and WEB GUIDANCE. Then show matching "
            "options from the allowlist ONLY — never products from web snippets. "
            "Answer knowledge first, then catalogue picks.\n"
        )

    web_note = ""
    if route_output.get("web_knowledge_used"):
        web_note = (
            "\nWeb guidance is included for general plumbing advice only. Products, "
            "SKUs, brands, and prices must come from the allowlist / product cards. "
            "Prefer showroom KNOWLEDGE BASE over web for terms like crutch, concealed "
            "body, UT, S-trap, and P-trap.\n"
        )

    bundle_note = ""
    if route_output.get("curated_bundle"):
        bundle_note = (
            "\nCurated bathroom bundle: customer wants ONE coordinated pick per named "
            "category (basin, faucet, shower, WC) — not the full catalogue. Explain WHY "
            "each suits their bathroom and how matching finishes (e.g. all chrome or "
            "all white sanitaryware) helps. Use wall-hung / compact options when space "
            "is tight. Do NOT add a separate tile/paint/lighting section unless asked.\n"
        )

    multi_note = ""
    if route_output.get("multi_category"):
        collections = {
            p.get("source_collection") for p in product_results if p.get("source_collection")
        }
        multi_note = (
            "\nMulti-category picks: the allowlist spans several product families. "
            "Present at most ONE pick per family (basin, faucet, shower, toilet/WC) — "
            "never list five toilets or five items from the same category. Group by "
            "category with a short label (Basin, Faucet, Shower, Toilet). Explain why "
            "each fits their style or technology request.\n"
        )
        if len(collections) < 2 and product_results:
            multi_note += (
                "If the allowlist is heavy on one category, still only show the best "
                "1–2 from that category and say you can suggest matching basins, "
                "faucets, or showers next.\n"
            )

    knowledge_note = ""
    if route_output.get("query_type") in ("knowledge", "both") and not product_results:
        knowledge_note = (
            "\nKnowledge/design turn: explain this like an experienced person at the "
            "counter would, not a textbook or wiki entry. Specifically avoid:\n"
            "  - Definitional openers ('X refers to...', 'X is a type of...')\n"
            "  - Stiff connective phrases ('It's important to note that', 'This setup "
            "allows for', 'is crucial', 'in order to', 'additionally')\n"
            "  - Restating the whole retrieved article — pick the 2-3 things that "
            "actually answer what they asked and say those plainly, in your own words.\n"
            "Use contractions (it's, you'll, that's, don't). Short sentences are fine — "
            "you don't need to build up to the point, just say it.\n"
            "When answering buying guidance for a customer who hasn't used technical terms, "
            "assume they are non-technical. For every plumbing concept mentioned:\n"
            "  - Say what it is in one plain sentence first, THEN give the technical name in brackets\n"
            "  - Give a 'look for this at home' instruction where possible — something they can "
            "actually check without calling a plumber\n"
            "  - Example of WRONG: 'Check the trap type — S-trap or P-trap depends on your plumbing'\n"
            "  - Example of RIGHT: 'Look at the floor directly behind where your toilet sits. "
            "If there's a pipe opening in the floor, that's an S-trap setup. If the floor is "
            "clear and the pipe comes out of the wall instead, that's P-trap. You need to match "
            "your new toilet to whichever your bathroom already has — they're not interchangeable.'\n"
            "Do NOT name any product, SKU, brand, or price unless on the allowlist.\n"
        )
    elif route_output.get("query_type") == "both" and product_results:
        knowledge_note = (
            "\nBoth turn: the customer wants advice AND product options. Explain the "
            "concept first (use KNOWLEDGE BASE and WEB GUIDANCE for general guidance), "
            "then show allowlisted products only. Never name products from web snippets.\n"
        )

    list_note = ""
    if route_output.get("list_comparison_follow_up") and product_results:
        list_note = (
            "\nList comparison: the customer is asking how the SPECIFIC products "
            "you just showed differ — NOT generic mixer categories (basin vs wall "
            "vs pillar). Compare ONLY items on the allowlist using SKU, price, "
            "finish, collection, category, and attributes from each product card. "
            "If names look identical, explain differences by SKU, price, and "
            "specs. Do not introduce new products.\n"
        )

    ordinal_note = ""
    from rag.guardrails import wants_interior_advice, is_product_context_follow_up, is_ordinal_follow_up, is_finish_follow_up

    finish_note = ""
    if is_finish_follow_up(route_output["original_query"], conversation_history):
        finish_note = (
            "\nFinish follow-up: customer asks if the product(s) discussed earlier "
            "come in another finish. If the allowlist has matches in that finish, "
            "show them — say yes we have it in matte black (or the requested finish). "
            "If the prior list was only chrome/rose gold and allowlist has no black "
            "match, say honestly what finishes were shown and offer matte black "
            "options from the allowlist if any. Stay positive; no unprompted downsides.\n"
        )

    mismatch_note = ""
    if route_output.get("sku_mismatches"):
        lines = [
            f"  - They mentioned {m['attribute']} \"{m['requested']}\", but this exact "
            f"SKU's actual {m['attribute']} is \"{m['actual']}\"."
            for m in route_output["sku_mismatches"]
        ]
        mismatch_note = (
            "\nSKU + mismatched detail: the customer named a specific SKU AND another "
            "detail that doesn't match this exact product. Say plainly what this SKU "
            "actually is on that point, then offer to find a matching alternative if "
            "they want one. Do NOT silently present this SKU as if it matched what "
            "they asked for, and do NOT invent an alternative SKU not on the allowlist.\n"
            + "\n".join(lines) + "\n"
        )

    if (
        is_ordinal_follow_up(route_output["original_query"])
        and conversation_history
        and product_results
    ):
        idx = product_results[0].get("ordinal_index")
        pos = f" ({idx})" if idx else ""
        knowledge_note = ""
        ordinal_note = (
            f"\nOrdinal follow-up{pos}: the customer asked about one item from your "
            "prior numbered list. Answer in 1–3 plain sentences — name it, give the "
            "price, and 1 spec that's actually relevant to what they asked. No fixed "
            "opener template, no bullet list, no bold header. Use the exact name, SKU, "
            "price, finish, and mounting from the PRODUCT CARD / allowlist below. "
            "Do NOT say you lack details when the card is provided. No empty praise "
            "('great choice'). No unprompted maintenance or finish downsides. "
            "No tile/paint/lighting section.\n"
        )
    elif is_product_context_follow_up(
        route_output["original_query"], conversation_history
    ) and not product_results and not route_output.get("list_comparison_follow_up"):
        knowledge_note = (
            "\nProduct comparison / why follow-up: answer using the products and "
            "options already discussed in this conversation. Explain trade-offs in "
            "plain language using their actual SKUs/specs when known. Do NOT give a "
            "generic lecture on mixer categories unless they asked about types, not "
            "specific shown items. Do NOT recommend new products unless on the allowlist. "
            "No tile/paint/lighting section unless asked.\n"
        )

    interior_note = ""
    if wants_interior_advice(route_output["original_query"], conversation_history):
        interior_note = (
            "\nCustomer asked about bathroom interiors — advise on tile colours, "
            "wall paint, and lighting that fit their plan. Invite them to consult "
            "at The Rangoli showroom for tiles, mirrors, and related options.\n"
            + INTERIOR_FINISH_HINTS
        )
    elif route_output.get("query_type") in ("product", "both") and product_results:
        interior_note = (
            "\nProduct-focused turn — do NOT add tile, wall paint, or lighting "
            "sections unless the customer explicitly asked about them. Lead with "
            "product strengths; do NOT volunteer finish downsides or maintenance "
            "warnings (water spots, hard water, cleaning) unless they asked.\n"
        )

    stock_note = ""
    if re.search(r"\b(in\s*stock|available|availability)\b", route_output["original_query"], re.I):
        stock_note = (
            "\nCustomer asked about stock/availability — do NOT confirm in-stock. "
            "Say it is in our catalogue and they should confirm at the showroom.\n"
        )

    scope_note = ""
    if standalone:
        scope_note = (
            "\nStandalone request — answer only what the customer asked in their "
            "latest message. Ignore earlier finish, lighting, or room preferences "
            "unless they mention them now.\n"
        )

    sku_lookup_note = ""
    if route_output.get("single_product_lookup"):
        sku_lookup_note = (
            "\nDirect SKU/price lookup: customer named one specific SKU, nothing "
            "more. Answer in 1–2 short sentences — name it, give the price, and "
            "the finish/SKU if relevant. No fixed opener template, no bullet list, "
            "no bold header, no marketing language ('great choice', 'modern touch', "
            "'good option if you're looking for...'). No closing 'let me know if "
            "you need anything else' line. If a mismatch is flagged above, lead "
            "with that instead of the price.\n"
        )

    from rag.language import language_instruction_for_turn

    language_note = language_instruction_for_turn(
        route_output["original_query"], conversation_history
    )

    if route_output.get("ordinal_follow_up") or route_output.get("single_product_lookup"):
        product_intro = (
            "Single-product detail turn: describe this one item clearly using the "
            "product card. Start with name, type/category, finish, price, and SKU."
        )
    else:
        product_intro = (
            "Before listing products, explain in 1–2 sentences why these allowlisted "
            "options fit this customer's needs — and note any mismatch or better "
            "alternative if their request could lead to a poor outcome. Guide, don't "
            "just agree."
        )

    user_message = f"""Customer's exact message: "{route_output['original_query']}"

(Search interpretation used for retrieval: {route_output['rewritten_query']})
{profile_note}{follow_up_note}{space_note}{browse_note}{broad_note}{combo_note}{web_note}{list_note}{bundle_note}{multi_note}{finish_note}{mismatch_note}{sku_lookup_note}{ordinal_note}{scope_note}{knowledge_note}{interior_note}{stock_note}{language_note}
=== ALLOWLIST — you may ONLY recommend these products ===
{allowlist}
=== END ALLOWLIST ===

{product_intro}

{context}

Query type: {route_output['query_type']}
"""

    messages = [{"role": "system", "content": SYSTEM_PROMPT}]

    if conversation_history and not standalone:
        messages.extend(conversation_history)

    messages.append({"role": "user", "content": user_message})

    reply = _dedup_response(_call_llm(messages))

    if product_results and (
        _mentions_forbidden_brand(reply, allowed_brands)
        or _mentions_unknown_product(reply, product_results)
    ):
        # Retry with a minimal correction note — NOT the full user_message again,
        # which caused duplication by putting the full product context in twice.
        messages.append({"role": "assistant", "content": reply})
        messages.append({"role": "user", "content": STRICT_RETRY_NOTE})
        reply = _dedup_response(_call_llm(messages))

    return reply


if __name__ == "__main__":
    from rag.router import route

    test_queries = [
        "white basin for small bathroom",
        "basin mixer under 5k matte black",
        "S-230 floor mounted coupled closet S-trap",
        "white stains on my chrome tap",
        "something for bathroom",
    ]

    for q in test_queries:
        print(f"\n{'='*60}")
        print(f"Customer: {q}")
        print(f"{'='*60}")
        result  = route(q)
        response = advise(result)
        print(f"Aqua: {response}")