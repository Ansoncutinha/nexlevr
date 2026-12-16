'use strict';

const fs = require('node:fs');
const path = require('node:path');

const PRODUCTS_PATH = path.join(__dirname, '..', 'data', 'products.json');

function loadProducts() {
  const raw = fs.readFileSync(PRODUCTS_PATH, 'utf8');
  return JSON.parse(raw);
}

/**
 * Local tool function called by the AI model to look up product prices and details
 * from data/products.json.
 */
function lookupProductPrice({ query }) {
  const products = loadProducts();
  const normalized = (query || '').trim().toLowerCase();

  if (!normalized || normalized === 'all' || normalized === 'catalog') {
    return {
      found: true,
      query: query || 'all',
      sourceFile: 'data/products.json',
      matchCount: products.length,
      matches: products
    };
  }

  const terms = normalized.split(/\s+/).filter(Boolean);

  // Exact or substring match on name, sku, or category
  let matches = products.filter((item) => {
    const haystack = `${item.name} ${item.sku} ${item.category} ${item.notes}`.toLowerCase();
    return haystack.includes(normalized) || terms.every((t) => haystack.includes(t));
  });

  // Broaden to any-term match if strict match found nothing
  if (!matches.length && terms.length > 1) {
    matches = products.filter((item) => {
      const haystack = `${item.name} ${item.sku} ${item.category}`.toLowerCase();
      return terms.some((t) => t.length > 2 && haystack.includes(t));
    });
  }

  return {
    found: matches.length > 0,
    query,
    sourceFile: 'data/products.json',
    matchCount: matches.length,
    matches,
    availableProducts: matches.length === 0 ? products.map((p) => p.name) : undefined
  };
}

const TOOL_DECLARATION = {
  name: 'lookup_product_price',
  description:
    'Look up a product price, stock availability, SKU, and specs from the local products.json file. Pass a product name (e.g. "iPhone 15"), category (e.g. "Laptops"), SKU, or "all" to list the catalog.',
  parameters: {
    type: 'OBJECT',
    properties: {
      query: {
        type: 'STRING',
        description: 'Product name, category, SKU, or "all" to search in data/products.json'
      }
    },
    required: ['query']
  }
};

module.exports = {
  loadProducts,
  lookupProductPrice,
  TOOL_DECLARATION
};
