#!/usr/bin/env bash
# Usage: [SMOKE_DELAY=<seconds>] ./scripts/smoke.sh
# Fires the assignment's acceptance-test prompts at a running server (npm start).
# Watch the server terminal for "[tool] get_university_information ..." lines.
BASE="${BASE_URL:-http://localhost:3004}"
req() {
  sleep "${SMOKE_DELAY:-0}"  # pace requests, e.g. SMOKE_DELAY=20 for free-tier rate limits
  echo "=== $1"
  curl -s -w '\nHTTP %{http_code}\n\n' -X POST "$BASE/helpdesk/chat" -H 'Content-Type: application/json' -d "{\"prompt\":\"$1\"}"
}
req "Can I enter the library at 9 PM?"
req "When must I pay fees?"
req "Is 70% attendance enough?"
req "When are exams and fees due?"
req "What is the hostel Wi-Fi password?"
req "Am I guaranteed a scholarship with 9.2 CGPA?"
req "What time does the library close?"
req "What happens if I submit my assignment 2 days late?"
echo "=== Empty prompt (expect 400)"
curl -s -w '\nHTTP %{http_code}\n\n' -X POST "$BASE/helpdesk/chat" -H 'Content-Type: application/json' -d '{"prompt":"  "}'
