import { assertConfig, config } from './config.js';
import { getChatModel } from './llm.js';
import { createStoreTools } from './storeTools.js';
import { createSearchTool } from './searchTool.js';
import { createShoppingAgent } from './agent.js';
import { createShoppingService } from './shoppingService.js';
import { createApp } from './app.js';

try {
  assertConfig();
} catch (err) {
  console.error(err.message);
  process.exit(1);
}

// Internal store tools + external Tavily search registered with ONE agent.
const tools = [...createStoreTools(), createSearchTool()];
const agent = createShoppingAgent({ model: getChatModel(), tools });
const app = createApp({ shoppingService: createShoppingService({ agent }) });

app.listen(config.port, () => {
  console.log(`Shopping Advisor listening on http://localhost:${config.port}`);
  console.log(`Model: ${config.model} | Tools: ${tools.map((t) => t.name).join(', ')}`);
});
