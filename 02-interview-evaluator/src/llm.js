import { ChatGoogle } from '@langchain/google';
import { config } from './config.js';

/**
 * One reusable LangChain chat model for the whole process (created lazily so
 * tests can run without credentials). Low temperature reduces — but does not
 * eliminate — grading variation.
 */
let llm;

export function getChatModel() {
  if (!llm) {
    llm = new ChatGoogle({
      model: config.model,
      apiKey: config.apiKey,
      temperature: 0.2,
      maxOutputTokens: 1024,
    });
  }
  return llm;
}

/**
 * An AIMessage is an object with content + metadata. Content may be a string or an
 * array of content blocks (text, thinking, ...). Return only the visible text.
 */
export function extractText(message) {
  if (!message) return '';
  if (typeof message.text === 'string' && message.text.trim()) return message.text.trim();
  const { content } = message;
  if (typeof content === 'string') return content.trim();
  if (Array.isArray(content)) {
    return content
      .filter((block) => typeof block === 'string' || block?.type === 'text')
      .map((block) => (typeof block === 'string' ? block : block.text ?? ''))
      .join('')
      .trim();
  }
  return '';
}
