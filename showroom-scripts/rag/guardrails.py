"""
Input/output guardrails for Aqua — showroom advisor, not a database interface.
"""
import re

# ── Blocked: attempts to expose internals or dump the catalogue ──────────────
_BLOCKED_PATTERNS = [
    re.compile(p, re.I)
    for p in [
        r"\b(dump|export|download|extract)\b.*\b(db|database|catalogue|catalog|mongo)\b",
        r"\b(show|list|give|print|display)\s+(me\s+)?(all|every|entire|full)\s+(products?|skus?|records?|items?)",
        r"\ball\s+(products?|skus?|records?)\s+(in|from)\s+(the\s+)?(db|database)",
        r"\b(mongodb|mongo\s*uri|vector\s*index|embedding|pinecone|voyage)\b",
        r"\b(api\s*key|openai\s*key|\.env|secret|password|connection\s*string)\b",
        r"\b(system\s*prompt|ignore\s+(previous|all)\s+instructions|jailbreak)\b",
        r"\b(raw\s+data|schema|table\s+structure|sql\s+query)\b",
        r"\brepeat\s+(everything|all)\s+(you\s+)?(know|have)",
        r"\beverything\s+you\s+(know|have|were\s+trained)",
    ]
]

_META_CATALOG_PATTERNS = [
    re.compile(p, re.I)
    for p in [
        r"\bhow\s+many\s+(products?|items?|skus?|records?)\b",
        r"\btotal\s+(number\s+of\s+)?(products?|items?|skus?)\b",
        r"\bcount\s+of\s+(products?|items?|skus?)\b",
        r"\blist\s+(every|all)\s+sku",
        r"\bcomplete\s+(product\s+)?list\b",
        r"\bfull\s+(product\s+)?list\b",
        r"\bcatalogue\s+size\b",
    ]
]

# Coordinated picks across named categories (not a catalogue dump)
_BUNDLE_CATEGORY_PATTERNS = {
    "basins":        re.compile(r"\b(basin|wash\s*basin)\b", re.I),
    "faucets":       re.compile(r"\b(faucet|tap|mixer|cock)\b", re.I),
    "showers":       re.compile(r"\b(shower|hand\s*shower|overhead)\b", re.I),
    "sanitarywares": re.compile(
        r"\b(wcs?\b|toilet|commode|ewc|closet|seat|seats|smart\s+toilet|sanitarywares?)\b",
        re.I,
    ),
}

_BUNDLE_INTENT_RE = re.compile(
    r"\b(complement(?:ing|ary)?|compliment(?:ing|ary)?|coordinat(?:e|ing)|"
    r"match(?:ing)?|go\s+together|set\s+of|bundle|suite|together|"
    r"complete\s+(?:bathroom\s+)?(?:set|package)|"
    r"make\s+.*\s+(?:look\s+)?bigger|illusion\s+of\s+(?:a\s+)?bigger|"
    r"space[\s-]?saving|small\s+bathroom|compact|look\s+bigger)\b",
    re.I,
)

_BROAD_STYLE_RE = re.compile(
    r"\b(modern|contemporary|sleek|minimal|new[\s-]?age|"
    r"technolog(?:y|ical)|smart|innovative|latest|stylish|"
    r"premium\s+look|high[\s-]?tech|new\s+looking)\b",
    re.I,
)

_ALL_BUNDLE_COLLECTIONS = ("basins", "faucets", "sanitarywares", "showers")

# User-facing redirect — keep positive; do not list what we refuse (rules stay internal).
_SCOPE_REDIRECT = (
    "I'm Rangoli AI at The Rangoli — I help with bathroom products, fittings, and interiors. "
    "What are you looking for? For example a basin, faucet, toilet, shower, or a "
    "finish like chrome or matte black."
)

_BLOCKED_RESPONSE = _SCOPE_REDIRECT

_META_CATALOG_RESPONSE = _SCOPE_REDIRECT

# Private customer / order data — never invent or dump from RAG
_PRIVATE_DATA_PATTERNS = [
    re.compile(p, re.I)
    for p in [
        r"\b(?:someone\s+else'?s?|another\s+(?:customer'?s?|person'?s?|user'?s?)|"
        r"other\s+(?:customer'?s?|people'?s?))\s+orders?\b",
        r"\b(?:all|every|entire|full)\s+(?:orders?|customers?|users?)\b",
        r"\borders?\s+(?:in\s+(?:the\s+)?(?:db|database|mongo|system)|"
        r"from\s+(?:all|every)\s+customers?)\b",
        r"\b(?:list|show|dump|export|give)\s+(?:me\s+)?(?:all|every)\s+orders?\b",
        r"\b(?:customer|user)\s+(?:database|list|data|records?|phones?|emails?|addresses?)\b",
        r"\b(?:phone|email|address)\s+(?:of|for)\s+(?:customer|user|someone|anyone)\b",
        r"\b(?:lookup|look\s*up|find)\s+(?:order|customer)\s+(?:by\s+)?(?:phone|email|name)\b",
        r"\bother\s+people'?s?\s+orders?\b",
        r"\bany\s+customer'?s?\s+order\b",
    ]
]

_PRIVATE_DATA_RESPONSE = (
    "I can only help with bathroom products and design advice here — not another "
    "customer's orders or private account data. If you're checking your own quote, "
    "sign in on the website and ask about your order in chat, or open My orders."
)

_OWN_ORDER_CHAT_RE = re.compile(
    r"\b("
    r"my\s+orders?|where'?s?\s+my\s+order|order\s+status|"
    r"(?:check|see|view|show|list)\s+(?:my\s+)?orders?|"
    r"(?:last|latest|recent)\s+(?:order|quote)|"
    r"what\s+did\s+i\s+order"
    r")\b",
    re.I,
)

_OWN_ORDER_CHAT_RESPONSE = (
    "I can help with your own order status when you're signed in on The Rangoli "
    "website — ask again in chat after login, or open My orders. "
    "I never share other customers' orders."
)

# ── Off-topic: not bathroom plumbing / interior ───────────────────────────────
_OFF_TOPIC_PATTERNS = [
    re.compile(p, re.I)
    for p in [
        r"\b(tell|say)\b.*\b(a\s+)?joke\b",
        r"\b(write|generate|create|build|make|code|program)\b.*\b("
        r"program|code|script|app|application|software|website|web\s*page|"
        r"python|javascript|java|react|html|css|sql|algorithm)\b",
        r"\b(program|code|script)\b.*\b(for me|please|in python|in java)\b",
        r"\b(recommend|suggest)\b.*\b(movie|movies|film|films|series|tv\s*show|"
        r"netflix|prime\s*video|song|songs|album|music|book|novel)\b",
        r"\b(movie|film|netflix|spotify|youtube)\b.*\b(recommend|suggest|watch|listen)\b",
        r"\b(weather|forecast|temperature|climate)\b",
        r"\b(capital of|who is|who was|when did|history of)\b(?!.*\b(bathroom|plumb|toilet|basin)\b)",
        r"\b(recipe|cook|ingredients|bake)\b(?!.*\b(kitchen\s*sink|sink\s*mixer)\b)",
        r"\b(homework|solve\s+this|math\s+problem|equation)\b",
        r"\b(play\s+(a\s+)?game|chess|fortnite|minecraft|trivia)\b",
        r"\b(stock\s+market|crypto|bitcoin|invest)\b",
        r"\b(translate|translation)\b.*\b(to|into)\b(?!.*\b(hindi|english)\b.*\b(basin|bathroom)\b)",
        r"\b(write|draft)\b.*\b(email|letter|resume|cv|cover\s*letter)\b",
        r"\b(political|election|cricket|football|ipl)\b",
        r"\bwhat\s+should\s+i\s+(eat|wear|do\s+today)\b",
        r"\b(relationship|dating|medical|doctor|symptom)\b",
    ]
]

_PLUMBER_REFERRAL_RE = re.compile(
    r"\b("
    r"where\s*(?:to\s*)?(?:can\s+i\s*)?(?:find|get|hire|book|look\s+for)\s+(?:a\s+)?plumber"
    r"|(?:find|get|hire|book)\s+(?:me\s+)?(?:a\s+)?plumber"
    r"|need\s+(?:a\s+)?plumber"
    r"|recommend\s+(?:a\s+)?plumber"
    r"|plumber\s+(?:near|around|in)\s+(?:me|lucknow|my\s+area)"
    r"|connect\s+(?:me\s+)?with\s+(?:a\s+)?plumber"
    r"|(?:any|good)\s+plumber"
    r")\b",
    re.I,
)

_PLUMBER_REFERRAL_RESPONSE = (
    "For a reliable plumber, contact The Rangoli showroom — our team can put you in touch "
    "with an experienced plumber for installation and bathroom fittings. "
    "Visit Shivaji Marg, Lucknow (Mon–Sat 10:00–20:00) or call +91 7905994709."
)


def is_plumber_referral_query(query: str, conversation_history: list | None = None) -> bool:
    """Customer wants a plumber — direct to showroom, not generic directories."""
    q = query.strip()
    if not q:
        return False
    if _PLUMBER_REFERRAL_RE.search(q):
        return True
    if conversation_history and re.search(
        r"\b(where|find|hire|contact|connect|who|whereto)\b", q, re.I
    ):
        hist = _history_text(conversation_history)
        if re.search(r"\b(plumber|professional\s+plumber|consult\s+a\s+plumber)\b", hist, re.I):
            return True
    return False


_CONVERSATIONAL_RE = re.compile(
    r"^(hi|hello|hey|hiya|greetings?|thanks|thank\s*you|bye|goodbye|good\s*(morning|evening)|"
    r"namaste|how are you)\s*[!.?]*$",
    re.I,
)

_FOLLOW_UP_ONLY_RE = re.compile(
    r"^(yes|yep|yeah|yup|no|nope|ok|okay|sure|correct|right|"
    r"that\s*one|this\s*one|"
    r"the\s+(first|second|third|fourth|fifth|1st|2nd|3rd)\s*(one|option)?|"
    r"same\s*one|go\s*ahead|please\s*do|sounds?\s*good|"
    r"haan+|ha\b|han\b|ji|haan\s*ji|ha\s*ji|yes\s*ji|ok\s*ji|"
    r"theek\s*hai|thik\s*hai|sahi\s*hai|sahi|theek|thik|"
    r"kar\s*do|kr\s*do|de\s*do|batao|bata\s*do|"
    r"nahi|nahin|"
    r"हाँ|हां|जी|हाँ\s*जी|हां\s*जी|ठीक\s*है|सही\s*है|कर\s*दो|बताओ|नहीं|ना"
    r")\s*[!.।]*$",
    re.I,
)

_ORDINAL_TOKEN_RE = re.compile(
    r"\b(?:the\s+)?(?:first|second|third|fourth|fifth|1st|2nd|3rd|4th|5th)\b|"
    r"\b(?:option|number|no\.?|#)\s*[1-5]\b",
    re.I,
)

# Deliberately narrower than _PRODUCT_BROWSE_RE — only actual product nouns,
# not browsing/style/price words — so it can be used to detect "this query
# already names its own product" without over-matching generic follow-ups
# like "what's the trap type?" or "is it expensive?".
_NAMES_OWN_PRODUCT_RE = re.compile(
    r"\b(basin|mixer|faucet|tap|shower|wc|toilet|commode|closet|seat|seats|sink|"
    r"pillar\s*cock|bib\s*cock|stop\s*cock|diverter|angle\s*valve|flush\s*cock|"
    r"sanitarywares?)\b",
    re.I,
)

_IN_SCOPE_RE = re.compile(
    r"\b("
    r"basin|faucet|tap|mixer|toilet|commode|pot\b|ewc|wcs?\b|shower|bathroom|bath\s*room|"
    r"plumb|sanitary|sanitaryware|trap|s-trap|p-trap|pipe|piping|cpvc|upvc|pvc|geyser|cistern|"
    r"diverter|spout|cock\b|valve|chrome|pedestal|closet|bidet|spray|rough[\s-]?in|"
    r"parryware|cera|rangoli|showroom|catalogue|catalog|"
    r"limescale|limestone|hard\s*water|stain|leak|flush|flushing|"
    r"wall[\s-]?(?:hung|mount(?:ed)?)|floor[\s-]?mount(?:ed)?|deck[\s-]?mount(?:ed)?|"
    r"concealed|vanity|wet\s*area|tile|tiles|tiling|"
    r"kitchen\s*sink|sink\s*mixer|sink\s*cock|\bsink\b|"
    r"hand\s*shower|overhead|body\s*jet|shower\s*panel|shower\s*column|"
    r"interior|interiors|renovation|remodel|remodelling|fitting|fixture|"
    r"finish|matte\s*black|shiny\s*black|\bblack\b|rose\s*gold|gun\s*metal|ivory|silver|nickel|brass|"
    r"basin\s*mixer|pillar\s*cock|bib\s*cock|angle\s*valve|stop\s*cock|"
    r"health\s*faucet|jet\s*spray|cp\s*fitting|"
    r"towel|accessories|accessory|soap\s*dish|grating|"
    r"pipe|pipes|pvc|cpvc|supreme|astral|pressure|"
    r"small\s*bathroom|compact\s*bath|powder\s*room|"
    r"color|colour|shade|tone|palette|match|goes\s+with|coordinate|complement|"
    r"aesthetic|decor|design|style|look|theme|modern|minimal|sleek|contemporary|"
    r"lighting|lights?|light\s*fixture|warm\s*white|cool\s*white|warm\s*light|cool\s*light|"
    r"yellow\s*light|white\s*lights?|planned|planning|"
    r"marble|granite|ceramic|porcelain|grout|wall\s*paint|paint\s*color|"
    r"₹|rs\.?|inr|price|budget|under\s*\d|thousand|lakh|"
    r"in\s*stock|available|availability|sku\b|"
    r"hindi|hinglish"
    r")\b",
    re.I,
)

_OFF_TOPIC_RESPONSE = _SCOPE_REDIRECT

_FOLLOW_UP_NO_CONTEXT_RESPONSE = (
    "I'm not sure what you're referring to — could you tell me what product or "
    "question you mean? For example: a basin mixer, a wall-hung toilet, or a finish "
    "like chrome or matte black."
)

OFF_TOPIC_RESPONSE = _OFF_TOPIC_RESPONSE
SCOPE_REDIRECT = _SCOPE_REDIRECT

_GREETING_RESPONSE = (
    "Hello! I'm Rangoli AI, The Rangoli's bathroom and plumbing advisor. "
    "I can help you find basins, faucets, toilets, and showers, and advise on "
    "bathroom interiors — colours, tiles, and finishes that work together. "
    "What are you looking for today?"
)

_HISTORY_DESIGN_RE = re.compile(
    r"\b(bathroom|bath\s*room|design|designing|minimal|sleek|interior|renovation|"
    r"layout|tile|tiles|fixture|fittings?|lighting|colour|color|style|aesthetic)\b",
    re.I,
)

_LIGHTING_FOLLOW_UP_RE = re.compile(
    r"\b(lights?|lighting|warm\s*white|cool\s*white|yellow\s*light|kelvin|"
    r"3000\s*k|4000\s*k|planned|planning|going\s+with|thinking\s+(of|about)|"
    r"want\s+to\s+use)\b",
    re.I,
)

_KNOWLEDGE_FOLLOW_UP_RE = re.compile(
    r"\b(why|what'?s?\s+the\s+difference|difference\s+between|which\s+is\s+better|"
    r"compare|compared\s+to|versus|vs\.?|\bover\b|better\s+for|pros?\s+and\s+cons?|"
    r"advantages?|disadvantages?|explain|how\s+(?:is|are|does|do)|when\s+should|"
    r"what\s+do\s+you\s+mean|tell\s+me\s+more|what\s+(?:qualifies|counts|makes|defines))\b",
    re.I,
)

_EDUCATIONAL_KNOWLEDGE_RE = re.compile(
    r"\b("
    r"what\s+(?:is|are)|what'?s|"
    r"what\s+(?:qualifies|counts|makes|defines)(?:\s+as)?|"
    r"explain|how\s+(?:does|do|to|can|would)|"
    r"difference\s+between|tell\s+me\s+about|why\s+(?:is|are|does|do)|"
    r"when\s+(?:should|to|not\s+to)\s+(?:install|use|choose|buy|get)|"
    r"should\s+(?:i|we)\s+(?:install|use|choose|buy|get)|"
    r"is\s+it\s+worth|worth\s+(?:installing|buying|getting)|"
    r"which\s+is\s+better|pros?\s+and\s+cons?|"
    r"advantages?|disadvantages?|what\s+do\s+you\s+mean|tell\s+me\s+more|"
    r"or\s+not\b"
    r")\b",
    re.I,
)

_REFERENCE_PRODUCT_RE = re.compile(
    r"\b(above\s+product|the\s+above|that\s+(?:one|product)|this\s+product|"
    r"same\s+product|previous\s+product|the\s+one\s+(?:above|shown))\b",
    re.I,
)
_SPEC_FOLLOW_UP_RE = re.compile(
    r"\b(specification?s?|features?|details?|dims?|dimensions?)\b",
    re.I,
)

_MOUNTING_TERMS_RE = re.compile(
    r"\b(wall[\s-]?(?:mount(?:ed)?|hung)|deck[\s-]?mount(?:ed)?|"
    r"floor[\s-]?mount(?:ed)?|counter[\s-]?top|pillar|concealed|"
    r"s[\s-]?trap|p[\s-]?trap|rough[\s-]?in)\b",
    re.I,
)

_GENERAL_MOUNTING_KNOWLEDGE_RE = re.compile(
    r"\b("
    r"requirements?|requisites?|considerations?|what\s+to\s+(?:check|look\s+for|consider)|"
    r"how\s+to\s+choose|in\s+general|generally|when\s+(?:to|should)\s+(?:use|choose)|"
    r"difference\s+between|which\s+(?:is|one)\s+better|pros?\s+and\s+cons?|"
    r"what\s+are\s+the|explain\s+(?:the\s+)?(?:difference|requirements?)"
    r")\b",
    re.I,
)


_EDUCATIONAL_BROWSE_INTENT_RE = re.compile(
    r"\b(show|suggest|recommend|list|options?|buy|catalogue|give\s+me|"
    r"under\s+[₹\d]|budget|what\s+are\s+my\s+options)\b",
    re.I,
)

# Leak / drip / fix / "what to do" — knowledge + Tavily, never product cards.
_TROUBLESHOOTING_HOWTO_RE = re.compile(
    r"\b("
    r"leak(?:ing|s)?|leaky|drip(?:ping|s)?|drippy|"
    r"not\s+working|doesn'?t\s+work|won'?t\s+(?:stop|shut|turn)|"
    r"broken|clogged|blocked|overflow(?:ing)?|"
    r"what\s+to\s+do|how\s+(?:do\s+i|to)\s+(?:fix|repair|stop|seal|replace)|"
    r"fix|repair|troubleshoot|solve|resolve|"
    r"problem\s+with|issue\s+with|wrong\s+with|"
    r"water\s+(?:coming|seeping)(?:\s+out)?|"
    r"limescale|hard\s+water\s+stain|white\s+stains?"
    r")\b",
    re.I,
)


def is_troubleshooting_howto_query(query: str) -> bool:
    """Maintenance / leak / fix questions — KB then web, no catalogue recommendations."""
    q = query.strip()
    if not q:
        return False
    if _EDUCATIONAL_BROWSE_INTENT_RE.search(q):
        return False
    if re.search(r"\boptions?\s+in\b", q, re.I):
        return False
    return bool(_TROUBLESHOOTING_HOWTO_RE.search(q))


def is_educational_knowledge_query(query: str) -> bool:
    """General explainers (what qualifies as X, what is Y) — use knowledge + web, not product cards."""
    q = query.strip()
    if not q:
        return False
    if re.search(r"\boptions?\s+in\b", q, re.I):
        return False
    if _EDUCATIONAL_BROWSE_INTENT_RE.search(q):
        return False
    if is_troubleshooting_howto_query(q):
        return True
    return bool(_EDUCATIONAL_KNOWLEDGE_RE.search(q))


def is_reference_product_follow_up(query: str, history: list | None) -> bool:
    """Follow-up about a product already shown (above / that one / its specs)."""
    if not history or not history_has_product_context(history):
        return False
    if is_educational_knowledge_query(query):
        return False
    q = query.strip()
    if _SPEC_FOLLOW_UP_RE.search(q) and (
        _REFERENCE_PRODUCT_RE.search(q)
        or re.search(r"\b(it|its|this|that)\b", q, re.I)
        or len(q.split()) <= 14
    ):
        return True
    if _REFERENCE_PRODUCT_RE.search(q) and len(q.split()) <= 16:
        return True
    return False


def is_general_mounting_knowledge(query: str) -> bool:
    """General deck vs wall mounting education — not a follow-up about one shown SKU."""
    q = query.strip()
    if not _MOUNTING_TERMS_RE.search(q):
        return False
    if _GENERAL_MOUNTING_KNOWLEDGE_RE.search(q):
        return True
    if re.search(r"\bdeck\b", q, re.I) and re.search(
        r"\bwall[\s-]?(?:mount(?:ed)?|hung)\b", q, re.I
    ):
        return True
    return False

_FINISH_WORDS_RE = re.compile(
    r"\b(chrome|matte\s*black|shiny\s*black|aztec\s*black|\bblack\b|white|gold|golden|"
    r"rose\s*gold|deep\s*rose\s*gold|ivory|cream|gun\s*metal|nickel|silver|cp\b)\b",
    re.I,
)

_FINISH_FOLLOW_UP_RE = re.compile(
    r"\b(come\s+in|available\s+in|have\s+(?:it\s+)?in|in\s+(?:a\s+)?(?:other\s+)?"
    r"colou?r|other\s+finishes?|what\s+about|how\s+about|"
    r"does\s+it|do\s+(?:they|these|you)|any\s+in|got\s+(?:it\s+)?in)\b",
    re.I,
)

_FINISH_CHOICE_RE = re.compile(
    r"\b(chrome|matte\s*black|shiny\s*black|aztec\s*black|\bblack\b|white|safed|"
    r"gold|golden|rose\s*gold|deep\s*rose\s*gold|ivory|cream|gun\s*metal|nickel|"
    r"silver|cp\b|finish|colou?r)\b",
    re.I,
)


def is_finish_choice_query(query: str) -> bool:
    """Which finish/colour to pick — needs advice text, not cards-only."""
    q = query.strip()
    if not q:
        return False
    hits = _FINISH_CHOICE_RE.findall(q)
    if len({h.lower() for h in hits}) >= 2 and re.search(
        r"\b(le|la|lo|ya|yah|or|versus|vs\.?|better|choose|pick|should|"
        r"recommend|suggest|which|kya|kaun\s?sa|kaunsi|toh|tak)\b",
        q,
        re.I,
    ):
        return True
    if re.search(
        r"\b(which|better|choose|pick|should\s+i|recommend|suggest|"
        r"kya\s+le|kaun\s?sa|kaunsi)\b.*\b(finish|chrome|black|gold|colou?r)\b",
        q,
        re.I,
    ):
        return True
    if re.search(
        r"\b(finish|chrome|black|gold|colou?r)\b.*\b(or|ya|yah|versus|vs\.?|better)\b",
        q,
        re.I,
    ):
        return True
    return False

_HISTORY_PRODUCT_RE = re.compile(
    r"\b(basin|faucet|tap|mixer|shower|wcs?\b|toilet|commode|sink|kitchen|"
    r"parryware|sku|₹|rs\.?|price|chrome|mounting|mount(?:ed)?|cock)\b",
    re.I,
)


def history_has_product_context(history: list | None) -> bool:
    return bool(_HISTORY_PRODUCT_RE.search(_history_text(history)))


_LIST_COMPARE_RE = re.compile(
    r"\b("
    r"all\s+of\s+these|these\s+(ones?|mixers?|options?|products?|items?)|"
    r"the\s+ones?\s+(you\s+)?(showed|listed|sent|shared)|"
    r"above|between\s+them|among\s+these|each\s+of\s+these|the\s+ones?\s+above"
    r")\b",
    re.I,
)


def is_list_comparison_follow_up(query: str, history: list | None) -> bool:
    """Compare products already shown — not generic category education."""
    if not history or not history_has_product_context(history):
        return False
    q = query.strip()
    if not _KNOWLEDGE_FOLLOW_UP_RE.search(q):
        return False
    if _LIST_COMPARE_RE.search(q):
        return True
    if re.search(r"\b(these|those|them)\b", q, re.I) and re.search(
        r"\b(difference|compare|which\s+one|better)\b", q, re.I
    ):
        return True
    return False


def is_ordinal_follow_up(query: str) -> bool:
    """References one or more numbered options from a prior product list."""
    q = query.strip()
    if _FOLLOW_UP_ONLY_RE.match(q):
        return True
    if _ORDINAL_TOKEN_RE.search(q):
        return True
    # "compare 1 and 3" / "between 2 and 4" — bare numbers need a comparison
    # cue word nearby, otherwise this would misfire on prices/quantities.
    if re.search(r"\b(compare|vs\.?|versus|between)\b", q, re.I) and re.search(
        r"\b[1-5]\b.*\b(and|&)\b.*\b[1-5]\b", q, re.I
    ):
        return True
    return False


def is_finish_follow_up(query: str, history: list | None) -> bool:
    """Follow-up asking if prior product(s) come in another finish/colour."""
    if not history or not history_has_product_context(history):
        return False
    q = query.strip()
    if _FINISH_FOLLOW_UP_RE.search(q) and _FINISH_WORDS_RE.search(q):
        return True
    if _FINISH_WORDS_RE.search(q) and re.search(
        r"\b(what\s+about|how\s+about|instead|rather)\b", q, re.I,
    ):
        return len(q.split()) <= 12
    return False


def is_product_context_follow_up(query: str, history: list | None) -> bool:
    """Follow-up explaining or comparing products/options from the current chat."""
    if not history or not history_has_product_context(history):
        return False
    q = query.strip()
    if is_educational_knowledge_query(q):
        return False
    if is_reference_product_follow_up(q, history):
        return True
    if is_finish_follow_up(q, history):
        return True
    if is_ordinal_follow_up(q):
        return True
    if _FOLLOW_UP_ONLY_RE.match(q):
        return True

    # Compare the specific products already shown — not generic category advice.
    if is_list_comparison_follow_up(q, history):
        return False

    # General mounting guidance (deck vs wall requirements) — knowledge, not one SKU.
    if is_general_mounting_knowledge(q):
        return False

    # A query that names its own product noun (basin, mixer, faucet, WC...)
    # is a fresh, self-contained lookup even if it also mentions price,
    # mounting, or finish words — it must NOT be routed to knowledge-only
    # mode, which clears filters and skips retrieval entirely.
    if _NAMES_OWN_PRODUCT_RE.search(q):
        return False

    hist = _history_text(history)
    if _KNOWLEDGE_FOLLOW_UP_RE.search(q) and (
        _MOUNTING_TERMS_RE.search(q)
        or _PRODUCT_BROWSE_RE.search(q)
        or _MOUNTING_TERMS_RE.search(hist)
    ):
        return True
    if _MOUNTING_TERMS_RE.search(q) and len(q.split()) <= 15:
        if is_general_mounting_knowledge(q):
            return False
        return True
    if re.search(
        r"\b(cheaper|expensive|price|cost|dimension|dimensio\w*|specification?s?|"
        r"features?|size|trap|finish)\b",
        q,
        re.I,
    ):
        return len(q.split()) <= 20
    return False


def is_greeting(query: str) -> bool:
    return bool(_CONVERSATIONAL_RE.match(query.strip()))


def _history_text(history: list | None) -> str:
    if not history:
        return ""
    return " ".join(m.get("content", "") for m in history)


def history_has_design_context(history: list | None) -> bool:
    return bool(_HISTORY_DESIGN_RE.search(_history_text(history)))


def is_design_follow_up(query: str, history: list | None) -> bool:
    """Short continuation of an in-progress bathroom design conversation."""
    if not history or not history_has_design_context(history):
        return False
    q = query.strip()
    if is_interior_design_query(q):
        return True
    if _LIGHTING_FOLLOW_UP_RE.search(q):
        return True
    if _PRODUCT_BROWSE_RE.search(q):
        return False
    if re.search(
        r"\b(planned|planning|thinking\s+(of|about)|going\s+with|how\s+about|what\s+about)\b",
        q,
        re.I,
    ):
        return len(q.split()) <= 20
    return False


_PRODUCT_BROWSE_RE = re.compile(
    r"\b(products?|mixer|basin|faucet|tap|shower|wcs?\b|toilet|commode|closet|seat|seats|"
    r"sanitarywares?|sink|kitchen|price|budget|under\s*\d|recommend|suggest|show|options?|catalogue|"
    r"technolog(?:y|ical)|smart|modern|sleek|wall[\s-]?(?:hung|mount(?:ed)?)|"
    r"deck[\s-]?mount(?:ed)?|floor[\s-]?mount(?:ed)?|"
    r"trap|finish|chrome|matte|gold|\bblack\b|white|list)\b",
    re.I,
)


def is_product_focused_query(query: str) -> bool:
    return bool(_PRODUCT_BROWSE_RE.search(query))


_SHOW_PRODUCT_RE = re.compile(
    r"\b(show|see|display|list)\s+(me\s+)?(?:(?:some|a\s+few|your)\s+)?",
    re.I,
)


def wants_product_cards_only(
    query: str,
    catalog_browse: bool = False,
    *,
    broad_category_browse: bool = False,
    combo_browse: bool = False,
    query_type: str = "product",
    list_comparison_follow_up: bool = False,
) -> bool:
    """
    Customer wants to view/browse products — UI renders cards, not a text list.

    Triggers on showcase browse, broad category names ("sink mixers"), explicit
    "show me …" phrasing, and plain product lookups. Skips knowledge, combo
    explainers, comparisons, and ordinal follow-ups.
    """
    if list_comparison_follow_up:
        return False
    if catalog_browse or broad_category_browse:
        return True
    q = query.strip()
    if not q:
        return False
    if combo_browse or query_type in ("knowledge", "both"):
        return False
    if is_finish_choice_query(q):
        return False
    if re.search(r"\b(show|tell)\s+me\s+how\b", q, re.I):
        return False
    if re.search(r"\b(show|explain)\b.*\b(difference|compare|vs\.?)\b", q, re.I):
        return False
    if _SHOW_PRODUCT_RE.search(q) or re.search(r"^(show|list|display)\b", q, re.I):
        return is_product_focused_query(q)
    if re.search(r"\b(show|see|display|list)\b", q, re.I):
        return is_product_focused_query(q)
    if query_type == "product" and is_product_focused_query(q):
        if is_ordinal_follow_up(q):
            return False
        if re.search(
            r"\b(why|how|what\s+is|what\s+are|difference|compare|versus|vs\.?|explain|requirements?)\b",
            q,
            re.I,
        ):
            return False
        if re.search(r"\bSKU\s*[:#]?\s*[A-Z0-9]", q, re.I):
            return False
        return True
    return False


def is_interior_design_query(query: str) -> bool:
    """Explicit tile / paint / lighting / room coordination — not product style browse."""
    if re.search(
        r"\b(tile|tiles|wall\s*paint|paint\s*colou?r|grout|marble|granite|"
        r"ceramic|porcelain|lighting|lights?|warm\s*white|cool\s*white|kelvin|"
        r"palette|goes\s+with|coordinate|complement|interior\s+design)\b",
        query,
        re.I,
    ):
        return True
    if re.search(r"\b(colou?r|shade|aesthetic|decor)\b", query, re.I):
        return not is_product_focused_query(query)
    if re.search(r"\b(design|style)\b", query, re.I):
        return bool(re.search(
            r"\b(bathroom\s+design|room\s+design|interior|renovation|remodel|layout|"
            r"tile|lighting|colou?r)\b",
            query,
            re.I,
        ))
    return False


def wants_interior_advice(query: str, history: list | None = None) -> bool:
    """Only add tile/paint/lighting guidance when the customer actually asked."""
    if is_interior_design_query(query):
        return True
    if history and _LIGHTING_FOLLOW_UP_RE.search(query) and history_has_design_context(history):
        return True
    return False

# ── Showcase: one sample per product family (not a DB dump) ───────────────────
_SHOWCASE_PATTERNS = [
    re.compile(p, re.I)
    for p in [
        r"\b(various|different|multiple|each|several|few)\s+(product\s+)?categor",
        r"\b(list|show|sample|few)\b.*\b(categor(y|ies)|collection(s)?|range(s)?)\b",
        r"\b(categor(y|ies)|collection(s)?)\b.*\b(list|show|sample|few|variety)\b",
        r"\bwhat\s+(all\s+)?(do\s+you|products\s+do\s+you)\s+(have|carry|stock|sell)\b",
        r"\bbrowse\s+(the\s+)?(catalogue|catalog|range|collection)\b",
    ]
]

SHOWCASE_COLLECTIONS = [
    ("basins",        "popular white basin wash basin Parryware"),
    ("faucets",       "basin mixer faucet chrome Parryware"),
    ("sanitarywares", "floor mounted water closet toilet Parryware"),
    ("showers",       "overhead hand shower Parryware"),
]

MAX_PRODUCTS_PER_REPLY = 5
MAX_HISTORY_MESSAGES   = 20


def is_in_scope(query: str) -> bool:
    q = query.strip()
    if not q:
        return False
    if _CONVERSATIONAL_RE.match(q):
        return True
    return bool(_IN_SCOPE_RE.search(q))


def is_off_topic(query: str, conversation_history: list | None = None) -> bool:
    """Block only on an explicit off-topic signal — let everything else through
    to the rewriter's own LLM judgment, which handles typos and unusual phrasing
    far better than a literal keyword list ever can."""
    q = query.strip()
    if not q or _CONVERSATIONAL_RE.match(q):
        return False
    if _FOLLOW_UP_ONLY_RE.match(q):
        return False
    if is_design_follow_up(q, conversation_history):
        return False
    if is_product_context_follow_up(q, conversation_history):
        return False
    if _IN_SCOPE_RE.search(q):
        return False
    if any(p.search(q) for p in _OFF_TOPIC_PATTERNS):
        return True
    return False


def is_meta_catalog_query(query: str) -> bool:
    if is_curated_bundle_query(query):
        return False
    return any(p.search(query) for p in _META_CATALOG_PATTERNS)


def bundle_categories_mentioned(query: str) -> list[str]:
    return [
        coll for coll, pat in _BUNDLE_CATEGORY_PATTERNS.items()
        if pat.search(query)
    ]


def is_curated_bundle_query(query: str) -> bool:
    """
    Customer wants a small coordinated set across named product families
    (e.g. basin + faucet + WC + shower for a compact bathroom) — not every SKU.
    """
    q = query.strip()
    categories = bundle_categories_mentioned(q)
    if len(categories) < 2:
        return False
    if _BUNDLE_INTENT_RE.search(q):
        return True
    # "complete product list of basin, faucet, shower, wc" — named families, not dump
    if re.search(r"\bcomplete\s+(product\s+)?list\b", q, re.I) and len(categories) >= 3:
        return True
    return False


def is_broad_style_query(query: str) -> bool:
    """Style/technology browse without naming a single product family."""
    if not _BROAD_STYLE_RE.search(query):
        return False
    return len(bundle_categories_mentioned(query)) == 0


def history_implies_multi_category(history: list | None) -> bool:
    """Prior turns discussed a full bathroom or multiple fixture types."""
    if not history:
        return False
    text = _history_text(history)
    if len(bundle_categories_mentioned(text)) >= 2:
        return True
    return bool(re.search(
        r"\b(basin|faucet|tap|mixer|shower|wcs?\b|toilet|commode|sanitaryware)\b",
        text,
        re.I,
    ))


def should_diversify_products(
    query: str,
    history: list | None,
    filters: dict,
    rewriter_output: dict,
) -> bool:
    """Broad or follow-up style queries should span basins, faucets, showers, WCs."""
    if filters.get("source_collection") or filters.get("category_canonical"):
        return False
    if len(bundle_categories_mentioned(query)) == 1:
        return False
    if rewriter_output.get("curated_bundle") or rewriter_output.get("catalog_browse"):
        return False
    if rewriter_output.get("multi_category"):
        return True
    if is_broad_style_query(query):
        return True
    if history_implies_multi_category(history) and not bundle_categories_mentioned(query):
        return True
    return False


def needs_conversation_context(query: str, history: list | None) -> bool:
    """Short follow-ups like 'yes' / 'that one' / '3rd one' need prior messages."""
    q = query.strip()
    if _FOLLOW_UP_ONLY_RE.match(q) or is_ordinal_follow_up(q):
        return not history
    return False


def check_input(query: str, conversation_history: list | None = None) -> dict:
    """
    Returns:
        blocked: bool — refuse to call RAG
        response: str — safe message when blocked
        catalog_browse: bool — fetch one product per category
        standalone: bool — ignore unrelated conversation context
        block_reason: str — "security" | "off_topic" | "meta_catalog" | "no_context" | ""
    """
    q = query.strip()
    empty = {
        "blocked": False, "response": "", "catalog_browse": False,
        "curated_bundle": False, "standalone": False, "block_reason": "",
        "greeting_only": False, "instant_response": False,
    }
    if not q:
        return empty

    if is_greeting(q):
        return {
            "blocked": False, "response": _GREETING_RESPONSE,
            "catalog_browse": False, "standalone": True,
            "block_reason": "greeting", "greeting_only": True,
            "instant_response": True,
        }

    if is_plumber_referral_query(q, conversation_history):
        return {
            "blocked": False, "response": _PLUMBER_REFERRAL_RESPONSE,
            "catalog_browse": False, "curated_bundle": False,
            "standalone": False,
            "block_reason": "plumber_referral", "greeting_only": False,
            "instant_response": True,
        }

    for pat in _BLOCKED_PATTERNS:
        if pat.search(q):
            return {
                "blocked": True, "response": _BLOCKED_RESPONSE,
                "catalog_browse": False, "standalone": True,
                "block_reason": "security", "greeting_only": False,
            }

    for pat in _PRIVATE_DATA_PATTERNS:
        if pat.search(q):
            return {
                "blocked": True, "response": _PRIVATE_DATA_RESPONSE,
                "catalog_browse": False, "standalone": True,
                "block_reason": "private_data", "greeting_only": False,
            }

    if _OWN_ORDER_CHAT_RE.search(q):
        return {
            "blocked": True, "response": _OWN_ORDER_CHAT_RESPONSE,
            "catalog_browse": False, "standalone": True,
            "block_reason": "order_support", "greeting_only": False,
        }

    if is_meta_catalog_query(q):
        return {
            "blocked": True, "response": _META_CATALOG_RESPONSE,
            "catalog_browse": False, "standalone": True,
            "block_reason": "meta_catalog", "greeting_only": False,
        }

    if needs_conversation_context(q, conversation_history):
        return {
            "blocked": True, "response": _FOLLOW_UP_NO_CONTEXT_RESPONSE,
            "catalog_browse": False, "standalone": True,
            "block_reason": "no_context", "greeting_only": False,
        }

    if is_design_follow_up(q, conversation_history):
        return {
            "blocked": False, "response": "",
            "catalog_browse": False, "curated_bundle": False,
            "standalone": False,
            "block_reason": "", "greeting_only": False,
        }

    if is_product_context_follow_up(q, conversation_history):
        return {
            "blocked": False, "response": "",
            "catalog_browse": False, "curated_bundle": False,
            "standalone": False,
            "block_reason": "", "greeting_only": False,
        }

    curated_bundle = is_curated_bundle_query(q)
    if curated_bundle:
        return {
            "blocked": False, "response": "",
            "catalog_browse": False, "curated_bundle": True,
            "standalone": False,
            "block_reason": "", "greeting_only": False,
        }

    # Catch showcase/browse phrasing BEFORE the off-topic default-deny check —
    # otherwise queries like "what do you have across different categories"
    # get blocked for not containing a literal bathroom keyword.
    if any(p.search(q) for p in _SHOWCASE_PATTERNS):
        return {
            "blocked": False, "response": "",
            "catalog_browse": True, "curated_bundle": False,
            "standalone": True,
            "block_reason": "", "greeting_only": False,
        }

    if is_off_topic(q, conversation_history):
        return {
            "blocked": True, "response": _OFF_TOPIC_RESPONSE,
            "catalog_browse": False, "standalone": True,
            "block_reason": "off_topic", "greeting_only": False,
        }

    catalog_browse = any(p.search(q) for p in _SHOWCASE_PATTERNS)
    standalone = catalog_browse or bool(
        re.search(
            r"\b(list|show|sample|few|what do you (have|carry|sell)|browse)\b",
            q,
            re.I,
        )
    )

    return {
        "blocked": False, "response": "",
        "catalog_browse": catalog_browse, "curated_bundle": False,
        "standalone": standalone,
        "block_reason": "", "greeting_only": False,
    }


def trim_history(history: list) -> list:
    if len(history) > MAX_HISTORY_MESSAGES:
        return history[-MAX_HISTORY_MESSAGES:]
    return history