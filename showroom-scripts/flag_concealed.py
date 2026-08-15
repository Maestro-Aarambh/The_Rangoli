import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db  = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]
col = db["products"]

SUSPECT_KEYWORDS = [
    "concealed body",
    "concealed part",
    "diverter body",
    "cartridge",
    "valve body",
    "trim only",
    "body only",
    "rough valve",
]

tagged = 0

for doc in col.find({}):
    name = (doc.get("name") or "").lower()
    type_val = (doc.get("type") or "").lower()
    tags = " ".join(doc.get("tags", [])).lower()
    combined = f"{name} {type_val} {tags}"

    is_concealed = any(kw in combined for kw in SUSPECT_KEYWORDS)

    if is_concealed:
        col.update_one(
            {"_id": doc["_id"]},
            {"$set": {"is_concealed_part": True}}
        )
        tagged += 1
        print(f"  Tagged: {doc.get('sku')} — {doc.get('name')}")

print(f"\nTagged {tagged} records as is_concealed_part=True")

# Confirm count
remaining = col.count_documents({"is_concealed_part": True})
print(f"Verification — total flagged in DB: {remaining}")