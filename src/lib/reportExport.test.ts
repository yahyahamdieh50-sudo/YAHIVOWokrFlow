import assert from 'node:assert/strict';
import test from 'node:test';
import { computeStoreFinancials } from './analyticsMath.ts';
import {
  CHANNEL_PERFORMANCE,
  INITIAL_CAMPAIGNS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
  INITIAL_WORKSPACE,
} from './demoData.ts';
import { buildAnalyticsCsv, sanitizeCsvCell } from './reportExport.ts';

test('sanitizeCsvCell escapes quotes, commas, and spreadsheet formulas', () => {
  assert.equal(sanitizeCsvCell('=SUM(A1:A10)'), "'=SUM(A1:A10)");
  assert.equal(sanitizeCsvCell('+cmd|"/c calc"!A0'), "\"'+cmd|\"\"/c calc\"\"!A0\"");
  assert.equal(sanitizeCsvCell('Watch, 40mm'), '"Watch, 40mm"');
  assert.equal(sanitizeCsvCell('Normal Product'), 'Normal Product');
});

test('buildAnalyticsCsv includes financial ledger, channels, and top products with UTF-8 BOM', () => {
  const financials = computeStoreFinancials({
    orders: INITIAL_ORDERS,
    products: INITIAL_PRODUCTS,
    campaigns: INITIAL_CAMPAIGNS,
    newCustomerCount: 3,
  });

  const csv = buildAnalyticsCsv({
    workspace: INITIAL_WORKSPACE,
    dateRange: '30d',
    rangeMultiplier: 1,
    financials,
    returningRate: 50,
    channels: CHANNEL_PERFORMANCE,
    products: INITIAL_PRODUCTS,
  });

  assert.ok(csv.startsWith('\uFEFF'), 'CSV should start with UTF-8 BOM for spreadsheet compatibility');
  assert.ok(csv.includes('EXECUTIVE FINANCIAL SUMMARY'));
  assert.ok(csv.includes('CHANNEL PERFORMANCE (SPEND VS. REVENUE)'));
  assert.ok(csv.includes('TOP-PERFORMING PRODUCTS'));
  assert.ok(csv.includes('Instagram Organic + DM'));
  assert.ok(csv.includes(INITIAL_PRODUCTS[0].sku));
});
