import { extractFinalText, logTrace, toolCallsIn } from './agentUtils.js';
import { UpstreamError } from './errors.js';

export function createHelpdeskService({ agent, log = console.log }) {
  return {
    async chat(prompt) {
      let result;
      try {
        result = await agent.invoke({ messages: [{ role: 'user', content: prompt }] }, { recursionLimit: 20 });
      } catch (err) {
        throw new UpstreamError('Helpdesk agent invocation failed', { cause: err });
      }

      const messages = result?.messages ?? [];
      logTrace(messages, log);
      if (!toolCallsIn(messages).length) log('[info] answered without a tool call');

      const text = extractFinalText(messages);
      if (!text) throw new UpstreamError('Helpdesk agent returned an empty answer');
      return text;
    },
  };
}
