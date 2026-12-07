import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PRODUCTS } from '../src/data/products.js';
import { parseRamGB, searchProduct, checkStock, filterProducts, calculateBundle } from '../src/catalog.js';

const names = (r) => r.products.map((p) => p.name);

test('parseRamGB handles strings and missing RAM', () => {
  assert.equal(parseRamGB('16GB'), 16);
  assert.equal(parseRamGB(' 8 gb '), 8);
  assert.equal(parseRamGB(undefined), null);
  assert.equal(parseRamGB('lots'), null);
});

test('search_product: exact, case-insensitive, partial, ambiguous, unknown', () => {
  assert.equal(searchProduct('MacBook Air').product.price, 90000);
  assert.equal(searchProduct('  macbook   AIR ').product.name, 'MacBook Air');
  assert.equal(searchProduct('Dell').product.name, 'Dell Inspiron');
  const ambiguous = searchProduct('book');
  assert.equal(ambiguous.ambiguous, true);
  assert.deepEqual(ambiguous.candidates, ['ASUS Vivobook', 'MacBook Air']);
  assert.equal(searchProduct('iPhone 15').found, false);
});

test('check_stock: zero stock is unavailable', () => {
  assert.equal(checkStock('Dell Inspiron').available, false);
  assert.equal(checkStock('Logitech Mouse').stock, 20);
  assert.equal(checkStock('Pixel Phone').found, false);
});

test('filter_products: maxPrice inclusive, RAM filter, stock disclosed', () => {
  const under60 = filterProducts({ category: 'laptop', maxPrice: 60000 });
  assert.deepEqual(names(under60), ['Lenovo IdeaPad', 'ASUS Vivobook', 'Dell Inspiron']);
  assert.equal(under60.products.find((p) => p.name === 'Dell Inspiron').inStock, false);
  assert.equal(under60.inStockCount, 2);

  const ram16 = filterProducts({ category: 'Laptops', maxPrice: 60000, minRamGB: 16 });
  assert.deepEqual(names(ram16), ['ASUS Vivobook', 'Dell Inspiron']);
  assert.deepEqual(ram16.products.filter((p) => p.inStock).map((p) => p.name), ['ASUS Vivobook']);

  assert.equal(filterProducts({ category: 'laptop', maxPrice: 44999 }).count, 0);
  assert.equal(filterProducts({ category: 'laptop', minRamGB: 32 }).count, 0);
  assert.equal(filterProducts({ category: 'accessories', minRamGB: 8 }).count, 0, 'unknown RAM never satisfies a RAM filter');
  assert.equal(filterProducts({ category: 'accessories' }).count, 2);
  assert.equal(filterProducts({ category: 'phones' }).found, false);
});

test('bundle: totals, budget and stock problems', () => {
  const ok = calculateBundle({ items: [{ productName: 'ASUS Vivobook', quantity: 1 }, { productName: 'Logitech Mouse', quantity: 2 }], budget: 60000 });
  assert.equal(ok.total, 58000);
  assert.equal(ok.withinBudget, true);
  assert.equal(ok.difference, 2000);
  const bad = calculateBundle({ items: [{ productName: 'Dell Inspiron', quantity: 1 }, { productName: 'Unknown', quantity: 1 }] });
  assert.equal(bad.allAvailable, false);
  assert.equal(bad.problems.length, 2);
  assert.equal(PRODUCTS.length, 6);
  assert.ok(Object.isFrozen(PRODUCTS[0]));
});
