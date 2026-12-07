import { createAgent } from 'langchain';
import { SYSTEM_PROMPT } from './prompt.js';

/** One agent with all expense tools registered; the model picks tools without keyword routing. */
export function createExpenseAgent({ model, tools }) {
  return createAgent({ model, tools, systemPrompt: SYSTEM_PROMPT });
}
