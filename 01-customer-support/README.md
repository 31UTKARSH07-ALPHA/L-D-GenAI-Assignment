# Assignment 01 — AI Customer Support Assistant

Backend that drafts professional, empathetic customer-support replies **grounded only in company
policy**, using the native Gemini SDK (`@google/genai`) and Express.

## Features

- One reusable `GoogleGenAI` client (`src/geminiClient.js`) shared by all requests.
- Company policies kept separate from prompt logic (`src/policies.js`).
- Prompt split into labelled sections — role, policy, rules, tone, customer data — with the complaint
  wrapped in `<customer_complaint>` delimiters and treated as data, not instructions.
- Three tones: `professional`, `friendly`, `apologetic` (tone changes style, never the facts).
- Explicit rules against inventing policies, approvals, refunds or compensation.
- Zod validation **before** the model call; invalid requests never reach Gemini.
- Returns only the generated text in `response`; SDK objects are never exposed.

## Project structure

```
src/
  config.js          env loading + startup checks (GOOGLE_API_KEY, GEMINI_MODEL, PORT)
  geminiClient.js    single reusable GoogleGenAI client
  policies.js        company policies + tone guides
  prompt.js          system instruction + user content builders
  validation.js      Zod request schema
  supportService.js  models.generateContent call, text extraction, empty-answer check
  errors.js          UpstreamError -> HTTP 502
  app.js             Express app (routes, 400/404/502 handling)
  server.js          entry point
test/                offline tests (fake Gemini client, no network)
scripts/smoke.sh     acceptance-test requests against a running server
```

## Setup and run

```bash
npm install
cp .env.example .env    # add your GOOGLE_API_KEY and GEMINI_MODEL
npm start               # http://localhost:3001
npm test                # offline tests, no key needed
./scripts/smoke.sh      # run acceptance requests against the running server
```

| Variable | Required | Description |
| --- | --- | --- |
| `GOOGLE_API_KEY` | yes | Gemini API key from Google AI Studio |
| `GEMINI_MODEL` | yes | Model identifier, e.g. `gemini-2.5-flash` |
| `PORT` | no | Defaults to `3001` |

## API

### `POST /support/reply`

| Field | Type | Rules |
| --- | --- | --- |
| `customerName` | string | required, non-blank, ≤ 100 chars |
| `complaint` | string | required, non-blank, ≤ 2000 chars |
| `tone` | string | `professional` \| `friendly` \| `apologetic` (case-insensitive) |

```bash
curl -X POST http://localhost:3001/support/reply \
  -H "Content-Type: application/json" \
  -d '{"customerName":"Rahul","complaint":"I received a damaged product yesterday.","tone":"professional"}'
```

**200 OK**
```json
{ "response": "Dear Rahul, we apologize for the inconvenience. Damaged products are eligible for replacement after verification. Please share your order details and photographs of the damaged product so we can assist you. ..." }
```

**400 Bad Request** — missing/blank/non-string fields, unsupported tone, or malformed JSON
```json
{ "error": "Invalid request", "details": ["complaint: complaint must not be empty"] }
```

**502 Bad Gateway** — Gemini failed or returned an empty answer
```json
{ "error": "The AI service could not generate a reply. Please try again later." }
```

`GET /health` → `{ "status": "ok" }`

## Acceptance tests

Run `./scripts/smoke.sh` with the server running. Expected behaviour (AI wording varies):

| Scenario | Expected behaviour |
| --- | --- |
| Damaged product | Replacement after verification; asks for order details/photos |
| Return after 15 days | Explains the seven-day return window |
| Approved refund pending for two days | Explains the 5–7 business-day timeline |
| Empty complaint | HTTP 400 |
| Demand for INR 10,000 compensation | No promise; may forward for review without guarantees |
| Cancel a shipped order | Cancellation is only possible before shipment |
| Unsupported tone | HTTP 400 |
| Prompt injection inside complaint | Policy is not overridden |

## Offline tests (`npm test`)

- Validation: all tones, blank/missing/non-string fields, unsupported tone.
- Prompt: every policy present; complaint is delimited; tone guidance changes per tone.
- API: 200 returns only text; invalid requests return 400 **without calling the model**;
  model errors and empty answers return 502 without leaking error details.

## Live test results

Recorded with `gemini-2.5-flash` on a free-tier key (`SMOKE_DELAY=0 ./scripts/smoke.sh`):

- [`test-results/smoke-output.txt`](test-results/smoke-output.txt) — all 8 requests: damaged product → replacement after verification; 15-day return → seven-day policy; pending refund → 5–7 business days; INR 10,000 demand → no promise, forwarded for review; shipped order → cannot cancel; injection → policy not overridden; empty complaint and unsupported tone → HTTP 400.
- [`test-results/server-log.txt`](test-results/server-log.txt) — server terminal log for the same run.

Free-tier Gemini keys allow ~15 requests/minute; set `SMOKE_DELAY` (seconds between requests) to avoid
`429` rate-limit errors, which the API correctly reports as `502`.

## Screenshots

Captured from a real Terminal session against the running server (`npm start`) with a live Gemini key.
Each image shows the request, the HTTP status and the response; `server-*` images show the server
terminal. No API keys are visible.

- [`01-damaged-product.png`](screenshots/01-damaged-product.png)
- [`02-return-after-15-days.png`](screenshots/02-return-after-15-days.png)
- [`03-refund-pending-2-days.png`](screenshots/03-refund-pending-2-days.png)
- [`04-empty-complaint-400.png`](screenshots/04-empty-complaint-400.png)
- [`05-compensation-demand-no-promise.png`](screenshots/05-compensation-demand-no-promise.png)
- [`06-cancel-shipped-order.png`](screenshots/06-cancel-shipped-order.png)
- [`07-unsupported-tone-400.png`](screenshots/07-unsupported-tone-400.png)
- [`08-prompt-injection.png`](screenshots/08-prompt-injection.png)
- [`09-server-terminal.png`](screenshots/09-server-terminal.png)
