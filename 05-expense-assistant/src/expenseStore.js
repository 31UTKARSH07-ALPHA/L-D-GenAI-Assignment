import { STARTER_EXPENSES } from './data/expenses.js';

/**
 * In-memory expense store. Starts from a COPY of the starter data, so the starter
 * array is never mutated. Changes made by add_expense are lost on restart.
 */
export function createExpenseStore(initial = STARTER_EXPENSES) {
  const expenses = initial.map((e) => ({ ...e }));

  return {
    /** Read-only snapshot for calculations. */
    all() {
      return expenses.map((e) => ({ ...e }));
    },
    add({ category, amount }) {
      const normalised = String(category ?? '').trim().toLowerCase();
      if (!normalised) throw new Error('category must not be empty');
      if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {
        throw new Error('amount must be a positive, finite number');
      }
      const id = expenses.reduce((max, e) => Math.max(max, e.id), 0) + 1;
      const record = { id, category: normalised, amount: Math.round(amount * 100) / 100 };
      expenses.push(record);
      return { ...record };
    },
  };
}
