import { createAgent } from 'langchain';
import { SYSTEM_PROMPT } from './prompt.js';

/** Registers the custom tool; the model decides automatically when/how often to call it. */
export function createHelpdeskAgent({ model, tools }) {
  return createAgent({ model, tools, systemPrompt: SYSTEM_PROMPT });
}
