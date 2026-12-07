import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STARTER_EXPENSES, MONTHLY_BUDGET } from '../src/data/expenses.js';
import { getTotalExpenses, getCategoryExpenses, getExpenseBreakdown, getBudgetStatus } from '../src/expenseCalculator.js';
import { createExpenseStore } from '../src/expenseStore.js';

const e = STARTER_EXPENSES;

test('reference values from the assignment', () => {
  assert.equal(getTotalExpenses(e).total, 13500);
  const byCat = Object.fromEntries(getExpenseBreakdown(e).breakdown.map((b) => [b.category, b.total]));
  assert.deepEqual(byCat, { food: 2200, travel: 1800, shopping: 5500, entertainment: 2200, utilities: 1800 });
  assert.deepEqual(getExpenseBreakdown(e).highestCategories, ['shopping']);
  assert.equal(getBudgetStatus(e, MONTHLY_BUDGET).remaining, 6500);
});

test('category lookup normalises input and reports unknown categories', () => {
  assert.equal(getCategoryExpenses(e, ' FOOD ').total, 2200);
  const rent = getCategoryExpenses(e, 'rent');
  assert.equal(rent.found, false);
  assert.ok(rent.recordedCategories.includes('utilities'));
});

test('proposed purchase: INR 8,000 exceeds budget by INR 1,500; INR 6,500 fits exactly', () => {
  assert.deepEqual(getBudgetStatus(e, MONTHLY_BUDGET, 8000).proposedPurchase, {
    amount: 8000, remainingAfterPurchase: -1500, withinBudget: false, exceedsBudgetBy: 1500,
  });
  assert.equal(getBudgetStatus(e, MONTHLY_BUDGET, 6500).proposedPurchase.withinBudget, true);
});

test('edge cases: empty data, budget exceeded, ties', () => {
  assert.equal(getTotalExpenses([]).total, 0);
  assert.deepEqual(getExpenseBreakdown([]).highestCategories, []);
  const over = getBudgetStatus(e, 10000);
  assert.equal(over.overBudget, true);
  assert.equal(over.remaining, -3500);
  const tie = [{ id: 1, category: 'a', amount: 5 }, { id: 2, category: 'b', amount: 5 }];
  assert.deepEqual(getExpenseBreakdown(tie).highestCategories, ['a', 'b']);
});

test('store: starter data is never mutated; add validates amounts', () => {
  const store = createExpenseStore();
  store.add({ category: ' Food ', amount: 100 });
  assert.equal(getTotalExpenses(store.all()).total, 13600);
  assert.equal(STARTER_EXPENSES.length, 10);
  assert.ok(Object.isFrozen(STARTER_EXPENSES));
  for (const amount of [0, -5, Infinity, NaN, '100']) {
    assert.throws(() => store.add({ category: 'food', amount }));
  }
});
