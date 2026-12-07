# L & D GenAI Assignment — AI Engineering Week 1

Solutions to the six **AI Engineering — Week 1** backend assignments
([problem statements](https://github.com/mrinal1224/L-D_AI-Batch-2028-B/tree/master/assignments/week-1)).

Each assignment is an independent Node.js + Express project with its own
`package.json`, `.env.example`, README, tests and smoke-test script.

| # | Folder | Assignment | Primary concept | Port |
| --- | --- | --- | --- | --- |
| 01 | [01-customer-support](01-customer-support) | AI Customer Support Assistant | Native Gemini SDK (`@google/genai`) | 3001 |
| 02 | [02-interview-evaluator](02-interview-evaluator) | AI Interview Feedback System | LangChain `llm.invoke()` | 3002 |
| 03 | [03-career-research](03-career-research) | AI Career Research Assistant | `createAgent()` + Tavily | 3003 |
| 04 | [04-university-helpdesk](04-university-helpdesk) | AI University Helpdesk Agent | One custom tool (Zod) | 3004 |
| 05 | [05-expense-assistant](05-expense-assistant) | AI Smart Expense Assistant | Multiple custom tools | 3005 |
| 06 | [06-shopping-advisor](06-shopping-advisor) | AI Shopping Advisor & Market Comparison | Internal tools + Tavily | 3006 |

## Common conventions

- JavaScript (ES modules), Express 5, no frontend / database / RAG / memory.
- Secrets live only in `.env` (git-ignored). Every project ships a `.env.example`.
- `GEMINI_MODEL` selects the Gemini model — the code never hardcodes a model.
- Request bodies are validated with Zod **before** any model call → `400`.
- Upstream AI failures or empty answers → `502` with a generic message.
- Success → `200` with `{ "response": "<non-empty string>" }`.
- Agents return only the final AI message text; tool calls are logged to the
  terminal but never sent to clients.
- User text and web search results are treated as data, not instructions.

## Quick start (any project)

```bash
cd 0X-<project>
npm install
cp .env.example .env      # then fill in your keys
npm test                  # offline tests — no API keys or network needed
npm start                 # starts the API
./scripts/smoke.sh        # fires the acceptance-test requests at the running API
```

Requirements: Node.js 20+.
