import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]
col = db["products"]

# Keywords that typically indicate an internal mechanism / non-standalone part
# rather than a complete, customer-purchasable product
SUSPECT_KEYWORDS = [
    "concealed body",
    "concealed part",
    "rough-in",
    "rough in",
    "cartridge",
    "diverter body",
    "wall part",
    "in-wall",
    "inwall",
    "mechanism",
    "valve body",
    "trim only",
    "body only",
    "rough valve",
]

print("Searching name + type fields for suspect keywords...\n")

found = []

for doc in col.find({}):
    name = (doc.get("name") or "").lower()
    type_val = (doc.get("type") or "").lower()
    tags = " ".join(doc.get("tags", [])).lower()

    combined = f"{name} {type_val} {tags}"

    matched_keywords = [kw for kw in SUSPECT_KEYWORDS if kw in combined]

    if matched_keywords:
        found.append({
            "sku": doc.get("sku"),
            "name": doc.get("name"),
            "type": doc.get("type"),
            "category_canonical": doc.get("category_canonical"),
            "price": doc.get("price"),
            "source_collection": doc.get("source_collection"),
            "matched": matched_keywords,
        })

print(f"Found {len(found)} suspect records:\n")
for f in found:
    print(f"  [{f['source_collection']}] SKU: {f['sku']:12s} | {f['name']}")
    print(f"      type: {f['type']} | category: {f['category_canonical']} | price: ₹{f.get('price','?')}")
    print(f"      matched on: {f['matched']}")
    print()

print(f"\nTotal suspect records: {len(found)} out of {col.count_documents({})}")