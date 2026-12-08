import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

def g(doc, key):
    """Safe field getter — returns stripped string or empty string."""
    val = doc.get(key)
    return str(val).strip() if val and str(val).strip().lower() != "none" else ""

def price_fmt(val):
    try:
        return f"₹{int(float(val)):,}"
    except (TypeError, ValueError):
        return ""

# ─────────────────────────────────────────────────────────────
# EMBEDDING TEXT  (dense, search-optimised, fed to Voyage)
# ─────────────────────────────────────────────────────────────
def embedding_text(doc, col):
    brand    = g(doc, "brand")
    coll     = g(doc, "collection")
    finish   = g(doc, "finish_display")
    name     = g(doc, "name")
    cat      = g(doc, "category_canonical")
    sku      = g(doc, "sku")
    price    = doc.get("price")

    head  = f"{brand} {coll} {finish} {name} ({cat}). SKU {sku}."
    specs = []

    if col == "basins":
        for k in ["type", "dimensions", "shape", "tap_hole"]:
            v = g(doc, k)
            if v: specs.append(v)
        tier = g(doc, "tier")
        if tier: specs.append(f"{tier} range")

    elif col == "faucets":
        for k in ["type", "mounting_type", "handle_type", "body_type", "configuration"]:
            v = g(doc, k)
            if v: specs.append(v)

    elif col == "sanitarywares":
        for k in ["type", "mounting_type", "trap_type"]:
            v = g(doc, k)
            if v: specs.append(v)
        rbd = g(doc, "rough_in_distance")
        if rbd: specs.append(f"rough-in {rbd}")
        for k in ["rim_type", "flushing_system", "dimensions"]:
            v = g(doc, k)
            if v: specs.append(v)

    elif col == "showers":
        for k in ["type", "material", "flow_type", "dimensions", "shape"]:
            v = g(doc, k)
            if v: specs.append(v)

    parts = [head]
    if specs: parts.append(", ".join(specs) + ".")
    if price:  parts.append(f"Price {price_fmt(price)}.")
    return " ".join(parts)


# ─────────────────────────────────────────────────────────────
# ADVISOR CONTEXT  (rich product card, fed to the LLM)
# ─────────────────────────────────────────────────────────────
def advisor_context(doc, col):
    lines = []

    name    = g(doc, "name")
    brand   = g(doc, "brand")
    coll    = g(doc, "collection")
    sku     = g(doc, "sku")
    cat     = g(doc, "category_canonical")
    finish  = g(doc, "finish_display")
    price   = doc.get("price")
    images  = doc.get("images") or []
    image   = images[0] if images else None

    lines.append(f"Product: {name}")
    lines.append(f"Brand: {brand}  |  Collection: {coll}  |  SKU: {sku}")
    lines.append(f"Category: {cat}  |  Finish: {finish}")

    if price:
        price_line = f"Price: {price_fmt(price)}"
        if col == "sanitarywares":
            cp  = doc.get("closet_price")
            cis = doc.get("cistern_price")
            if cp and cis:
                price_line += (
                    f"  (includes closet {price_fmt(cp)}"
                    f" + cistern {price_fmt(cis)} — sold as a set)"
                )
        lines.append(price_line)
    else:
        lines.append("Price: Contact showroom")

    lines.append("")

    if col == "basins":
        spec_fields = [
            ("type",          "Basin Type"),
            ("mounting_type", "Mounting"),
            ("shape",         "Shape"),
            ("dimensions",    "Dimensions (W×D×H mm)"),
            ("tap_hole",      "Tap Holes"),
            ("tier",          "Range / Tier"),
            ("pedestal_type", "Pedestal"),
        ]
        for field, label in spec_fields:
            v = g(doc, field)
            if v: lines.append(f"  {label}: {v}")

        b_sku = g(doc, "basin_sku")
        p_sku = g(doc, "pedestal_sku")
        if b_sku or p_sku:
            lines.append(f"  Set SKUs: Basin {b_sku}  Pedestal {p_sku}")

    elif col == "faucets":
        spec_fields = [
            ("type",              "Faucet Type"),
            ("mounting_type",     "Mounting"),
            ("handle_type",       "Handle Type"),
            ("body_type",         "Body Type"),
            ("configuration",     "Configuration"),
            ("installation_type", "Installation"),
            ("neck_type",         "Neck"),
            ("flow_type",         "Flow"),
            ("mechanism",         "Mechanism"),
        ]
        for field, label in spec_fields:
            v = g(doc, field)
            if v: lines.append(f"  {label}: {v}")

    elif col == "sanitarywares":
        spec_fields = [
            ("type",             "WC Type"),
            ("mounting_type",    "Mounting"),
            ("trap_type",        "Trap Type"),
            ("rough_in_distance","Rough-in Distance"),
            ("rim_type",         "Rim Type"),
            ("flushing_system",  "Flushing System"),
            ("seat_cover",       "Seat Cover"),
            ("dimensions",       "Dimensions (L×W×H mm)"),
        ]
        for field, label in spec_fields:
            v = g(doc, field)
            if v: lines.append(f"  {label}: {v}")

    elif col == "showers":
        spec_fields = [
            ("type",          "Shower Type"),
            ("mounting_type", "Mounting"),
            ("material",      "Material"),
            ("flow_type",     "Flow / Spray Type"),
            ("shape",         "Shape"),
            ("control_type",  "Control"),
            ("dimensions",    "Dimensions (mm)"),
            ("diverter_ways", "Diverter"),
            ("body_jets",     "Body Jets"),
            ("hose_length",   "Hose Length"),
        ]
        for field, label in spec_fields:
            v = g(doc, field)
            if v: lines.append(f"  {label}: {v}")

    lines.append("")

    alt_skus = [s for s in (doc.get("altSkus") or []) if s]
    if alt_skus:
        lines.append(f"Alt SKUs: {', '.join(alt_skus)}")

    return "\n".join(lines)


# ─────────────────────────────────────────────────────────────
# RUN
# ─────────────────────────────────────────────────────────────
for name in COLLECTIONS:
    col     = db[name]
    updated = 0

    for doc in col.find({}):
        col.update_one(
            {"_id": doc["_id"]},
            {"$set": {
                "embedding_text":  embedding_text(doc, name),
                "advisor_context": advisor_context(doc, name),
            }}
        )
        updated += 1

    print(f"{name:15s}: {updated} records updated")

# ─────────────────────────────────────────────────────────────
# SPOT-CHECK
# ─────────────────────────────────────────────────────────────
SPOT = {
    "basins":        "C044R",
    "faucets":       "G3314A1",
    "sanitarywares": "C0293",
    "showers":       "T9799A5",
}

print("\n" + "="*60)
print("SPOT-CHECK")
print("="*60)

for name, sku in SPOT.items():
    doc = db[name].find_one({"sku": sku})
    if not doc:
        print(f"\n[{name}] SKU {sku} NOT FOUND")
        continue

    print(f"\n[{name}] — {sku}")
    print(f"\nembedding_text:\n  {doc.get('embedding_text', 'MISSING')}")
    print(f"\nadvisor_context:")
    for line in doc.get("advisor_context", "MISSING").split("\n"):
        print(f"  {line}")
    print("-"*60)