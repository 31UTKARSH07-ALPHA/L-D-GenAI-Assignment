import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tool } from 'langchain';
import { TavilySearch } from '@langchain/tavily';
import { z } from 'zod';
import { validateCareerRequest } from '../src/validation.js';
import { buildUserMessage } from '../src/prompt.js';
import { createCareerAgent } from '../src/agent.js';
import { createCareerService } from '../src/careerService.js';
import { createApp } from '../src/app.js';
import { ScriptedChatModel, callTools, answer } from './fakeModel.js';
import { startServer } from './helpers.js';

const profile = { targetRole: 'Backend Developer', currentSkills: ['JavaScript', 'Node.js'], experienceLevel: 'Fresher', location: 'India' };

/** Fake Tavily tool with the real tool name, so no network or key is needed. */
function fakeSearch(result) {
  const queries = [];
  const t = tool(async ({ query }) => { queries.push(query); return result; }, {
    name: 'tavily_search',
    description: 'Web search',
    schema: z.object({ query: z.string() }),
  });
  return { tool: t, queries };
}

test('validation: required strings, skills array (empty allowed), optional weeksAvailable', () => {
  assert.ok(validateCareerRequest(profile).data);
  assert.deepEqual(validateCareerRequest({ ...profile, currentSkills: [] }).data.currentSkills, []);
  assert.deepEqual(validateCareerRequest({ ...profile, currentSkills: ['React', 'react'] }).data.currentSkills, ['react']);
  const { targetRole, ...noRole } = profile;
  assert.ok(validateCareerRequest(noRole).errors[0].startsWith('targetRole'));
  assert.ok(validateCareerRequest({ ...profile, currentSkills: 'React' }).errors);
  assert.ok(validateCareerRequest({ ...profile, currentSkills: ['React', 5] }).errors);
  assert.ok(validateCareerRequest({ ...profile, location: '  ' }).errors);
  assert.equal(validateCareerRequest({ ...profile, weeksAvailable: 8 }).data.weeksAvailable, 8);
  assert.ok(validateCareerRequest({ ...profile, weeksAvailable: 0 }).errors);
  assert.ok(validateCareerRequest({ ...profile, weeksAvailable: '6' }).errors);
});

test('user message carries the profile; defaults to 4 weeks; empty skills = beginner', () => {
  const msg = buildUserMessage({ ...profile, currentSkills: [] });
  assert.match(msg, /4-week/);
  assert.match(msg, /complete beginner/);
  assert.match(buildUserMessage({ ...profile, weeksAvailable: 6 }), /6-week/);
});

test('real TavilySearch tool is named tavily_search (matches prompt + trace check)', () => {
  assert.equal(new TavilySearch({ tavilyApiKey: 'dummy' }).name, 'tavily_search');
});

test('agent actually executes the search tool and only the final text is returned', async () => {
  const search = fakeSearch(JSON.stringify({ results: [{ url: 'https://example.com/job', content: 'Node.js, SQL, Docker' }] }));
  const model = new ScriptedChatModel([
    callTools(['tavily_search', { query: 'Backend Developer fresher requirements India' }]),
    answer('1. Current market requirements (from search)\n...\n6. Sources\n- https://example.com/job'),
  ]);
  const logs = [];
  const service = createCareerService({ agent: createCareerAgent({ model, tools: [search.tool] }), log: (l) => logs.push(l) });

  const text = await service.analyze(profile);
  assert.equal(search.queries.length, 1);
  assert.match(text, /^1\. Current market requirements/);
  assert.ok(logs.some((l) => l.startsWith('[tool:start] tavily_search')), 'tool execution is logged');
  // The model's second turn received the tool result as evidence.
  assert.ok(JSON.stringify(model.calls[1].map((m) => m.content)).includes('example.com/job'));
});

test('search failure is passed to the agent so it can disclose it', async () => {
  const search = fakeSearch(JSON.stringify({ error: 'Tavily API unavailable' }));
  const model = new ScriptedChatModel([
    callTools(['tavily_search', { query: 'AI Engineer requirements' }]),
    (messages) => {
      const sawError = messages.some((m) => String(m.content).includes('Tavily API unavailable'));
      return answer(sawError ? 'Current market requirements could not be verified because search failed.' : 'no error seen');
    },
  ]);
  const service = createCareerService({ agent: createCareerAgent({ model, tools: [search.tool] }), log: () => {} });
  assert.match(await service.analyze(profile), /could not be verified/);
});

test('API: 400 for missing targetRole (no agent call), 502 for failures/empty, 200 text only', async () => {
  let behaviour = async () => ({ messages: [answer('final report')] });
  let calls = 0;
  const agent = { invoke: async (...a) => { calls++; return behaviour(...a); } };
  const { post, close } = await startServer(createApp({ careerService: createCareerService({ agent, log: () => {} }) }));

  const { targetRole, ...noRole } = profile;
  assert.equal((await post('/career/analyze', noRole)).status, 400);
  assert.equal((await post('/career/analyze', { ...profile, currentSkills: [1, 2] })).status, 400);
  assert.equal(calls, 0);

  assert.deepEqual((await post('/career/analyze', profile)).body, { response: 'final report' });

  behaviour = async () => { throw new Error('upstream 500'); };
  assert.equal((await post('/career/analyze', profile)).status, 502);
  behaviour = async () => ({ messages: [callTools(['tavily_search', { query: 'x' }])] });
  assert.equal((await post('/career/analyze', profile)).status, 502, 'unfinished run (pending tool call) is not an answer');
  behaviour = async () => ({ messages: [answer('   ')] });
  assert.equal((await post('/career/analyze', profile)).status, 502);
  await close();
});

test('URL check flags links that were not in the search results', async () => {
  const { verifyCitedUrls } = await import('../src/urlCheck.js');
  const tool = [JSON.stringify({ results: [{ url: 'https://example.com/job/' }] })];
  assert.deepEqual(verifyCitedUrls('See https://example.com/job. and https://made-up.dev/x', tool), {
    cited: 2, verified: 1, unverified: ['https://made-up.dev/x'],
  });
});
