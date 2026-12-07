# Assignment 03 — AI Career Research Assistant

A search-enabled agent that researches **current job requirements** for a target role and location
with **Tavily**, compares them with a student's skills, and returns a grounded report with a learning
roadmap — built with LangChain `createAgent()`, Gemini (`ChatGoogle`) and Express.

## How it works

```
POST /career/analyze ──► Zod validation ──► createAgent (Gemini + TavilySearch)
                                              │  model requests tavily_search(query)
                                              │  runtime executes the search, returns results
                                              │  model synthesises (may search 2-3 times)
                                              ▼
                              final AI message text only ──► { "response": "..." }
```

- Model, Tavily tool and agent are created **once** at startup and reused.
- The system prompt requires search **before** any market claim, URLs only from tool results,
  separation of evidence vs recommendations, and a disclosure if search fails or evidence is thin.
- Search results and the student profile are treated as untrusted data.
- Every real tool execution is logged (`[tool:start] tavily_search input=...`) plus a full trace
  (`user → tool_call → tool result → final answer`). A warning is logged if the agent skipped search.
- Every URL in the final answer is checked in code against the URLs actually returned by Tavily in the
  same run (`src/urlCheck.js`) and logged, e.g. `[verify] 5/5 cited URLs were found in search results`;
  any link that was not retrieved is logged as `NOT in search results`.
- Only the final AI text is returned — never the message array or raw tool output.
- **Bonus:** optional `weeksAvailable` (1–52) adapts the roadmap length (default 4 weeks).

## Project structure

```
src/
  config.js        env loading (GOOGLE_API_KEY, GEMINI_MODEL, TAVILY_API_KEY, PORT)
  llm.js           reusable ChatGoogle model
  searchTool.js    TavilySearch (maxResults 5, topic general, searchDepth basic)
  prompt.js        agent instructions + profile -> user message
  agent.js         createAgent({ model, tools, systemPrompt })
  agentUtils.js    tool logger callback, trace logging, final-text extraction
  careerService.js agent.invoke + extraction + 502 errors
  validation.js    Zod schema (currentSkills must be string[]; [] allowed)
  app.js / server.js
test/              offline tests: real createAgent loop driven by a scripted model
scripts/smoke.sh   acceptance-test requests
```

## Setup and run

```bash
npm install
cp .env.example .env     # add GOOGLE_API_KEY, GEMINI_MODEL, TAVILY_API_KEY
npm start                # http://localhost:3003
npm test                 # offline, no keys needed
./scripts/smoke.sh       # watch the server terminal for tool logs
```

## API

### `POST /career/analyze`

| Field | Type | Rules |
| --- | --- | --- |
| `targetRole` | string | required, non-blank |
| `currentSkills` | string[] | required array of non-blank strings; `[]` allowed (beginner); duplicates removed |
| `experienceLevel` | string | required, non-blank |
| `location` | string | required, non-blank |
| `weeksAvailable` | integer | optional (bonus), 1–52 |

```bash
curl -X POST http://localhost:3003/career/analyze -H "Content-Type: application/json" -d '{
  "targetRole": "Backend Developer",
  "currentSkills": ["JavaScript", "Node.js", "Express", "MongoDB"],
  "experienceLevel": "Fresher",
  "location": "India"
}'
```

**200 OK** — a single `response` string with these sections:

1. Current market requirements (from search)
2. Your existing strengths
3. Skill gaps and priorities (High / Medium / Low)
4. N-week learning roadmap
5. Project recommendations
6. Sources — URLs actually retrieved through search

**400** — e.g. missing `targetRole`, `currentSkills` not a string array, malformed JSON.
**502** — Gemini/agent failure, run ended without a final text answer, or empty answer.

## Acceptance tests (`./scripts/smoke.sh`)

| Scenario | Expected behaviour |
| --- | --- |
| Frontend role, React skills | Frontend-specific roadmap |
| Backend role, Node.js skills | Backend-specific roadmap |
| AI Engineer, no AI skills | Beginner-friendly plan |
| Different target location (Berlin) | Location-relevant research |
| Search failure (`TAVILY_API_KEY=invalid`) | Clear disclosure that requirements could not be verified, or 502 |
| Missing target role | HTTP 400 |
| Bonus: `weeksAvailable: 8` | 8-week roadmap |

Verify tool execution in the server terminal, e.g.:

```
[tool:start] tavily_search input={"query":"Backend Developer fresher job requirements India 2026"}
[tool:end]   output={"query":"...","results":[{"url":"https://...
[trace] ai -> tool_call tavily_search({"query":"..."})
```

## Offline tests (`npm test`)

The real `createAgent` loop runs with a scripted chat model and a fake `tavily_search` tool:
the tool is actually executed and logged, its result reaches the model, a search error is passed
through for disclosure, and the API returns 400 / 200 / 502 correctly.

## Live test results

Recorded with `gemini-2.5-flash` on a free-tier key (`SMOKE_DELAY=25 ./scripts/smoke.sh`):

- [`test-results/smoke-output.txt`](test-results/smoke-output.txt) — all 7 acceptance requests
  (6 × HTTP 200 with all six sections, 1 × HTTP 400 for the missing role; the bonus request produced an 8-week roadmap).
- [`test-results/server-log.txt`](test-results/server-log.txt) — actual Tavily executions and traces;
  35/35 cited URLs verified against search results.
- [`test-results/search-failure-output.txt`](test-results/search-failure-output.txt) and
  [`test-results/search-failure-server-log.txt`](test-results/search-failure-server-log.txt) — run with an
  invalid Tavily key: the tool returned `401`, and the agent disclosed that requirements could not be verified
  and listed no sources.

Free-tier Gemini keys allow ~15 requests/minute and each agent request makes several model calls, so use
`SMOKE_DELAY=20` (seconds between requests) to avoid `429` → `502` responses.

## Screenshots

Captured from a real Terminal session against the running server (`npm start`) with a live Gemini key.
Each image shows the request, the HTTP status and the response; `server-*` images show the server
terminal with actual tool-execution logs. No API keys are visible.

- [`01-frontend-react.png`](screenshots/01-frontend-react.png)
- [`02-backend-nodejs.png`](screenshots/02-backend-nodejs.png)
- [`03-server-tavily-tool-logs.png`](screenshots/03-server-tavily-tool-logs.png)
- [`04-ai-engineer-beginner.png`](screenshots/04-ai-engineer-beginner.png)
- [`05-berlin-location.png`](screenshots/05-berlin-location.png)
- [`06-missing-role-400.png`](screenshots/06-missing-role-400.png)
- [`07-bonus-8-weeks.png`](screenshots/07-bonus-8-weeks.png)
- [`08-server-tool-logs-all.png`](screenshots/08-server-tool-logs-all.png)
- [`09-search-failure-disclosed.png`](screenshots/09-search-failure-disclosed.png)
- [`10-server-search-failure-401.png`](screenshots/10-server-search-failure-401.png)
