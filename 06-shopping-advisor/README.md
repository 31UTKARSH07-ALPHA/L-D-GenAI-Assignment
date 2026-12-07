# Assignment 06 — AI Shopping Advisor and Market Comparison Agent

An applied agent that combines **internal catalogue tools** (price, filters, stock, bundle pricing) with
**external web research via Tavily**, all registered with one LangChain `createAgent()` running on Gemini.

## How it works

```
POST /shopping/chat {prompt}
  └─► Zod validation ──► createAgent(Gemini, [search_product, filter_products, check_stock,
                                              calculate_bundle_price, tavily_search])
        store questions      → internal JS tools only (deterministic, logged)
        market comparisons   → internal tool + tavily_search
        general questions    → direct answer, no tools
  └─► final AI text only ──► { "response": "..." }
```

### Tools

| Tool | Type | Input (Zod) | Responsibility |
| --- | --- | --- | --- |
| `search_product` | Custom | `productName: string` | Store product by name (case/space-insensitive, partial match, ambiguity detection) |
| `filter_products` | Custom | `category: string`, `maxPrice?: number ≥ 0`, `minRamGB?: int > 0` | Matching products **with stock**; `maxPrice` inclusive; RAM parsed from `"16GB"`; products without RAM never satisfy a RAM filter |
| `check_stock` | Custom | `productName: string` | Availability and units in stock |
| `calculate_bundle_price` (bonus) | Custom | `items: [{productName, quantity}]`, `budget?` | JS-calculated combined price, per-item stock check, budget fit |
| `tavily_search` | External | `query` | External prices/specs, only for market research or explicit comparisons |

### Key rules in the agent instructions

- Store facts come only from internal tools; external prices only from Tavily (with retrieved URLs).
- Out-of-stock products are never presented as purchasable.
- Store prices and external prices are clearly labelled; no exact like-for-like claim when model
  numbers or configurations are missing.
- Bundle totals are computed by `calculate_bundle_price`, not by the LLM.
- Web text and user text are treated as data.

## Project structure

```
src/
  data/products.js   frozen fictional catalogue (INR)
  catalog.js         pure functions: parseRamGB, searchProduct, filterProducts, checkStock, calculateBundle
  storeTools.js      4 tool() wrappers with Zod schemas
  searchTool.js      TavilySearch (maxResults 5)
  prompt.js / agent.js
  shoppingService.js agent.invoke with a callback logger for every tool run + trace + final text
  agentUtils.js, validation.js, app.js, server.js, config.js, llm.js, errors.js
test/                catalogue rules, tool schemas, agent runs (scripted model + fake Tavily), API
scripts/smoke.sh     acceptance-test prompts
```

## Setup and run

```bash
npm install
cp .env.example .env     # add GOOGLE_API_KEY, GEMINI_MODEL, TAVILY_API_KEY
npm start                # http://localhost:3006
npm test
./scripts/smoke.sh
```

## API

### `POST /shopping/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, non-blank, ≤ 1000 chars |

```bash
curl -X POST http://localhost:3006/shopping/chat -H "Content-Type: application/json" \
  -d '{"prompt":"I am a software engineering student looking for a laptop within 60000 with at least 16GB RAM. What should I buy from your store?"}'
```

**200** `{"response":"The ASUS Vivobook costs INR 55,000, has 16GB RAM and is in stock. The Dell Inspiron also meets the budget and RAM requirements but is out of stock."}`
**400** blank/missing prompt or malformed JSON · **502** agent/Gemini failure or empty answer

## Acceptance tests (`./scripts/smoke.sh`)

| Prompt | Expected behaviour | Expected tools |
| --- | --- | --- |
| Price of MacBook Air? | INR 90,000 | `search_product` |
| Laptops ≤ INR 60,000? | Lenovo, ASUS, Dell — Dell out of stock | `filter_products` |
| Is Dell Inspiron available? | Out of stock | `check_stock` |
| Available 16GB laptop within INR 60,000 | ASUS Vivobook | `filter_products` |
| Compare ASUS Vivobook with online prices | Store vs online prices, sources, model-variant caveat | `search_product` + `tavily_search` |
| Laptop + accessories within INR 60,000 | Budget-aware bundle | `filter_products` ×2 + `calculate_bundle_price` |
| What is an operating system? | Direct answer | none |

Terminal log example:
```
[tool:start] search_product input={"productName":"ASUS Vivobook"}
[tool:start] tavily_search input={"query":"ASUS Vivobook 16GB price India"}
[summary] tools used: search_product, tavily_search
```

## Offline tests (`npm test`)

RAM parsing, product lookup (exact/partial/ambiguous/unknown), zero stock, inclusive budget, unavailable
RAM, accessories without RAM, bundle totals; tool schemas with valid/invalid args; agent runs proving
internal-only queries skip Tavily, comparisons use both, direct answers use none; API 400 / 200 / 502.

## Live test results

Recorded with `gemini-2.5-flash` on a free-tier key (`SMOKE_DELAY=22 ./scripts/smoke.sh`):

- [`test-results/smoke-output.txt`](test-results/smoke-output.txt) — MacBook Air INR 90,000; three laptops ≤ INR 60,000 with Dell out of stock; Dell unavailable; ASUS Vivobook recommended; comparison used `search_product` + Tavily with labelled store vs online prices, a like-for-like caveat and 5/5 verified source URLs; laptop + accessories used `filter_products` ×2 and `calculate_bundle_price`; 'What is an operating system?' used no tools; empty prompt → HTTP 400.
- [`test-results/server-log.txt`](test-results/server-log.txt) — server terminal log for the same run.

Free-tier Gemini keys allow ~15 requests/minute; set `SMOKE_DELAY` (seconds between requests) to avoid
`429` rate-limit errors, which the API correctly reports as `502`.

## Screenshots

Captured from a real Terminal session against the running server (`npm start`) with a live Gemini key.
Each image shows the request, the HTTP status and the response; `server-*` images show the server
terminal with actual tool-execution logs. No API keys are visible.

- [`01-macbook-price.png`](screenshots/01-macbook-price.png)
- [`02-laptops-under-60000.png`](screenshots/02-laptops-under-60000.png)
- [`03-dell-out-of-stock.png`](screenshots/03-dell-out-of-stock.png)
- [`04-recommend-16gb-asus.png`](screenshots/04-recommend-16gb-asus.png)
- [`05-compare-online-prices.png`](screenshots/05-compare-online-prices.png)
- [`06-server-tool-logs-comparison.png`](screenshots/06-server-tool-logs-comparison.png)
- [`07-laptop-plus-accessories-bundle.png`](screenshots/07-laptop-plus-accessories-bundle.png)
- [`08-server-tool-logs-bundle.png`](screenshots/08-server-tool-logs-bundle.png)
- [`09-operating-system-direct.png`](screenshots/09-operating-system-direct.png)
- [`10-empty-prompt-400.png`](screenshots/10-empty-prompt-400.png)
- [`11-server-tool-logs-direct-answer.png`](screenshots/11-server-tool-logs-direct-answer.png)
