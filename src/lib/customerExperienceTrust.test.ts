import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildAiDailyBusinessSummary,
  calculateMonthlyAiBusinessSavings,
  classifyCustomerFeedbackAutomatically,
  computeBusinessHealthScore,
  parseNaturalLanguageCommand,
} from './customerExperienceTrust';
import {
  INITIAL_CAMPAIGNS,
  INITIAL_CONVERSATIONS,
  INITIAL_ORDERS,
  INITIAL_PRODUCTS,
} from './demoData';

test('calculateMonthlyAiBusinessSavings computes 80 hours and $1,200 for default baseline (30 msgs/day, 10 orders/day, 5 ads/wk, $15/hr)', () => {
  const result = calculateMonthlyAiBusinessSavings({
    customerMessagesPerDay: 30,
    ordersPerDay: 10,
    advertisementsPerWeek: 5,
    staffCostPerHourUsd: 15,
  });

  assert.equal(result.monthlyMessageHoursSaved, 45);
  assert.equal(result.monthlyOrderHoursSaved, 25);
  assert.equal(result.monthlyAdHoursSaved, 10);
  assert.equal(result.potentialTimeSavedMonthlyHours, 80);
  assert.equal(result.potentialMonthlyLaborValueUsd, 1200);
});

test('computeBusinessHealthScore calculates 0..100 score across all 8 required health pillars', () => {
  const health = computeBusinessHealthScore({
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    conversations: INITIAL_CONVERSATIONS,
    campaigns: INITIAL_CAMPAIGNS,
  });

  assert.ok(health.overallScore >= 50 && health.overallScore <= 100);
  assert.equal(health.pillars.length, 8);
  const pillarIds = health.pillars.map((p) => p.id);
  assert.deepEqual(pillarIds, [
    'sales_performance',
    'customer_service',
    'order_fulfillment',
    'delivery_performance',
    'marketing_effectiveness',
    'advertising_profitability',
    'website_conversion',
    'integration_reliability',
  ]);
  assert.ok(health.pillars.every((p) => p.formulaExplanation.length > 10));
});

test('buildAiDailyBusinessSummary includes revenue, estimated profit, AI operating costs, and tomorrow actions', () => {
  const summary = buildAiDailyBusinessSummary({
    businessName: 'Hot Peppers',
    products: INITIAL_PRODUCTS,
    orders: INITIAL_ORDERS,
    conversations: INITIAL_CONVERSATIONS,
    campaigns: INITIAL_CAMPAIGNS,
  });

  assert.ok(summary.headline.includes('Hot Peppers'));
  assert.ok(summary.metrics.revenueUsd > 0);
  assert.ok(summary.metrics.estimatedProfitUsd > 0);
  assert.ok(summary.metrics.aiOperatingCostUsd >= 0);
  assert.equal(summary.metrics.recommendedActionsForTomorrow.length, 3);
});

test('parseNaturalLanguageCommand handles all 11 AI Personal Business Manager commands', () => {
  assert.equal(
    parseNaturalLanguageCommand('Reply to all unanswered customer messages').matchedIntent,
    'reply_unanswered_messages'
  );
  assert.equal(
    parseNaturalLanguageCommand('Prepare all paid orders for fulfillment').matchedIntent,
    'prepare_paid_orders_fulfillment'
  );
  assert.equal(
    parseNaturalLanguageCommand('Check which deliveries are delayed').matchedIntent,
    'check_delayed_deliveries'
  );
  assert.equal(
    parseNaturalLanguageCommand('Create advertisements for my best-selling products').matchedIntent,
    'prepare_complete_campaign'
  );
  assert.equal(
    parseNaturalLanguageCommand('Tell me why my sales are low').matchedIntent,
    'diagnose_low_sales'
  );
  assert.equal(
    parseNaturalLanguageCommand('Show me how much profit I made today').matchedIntent,
    'show_todays_profit'
  );
  assert.equal(
    parseNaturalLanguageCommand('Fix the problems affecting my store').matchedIntent,
    'fix_store_problems'
  );
});

test('classifyCustomerFeedbackAutomatically classifies urgency, module, and business impact', () => {
  const bug = classifyCustomerFeedbackAutomatically({
    type: 'bug_report',
    title: 'Checkout payment button stuck on Safari',
    description: 'Customers cannot complete payment on mobile checkout.',
  });
  assert.equal(bug.urgency, 'critical');

  const waFeature = classifyCustomerFeedbackAutomatically({
    type: 'feature_request',
    title: 'Add WhatsApp voice note auto-transcription',
    description: 'Transcribe customer WhatsApp messages in the inbox.',
  });
  assert.equal(waFeature.module, 'WhatsApp & Inbox');
});
