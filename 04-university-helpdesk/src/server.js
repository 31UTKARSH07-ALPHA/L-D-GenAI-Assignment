import { assertConfig, config } from './config.js';
import { getChatModel } from './llm.js';
import { createUniversityTool } from './universityTool.js';
import { createHelpdeskAgent } from './agent.js';
import { createHelpdeskService } from './helpdeskService.js';
import { createApp } from './app.js';

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const agent = createHelpdeskAgent({ model: getChatModel(), tools: [createUniversityTool()] });
const app = createApp({ helpdeskService: createHelpdeskService({ agent }) });

app.listen(config.port, () => {
  console.log(`University Helpdesk Agent listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model} | Gemini key loaded: yes`);
});
