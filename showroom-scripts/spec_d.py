import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

# Maps (collection, type) → category_canonical
CATEGORY_MAP = {
    # ── Basins ──────────────────────────────────────────────────────────────
    ("basins", "Bowl Basin"):                          "Table-Top Basin",
    ("basins", "Counter Top / Below Counter Basin"):   "Counter Top Basin",
    ("basins", "Free Standing Basin"):                 "Free Standing Basin",
    ("basins", "Integrated Basin"):                    "Integrated Basin",
    ("basins", "Wall Hung Basin"):                     "Wall Hung Basin",
    ("basins", "Wash Basin with Full Pedestal"):       "Pedestal Basin",
    ("basins", "Wash Basin with Half Pedestal"):       "Half Pedestal Basin",

    # ── Faucets ─────────────────────────────────────────────────────────────
    ("faucets", "Basin Mixer"):                        "Basin Mixer",
    ("faucets", "Basin Tap"):                          "Basin Tap",
    ("faucets", "Bib Cock"):                           "Bib Cock",
    ("faucets", "Angle Valve"):                        "Angle Valve",
    ("faucets", "Diverter"):                           "Diverter",
    ("faucets", "Flush Cock"):                         "Flush Cock",
    ("faucets", "Pillar Cock"):                        "Pillar Cock",
    ("faucets", "Wall Mixer"):                         "Wall Mixer",
    ("faucets", "Wall Spout"):                         "Wall Spout",
    ("faucets", "Wall Spout with Diverter"):           "Wall Spout with Diverter",
    ("faucets", "Sink Mixer"):                         "Sink Mixer",
    ("faucets", "Sink Cock"):                          "Sink Cock",
    ("faucets", "Stop Cock"):                          "Stop Cock",
    ("faucets", "Deusch Mixer"):                       "Deusch Mixer",

    # ── Sanitarywares ────────────────────────────────────────────────────────
    ("sanitarywares", "Floor Mounted Coupled Closet"): "Floor Mounted Coupled WC",
    ("sanitarywares", "Floor Mounted EWC"):            "Floor Mounted WC",
    ("sanitarywares", "One Piece WC"):                 "One-Piece WC",
    ("sanitarywares", "Smart Toilet"):                 "Smart Toilet",
    ("sanitarywares", "Squatting Pan"):                "Squatting Pan",
    ("sanitarywares", "Wall Hung WC"):                 "Wall Hung WC",

    # ── Showers ─────────────────────────────────────────────────────────────
    ("showers", "Body Jet"):                           "Body Jet",
    ("showers", "Hand Shower"):                        "Hand Shower",
    ("showers", "Overhead Shower"):                    "Overhead Shower",
    ("showers", "Shower Column"):                      "Shower Column",
    ("showers", "Shower Panel"):                       "Shower Panel",
}

unmapped = []

for name in COLLECTIONS:
    col      = db[name]
    updated  = 0
    none_type = 0

    for doc in col.find({}):
        raw_type = (doc.get("type") or "").strip()

        if not raw_type or raw_type.lower() == "none":
            fallback = {
                "basins":        "Basin",
                "faucets":       "Faucet",
                "sanitarywares": "Sanitaryware",
                "showers":       "Shower Fitting",
            }.get(name, name.title())
            col.update_one({"_id": doc["_id"]},
                           {"$set": {"category_canonical": fallback}})
            none_type += 1
            updated += 1
            continue

        key       = (name, raw_type)
        canonical = CATEGORY_MAP.get(key)

        if canonical is None:
            unmapped.append(f"  [{name}] SKU: {doc.get('sku')} | type: '{raw_type}'")
            continue

        col.update_one({"_id": doc["_id"]},
                       {"$set": {"category_canonical": canonical}})
        updated += 1

    note = f" ({none_type} fallbacks)" if none_type else ""
    print(f"{name:15s}: {updated} updated{note}")

if unmapped:
    print(f"\n⚠  STILL UNMAPPED ({len(unmapped)}) — add to CATEGORY_MAP:")
    for u in unmapped:
        print(u)
else:
    print("\n✓ All records mapped — no nulls")