import { TavilySearch } from '@langchain/tavily';
import { config } from './config.js';

/**
 * Tavily retrieves web information; Gemini interprets it. These options control
 * search behaviour, not the truth of the results. On API failure TavilySearch
 * returns `{ error }` to the agent, which is instructed to disclose it.
 */
export function createSearchTool() {
  return new TavilySearch({
    tavilyApiKey: config.tavilyApiKey,
    maxResults: 5,
    topic: 'general',
    searchDepth: 'basic',
  });
}
