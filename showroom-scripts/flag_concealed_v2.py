import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
db  = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]
col = db["products"]

# Broadened rule: ANY product with "concealed" anywhere in its name is an
# in-wall mechanism part, not a customer-facing product. This replaces the
# narrower "concealed body" phrase match, which missed products like
# "Concealed Stop Cock Body" where other words sit between "concealed" and
# "body".
already_tagged = col.count_documents({"is_concealed_part": True})
print(f"Already tagged before this run: {already_tagged}")

newly_tagged = 0
all_concealed_names = []

for doc in col.find({"name": {"$regex": "concealed", "$options": "i"}}):
    all_concealed_names.append(f"{doc.get('sku')} — {doc.get('name')}")
    if not doc.get("is_concealed_part"):
        col.update_one(
            {"_id": doc["_id"]},
            {"$set": {"is_concealed_part": True}}
        )
        newly_tagged += 1

print(f"\nAll products with 'concealed' in name ({len(all_concealed_names)}):")
for n in all_concealed_names:
    print(f"  {n}")

print(f"\nNewly tagged this run: {newly_tagged}")
print(f"Total now flagged: {col.count_documents({'is_concealed_part': True})}")