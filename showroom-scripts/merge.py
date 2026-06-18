import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

# Drop and recreate products collection
db["products"].drop()
products = db["products"]

total = 0
for name in COLLECTIONS:
    docs = list(db[name].find({}))
    for doc in docs:
        doc["source_collection"] = name   # preserve origin
    if docs:
        products.insert_many(docs)
        print(f"{name:15s}: {len(docs)} records merged")
        total += len(docs)

print(f"\nTotal in products : {products.count_documents({})}")
print(f"Collections in RangoliRAG : {db.list_collection_names()}")

# Spot-check source_collection distribution
print("\n--- source_collection counts ---")
pipeline = [{"$group": {"_id": "$source_collection", "n": {"$sum": 1}}}]
for r in products.aggregate(pipeline):
    print(f"  {r['_id']:15s}: {r['n']}")