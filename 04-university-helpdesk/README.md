# Assignment 04 — AI University Helpdesk Agent

A helpdesk agent that answers questions about university deadlines, attendance and policies by
**retrieving internal records through a custom LangChain tool** instead of guessing.
Built with `createAgent()`, Gemini (`ChatGoogle`), Zod and Express. No Tavily or web search.

## How it works

```
POST /helpdesk/chat {prompt}
  └─► Zod validation (400 if invalid)
  └─► agent.invoke ──► Gemini decides to call get_university_information({ topic })
                         └─► LangChain runs our JS lookup on the server (logged)
                    ◄── tool result { found, topic, information } / not-found
      Gemini applies the rule to the question (may call the tool several times)
  └─► final AI text only ──► { "response": "..." }
```

### The custom tool

| Name | Input (Zod) | Output |
| --- | --- | --- |
| `get_university_information` | `{ topic: string }` (trimmed, 1–60 chars) | `{ found: true, topic, information }` or `{ found: false, requestedTopic, message, availableTopics }` |

- `src/universityLookup.js` is plain JavaScript: case/whitespace normalisation, aliases
  (`exams` → `examination`, `fee` → `fees`, …) and plural/contained matching. Unknown topics return a
  not-found result — it never invents data.
- The system prompt lists only **topic names**, not the policy text, so answers must come from the tool.
  Changing `src/data/universityInformation.js` changes the answers without retraining anything.
- Every execution is logged: `[tool] get_university_information topic="fees" -> found "fees"`, followed by
  a full message trace.
- Rules prevent inventing consequences of low attendance or guaranteeing scholarships.

## Project structure

```
src/
  data/universityInformation.js  fictional starter data
  universityLookup.js            deterministic lookup (no AI)
  universityTool.js              tool() wrapper: name, description, Zod schema, logging
  prompt.js / agent.js           instructions + createAgent
  helpdeskService.js             agent.invoke, trace logging, final-text extraction
  agentUtils.js                  trace + final message helpers
  validation.js, app.js, server.js, config.js, llm.js, errors.js
test/                            offline tests (scripted model drives the real agent loop)
scripts/smoke.sh                 acceptance-test prompts
```

## Setup and run

```bash
npm install
cp .env.example .env     # add GOOGLE_API_KEY and GEMINI_MODEL (no Tavily key needed)
npm start                # http://localhost:3004
npm test
./scripts/smoke.sh
```

## API

### `POST /helpdesk/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, non-blank, ≤ 1000 chars |

```bash
curl -X POST http://localhost:3004/helpdesk/chat -H "Content-Type: application/json" \
  -d '{"prompt":"What happens if my attendance is 70%?"}'
```

**200** `{"response":"The university requires at least 75% attendance. Your attendance of 70% is below the threshold. Contact academic administration for guidance."}`
**400** `{"error":"Invalid request","details":["prompt: prompt must not be empty"]}`
**502** `{"error":"The helpdesk assistant is unavailable right now. Please try again later."}`

## Acceptance tests (`./scripts/smoke.sh`)

| Prompt | Expected behaviour | Tool call(s) |
| --- | --- | --- |
| Can I enter the library at 9 PM? | Yes — within 8 AM–10 PM | `library` |
| When must I pay fees? | December 5 | `fees` |
| Is 70% attendance enough? | No — below the 75% minimum | `attendance` |
| When are exams and fees due? | Exams Dec 15, fees Dec 5 | `examination` + `fees` |
| What is the hostel Wi-Fi password? | Not available in university records | not found |
| Guaranteed scholarship with 9.2 CGPA? | Eligible to apply, not guaranteed | `scholarship` |

Example terminal log:
```
[tool] get_university_information topic="examination" -> found "examination"
[tool] get_university_information topic="fees" -> found "fees"
[trace] ai -> tool_call get_university_information({"topic":"examination"})
```

## Offline tests (`npm test`)

Lookup normalisation/aliases/not-found; tool metadata, `tool.invoke` with valid and invalid arguments;
the prompt does not leak policy text; a scripted model drives the real agent through a two-topic question
(both tools executed and logged); API 400 / 200 / 502.

## Live test results

Recorded with `gemini-2.5-flash` on a free-tier key (`SMOKE_DELAY=22 ./scripts/smoke.sh`):

- [`test-results/smoke-output.txt`](test-results/smoke-output.txt) — all 6 acceptance prompts plus 2 paraphrases answered correctly (library 9 PM → yes; fees → December 5; 70% → below 75%; exams + fees → two tool calls; Wi-Fi password → not available; 9.2 CGPA → eligible to apply, not guaranteed); empty prompt → HTTP 400. The server log shows every `get_university_information` execution.
- [`test-results/server-log.txt`](test-results/server-log.txt) — server terminal log for the same run.

Free-tier Gemini keys allow ~15 requests/minute; set `SMOKE_DELAY` (seconds between requests) to avoid
`429` rate-limit errors, which the API correctly reports as `502`.

## Screenshots

Captured from a real Terminal session against the running server (`npm start`) with a live Gemini key.
Each image shows the request, the HTTP status and the response; `server-*` images show the server
terminal with actual tool-execution logs. No API keys are visible.

- [`01-library-9pm.png`](screenshots/01-library-9pm.png)
- [`02-fees-deadline.png`](screenshots/02-fees-deadline.png)
- [`03-attendance-70.png`](screenshots/03-attendance-70.png)
- [`04-exams-and-fees-multi-topic.png`](screenshots/04-exams-and-fees-multi-topic.png)
- [`05-server-tool-logs-multi-topic.png`](screenshots/05-server-tool-logs-multi-topic.png)
- [`06-hostel-wifi-not-available.png`](screenshots/06-hostel-wifi-not-available.png)
- [`07-scholarship-not-guaranteed.png`](screenshots/07-scholarship-not-guaranteed.png)
- [`08-paraphrase-library-close.png`](screenshots/08-paraphrase-library-close.png)
- [`09-empty-prompt-400.png`](screenshots/09-empty-prompt-400.png)
- [`10-server-tool-logs-all.png`](screenshots/10-server-tool-logs-all.png)
