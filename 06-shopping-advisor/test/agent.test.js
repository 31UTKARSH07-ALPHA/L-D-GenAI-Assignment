import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tool } from 'langchain';
import { z } from 'zod';
import { createStoreTools } from '../src/storeTools.js';
import { createShoppingAgent } from '../src/agent.js';
import { createShoppingService } from '../src/shoppingService.js';
import { createApp } from '../src/app.js';
import { ScriptedChatModel, callTools, answer } from './fakeModel.js';
import { startServer } from './helpers.js';

const fakeTavily = (payload) => {
  const queries = [];
  return {
    queries,
    tool: tool(async ({ query }) => { queries.push(query); return JSON.stringify(payload); }, {
      name: 'tavily_search', description: 'web search', schema: z.object({ query: z.string() }),
    }),
  };
};

const run = async (steps, tavily = fakeTavily({ results: [] })) => {
  const logs = [];
  const model = new ScriptedChatModel(steps);
  const agent = createShoppingAgent({ model, tools: [...createStoreTools(), tavily.tool] });
  const text = await createShoppingService({ agent, log: (l) => logs.push(l) }).chat('q');
  return { text, logs, model, tavily };
};

test('tool schemas: valid and invalid argument objects', async () => {
  const [search, filter, stock, bundle] = createStoreTools();
  assert.deepEqual([search.name, filter.name, stock.name, bundle.name], ['search_product', 'filter_products', 'check_stock', 'calculate_bundle_price']);
  assert.equal(JSON.parse(await filter.invoke({ category: 'laptop', maxPrice: 60000, minRamGB: 16 })).count, 2);
  await assert.rejects(() => filter.invoke({ category: 'laptop', maxPrice: -1 }));
  await assert.rejects(() => filter.invoke({ category: 'laptop', minRamGB: 0 }));
  await assert.rejects(() => search.invoke({ productName: '' }));
  assert.equal(JSON.parse(await bundle.invoke({ items: [{ productName: 'Logitech Mouse' }] })).total, 1500, 'quantity defaults to 1');
  await assert.rejects(() => bundle.invoke({ items: [] }));
});

test('internal query uses store tools only (no web search) and logs execution', async () => {
  const { text, logs, tavily } = await run([
    callTools(['filter_products', { category: 'laptop', maxPrice: 60000, minRamGB: 16 }]),
    (messages) => {
      const evidence = messages.map((m) => String(m.content)).join(' ');
      assert.match(evidence, /"name":"Dell Inspiron".*"inStock":false/);
      return answer('ASUS Vivobook (INR 55,000, 16GB) is in stock. Dell Inspiron is currently out of stock.');
    },
  ]);
  assert.match(text, /ASUS Vivobook/);
  assert.equal(tavily.queries.length, 0);
  assert.ok(logs.some((l) => l.startsWith('[tool:start] filter_products')));
});

test('comparison uses the internal tool AND Tavily in one run', async () => {
  const tavily = fakeTavily({ results: [{ url: 'https://shop.example/asus-vivobook-15', content: 'ASUS Vivobook 15 ... Rs 52,990' }] });
  const { logs } = await run([
    callTools(['search_product', { productName: 'ASUS Vivobook' }], ['tavily_search', { query: 'ASUS Vivobook 16GB price India' }]),
    answer('Store price: INR 55,000. Online: ~INR 52,990 (https://shop.example/asus-vivobook-15) — model variant may differ.'),
  ], tavily);
  assert.equal(tavily.queries.length, 1);
  assert.ok(logs.some((l) => l.startsWith('[tool:start] search_product')));
  assert.ok(logs.some((l) => l.startsWith('[tool:start] tavily_search')));
  assert.ok(logs.some((l) => l === '[summary] tools used: search_product, tavily_search'));
});

test('direct LLM answer without tools is supported', async () => {
  const { text, logs } = await run([answer('An operating system manages hardware and software resources.')]);
  assert.match(text, /operating system/);
  assert.ok(logs.includes('[summary] tools used: none (direct answer)'));
});

test('API: 400 / 200 / 502', async () => {
  let behaviour = async () => ({ messages: [answer('MacBook Air costs INR 90,000.')] });
  let calls = 0;
  const agent = { invoke: async () => { calls++; return behaviour(); } };
  const { post, close } = await startServer(createApp({ shoppingService: createShoppingService({ agent, log: () => {} }) }));
  assert.equal((await post('/shopping/chat', {})).status, 400);
  assert.equal((await post('/shopping/chat', { prompt: '' })).status, 400);
  assert.equal(calls, 0);
  assert.deepEqual((await post('/shopping/chat', { prompt: 'Price of MacBook Air?' })).body, { response: 'MacBook Air costs INR 90,000.' });
  behaviour = async () => { throw new Error('429'); };
  assert.equal((await post('/shopping/chat', { prompt: 'x' })).status, 502);
  await close();
});
