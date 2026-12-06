import test from 'node:test';
import assert from 'node:assert/strict';
import {
  canTransitionCampaign,
  hasPermission,
  validateWhatsAppOutboundCompliance,
} from './workflowEngine';

test('campaign approval state machine prevents skipping human review or publishing without credentials', () => {
  const skipReview = canTransitionCampaign({
    from: 'draft',
    to: 'live',
    hasExplicitHumanApproval: true,
    hasConfiguredAdPlatform: true,
  });
  assert.equal(skipReview.allowed, false);

  const missingApproval = canTransitionCampaign({
    from: 'human_review',
    to: 'approved',
    hasExplicitHumanApproval: false,
    hasConfiguredAdPlatform: false,
  });
  assert.equal(missingApproval.allowed, false);

  const validApproval = canTransitionCampaign({
    from: 'human_review',
    to: 'approved',
    hasExplicitHumanApproval: true,
    hasConfiguredAdPlatform: false,
  });
  assert.equal(validApproval.allowed, true);

  const liveWithoutApi = canTransitionCampaign({
    from: 'scheduled',
    to: 'live',
    hasExplicitHumanApproval: true,
    hasConfiguredAdPlatform: false,
  });
  assert.equal(liveWithoutApi.allowed, false);
});

test('RBAC strictly separates Super Admin, Owner, Manager, Support, and Read-Only Analyst', () => {
  assert.equal(hasPermission('super_admin', 'access_super_admin'), true);
  assert.equal(hasPermission('business_owner', 'access_super_admin'), false);
  assert.equal(hasPermission('business_owner', 'manage_billing'), true);
  assert.equal(hasPermission('support_agent', 'reply_inbox'), true);
  assert.equal(hasPermission('support_agent', 'approve_refunds'), false);
  assert.equal(hasPermission('read_only_analyst', 'view_analytics'), true);
  assert.equal(hasPermission('read_only_analyst', 'manage_products'), false);
});

test('WhatsApp outbound compliance enforces opt-in and 24-hour window rules', () => {
  const optedOut = validateWhatsAppOutboundCompliance({
    lastCustomerMessageIso: '2026-11-30T04:00:00Z',
    nowIso: '2026-11-30T05:00:00Z',
    customerOptedIn: false,
    isApprovedTemplate: true,
  });
  assert.equal(optedOut.allowed, false);

  const inWindow = validateWhatsAppOutboundCompliance({
    lastCustomerMessageIso: '2026-11-30T00:00:00Z',
    nowIso: '2026-11-30T10:00:00Z',
    customerOptedIn: true,
    isApprovedTemplate: false,
  });
  assert.equal(inWindow.allowed, true);
  assert.equal(inWindow.mode, 'free_form_session');

  const outsideNoTemplate = validateWhatsAppOutboundCompliance({
    lastCustomerMessageIso: '2026-11-28T00:00:00Z',
    nowIso: '2026-11-30T10:00:00Z',
    customerOptedIn: true,
    isApprovedTemplate: false,
  });
  assert.equal(outsideNoTemplate.allowed, false);

  const outsideWithTemplate = validateWhatsAppOutboundCompliance({
    lastCustomerMessageIso: '2026-11-28T00:00:00Z',
    nowIso: '2026-11-30T10:00:00Z',
    customerOptedIn: true,
    isApprovedTemplate: true,
  });
  assert.equal(outsideWithTemplate.allowed, true);
  assert.equal(outsideWithTemplate.mode, 'approved_template');
});
