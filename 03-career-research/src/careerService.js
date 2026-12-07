import { buildUserMessage } from './prompt.js';
import { createToolLogger, extractFinalText, logTrace, toolCallsIn } from './agentUtils.js';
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
      return text;
    },
  };
}
