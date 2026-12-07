import { buildMessages } from './prompt.js';
import { extractText } from './llm.js';
import { UpstreamError } from './errors.js';

/** Wraps llm.invoke() — no agent is needed for evaluation. */
export function createEvaluationService({ llm }) {
  return {
    async evaluate(input) {
      let aiMessage;
      try {
        aiMessage = await llm.invoke(buildMessages(input));
      } catch (err) {
        throw new UpstreamError('Gemini invocation failed', { cause: err });
      }
      const text = extractText(aiMessage);
      if (!text) throw new UpstreamError('Gemini returned an empty evaluation');
      return text;
    },
  };
}
