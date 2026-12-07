import { ChatGoogle } from '@langchain/google';
import { config } from './config.js';

/** Creates the Gemini chat model once and reuses it for every request. */
let llm;

export function getChatModel() {
  if (!llm) {
    llm = new ChatGoogle({ model: config.model, apiKey: config.apiKey, temperature: 0.1 });
  }
  return llm;
}
