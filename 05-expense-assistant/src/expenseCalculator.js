/**
 * Deterministic business logic — all arithmetic happens here in JavaScript,
 * never in the LLM. Every function is pure: same data in, same numbers out.
 */
import { CURRENCY } from './data/expenses.js';

const normaliseCategory = (c) => String(c ?? '').trim().toLowerCase();

export function listCategories(expenses) {
  return [...new Set(expenses.map((e) => e.category))];
}

export function getTotalExpenses(expenses) {
  const total = expenses.reduce((sum, e) => sum + e.amount, 0);
  return { currency: CURRENCY, total, transactionCount: expenses.length };
}

export function getCategoryExpenses(expenses, category) {
  const wanted = normaliseCategory(category);
  const matches = expenses.filter((e) => e.category === wanted);
  if (!matches.length) {
    return {
      found: false,
      category: wanted,
      message: `No expenses are recorded under "${wanted}".`,
      recordedCategories: listCategories(expenses),
    };
  }
  return {
    found: true,
    currency: CURRENCY,
    category: wanted,
    total: matches.reduce((sum, e) => sum + e.amount, 0),
    transactionCount: matches.length,
  };
}

/** Groups by category (accumulating amounts, not counting rows), sorted highest first. */
export function getExpenseBreakdown(expenses) {
  const totals = expenses.reduce((acc, e) => {
    acc[e.category] = (acc[e.category] ?? 0) + e.amount;
    return acc;
  }, {});
  const { total } = getTotalExpenses(expenses);
  const breakdown = Object.entries(totals)
    .map(([category, amount]) => ({
      category,
      total: amount,
      percentOfTotal: total ? Math.round((amount / total) * 1000) / 10 : 0,
    }))
    .sort((a, b) => b.total - a.total || a.category.localeCompare(b.category));

  const top = breakdown[0]?.total;
  return {
    currency: CURRENCY,
    total,
    breakdown,
    highestCategories: breakdown.filter((b) => b.total === top).map((b) => b.category),
  };
}

/** Budget, spend and remaining; optionally evaluates a proposed extra purchase. */
export function getBudgetStatus(expenses, budget, proposedAmount) {
  const { total } = getTotalExpenses(expenses);
  const remaining = budget - total;
  const status = {
    currency: CURRENCY,
    monthlyBudget: budget,
    totalSpent: total,
    remaining,
    percentUsed: budget ? Math.round((total / budget) * 1000) / 10 : 0,
    overBudget: remaining < 0,
  };
  if (proposedAmount !== undefined) {
    const remainingAfter = remaining - proposedAmount;
    status.proposedPurchase = {
      amount: proposedAmount,
      remainingAfterPurchase: remainingAfter,
      withinBudget: remainingAfter >= 0,
      exceedsBudgetBy: remainingAfter < 0 ? -remainingAfter : 0,
    };
  }
  return status;
}
