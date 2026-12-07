import { buildUserMessage } from './prompt.js';
import { createToolLogger, extractFinalText, logTrace, messageText, toolCallsIn } from './agentUtils.js';
import { verifyCitedUrls } from './urlCheck.js';
import { UpstreamError } from './errors.js';

export function createCareerService({ agent, log = console.log }) {
  const toolLogger = createToolLogger(log);

  return {
    async analyze(profile) {
      let result;
      try {
        result = await agent.invoke(
          { messages: [{ role: 'user', content: buildUserMessage(profile) }] },
          { callbacks: [toolLogger], recursionLimit: 25 },
        );
      } catch (err) {
        throw new UpstreamError('Career agent invocation failed', { cause: err });
      }

      const messages = result?.messages ?? [];
      logTrace(messages, log);
      const searches = toolCallsIn(messages).filter((c) => c.name === 'tavily_search');
      if (!searches.length) log('[warn] the agent answered without calling tavily_search');

      // Only the final AI text is returned — never the message history or tool output.
      const text = extractFinalText(messages);
      if (!text) throw new UpstreamError('Career agent returned an empty answer');

      const toolResults = messages
        .filter((m) => (typeof m.getType === 'function' ? m.getType() : m.type) === 'tool')
        .map((m) => messageText(m) || JSON.stringify(m.content));
      const check = verifyCitedUrls(text, toolResults);
      log(`[verify] ${check.verified}/${check.cited} cited URLs were found in search results`);
      if (check.unverified.length) log(`[verify] NOT in search results: ${check.unverified.join(', ')}`);
      return text;
    },
  };
}
