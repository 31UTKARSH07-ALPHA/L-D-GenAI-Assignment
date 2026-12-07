import { createToolLogger, extractFinalText, logTrace, messageText, toolCallsIn } from './agentUtils.js';
import { verifyCitedUrls } from './urlCheck.js';
import { UpstreamError } from './errors.js';

export function createShoppingService({ agent, log = console.log }) {
  // Callback handler logs every actual tool execution (custom tools and Tavily alike).
  const toolLogger = createToolLogger(log);

  return {
    async chat(prompt) {
      let result;
      try {
        result = await agent.invoke(
          { messages: [{ role: 'user', content: prompt }] },
          { callbacks: [toolLogger], recursionLimit: 30 },
        );
      } catch (err) {
        throw new UpstreamError('Shopping agent invocation failed', { cause: err });
      }

      const messages = result?.messages ?? [];
      logTrace(messages, log);
      const used = toolCallsIn(messages).map((c) => c.name);
      log(`[summary] tools used: ${used.length ? used.join(', ') : 'none (direct answer)'}`);

      const text = extractFinalText(messages);
      if (!text) throw new UpstreamError('Shopping agent returned an empty answer');

      // Code-level check that external links in the answer were actually retrieved by Tavily.
      const toolResults = messages
        .filter((m) => (typeof m.getType === 'function' ? m.getType() : m.type) === 'tool')
        .map((m) => messageText(m) || JSON.stringify(m.content));
      const check = verifyCitedUrls(text, toolResults);
      if (check.cited) log(`[verify] ${check.verified}/${check.cited} cited URLs were found in search results`);
      if (check.unverified.length) log(`[verify] NOT in search results: ${check.unverified.join(', ')}`);
      return text;
    },
  };
}
