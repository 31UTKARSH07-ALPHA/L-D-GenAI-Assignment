/**
 * Deterministic store logic (no AI). Filtering, stock and price facts come only from here.
 */
import { PRODUCTS, CURRENCY } from './data/products.js';

const normalise = (s) => String(s ?? '').toLowerCase().replace(/[^a-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim();

/** "16GB" -> 16; returns null when RAM is not specified (e.g. accessories). */
export function parseRamGB(ram) {
  const match = /^\s*(\d+(?:\.\d+)?)\s*gb\s*$/i.exec(String(ram ?? ''));
  return match ? Number(match[1]) : null;
}

/** Store view of a product: price/stock facts plus a derived availability flag. */
export function toStoreView(p) {
  const view = { id: p.id, name: p.name, category: p.category, price: p.price, currency: CURRENCY, stock: p.stock, inStock: p.stock > 0 };
  if (p.ram !== undefined) view.ramGB = parseRamGB(p.ram);
  return view;
}

/** Exact (normalised) name match first, then partial matches; several partial matches = ambiguous. */
export function findProducts(productName, products = PRODUCTS) {
  const q = normalise(productName);
  if (!q) return [];
  const exact = products.filter((p) => normalise(p.name) === q);
  if (exact.length) return exact;
  const tokens = q.split(' ');
  return products.filter((p) => {
    const name = normalise(p.name);
    return name.includes(q) || q.includes(name) || tokens.every((t) => name.includes(t));
  });
}

export function searchProduct(productName, products = PRODUCTS) {
  const matches = findProducts(productName, products);
  if (matches.length === 1) return { found: true, product: toStoreView(matches[0]) };
  if (matches.length > 1) {
    return {
      found: false,
      ambiguous: true,
      message: `"${productName}" matches several store products; ask the user which one they mean.`,
      candidates: matches.map((p) => p.name),
    };
  }
  return {
    found: false,
    message: `No product named "${productName}" in the store catalogue.`,
    storeProducts: products.map((p) => p.name),
  };
}

export function checkStock(productName, products = PRODUCTS) {
  const result = searchProduct(productName, products);
  if (!result.found) return result;
  const { name, stock, inStock } = result.product;
  return { found: true, name, stock, available: inStock, status: inStock ? `In stock (${stock} units)` : 'Out of stock' };
}

/** Category + inclusive maxPrice + optional minimum RAM. Out-of-stock items are returned but flagged. */
export function filterProducts({ category, maxPrice, minRamGB }, products = PRODUCTS) {
  const wanted = normalise(category).replace(/s$/, '');
  const categoryMatches = products.filter((p) => normalise(p.category).replace(/s$/, '') === wanted);
  if (!categoryMatches.length) {
    return { found: false, message: `No category "${category}" in the store.`, storeCategories: [...new Set(products.map((p) => p.category))] };
  }

  const matches = categoryMatches
    .filter((p) => maxPrice === undefined || p.price <= maxPrice)
    .filter((p) => {
      if (minRamGB === undefined) return true;
      const ram = parseRamGB(p.ram);
      return ram !== null && ram >= minRamGB; // unknown RAM cannot satisfy a RAM requirement
    })
    .sort((a, b) => a.price - b.price)
    .map(toStoreView);

  return {
    found: true,
    filters: { category: categoryMatches[0].category, maxPrice: maxPrice ?? null, minRamGB: minRamGB ?? null },
    count: matches.length,
    inStockCount: matches.filter((p) => p.inStock).length,
    products: matches,
    note: 'Products with inStock=false match the filters but cannot be purchased right now.',
  };
}

/** Bonus: combined price of selected products/quantities with stock and optional budget check. */
export function calculateBundle({ items, budget }, products = PRODUCTS) {
  const lines = [];
  const problems = [];
  for (const { productName, quantity } of items) {
    const result = searchProduct(productName, products);
    if (!result.found) {
      problems.push({ productName, issue: result.ambiguous ? `ambiguous: ${result.candidates.join(', ')}` : 'not found' });
      continue;
    }
    const p = result.product;
    const enoughStock = p.stock >= quantity;
    if (!enoughStock) problems.push({ productName: p.name, issue: p.stock === 0 ? 'out of stock' : `only ${p.stock} in stock` });
    lines.push({ name: p.name, unitPrice: p.price, quantity, lineTotal: p.price * quantity, enoughStock });
  }
  const total = lines.reduce((sum, l) => sum + l.lineTotal, 0);
  const result = { currency: CURRENCY, lines, total, allAvailable: problems.length === 0, problems };
  if (budget !== undefined) {
    result.budget = budget;
    result.withinBudget = total <= budget;
    result.difference = budget - total;
  }
  return result;
}
