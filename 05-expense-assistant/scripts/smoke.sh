#!/usr/bin/env bash
# Usage: [SMOKE_DELAY=<seconds>] ./scripts/smoke.sh
# Fires the assignment's acceptance-test prompts at a running server (npm start).
# Watch the server terminal for "[tool] ..." lines proving tool execution.
BASE="${BASE_URL:-http://localhost:3005}"
req() {
  sleep "${SMOKE_DELAY:-0}"  # pace requests, e.g. SMOKE_DELAY=20 for free-tier rate limits
  echo "=== $1"
  curl -s -w '\nHTTP %{http_code}\n\n' -X POST "$BASE/expenses/chat" -H 'Content-Type: application/json' -d "$2"
}
p() { req "$1" "{\"prompt\":\"$1\"}"; }
p "How much have I spent?"
p "How much did I spend on food?"
p "Which category is highest?"
p "How much budget remains?"
p "Can I spend another INR 8,000?"
p "How can I reduce expenses?"
p "How much did I spend on rent?"
p "Where am I spending the most money and how much budget is left?"
req "Empty prompt (expect 400)" '{"prompt":""}'
req "Bonus: add expense WITHOUT authorization (not applied)" '{"prompt":"Add an expense of INR 500 for food."}'
req "Bonus: add expense WITH authorization" '{"prompt":"Add an expense of INR 500 for food.","authorizeExpenseChanges":true}'
p "How much did I spend on food?"
