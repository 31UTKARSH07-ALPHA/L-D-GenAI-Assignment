import { extractFinalText, logTrace } from './agentUtils.js';
import { UpstreamError } from './errors.js';

export function createExpenseService({ agent, log = console.log }) {
  return {
    async chat({ prompt, authorizeExpenseChanges = false }) {
      let result;
      try {
        result = await agent.invoke(
          { messages: [{ role: 'user', content: prompt }] },
          // Authorization travels in run config, read by add_expense in application code.
          { recursionLimit: 25, configurable: { allowExpenseChanges: authorizeExpenseChanges === true } },
        );
      } catch (err) {
        throw new UpstreamError('Expense agent invocation failed', { cause: err });
      }

      const messages = result?.messages ?? [];
      logTrace(messages, log);
      const text = extractFinalText(messages);
      if (!text) throw new UpstreamError('Expense agent returned an empty answer');
      return text;
    },
  };
}
