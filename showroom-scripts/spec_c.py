import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

FINISH_MAP = {
    "white":                      ("white",          "White"),
    "ivory / cream":              ("ivory",          "Ivory / Cream"),
    "matte black":                ("matte_black",    "Matte Black"),
    "matte black / aztec black":  ("aztec_black",    "Matte Black / Aztec Black"),
    "shiny black":                ("shiny_black",    "Shiny Black"),
    "black":                      ("black",          "Black"),
    "chrome":                     ("chrome",         "Chrome"),
    "deep rose gold":             ("deep_rose_gold", "Deep Rose Gold"),
    "green":                      ("green",          "Green"),
    "gun metal":                  ("gun_metal",      "Gun Metal"),
    "ss brushed":                 ("ss_brushed",     "SS Brushed"),
    "stainless steel":            ("stainless_steel","Stainless Steel"),
}

unmapped = []

for name in COLLECTIONS:
    col     = db[name]
    updated = 0

    for doc in col.find({}):
        raw = (doc.get("finish") or "").strip().lower()
        result = FINISH_MAP.get(raw)

        if result is None:
            unmapped.append(f"[{name}] SKU: {doc.get('sku')} | raw finish: '{doc.get('finish')}'")
            continue

        canonical, display = result
        col.update_one(
            {"_id": doc["_id"]},
            {"$set": {"finish_canonical": canonical, "finish_display": display}}
        )
        updated += 1

    print(f"{name:15s}: {updated} updated")

if unmapped:
    print(f"\n⚠  UNMAPPED FINISHES ({len(unmapped)}) — add these to FINISH_MAP:")
    for u in unmapped:
        print(f"  {u}")
else:
    print("\n✓ All finishes mapped — no nulls")