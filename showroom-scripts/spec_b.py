import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

for name in COLLECTIONS:
    col      = db[name]
    updated  = 0
    skipped  = 0

    for doc in col.find({}):
        attrs = doc.get("attributes", [])
        if not attrs:
            skipped += 1
            continue

        # Flatten every {k, v} pair as a top-level field
        flat = {}
        for a in attrs:
            k = a.get("k")
            v = a.get("v")
            if k and v is not None:
                flat[k] = v

        if flat:
            col.update_one({"_id": doc["_id"]}, {"$set": flat})
            updated += 1
        else:
            skipped += 1

    print(f"{name:15s}: {updated} updated, {skipped} skipped (no attributes)")

print("\n--- Sample spot-check (one record per collection) ---\n")

SPOT_KEYS = [
    "type", "mounting_type", "trap_type", "rim_type", "flushing_system",
    "shape", "tier", "handle_type", "body_type", "configuration",
    "flow_type", "material", "control_type", "rough_in_distance",
    "dimensions", "tap_hole", "pedestal_type", "installation_type",
    "neck_type", "seat_cover", "diverter_ways", "body_jets",
]

for name in COLLECTIONS:
    doc = db[name].find_one({})
    if not doc:
        continue
    print(f"[{name}]  SKU: {doc.get('sku')}  |  {doc.get('name')}")
    for k in SPOT_KEYS:
        if doc.get(k):
            print(f"  {k}: {doc[k]}")
    print()