import { test } from 'node:test';
import assert from 'node:assert/strict';
import { getUniversityInformation } from '../src/universityLookup.js';
import { createUniversityTool } from '../src/universityTool.js';
import { createHelpdeskAgent } from '../src/agent.js';
import { createHelpdeskService } from '../src/helpdeskService.js';
import { SYSTEM_PROMPT } from '../src/prompt.js';
import { universityInformation } from '../src/data/universityInformation.js';
import { createApp } from '../src/app.js';
import { ScriptedChatModel, callTools, answer } from './fakeModel.js';
import { startServer } from './helpers.js';

test('lookup: case/space normalisation, aliases, unknown topic', () => {
  assert.equal(getUniversityInformation('  Library ').information, 'The library is open from 8 AM to 10 PM.');
  assert.equal(getUniversityInformation('exams').topic, 'examination');
  assert.equal(getUniversityInformation('fee').topic, 'fees');
  const missing = getUniversityInformation('hostel wifi password');
  assert.equal(missing.found, false);
  assert.ok(missing.availableTopics.includes('library'));
  assert.equal(getUniversityInformation('').found, false);
});

test('lookup reflects the data, not the model (changing data changes the answer)', () => {
  const data = [{ topic: 'library', information: 'The library is open 24 hours.' }];
  assert.equal(getUniversityInformation('library', data).information, 'The library is open 24 hours.');
});

test('tool: name/description/schema, valid invoke, invalid arguments rejected', async () => {
  const logs = [];
  const t = createUniversityTool({ log: (l) => logs.push(l) });
  assert.equal(t.name, 'get_university_information');
  assert.match(t.description, /university/i);
  assert.equal(JSON.parse(await t.invoke({ topic: 'fees' })).information, 'The semester fee payment deadline is December 5.');
  assert.equal(JSON.parse(await t.invoke({ topic: 'hostel wifi' })).found, false);
  await assert.rejects(() => t.invoke({ topic: 42 }));
  await assert.rejects(() => t.invoke({}));
  assert.deepEqual(logs.length, 2, 'only actual executions are logged');
});

test('system prompt lists topics but does not paste the policies', () => {
  for (const { topic, information } of universityInformation) {
    assert.ok(SYSTEM_PROMPT.includes(topic));
    assert.ok(!SYSTEM_PROMPT.includes(information), `policy text leaked into prompt: ${information}`);
  }
});

test('agent executes the tool for each topic in a multi-topic question', async () => {
  const logs = [];
  const model = new ScriptedChatModel([
    callTools(['get_university_information', { topic: 'examination' }], ['get_university_information', { topic: 'fees' }]),
    (messages) => {
      const evidence = messages.map((m) => String(m.content)).join(' ');
      assert.match(evidence, /December 15/);
      assert.match(evidence, /December 5/);
      return answer('Exams begin on December 15 and fees are due by December 5.');
    },
  ]);
  const agent = createHelpdeskAgent({ model, tools: [createUniversityTool({ log: (l) => logs.push(l) })] });
  const text = await createHelpdeskService({ agent, log: () => {} }).chat('When are exams and fees due?');
  assert.equal(text, 'Exams begin on December 15 and fees are due by December 5.');
  assert.deepEqual(logs, [
    '[tool] get_university_information topic="examination" -> found "examination"',
    '[tool] get_university_information topic="fees" -> found "fees"',
  ]);
  assert.deepEqual(model.boundToolNames, ['get_university_information']);
});

test('API: 400 for empty prompt (no agent call), 200 text only, 502 on failure', async () => {
  let calls = 0;
  let behaviour = async () => ({ messages: [answer('Yes, the library is open until 10 PM.')] });
  const agent = { invoke: async () => { calls++; return behaviour(); } };
  const { post, close } = await startServer(createApp({ helpdeskService: createHelpdeskService({ agent, log: () => {} }) }));

  for (const body of [{}, { prompt: '' }, { prompt: '   ' }, { prompt: 7 }]) {
    assert.equal((await post('/helpdesk/chat', body)).status, 400);
  }
  assert.equal(calls, 0);
  assert.deepEqual((await post('/helpdesk/chat', { prompt: 'Can I enter the library at 9 PM?' })).body, {
    response: 'Yes, the library is open until 10 PM.',
  });
  behaviour = async () => { throw new Error('timeout'); };
  assert.equal((await post('/helpdesk/chat', { prompt: 'hi' })).status, 502);
  behaviour = async () => ({ messages: [answer('')] });
  assert.equal((await post('/helpdesk/chat', { prompt: 'hi' })).status, 502);
  await close();
});
