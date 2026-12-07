import { buildSystemInstruction, buildUserContent } from './prompt.js';
import { UpstreamError } from './errors.js';

/**
 * Creates the reply generator. The Gemini client is injected so it can be reused
 * across requests (and replaced with a stub in tests).
 */
export function createSupportService({ client, model }) {
  const systemInstruction = buildSystemInstruction();

  return {
    async generateReply(input) {
      let result;
      try {
        result = await client.models.generateContent({
          model,
          contents: buildUserContent(input),
          config: { systemInstruction, temperature: 0.3, maxOutputTokens: 1024 },
        });
      } catch (err) {
        throw new UpstreamError('Gemini request failed', { cause: err });
      }

      // The SDK exposes the concatenated text parts through the `text` getter.
      const text = typeof result?.text === 'string' ? result.text.trim() : '';
      if (!text) throw new UpstreamError('Gemini returned an empty response');
      return text;
    },
  };
}
