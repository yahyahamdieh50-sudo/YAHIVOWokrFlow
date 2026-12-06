import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildSupportTicketRecord,
  detectProblemCategoryFromText,
  diagnoseWebsiteIssueDeterministically,
  shouldEscalateToAdminTicket,
} from './websiteProblemDetector.ts';

test('detectProblemCategoryFromText classifies login, checkout, payment, discount, cart, product, and order_tracking accurately', () => {
  assert.equal(detectProblemCategoryFromText('I cannot sign in with my password or OTP code'), 'login');
  assert.equal(detectProblemCategoryFromText('My promo code WELCOME10 is not working'), 'discount');
  assert.equal(detectProblemCategoryFromText('My credit card was declined and charged twice'), 'payment');
  assert.equal(detectProblemCategoryFromText('Where is my order #YH-1042 tracking number?'), 'order_tracking');
  assert.equal(detectProblemCategoryFromText('Checkout button is stuck on shipping address'), 'checkout');
  assert.equal(detectProblemCategoryFromText('Items disappeared from my shopping cart'), 'cart');
  assert.equal(detectProblemCategoryFromText('The Sovereign weekender zipper arrived damaged'), 'product');
});

test('diagnoseWebsiteIssueDeterministically explains minimum order shortfall on active discount code', () => {
  const finding = diagnoseWebsiteIssueDeterministically({
    message: 'Why is VIP25 not applying to my order?',
    enteredDiscountCode: 'VIP25',
    cartSubtotalUsd: 165,
    discounts: [
      {
        code: 'VIP25',
        active: true,
        type: 'percentage',
        value: 25,
        minOrderUsd: 300,
        expiresAt: '2027-01-01',
      },
      {
        code: 'WELCOME10',
        active: true,
        type: 'percentage',
        value: 10,
        minOrderUsd: 100,
        expiresAt: '2027-01-01',
      },
    ],
  });

  assert.equal(finding.category, 'discount');
  assert.ok(finding.detectedIssueTitle.includes('$135.00 below'));
  assert.ok(finding.customerFriendlySummary.includes('$300'));
  assert.equal(finding.requiresImmediateAdminAlert, false);
});

test('diagnoseWebsiteIssueDeterministically flags delayed order tracking for immediate admin alert', () => {
  const finding = diagnoseWebsiteIssueDeterministically({
    message: 'Where is order #YH-1039? It has not arrived.',
    orders: [
      {
        orderNumber: '#YH-1039',
        customerEmail: 'omar@example.com',
        fulfillmentStatus: 'delayed',
        financialStatus: 'paid',
        trackingCode: 'DHL-9928172',
        total: 340,
      },
    ],
  });

  assert.equal(finding.category, 'order_tracking');
  assert.equal(finding.requiresImmediateAdminAlert, true);
  assert.equal(finding.recommendedQuickAction, 'escalate_to_admin');
});

test('shouldEscalateToAdminTicket triggers urgent escalation when customer marks issue unresolved or decision probability is high', () => {
  const baseFinding = diagnoseWebsiteIssueDeterministically({
    message: 'My checkout button is not responding',
  });

  const normalEval = shouldEscalateToAdminTicket({
    finding: baseFinding,
    customerMarkedUnresolved: false,
    decisionEscalationProbability: 0.25,
    decisionFrustrationScore: 1.4,
  });
  assert.equal(normalEval.shouldEscalate, false);

  const unresolvedEval = shouldEscalateToAdminTicket({
    finding: baseFinding,
    customerMarkedUnresolved: true,
  });
  assert.equal(unresolvedEval.shouldEscalate, true);
  assert.equal(unresolvedEval.priority, 'urgent');

  const highScoreEval = shouldEscalateToAdminTicket({
    finding: baseFinding,
    decisionEscalationProbability: 0.85,
    decisionFrustrationScore: 3.8,
  });
  assert.equal(highScoreEval.shouldEscalate, true);
  assert.equal(highScoreEval.priority, 'urgent');
});

test('buildSupportTicketRecord validates email and constructs ticket with immediate admin alert message', () => {
  const ticket = buildSupportTicketRecord({
    customerName: 'Layla Al-Mansoor',
    customerEmail: 'layla@yahivo.com',
    customerPhone: '+971 50 123 4567',
    orderNumber: '#YH-1042',
    category: 'payment',
    priority: 'urgent',
    problemSummary: 'Card charged twice during 3D Secure redirect at checkout.',
    detectedRootCause: 'Duplicate 3DS authorization hold on Visa ending 4412.',
    sequenceNumber: 4082,
  });

  assert.equal(ticket.ticketNumber, 'TKT-4082');
  assert.equal(ticket.adminAlertSent, true);
  assert.ok(ticket.adminAlertMessage.includes('TKT-4082'));
  assert.ok(ticket.adminAlertMessage.includes('layla@yahivo.com'));

  assert.throws(() =>
    buildSupportTicketRecord({
      customerName: 'Layla',
      customerEmail: 'invalid-email',
      category: 'login',
      problemSummary: 'Cannot login to account',
      detectedRootCause: 'Popup blocked',
    })
  );
});
