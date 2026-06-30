"""
Build RAG fields and normalize catalog product documents.
Used by sync_product_rag.py and offline pipelines.
"""

from __future__ import annotations

FINISH_MAP = {
    "white": ("white", "White"),
    "ivory / cream": ("ivory", "Ivory / Cream"),
    "matte black": ("matte_black", "Matte Black"),
    "matte black / aztec black": ("aztec_black", "Matte Black / Aztec Black"),
    "shiny black": ("shiny_black", "Shiny Black"),
    "black": ("black", "Black"),
    "chrome": ("chrome", "Chrome"),
    "deep rose gold": ("deep_rose_gold", "Deep Rose Gold"),
    "pvd gold": ("pvd_gold", "PVD Gold"),
    "green": ("green", "Green"),
    "gun metal": ("gun_metal", "Gun Metal"),
    "ss brushed": ("ss_brushed", "SS Brushed"),
    "stainless steel": ("stainless_steel", "Stainless Steel"),
}

CATEGORY_MAP = {
    ("faucets", "Basin Mixer"): "Basin Mixer",
    ("faucets", "Basin Tap"): "Basin Tap",
    ("faucets", "Bib Cock"): "Bib Cock",
    ("faucets", "Angle Valve"): "Angle Valve",
    ("faucets", "Diverter"): "Diverter",
    ("faucets", "Flush Cock"): "Flush Cock",
    ("faucets", "Pillar Cock"): "Pillar Cock",
    ("faucets", "Wall Mixer"): "Wall Mixer",
    ("faucets", "Wall Spout"): "Wall Spout",
    ("faucets", "Wall Spout with Diverter"): "Wall Spout with Diverter",
    ("faucets", "Sink Mixer"): "Sink Mixer",
    ("faucets", "Sink Cock"): "Sink Cock",
    ("faucets", "Stop Cock"): "Stop Cock",
    ("basins", "Bowl Basin"): "Table-Top Basin",
    ("basins", "Wall Hung Basin"): "Wall Hung Basin",
    ("showers", "Hand Shower"): "Hand Shower",
    ("showers", "Overhead Shower"): "Overhead Shower",
    ("showers", "Body Jet"): "Body Jet",
    ("showers", "Shower Column"): "Shower Column",
    ("showers", "Shower Panel"): "Shower Panel",
}

SOURCE_FALLBACKS = {
    "basins": "Basin",
    "faucets": "Faucet",
    "sanitarywares": "Sanitaryware",
    "showers": "Shower Fitting",
    "accessories": "Plumbing Accessory",
    "pipes": "Pipe",
}

VALID_SOURCES = frozenset(SOURCE_FALLBACKS.keys())


def g(doc: dict, key: str) -> str:
    val = doc.get(key)
    return str(val).strip() if val and str(val).strip().lower() != "none" else ""


def price_fmt(val) -> str:
    try:
        return f"₹{int(float(val)):,}"
    except (TypeError, ValueError):
        return ""


def map_finish(raw: str) -> tuple[str, str, str]:
    """Return (finish, finish_canonical, finish_display)."""
    text = (raw or "chrome").strip()
    key = text.lower()
    canonical, display = FINISH_MAP.get(key, (key.replace(" ", "_") or "chrome", text or "Chrome"))
    return text or display, canonical, display


def map_category(source: str, raw_type: str, existing: str = "") -> str:
    if existing:
        return existing
    key = (source, (raw_type or "").strip())
    if key in CATEGORY_MAP:
        return CATEGORY_MAP[key]
    if raw_type:
        return raw_type.strip()
    return SOURCE_FALLBACKS.get(source, source.title())


def normalize_product_doc(doc: dict, source: str | None = None) -> dict:
    """Apply finish/category normalization in-place on a copy."""
    out = dict(doc)
    col = source or out.get("source_collection") or "faucets"
    if col not in VALID_SOURCES:
        col = "faucets"
    out["source_collection"] = col

    finish_raw, finish_canonical, finish_display = map_finish(
        out.get("finish") or out.get("finish_display") or ("N/A" if col == "pipes" else "Chrome")
    )
    out["finish"] = finish_raw
    out["finish_canonical"] = out.get("finish_canonical") or finish_canonical
    out["finish_display"] = out.get("finish_display") or finish_display
    out["category_canonical"] = map_category(
        col, g(out, "type"), g(out, "category_canonical")
    )
    if g(out, "sku"):
        out["sku"] = g(out, "sku").upper()
    return out


def embedding_text(doc: dict, col: str) -> str:
    brand = g(doc, "brand")
    coll = g(doc, "collection")
    finish = g(doc, "finish_display")
    name = g(doc, "name")
    cat = g(doc, "category_canonical")
    sku = g(doc, "sku")
    price = doc.get("price")

    head = f"{brand} {coll} {finish} {name} ({cat}). SKU {sku}."
    specs = []

    if col == "basins":
        for k in ["type", "dimensions", "shape", "tap_hole"]:
            v = g(doc, k)
            if v:
                specs.append(v)
        tier = g(doc, "tier")
        if tier:
            specs.append(f"{tier} range")
    elif col == "faucets":
        for k in ["type", "mounting_type", "handle_type", "body_type", "configuration"]:
            v = g(doc, k)
            if v:
                specs.append(v)
    elif col == "sanitarywares":
        for k in ["type", "mounting_type", "trap_type"]:
            v = g(doc, k)
            if v:
                specs.append(v)
        rbd = g(doc, "rough_in_distance")
        if rbd:
            specs.append(f"rough-in {rbd}")
        for k in ["rim_type", "flushing_system", "dimensions"]:
            v = g(doc, k)
            if v:
                specs.append(v)
    elif col == "showers":
        for k in ["type", "material", "flow_type", "dimensions", "shape"]:
            v = g(doc, k)
            if v:
                specs.append(v)
    elif col == "accessories":
        for k in ["type", "material", "dimensions", "length", "size"]:
            v = g(doc, k)
            if v:
                specs.append(v)
    elif col == "pipes":
        for k in ["type", "material", "size", "pressure_rating"]:
            v = g(doc, k)
            if v:
                specs.append(v)

    parts = [head]
    if specs:
        parts.append(", ".join(specs) + ".")
    if price:
        parts.append(f"Price {price_fmt(price)}.")
    return " ".join(parts)


def advisor_context(doc: dict, col: str) -> str:
    lines = []
    name = g(doc, "name")
    brand = g(doc, "brand")
    coll = g(doc, "collection")
    sku = g(doc, "sku")
    cat = g(doc, "category_canonical")
    finish = g(doc, "finish_display")
    price = doc.get("price")

    lines.append(f"Product: {name}")
    lines.append(f"Brand: {brand}  |  Collection: {coll}  |  SKU: {sku}")
    lines.append(f"Category: {cat}  |  Finish: {finish}")

    if price:
        lines.append(f"Price: {price_fmt(price)}")
    else:
        lines.append("Price: Contact showroom")
    lines.append("")

    spec_fields_by_col = {
        "basins": [
            ("type", "Basin Type"),
            ("mounting_type", "Mounting"),
            ("shape", "Shape"),
            ("dimensions", "Dimensions (W×D×H mm)"),
            ("tap_hole", "Tap Holes"),
            ("tier", "Range / Tier"),
        ],
        "faucets": [
            ("type", "Faucet Type"),
            ("mounting_type", "Mounting"),
            ("handle_type", "Handle Type"),
            ("body_type", "Body Type"),
            ("configuration", "Configuration"),
        ],
        "sanitarywares": [
            ("type", "WC Type"),
            ("mounting_type", "Mounting"),
            ("trap_type", "Trap Type"),
            ("dimensions", "Dimensions (L×W×H mm)"),
        ],
        "showers": [
            ("type", "Shower Type"),
            ("material", "Material"),
            ("flow_type", "Flow / Spray Type"),
            ("dimensions", "Dimensions (mm)"),
        ],
        "accessories": [
            ("type", "Accessory Type"),
            ("material", "Material"),
            ("dimensions", "Dimensions"),
            ("length", "Length"),
            ("size", "Size"),
        ],
        "pipes": [
            ("type", "Pipe Type"),
            ("material", "Material"),
            ("size", "Size"),
            ("pressure_rating", "Pressure Rating"),
        ],
    }

    for field, label in spec_fields_by_col.get(col, []):
        v = g(doc, field)
        if v:
            lines.append(f"  {label}: {v}")

    alt_skus = [s for s in (doc.get("altSkus") or []) if s]
    if alt_skus:
        lines.append(f"Alt SKUs: {', '.join(alt_skus)}")

    return "\n".join(lines)


def build_rag_fields(doc: dict, source: str | None = None) -> dict:
    col = source or doc.get("source_collection") or "faucets"
    normalized = normalize_product_doc(doc, col)
    return {
        "embedding_text": embedding_text(normalized, col),
        "advisor_context": advisor_context(normalized, col),
        **{
            k: normalized[k]
            for k in ("finish", "finish_canonical", "finish_display", "category_canonical")
            if k in normalized
        },
    }
