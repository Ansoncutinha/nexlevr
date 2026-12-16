'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { lookupProductPrice, loadProducts } = require('../src/tools');
const { runToolUseLoop } = require('../src/agent');
const { createAppServer } = require('../src/server');

test('lookupProductPrice finds exact product from local data/products.json', () => {
  const res = lookupProductPrice({ query: 'iPhone 15' });
  assert.equal(res.found, true);
  assert.equal(res.matchCount, 1);
  assert.equal(res.matches[0].name, 'iPhone 15');
  assert.equal(res.matches[0].priceUsd, 699);
});

test('lookupProductPrice filters by category and handles missing items', () => {
  const laptops = lookupProductPrice({ query: 'Laptops' });
  assert.equal(laptops.found, true);
  assert.equal(laptops.matchCount, 2);

  const missing = lookupProductPrice({ query: 'Toaster 9000' });
  assert.equal(missing.found, false);
  assert.equal(missing.matchCount, 0);
  assert.ok(Array.isArray(missing.availableProducts));
});

test('runToolUseLoop offline fallback executes 4-step trace cleanly', async () => {
  const prevKey = process.env.GEMINI_API_KEY;
  delete process.env.GEMINI_API_KEY;
  try {
    const res = await runToolUseLoop('Sony WH-1000XM5');
    assert.equal(res.model, 'offline-fallback');
    assert.equal(res.toolCallsCount, 1);
    assert.equal(res.steps.length, 4);
    assert.ok(res.answer.includes('$348'));
  } finally {
    if (prevKey !== undefined) process.env.GEMINI_API_KEY = prevKey;
  }
});

test('HTTP server serves HTML and /api/products', async () => {
  const server = createAppServer();
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const htmlRes = await fetch(`http://127.0.0.1:${port}/`);
    assert.equal(htmlRes.status, 200);
    const html = await htmlRes.text();
    assert.ok(html.includes('Your first tool-using AI'));

    const prodRes = await fetch(`http://127.0.0.1:${port}/api/products`);
    assert.equal(prodRes.status, 200);
    const prodData = await prodRes.json();
    assert.equal(prodData.products.length, loadProducts().length);
    assert.equal(prodData.tool.name, 'lookup_product_price');
  } finally {
    server.close();
  }
});
