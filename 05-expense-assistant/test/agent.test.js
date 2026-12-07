import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createExpenseStore } from '../src/expenseStore.js';
import { createExpenseTools } from '../src/expenseTools.js';
import { createExpenseAgent } from '../src/agent.js';
import { createExpenseService } from '../src/expenseService.js';
import { createApp } from '../src/app.js';
import { ScriptedChatModel, callTools, answer } from './fakeModel.js';
import { startServer } from './helpers.js';

const toolsByName = (tools) => Object.fromEntries(tools.map((t) => [t.name, t]));

test('tools: names, schemas and deterministic outputs', async () => {
  const t = toolsByName(createExpenseTools({ store: createExpenseStore(), log: () => {} }));
  assert.deepEqual(Object.keys(t), ['get_total_expenses', 'get_category_expenses', 'get_expense_breakdown', 'get_budget_status', 'add_expense']);
  assert.equal(JSON.parse(await t.get_total_expenses.invoke({})).total, 13500);
  assert.equal(JSON.parse(await t.get_category_expenses.invoke({ category: 'food' })).total, 2200);
  assert.equal(JSON.parse(await t.get_category_expenses.invoke({ category: 'rent' })).found, false);
  assert.equal(JSON.parse(await t.get_budget_status.invoke({ proposedAmount: 8000 })).proposedPurchase.exceedsBudgetBy, 1500);
  await assert.rejects(() => t.get_category_expenses.invoke({ category: 3 }));
  await assert.rejects(() => t.get_budget_status.invoke({ proposedAmount: -1 }));
});

test('agent runs multiple tools for a combined question and logs each execution', async () => {
  const logs = [];
  const model = new ScriptedChatModel([
    callTools(['get_expense_breakdown', {}], ['get_budget_status', {}]),
    (messages) => {
      const evidence = messages.map((m) => String(m.content)).join(' ');
      assert.match(evidence, /"highestCategories":\["shopping"\]/);
      assert.match(evidence, /"remaining":6500/);
      return answer('Shopping is highest at INR 5,500. You have INR 6,500 left of INR 20,000.');
    },
  ]);
  const agent = createExpenseAgent({ model, tools: createExpenseTools({ store: createExpenseStore(), log: (l) => logs.push(l) }) });
  const text = await createExpenseService({ agent, log: () => {} }).chat({ prompt: 'Where am I spending most and how much is left?' });
  assert.match(text, /INR 6,500/);
  assert.equal(logs.length, 2);
  assert.ok(logs[0].startsWith('[tool] get_expense_breakdown'));
  assert.ok(logs[1].startsWith('[tool] get_budget_status'));
});

test('bonus add_expense: denied without authorization, applied with it', async () => {
  const store = createExpenseStore();
  const run = (authorizeExpenseChanges) => {
    const model = new ScriptedChatModel([callTools(['add_expense', { category: 'food', amount: 300 }]), answer('done')]);
    const agent = createExpenseAgent({ model, tools: createExpenseTools({ store, log: () => {} }) });
    return createExpenseService({ agent, log: () => {} }).chat({ prompt: 'Add 300 for food', authorizeExpenseChanges });
  };
  await run(false);
  assert.equal(store.all().length, 10, 'model instructions alone cannot modify data');
  await run(true);
  assert.equal(store.all().length, 11);
  assert.deepEqual(store.all().at(-1), { id: 11, category: 'food', amount: 300 });
});

test('API: validation, 200 text only, 502 on failure', async () => {
  let seen;
  let behaviour = async () => ({ messages: [answer('You have spent INR 13,500.')] });
  const agent = { invoke: async (input, config) => { seen = config; return behaviour(); } };
  const { post, close } = await startServer(createApp({ expenseService: createExpenseService({ agent, log: () => {} }) }));

  assert.equal((await post('/expenses/chat', { prompt: ' ' })).status, 400);
  assert.equal((await post('/expenses/chat', { prompt: 'x', authorizeExpenseChanges: 'yes' })).status, 400);
  assert.equal(seen, undefined, 'agent not called for invalid input');

  const ok = await post('/expenses/chat', { prompt: 'How much have I spent?' });
  assert.deepEqual(ok.body, { response: 'You have spent INR 13,500.' });
  assert.equal(seen.configurable.allowExpenseChanges, false);

  behaviour = async () => { throw new Error('boom'); };
  assert.equal((await post('/expenses/chat', { prompt: 'x' })).status, 502);
  await close();
});
