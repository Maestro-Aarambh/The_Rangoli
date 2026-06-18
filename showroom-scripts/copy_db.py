import os
from pymongo import MongoClient
from dotenv import load_dotenv

load_dotenv()
client = MongoClient(os.environ["MONGO_URI"])

src_db = client["Rangoli"]
rag_db = client["RangoliRAG"]

COLLECTIONS = ["basins", "faucets", "sanitarywares", "showers"]

for name in COLLECTIONS:
    docs = list(src_db[name].find({}))
    if docs:
        rag_db[name].drop()              # clean slate if re-running
        rag_db[name].insert_many(docs)
        print(f"{name:15s}: copied {len(docs)} records")

print(f"\nDone. Collections in RangoliRAG: {rag_db.list_collection_names()}")