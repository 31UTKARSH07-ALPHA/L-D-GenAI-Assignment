import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createApp } from '../src/app.js';
import { createSupportService } from '../src/supportService.js';
import { startServer, fakeGeminiClient } from './helpers.js';

const valid = { customerName: 'Rahul', complaint: 'I received a damaged product yesterday.', tone: 'professional' };

async function setup(behaviour) {
  const client = fakeGeminiClient(behaviour);
  const service = createSupportService({ client, model: 'test-model' });
  const server = await startServer(createApp({ supportService: service }));
  return { client, ...server };
}

test('200 returns only the generated text in `response`', async () => {
  const { client, post, close } = await setup(() => ({ text: '  Dear Rahul, ...  ', candidates: [] }));
  const res = await post('/support/reply', valid);
  assert.equal(res.status, 200);
  assert.deepEqual(res.body, { response: 'Dear Rahul, ...' });
  assert.equal(client.calls[0].model, 'test-model');
  assert.ok(client.calls[0].config.systemInstruction.includes('seven days'));
  await close();
});

test('400 for invalid input and the model is never called', async () => {
  const { client, post, close } = await setup(() => ({ text: 'x' }));
  for (const body of [{ ...valid, complaint: '' }, { ...valid, tone: 'rude' }, {}, ['array']]) {
    assert.equal((await post('/support/reply', body)).status, 400);
  }
  assert.equal((await post('/support/reply', '{bad json', true)).status, 400);
  assert.equal(client.calls.length, 0);
  await close();
});

test('502 when Gemini throws or returns empty text', async () => {
  let mode = 'throw';
  const { post, close } = await setup(() => {
    if (mode === 'throw') throw new Error('network down');
    return { text: '   ' };
  });
  const failed = await post('/support/reply', valid);
  assert.equal(failed.status, 502);
  assert.ok(!JSON.stringify(failed.body).includes('network down'), 'error details are not leaked');
  mode = 'empty';
  assert.equal((await post('/support/reply', valid)).status, 502);
  await close();
});
