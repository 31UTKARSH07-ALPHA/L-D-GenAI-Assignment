import { createAgent } from 'langchain';
import { SYSTEM_PROMPT } from './prompt.js';

/** The agent runtime executes the tool calls the model selects and feeds results back. */
export function createShoppingAgent({ model, tools }) {
  return createAgent({ model, tools, systemPrompt: SYSTEM_PROMPT });
}
