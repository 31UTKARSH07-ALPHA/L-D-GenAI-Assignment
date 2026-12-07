import { assertConfig, config } from './config.js';
import { getChatModel } from './llm.js';
import { createExpenseStore } from './expenseStore.js';
import { createExpenseTools } from './expenseTools.js';
import { createExpenseAgent } from './agent.js';
import { createExpenseService } from './expenseService.js';
import { createApp } from './app.js';

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const store = createExpenseStore();
const agent = createExpenseAgent({ model: getChatModel(), tools: createExpenseTools({ store }) });
const app = createApp({ expenseService: createExpenseService({ agent }) });

app.listen(config.port, () => {
  console.log(`Smart Expense Assistant listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model} | Gemini key loaded: yes | Data: in-memory (resets on restart)`);
});
