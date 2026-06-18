import sys, os
sys.path.append(os.path.dirname(os.path.abspath(__file__)))

from rag.rewriter import rewrite

history = [
    {"role": "user",      "content": "i want to redesign my barhroom"},
    {"role": "assistant", "content": "What specific type of bathroom product are you looking for — a basin, faucet, toilet, or shower?"},
]

result = rewrite("faucet", conversation_history=history)

print("query_type   :", result["query_type"])
print("rewritten    :", result["rewritten_query"])
print("filters      :", result["filters"])
print("clarify?     :", result["needs_clarification"])