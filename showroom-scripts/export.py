import os, json
from pymongo import MongoClient
from bson import ObjectId
from dotenv import load_dotenv
from datetime import datetime

load_dotenv()
db = MongoClient(os.environ["MONGO_URI"])["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

def serialize(obj):
    if isinstance(obj, ObjectId): return str(obj)
    if isinstance(obj, datetime): return obj.isoformat()
    raise TypeError(f"Not serializable: {type(obj)}")

all_data = {}
for name in COLLECTIONS:
    docs = list(db[name].find({}))
    all_data[name] = docs
    print(f"{name}: {len(docs)} records")

with open("all_records.json", "w", encoding="utf-8") as f:
    json.dump(all_data, f, default=serialize, indent=2, ensure_ascii=False)

print("\nSaved to all_records.json")