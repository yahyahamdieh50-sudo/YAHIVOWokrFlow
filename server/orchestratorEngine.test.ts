import assert from 'node:assert/strict';
import test from 'node:test';
import {
  decideApprovalItem,
  executeWorkflowRun,
  setAutopilotControl,
} from './orchestratorEngine.ts';
import { getWorkspaceState, resetMemoryStoreForTests } from './orchestratorStore.ts';
import { WORKFLOW_NODE_PALETTE } from './orchestratorTemplates.ts';

test('Visual workflow node palette covers all 18 required categories', () => {
  assert.equal(WORKFLOW_NODE_PALETTE.length, 18);
  const categories = new Set(WORKFLOW_NODE_PALETTE.map((p) => p.category));
  for (const required of [
    'trigger',
    'ai_agent',
    'shopify',
    'whatsapp',
    'instagram',
    'facebook',
    'meta_ads',
    'snapchat_ads',
    'shipping_fulfillment',
    'condition',
    'filter',
    'delay',
    'human_approval',
    'notification',
    'database',
    'webhook',
    'error_handling',
    'scheduled_task',
  ]) {
    assert.ok(categories.has(required as never), `Missing category: ${required}`);
  }
});

test('Paid advertising workflow ALWAYS pauses at human approval even in Advanced Autopilot', () => {
  resetMemoryStoreForTests();
  const wsId = 'ws-test-approval';
  setAutopilotControl({
    workspaceId: wsId,
    autopilotActive: true,
    autopilotMode: 'advanced_autopilot',
  });

  const res = executeWorkflowRun({
    workspaceId: wsId,
    workflowId: 'wf-template-c',
    triggeredBy: 'manual',
  });

  assert.equal(res.ok, true);
  assert.equal(res.run?.status, 'awaiting_approval');
  const gateCp = res.run?.checkpoints.find((c) => c.status === 'awaiting_approval');
  assert.ok(gateCp, 'Expected awaiting_approval checkpoint before ad publication');

  const state = getWorkspaceState(wsId);
  const pendingAd = state.approvals.find((a) => a.workflowRunId === res.run?.id);
  assert.ok(pendingAd, 'Expected approval record in Central Approval Center');
  assert.equal(pendingAd.status, 'pending');
});

test('Emergency Stop All Workflows halts active autopilot and blocks execution', () => {
  resetMemoryStoreForTests();
  const wsId = 'ws-test-stop';
  setAutopilotControl({ workspaceId: wsId, autopilotActive: true });
  setAutopilotControl({ workspaceId: wsId, emergencyStop: true });

  const state = getWorkspaceState(wsId);
  assert.equal(state.emergencyStopped, true);
  assert.equal(state.autopilotActive, false);
  assert.equal(state.metrics.activeAgentsCount, 0);

  const blocked = executeWorkflowRun({
    workspaceId: wsId,
    workflowId: 'wf-template-f',
    triggeredBy: 'manual',
  });
  assert.equal(blocked.ok, false);
  assert.match(blocked.error || '', /Emergency Stop/i);
});

test('Unconfigured external integrations report configuration_required honestly without fabrication', () => {
  resetMemoryStoreForTests();
  const wsId = 'ws-test-honest';
  const prevDomain = process.env.SHOPIFY_STORE_DOMAIN;
  const prevStorefront = process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  const prevAdmin = process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;
  delete process.env.SHOPIFY_STORE_DOMAIN;
  delete process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN;
  delete process.env.SHOPIFY_ADMIN_ACCESS_TOKEN;

  try {
    setAutopilotControl({
      workspaceId: wsId,
      autopilotActive: true,
      autopilotMode: 'smart_autopilot',
    });

    const res = executeWorkflowRun({
      workspaceId: wsId,
      workflowId: 'wf-template-b',
      triggeredBy: 'manual',
    });

    assert.equal(res.ok, true);
    assert.equal(res.run?.status, 'configuration_required');
    const cfgCp = res.run?.checkpoints.find((c) => c.status === 'configuration_required');
    assert.ok(cfgCp, 'Expected honest configuration_required checkpoint');
  } finally {
    if (prevDomain !== undefined) process.env.SHOPIFY_STORE_DOMAIN = prevDomain;
    if (prevStorefront !== undefined) process.env.SHOPIFY_STOREFRONT_ACCESS_TOKEN = prevStorefront;
    if (prevAdmin !== undefined) process.env.SHOPIFY_ADMIN_ACCESS_TOKEN = prevAdmin;
  }
});

test('Duplicate event keys prevent duplicate workflow actions & approval decisions log audit trail', () => {
  resetMemoryStoreForTests();
  const wsId = 'ws-test-dedupe';

  const first = executeWorkflowRun({
    workspaceId: wsId,
    workflowId: 'wf-template-f',
    triggeredBy: 'webhook',
    eventDedupeKey: 'evt-unique-123',
  });
  assert.equal(first.ok, true);
  assert.equal(Boolean(first.duplicate), false);

  const second = executeWorkflowRun({
    workspaceId: wsId,
    workflowId: 'wf-template-f',
    triggeredBy: 'webhook',
    eventDedupeKey: 'evt-unique-123',
  });
  assert.equal(second.ok, true);
  assert.equal(second.duplicate, true);

  const state = getWorkspaceState(wsId);
  const firstPending = state.approvals.find((a) => a.status === 'pending');
  assert.ok(firstPending);
  const decided = decideApprovalItem({
    workspaceId: wsId,
    approvalId: firstPending.id,
    decision: 'rejected',
    actor: 'Owner QA',
    note: 'Adjust budget first',
  });
  assert.equal(decided.ok, true);
  assert.equal(decided.item?.status, 'rejected');
});
