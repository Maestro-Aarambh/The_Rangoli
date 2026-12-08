import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
client = MongoClient(os.environ["MONGO_URI"])
db = client["Rangoli"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

total = null_sku = null_price = high_price = no_images = 0
all_dups = []

for name in COLLECTIONS:
    col = db[name]
    n = col.count_documents({})
    total += n

    null_sku   += col.count_documents({"sku": {"$in": [None, ""]}})
    null_price += col.count_documents({"price": {"$in": [None, 0]}})
    high_price += col.count_documents({"price": {"$gt": 600_000}})
    no_images  += col.count_documents({"images": {"$in": [None, []]}})

    dups = list(col.aggregate([
        {"$group": {"_id": "$sku", "n": {"$sum": 1}}},
        {"$match": {"n": {"$gt": 1}}}
    ]))
    for d in dups:
        all_dups.append(f"  [{name}] SKU {d['_id']} × {d['n']}")

    print(f"{name:15s}: {n} records")

print(f"\nTotal records : {total}")
print(f"Null SKU      : {null_sku}")
print(f"Null price    : {null_price}")
print(f"Price > 6L    : {high_price}")
print(f"No images     : {no_images}")
print(f"Duplicate SKUs: {len(all_dups)}")
for d in all_dups:
    print(d)