#!/usr/bin/env bash
# Usage: [SMOKE_DELAY=<seconds>] ./scripts/smoke.sh
# Fires the assignment's acceptance-test requests at a running server (npm start).
# Watch the server terminal for [tool:start] tavily_search lines proving real searches.
BASE="${BASE_URL:-http://localhost:3003}"
req() {
  sleep "${SMOKE_DELAY:-0}"  # pace requests, e.g. SMOKE_DELAY=20 for free-tier rate limits
  echo "=== $1"
  curl -s -w '\nHTTP %{http_code}\n\n' -X POST "$BASE/career/analyze" -H 'Content-Type: application/json' -d "$2"
}
req "Frontend role, React skills" '{"targetRole":"Frontend Developer","currentSkills":["HTML","CSS","JavaScript","React"],"experienceLevel":"Fresher","location":"India"}'
req "Backend role, Node.js skills" '{"targetRole":"Backend Developer","currentSkills":["JavaScript","Node.js","Express","MongoDB"],"experienceLevel":"Fresher","location":"India"}'
req "AI Engineer, no AI skills" '{"targetRole":"AI Engineer","currentSkills":["Python"],"experienceLevel":"Fresher","location":"India"}'
req "Different location" '{"targetRole":"Backend Developer","currentSkills":["Java","Spring Boot"],"experienceLevel":"Junior (1 year)","location":"Berlin, Germany"}'
req "Missing target role (expect 400)" '{"currentSkills":["JavaScript"],"experienceLevel":"Fresher","location":"India"}'
req "Empty skills array (beginner)" '{"targetRole":"Data Analyst","currentSkills":[],"experienceLevel":"Fresher","location":"Bengaluru, India"}'
req "Bonus: weeksAvailable=8" '{"targetRole":"DevOps Engineer","currentSkills":["Linux","Git"],"experienceLevel":"Fresher","location":"India","weeksAvailable":8}'
echo "Search failure test: restart the server with TAVILY_API_KEY=invalid and re-run any request above;"
echo "the response must disclose that market requirements could not be verified (or return 502)."
