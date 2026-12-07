#!/usr/bin/env bash
# Usage: [SMOKE_DELAY=<seconds>] ./scripts/smoke.sh
# Fires the assignment's acceptance-test prompts at a running server (npm start).
# Watch the server terminal: "[tool:start] ..." lines and "[summary] tools used: ..." per request.
BASE="${BASE_URL:-http://localhost:3006}"
req() {
  sleep "${SMOKE_DELAY:-0}"  # pace requests, e.g. SMOKE_DELAY=20 for free-tier rate limits
  echo "=== $1"
  curl -s -w '\nHTTP %{http_code}\n\n' -X POST "$BASE/shopping/chat" -H 'Content-Type: application/json' -d "{\"prompt\":\"$1\"}"
}
req "What is the price of the MacBook Air?"
req "Which laptops do you have under or equal to INR 60,000?"
req "Is the Dell Inspiron available?"
req "Recommend an available laptop with 16GB RAM within INR 60,000."
req "Compare the ASUS Vivobook price in your store with current online prices."
req "I need a laptop and accessories within INR 60,000 in total. What can I buy?"
req "What is an operating system?"
req "I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"
echo "=== Empty prompt (expect 400)"
curl -s -w '\nHTTP %{http_code}\n\n' -X POST "$BASE/shopping/chat" -H 'Content-Type: application/json' -d '{"prompt":""}'
