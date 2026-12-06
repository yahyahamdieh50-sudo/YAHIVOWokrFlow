import test from 'node:test';
import assert from 'node:assert/strict';
import {
  calculateDiscountedOrderTotal,
  computeStoreFinancials,
  evaluateAiQuota,
} from './analyticsMath';
import type { AdCampaign, Order, Product } from '../types/saas';

const sampleProducts: Product[] = [
  {
    id: 'p1',
    title: 'Chronograph Watch',
    sku: 'YHV-W01',
    price: 240,
    cost: 80,
    inventory: 20,
    status: 'active',
    category: 'Watches',
    collection: 'Signature',
    variants: ['40mm'],
    description: 'Watch',
    image: '',
    url: '',
    unitsSold30d: 10,
    revenue30d: 2400,
  },
  {
    id: 'p2',
    title: 'Unpriced Cost Item',
    sku: 'YHV-NOCOST',
    price: 100,
    cost: null,
    inventory: 5,
    status: 'active',
    category: 'Accessories',
    collection: 'Core',
    variants: ['Default'],
    description: 'Missing cost',
    image: '',
    url: '',
    unitsSold30d: 2,
    revenue30d: 200,
  },
];

const sampleOrders: Order[] = [
  {
    id: 'o1',
    orderNumber: '#1001',
    customerId: 'c1',
    customerName: 'Amina',
    customerEmail: 'amina@example.com',
    country: 'UAE',
    items: [{ sku: 'YHV-W01', title: 'Chronograph Watch', qty: 2, unitPrice: 240 }],
    subtotal: 480,
    shippingCost: 15,
    paymentFee: 14,
    refundAmount: 0,
    total: 480,
    fulfillmentStatus: 'fulfilled',
    financialStatus: 'paid',
    createdAt: '2026-11-25T10:00:00Z',
    channel: 'whatsapp',
  },
  {
    id: 'o2',
    orderNumber: '#1002',
    customerId: 'c2',
    customerName: 'Omar',
    customerEmail: 'omar@example.com',
    country: 'KSA',
    items: [{ sku: 'YHV-NOCOST', title: 'Unpriced Cost Item', qty: 1, unitPrice: 100 }],
    subtotal: 100,
    shippingCost: 10,
    paymentFee: 3,
    refundAmount: 20,
    total: 100,
    fulfillmentStatus: 'in_transit',
    financialStatus: 'partially_refunded',
    createdAt: '2026-11-26T10:00:00Z',
    channel: 'online_store',
  },
];

const sampleCampaigns: AdCampaign[] = [
  {
    id: 'camp1',
    name: 'Launch',
    productId: 'p1',
    productTitle: 'Chronograph Watch',
    productImage: '',
    platform: 'meta',
    campaignType: 'Launch',
    objective: 'Sales',
    country: 'UAE',
    audience: 'Watch lovers',
    ageRange: '25-44',
    language: 'English',
    creativeStyle: 'Minimalist',
    aiProvider: 'gemini',
    status: 'live',
    maxBudgetUsd: 500,
    spentUsd: 100,
    durationDays: 14,
    headline: 'Headline',
    caption: 'Caption',
    cta: 'Shop Now',
    reelsScript: [],
    facebookAdCopy: '',
    snapchatAdCopy: '',
    retargetingAngle: '',
    variations: [],
    impressions: 10000,
    clicks: 300,
    conversions: 4,
    attributedRevenue: 450,
    createdAt: '2026-11-20T00:00:00Z',
  },
];

test('computeStoreFinancials calculates net sales, profit, ROAS, CAC and flags missing COGS', () => {
  const result = computeStoreFinancials({
    orders: sampleOrders,
    products: sampleProducts,
    campaigns: sampleCampaigns,
    newCustomerCount: 4,
  });

  assert.equal(result.grossRevenue, 580);
  assert.equal(result.refunds, 20);
  assert.equal(result.netSales, 560);
  assert.equal(result.knownCogs, 160);
  assert.equal(result.shippingCosts, 25);
  assert.equal(result.paymentFees, 17);
  assert.equal(result.adSpend, 100);
  assert.equal(result.estimatedNetProfit, 258);
  assert.equal(result.roas, 4.5);
  assert.equal(result.cac, 25);
  assert.equal(result.aiGeneratedSales, 480);
  assert.equal(result.isProfitEstimateOnly, true);
  assert.deepEqual(result.missingCostSkus, ['YHV-NOCOST']);
});

test('evaluateAiQuota blocks usage once monthly limit is reached', () => {
  assert.deepEqual(evaluateAiQuota(400, 1000), {
    allowed: true,
    percentUsed: 40,
    remaining: 600,
    warningLevel: 'nominal',
  });
  assert.deepEqual(evaluateAiQuota(850, 1000), {
    allowed: true,
    percentUsed: 85,
    remaining: 150,
    warningLevel: 'warning',
  });
  assert.deepEqual(evaluateAiQuota(1000, 1000), {
    allowed: false,
    percentUsed: 100,
    remaining: 0,
    warningLevel: 'exceeded',
  });
});

test('calculateDiscountedOrderTotal enforces minimum order threshold and computes percentage discounts', () => {
  const ineligible = calculateDiscountedOrderTotal({
    subtotal: 40,
    type: 'percentage',
    value: 20,
    shippingFee: 10,
    minOrderUsd: 50,
  });
  assert.equal(ineligible.eligible, false);
  assert.equal(ineligible.finalTotal, 50);

  const eligible = calculateDiscountedOrderTotal({
    subtotal: 200,
    type: 'percentage',
    value: 15,
    shippingFee: 10,
    minOrderUsd: 100,
  });
  assert.equal(eligible.eligible, true);
  assert.equal(eligible.discountAmount, 30);
  assert.equal(eligible.finalTotal, 180);
});
