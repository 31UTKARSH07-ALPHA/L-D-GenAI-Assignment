import { tool } from 'langchain';
import { z } from 'zod';
import { MONTHLY_BUDGET } from './data/expenses.js';
import {
  getTotalExpenses,
  getCategoryExpenses,
  getExpenseBreakdown,
  getBudgetStatus,
  listCategories,
} from './expenseCalculator.js';

/**
 * Four independent read-only tools (+ bonus add_expense). Each wraps a deterministic
 * JavaScript function and returns concise JSON for the model to interpret.
 */
export function createExpenseTools({ store, budget = MONTHLY_BUDGET, log = console.log }) {
  const run = (name, args, fn) => {
    const result = fn();
    log(`[tool] ${name}(${JSON.stringify(args)}) -> ${JSON.stringify(result)}`);
    return JSON.stringify(result);
  };

  const getTotal = tool(async (args) => run('get_total_expenses', args, () => getTotalExpenses(store.all())), {
    name: 'get_total_expenses',
    description: "Returns the user's total expenditure (INR) for the month and the number of transactions.",
    schema: z.object({}),
  });

  const getCategory = tool(
    async (args) => run('get_category_expenses', args, () => getCategoryExpenses(store.all(), args.category)),
    {
      name: 'get_category_expenses',
      description:
        'Returns the total spent (INR) in ONE spending category, or found=false with the list of recorded categories ' +
        'if nothing is recorded under that category.',
      schema: z.object({
        category: z
          .string()
          .trim()
          .min(1)
          .max(40)
          .describe('Spending category, e.g. food, travel, shopping, entertainment, utilities'),
      }),
    },
  );

  const getBreakdown = tool(async (args) => run('get_expense_breakdown', args, () => getExpenseBreakdown(store.all())), {
    name: 'get_expense_breakdown',
    description:
      'Returns spending grouped by category (INR totals and % of total, highest first) plus the highest category. ' +
      'Use for "where am I spending most", comparisons and saving suggestions.',
    schema: z.object({}),
  });

  const getBudget = tool(
    async (args) => run('get_budget_status', args, () => getBudgetStatus(store.all(), budget, args.proposedAmount)),
    {
      name: 'get_budget_status',
      description:
        'Returns the monthly budget, total spent, remaining balance and % used (INR). Optionally pass proposedAmount to ' +
        'check whether an extra purchase fits: returns remainingAfterPurchase, withinBudget and exceedsBudgetBy.',
      schema: z.object({
        proposedAmount: z
          .number()
          .positive()
          .max(100_000_000)
          .optional()
          .describe('Optional amount in INR of a purchase the user is considering'),
      }),
    },
  );

  // Bonus: write access is gated by application logic (request flag), not by model instructions.
  const addExpense = tool(
    async (args, config) => {
      if (config?.configurable?.allowExpenseChanges !== true) {
        const denied = {
          added: false,
          error:
            'Not authorized: the user must explicitly authorize changes (send "authorizeExpenseChanges": true with the request).',
        };
        log(`[tool] add_expense(${JSON.stringify(args)}) -> DENIED (no user authorization)`);
        return JSON.stringify(denied);
      }
      return run('add_expense', args, () => ({
        added: true,
        expense: store.add(args),
        note: 'Stored in memory only; changes reset when the server restarts.',
        recordedCategories: listCategories(store.all()),
      }));
    },
    {
      name: 'add_expense',
      description:
        'Records a NEW expense. Only use when the user explicitly asks to add/record an expense. ' +
        'Requires the user to have authorized changes; otherwise returns an authorization error.',
      schema: z.object({
        category: z.string().trim().min(1).max(40).describe('Spending category, lowercase, e.g. food'),
        amount: z.number().positive().max(10_000_000).describe('Positive amount in INR'),
      }),
    },
  );

  return [getTotal, getCategory, getBreakdown, getBudget, addExpense];
}
