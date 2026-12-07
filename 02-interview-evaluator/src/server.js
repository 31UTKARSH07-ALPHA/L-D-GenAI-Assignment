import { assertConfig, config } from './config.js';
import { getChatModel } from './llm.js';
import { createEvaluationService } from './evaluationService.js';
import { createApp } from './app.js';

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

const evaluationService = createEvaluationService({ llm: getChatModel() });
const app = createApp({ evaluationService });

app.listen(config.port, () => {
  console.log(`Interview Feedback System listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model} | Gemini key loaded: yes`);
});
