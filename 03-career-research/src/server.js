import { assertConfig, config } from './config.js';
import { getChatModel } from './llm.js';
import { createSearchTool } from './searchTool.js';
import { createCareerAgent } from './agent.js';
import { createCareerService } from './careerService.js';
import { createApp } from './app.js';

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

// Model, search tool and agent are created once and reused across requests.
const agent = createCareerAgent({ model: getChatModel(), tools: [createSearchTool()] });
const app = createApp({ careerService: createCareerService({ agent }) });

app.listen(config.port, () => {
  console.log(`Career Research Assistant listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model} | Gemini key loaded: yes | Tavily key loaded: yes`);
});
