import { tool } from 'langchain';
import { z } from 'zod';
import { searchProduct, filterProducts, checkStock, calculateBundle } from './catalog.js';

const productName = z.string().trim().min(1).max(80).describe('Store product name, e.g. "ASUS Vivobook"');
const json = (value) => JSON.stringify(value);

/** Internal store tools (JavaScript business logic). Store facts must come from these, never from the web. */
export function createStoreTools() {
  const searchProductTool = tool(async ({ productName: name }) => json(searchProduct(name)), {
    name: 'search_product',
    description:
      'Looks up ONE product in OUR STORE catalogue by name and returns its store price (INR), category, RAM and stock. ' +
      'Use for questions about a specific store product such as its price or specs.',
    schema: z.object({ productName }),
  });

  const filterProductsTool = tool(async (args) => json(filterProducts(args)), {
    name: 'filter_products',
    description:
      'Lists OUR STORE products in a category (laptop or accessories), optionally with an inclusive maximum price ' +
      '(INR) and a minimum RAM in GB. Results include stock; inStock=false items match but are not purchasable now.',
    schema: z.object({
      category: z.string().trim().min(1).max(40).describe('Product category: "laptop" or "accessories"'),
      maxPrice: z.number().nonnegative().max(100_000_000).optional().describe('Inclusive maximum price in INR'),
      minRamGB: z.number().int().positive().max(1024).optional().describe('Minimum RAM in GB, e.g. 16'),
    }),
  });

  const checkStockTool = tool(async ({ productName: name }) => json(checkStock(name)), {
    name: 'check_stock',
    description: 'Checks whether ONE product is currently available in OUR STORE and how many units are in stock.',
    schema: z.object({ productName }),
  });

  // Bonus tool: deterministic bundle pricing + budget check.
  const bundleTool = tool(async (args) => json(calculateBundle(args)), {
    name: 'calculate_bundle_price',
    description:
      'Calculates the combined STORE price of several selected products (with quantities), checks stock for each ' +
      'and, if a budget is given, whether the total fits. Use for bundles such as laptop + accessories.',
    schema: z.object({
      items: z
        .array(z.object({ productName, quantity: z.number().int().positive().max(100).default(1) }))
        .min(1)
        .max(10),
      budget: z.number().nonnegative().max(100_000_000).optional().describe('Optional total budget in INR'),
    }),
  });

  return [searchProductTool, filterProductsTool, checkStockTool, bundleTool];
}
