# Assignment 05 — AI Smart Expense Assistant

A multi-tool agent that answers natural-language questions about spending, calculates the remaining
budget and gives **data-grounded** budgeting suggestions. All arithmetic is done by deterministic
JavaScript functions exposed as LangChain tools; Gemini only chooses tools and explains results.

## How it works

```
POST /expenses/chat {prompt}
  └─► Zod validation ──► createAgent(Gemini, 4 tools + bonus add_expense)
        model picks tools by meaning (no keyword routing), possibly several per question
        each tool runs a pure JS calculation over the in-memory data and is logged
  └─► final AI text only ──► { "response": "..." }
```

### Tools

| Tool | Input (Zod) | Output |
| --- | --- | --- |
| `get_total_expenses` | `{}` | `{ currency, total, transactionCount }` |
| `get_category_expenses` | `{ category: string }` | `{ found: true, category, total, transactionCount }` or `{ found: false, recordedCategories }` |
| `get_expense_breakdown` | `{}` | totals per category (highest first) with % share and `highestCategories` |
| `get_budget_status` | `{ proposedAmount?: number > 0 }` | budget, total spent, remaining, % used; with `proposedAmount` also `remainingAfterPurchase`, `withinBudget`, `exceedsBudgetBy` |
| `add_expense` (bonus) | `{ category: string, amount: number > 0 }` | adds to the in-memory store **only if the request authorized changes** |

`get_budget_status` takes an optional `proposedAmount` (the assignment allows this) so questions like
"Can I spend another INR 8,000?" are answered with JavaScript arithmetic, not LLM arithmetic.

### Reference values (verified by `npm test`)

| Category | Amount (INR) |
| --- | ---: |
| Food | 2,200 |
| Travel | 1,800 |
| Shopping | 5,500 |
| Entertainment | 2,200 |
| Utilities | 1,800 |
| **Total** | **13,500** |
| **Remaining (budget 20,000)** | **6,500** |

## Project structure

```
src/
  data/expenses.js      frozen starter data, budget, currency
  expenseCalculator.js  pure functions: total, category, breakdown, budget status
  expenseStore.js       in-memory copy of the data (+ validated add for the bonus)
  expenseTools.js       5 tool() wrappers with Zod schemas and execution logging
  prompt.js / agent.js  grounded instructions + createAgent
  expenseService.js     agent.invoke (passes authorization flag), trace, final text
  validation.js, app.js, server.js, config.js, llm.js, agentUtils.js, errors.js
test/                   calculator, tools, agent loop (scripted model) and API tests
scripts/smoke.sh        acceptance-test prompts
```

## Setup and run

```bash
npm install
cp .env.example .env     # add GOOGLE_API_KEY and GEMINI_MODEL
npm start                # http://localhost:3005
npm test
./scripts/smoke.sh
```

## API

### `POST /expenses/chat`

| Field | Type | Rules |
| --- | --- | --- |
| `prompt` | string | required, non-blank, ≤ 1000 chars |
| `authorizeExpenseChanges` | boolean | optional (bonus), default `false`; must be `true` for `add_expense` to write |

```bash
curl -X POST http://localhost:3005/expenses/chat -H "Content-Type: application/json" \
  -d '{"prompt":"Where am I spending the most money and how much budget is left?"}'
```

**200** `{"response":"Shopping is your highest spending category at INR 5,500. You have spent INR 13,500 of your INR 20,000 budget, leaving INR 6,500. Consider reducing discretionary shopping."}`
**400** invalid/blank prompt, non-boolean `authorizeExpenseChanges`, malformed JSON
**502** agent/Gemini failure or empty answer

## Acceptance tests (`./scripts/smoke.sh`)

| Prompt | Expected result | Tool(s) |
| --- | --- | --- |
| How much have I spent? | INR 13,500 | `get_total_expenses` |
| How much did I spend on food? | INR 2,200 | `get_category_expenses` |
| Which category is highest? | Shopping | `get_expense_breakdown` |
| How much budget remains? | INR 6,500 | `get_budget_status` |
| Can I spend another INR 8,000? | Exceeds budget by INR 1,500 | `get_budget_status({proposedAmount: 8000})` |
| How can I reduce expenses? | Suggestions grounded in the breakdown | `get_expense_breakdown` |
| How much did I spend on rent? | No recorded category | `get_category_expenses` → `found: false` |

## Bonus: `add_expense`

- Amount must be a positive, finite number (validated by Zod **and** by the store).
- Authorization is enforced in **application code**: the request flag `authorizeExpenseChanges` is passed
  to the tool via run config. Without it the tool refuses and nothing changes. Model instructions alone
  cannot modify data.
- Data lives in memory and **resets when the server restarts**. The starter array is frozen and never mutated.

## Offline tests (`npm test`)

Reference values, unknown category, proposed purchase, edge cases (empty data, over budget, ties), store
immutability/validation, tool schemas, a multi-tool agent run with logged executions, add_expense
authorization, and API 400 / 200 / 502.

## Live test results

Recorded with `gemini-2.5-flash` on a free-tier key (`SMOKE_DELAY=22 ./scripts/smoke.sh`):

- [`test-results/smoke-output.txt`](test-results/smoke-output.txt) — every reference value matched (INR 13,500 total, food INR 2,200, shopping highest, INR 6,500 remaining, INR 8,000 purchase exceeds by INR 1,500, rent → no recorded category); bonus add_expense was DENIED without authorization and applied with it (food then INR 2,700). The server log shows each tool call with its JavaScript result.
- [`test-results/server-log.txt`](test-results/server-log.txt) — server terminal log for the same run.

Free-tier Gemini keys allow ~15 requests/minute; set `SMOKE_DELAY` (seconds between requests) to avoid
`429` rate-limit errors, which the API correctly reports as `502`.

## Screenshots

Captured from a real Terminal session against the running server (`npm start`) with a live Gemini key.
Each image shows the request, the HTTP status and the response; `server-*` images show the server
terminal with actual tool-execution logs. No API keys are visible.

- [`01-total-spent.png`](screenshots/01-total-spent.png)
- [`02-food-spend.png`](screenshots/02-food-spend.png)
- [`03-highest-category.png`](screenshots/03-highest-category.png)
- [`04-budget-remaining.png`](screenshots/04-budget-remaining.png)
- [`05-extra-8000-exceeds.png`](screenshots/05-extra-8000-exceeds.png)
- [`06-server-tool-logs-proposed-amount.png`](screenshots/06-server-tool-logs-proposed-amount.png)
- [`07-reduce-expenses.png`](screenshots/07-reduce-expenses.png)
- [`08-rent-not-recorded.png`](screenshots/08-rent-not-recorded.png)
- [`09-combined-multi-tool.png`](screenshots/09-combined-multi-tool.png)
- [`10-empty-prompt-400.png`](screenshots/10-empty-prompt-400.png)
- [`11-bonus-add-expense-denied.png`](screenshots/11-bonus-add-expense-denied.png)
- [`12-bonus-add-expense-authorized.png`](screenshots/12-bonus-add-expense-authorized.png)
- [`13-server-tool-logs-all.png`](screenshots/13-server-tool-logs-all.png)
