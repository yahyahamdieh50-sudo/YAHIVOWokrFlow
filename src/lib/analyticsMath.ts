import type { AdCampaign, Order, Product } from '../types/saas';

export interface FinancialMetrics {
  grossRevenue: number;
  refunds: number;
  netSales: number;
  totalOrders: number;
  averageOrderValue: number;
  knownCogs: number;
  shippingCosts: number;
  paymentFees: number;
  adSpend: number;
  grossProfit: number;
  estimatedNetProfit: number;
  roas: number;
  cac: number;
  aiGeneratedSales: number;
  missingCostSkus: string[];
  isProfitEstimateOnly: boolean;
}

export function computeStoreFinancials(params: {
  orders: Order[];
  products: Product[];
  campaigns: AdCampaign[];
  newCustomerCount: number;
}): FinancialMetrics {
  const { orders, products, campaigns, newCustomerCount } = params;
  const productMap = new Map(products.map((p) => [p.sku, p]));

  let grossRevenue = 0;
  let refunds = 0;
  let shippingCosts = 0;
  let paymentFees = 0;
  let knownCogs = 0;
  let aiGeneratedSales = 0;
  const missingCostSet = new Set<string>();

  for (const order of orders) {
    if (order.fulfillmentStatus === 'cancelled') {
      refunds += order.refundAmount;
      continue;
    }
    grossRevenue += order.total;
    refunds += order.refundAmount;
    shippingCosts += order.shippingCost;
    paymentFees += order.paymentFee;

    if (order.channel === 'ai_chat' || order.channel === 'whatsapp') {
      aiGeneratedSales += Math.max(0, order.total - order.refundAmount);
    }

    for (const item of order.items) {
      const prod = productMap.get(item.sku);
      if (!prod || prod.cost === null || prod.cost <= 0) {
        missingCostSet.add(item.sku);
      } else {
        knownCogs += prod.cost * item.qty;
      }
    }
  }

  const activeOrders = orders.filter((o) => o.fulfillmentStatus !== 'cancelled');
  const totalOrders = activeOrders.length;
  const netSales = Math.max(0, Number((grossRevenue - refunds).toFixed(2)));
  const averageOrderValue = totalOrders > 0 ? Number((netSales / totalOrders).toFixed(2)) : 0;
  const adSpend = Number(campaigns.reduce((sum, c) => sum + c.spentUsd, 0).toFixed(2));
  const attributedAdRevenue = campaigns.reduce((sum, c) => sum + c.attributedRevenue, 0);

  const grossProfit = Number((netSales - knownCogs).toFixed(2));
  const estimatedNetProfit = Number(
    (netSales - knownCogs - shippingCosts - paymentFees - adSpend).toFixed(2)
  );
  const roas = adSpend > 0 ? Number((attributedAdRevenue / adSpend).toFixed(2)) : 0;
  const cac = newCustomerCount > 0 ? Number((adSpend / newCustomerCount).toFixed(2)) : 0;

  return {
    grossRevenue: Number(grossRevenue.toFixed(2)),
    refunds: Number(refunds.toFixed(2)),
    netSales,
    totalOrders,
    averageOrderValue,
    knownCogs: Number(knownCogs.toFixed(2)),
    shippingCosts: Number(shippingCosts.toFixed(2)),
    paymentFees: Number(paymentFees.toFixed(2)),
    adSpend,
    grossProfit,
    estimatedNetProfit,
    roas,
    cac,
    aiGeneratedSales: Number(aiGeneratedSales.toFixed(2)),
    missingCostSkus: Array.from(missingCostSet),
    isProfitEstimateOnly: missingCostSet.size > 0,
  };
}

export function evaluateAiQuota(used: number, limit: number): {
  allowed: boolean;
  percentUsed: number;
  remaining: number;
  warningLevel: 'nominal' | 'warning' | 'exceeded';
} {
  if (limit <= 0) {
    return { allowed: false, percentUsed: 100, remaining: 0, warningLevel: 'exceeded' };
  }
  const remaining = Math.max(0, limit - used);
  const percentUsed = Math.min(100, Math.round((used / limit) * 100));
  const warningLevel = used >= limit ? 'exceeded' : percentUsed >= 80 ? 'warning' : 'nominal';
  return {
    allowed: used < limit,
    percentUsed,
    remaining,
    warningLevel,
  };
}

export function calculateDiscountedOrderTotal(params: {
  subtotal: number;
  type: 'percentage' | 'fixed_amount' | 'free_shipping';
  value: number;
  shippingFee: number;
  minOrderUsd: number;
}): { eligible: boolean; discountAmount: number; finalTotal: number } {
  if (params.subtotal < params.minOrderUsd) {
    return {
      eligible: false,
      discountAmount: 0,
      finalTotal: Number((params.subtotal + params.shippingFee).toFixed(2)),
    };
  }
  if (params.type === 'free_shipping') {
    return {
      eligible: true,
      discountAmount: Number(params.shippingFee.toFixed(2)),
      finalTotal: Number(params.subtotal.toFixed(2)),
    };
  }
  const rawDiscount =
    params.type === 'percentage'
      ? (params.subtotal * Math.min(100, Math.max(0, params.value))) / 100
      : Math.min(params.subtotal, Math.max(0, params.value));
  const discountAmount = Number(rawDiscount.toFixed(2));
  const finalTotal = Number(Math.max(0, params.subtotal - discountAmount + params.shippingFee).toFixed(2));
  return { eligible: true, discountAmount, finalTotal };
}
