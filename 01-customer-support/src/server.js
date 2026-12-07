import { assertConfig, config } from './config.js';
import { getGeminiClient } from './geminiClient.js';
import { createSupportService } from './supportService.js';
import { createApp } from './app.js';

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const supportService = createSupportService({ client: getGeminiClient(), model: config.model });
const app = createApp({ supportService });

app.listen(config.port, () => {
  console.log(`Customer Support Assistant listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model} | Gemini key loaded: yes`);
});
