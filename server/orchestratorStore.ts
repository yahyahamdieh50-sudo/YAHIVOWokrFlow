import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  ExecutionLogEntry,
  OrchestratorAuditEntry,
  OrchestratorWorkspaceState,
} from '../src/types/orchestrator.ts';
import {
  createInitialAgents,
  createInitialApprovals,
  createInitialFulfillmentPipeline,
  createWorkflowTemplate,
} from './orchestratorTemplates.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const STATE_FILE = path.resolve(DATA_DIR, 'orchestrator-state.json');

interface PersistedOrchestratorFile {
  workspaces: Record<string, OrchestratorWorkspaceState>;
  dedupeKeys: Record<string, number>;
}

let memoryStore: PersistedOrchestratorFile | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

export function sanitizeWorkspaceId(raw?: string): string {
  const cleaned = String(raw || 'ws-yahivo-demo')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '')
    .slice(0, 64);
  return cleaned || 'ws-yahivo-demo';
}

function buildSeedWorkspace(workspaceId: string): OrchestratorWorkspaceState {
  const now = new Date().toISOString();
  const agents = createInitialAgents();
  const workflows = [
    createWorkflowTemplate('A'),
    createWorkflowTemplate('B'),
    createWorkflowTemplate('C'),
    createWorkflowTemplate('D'),
    createWorkflowTemplate('E'),
    createWorkflowTemplate('F'),
    createWorkflowTemplate('G'),
  ];
  const approvals = createInitialApprovals();
  const fulfillmentPipeline = createInitialFulfillmentPipeline();

  const initialLogs: ExecutionLogEntry[] = [
    {
      id: 'log-seed-1',
      timestamp: new Date(Date.now() - 18 * 60_000).toISOString(),
      runId: 'run-seed-1',
      workflowName: 'Workflow F: Daily Business Optimization',
      agentId: 'supervisor',
      action: 'Daily Store Health & Conflict Audit',
      status: 'completed',
      dataUsed: 'Yahivo catalog (6 SKUs), 5 fulfillment orders, 3 approval requests',
      result: 'Verified zero duplicate actions; routed 3 pending financial approvals to Central Approval Center.',
      error: null,
    },
    {
      id: 'log-seed-2',
      timestamp: new Date(Date.now() - 38 * 60_000).toISOString(),
      runId: 'run-seed-2',
      workflowName: 'Workflow C: AI Advertising Campaign',
      agentId: 'advertising',
      action: 'Prepare Meta & Snapchat Campaign Drafts',
      status: 'awaiting_approval',
      dataUsed: 'Structured Leather Tote ($149) · GCC Audience 24-44',
      result: 'Paused at Mandatory Human Approval Gate ($450 estimated spend). No ad published.',
      error: null,
    },
    {
      id: 'log-seed-3',
      timestamp: new Date(Date.now() - 42 * 60_000).toISOString(),
      runId: 'run-seed-3',
      workflowName: 'Workflow B: Order to Delivery',
      agentId: 'delivery',
      action: 'Shopify & Tapstitch POD Tracking Check',
      status: 'configuration_required',
      dataUsed: 'Order #YH-1047 (2x Heavyweight Cotton Oversized Hoodie)',
      result: 'Configuration Required: SHOPIFY_STORE_DOMAIN / SHOPIFY_ADMIN_ACCESS_TOKEN not set. Picking list saved locally; live Shopify fulfillment lookup skipped honestly.',
      error: 'Missing SHOPIFY_STORE_DOMAIN or SHOPIFY_ADMIN_ACCESS_TOKEN in server secrets.',
    },
  ];

  const auditTrail: OrchestratorAuditEntry[] = [
    {
      id: 'oaud-1',
      timestamp: now,
      actor: 'System',
      action: 'ORCHESTRATOR_INITIALIZED',
      target: workspaceId,
      detail: 'Central AI Workflow Orchestrator initialized in Smart Autopilot safety profile (approval gates enforced).',
    },
  ];

  const state: OrchestratorWorkspaceState = {
    workspaceId,
    storeName: 'Yahivo',
    storeDomain: 'www.yahivo.com',
    planTier: 'professional',
    autopilotActive: false,
    autopilotMode: 'smart_autopilot',
    emergencyStopped: false,
    emergencyStoppedAt: null,
    schedulerLastTickAt: null,
    agents,
    modelManagement: {
      defaultProvider: 'gemini',
      complexityAutoRouting: true,
      dailySpendLimitUsd: 15,
      monthlySpendLimitUsd: 250,
      dailySpendUsd: 0.755,
      monthlySpendUsd: 14.82,
      totalTokensUsed: agents.reduce((sum, a) => sum + a.tokensUsed, 0),
    },
    workflows,
    runs: [],
    logs: initialLogs,
    approvals,
    fulfillmentPipeline,
    metrics: {
      activeAgentsCount: agents.filter((a) => a.enabled && a.status !== 'paused').length,
      runningWorkflowsCount: 0,
      completedWorkflowsCount: workflows.reduce((s, w) => s + w.successCount, 0),
      failedWorkflowsCount: workflows.reduce((s, w) => s + w.failureCount, 0),
      pendingApprovalsCount: approvals.filter((a) => a.status === 'pending').length,
      messagesAnsweredByAi: 128,
      ordersAwaitingPicking: fulfillmentPipeline.filter((o) => o.stage === 'awaiting_picking').length,
      ordersAwaitingPacking: fulfillmentPipeline.filter((o) => o.stage === 'awaiting_packing').length,
      ordersAwaitingFulfillment: fulfillmentPipeline.filter((o) => o.stage === 'awaiting_fulfillment').length,
      shippedOrders: fulfillmentPipeline.filter((o) => o.stage === 'shipped').length,
      deliveryIssues: fulfillmentPipeline.filter((o) => o.stage === 'delivery_issue').length,
      adsGenerated: 14,
      adsAwaitingApproval: approvals.filter((a) => a.status === 'pending' && a.category === 'ad_campaign').length,
      activeAds: 0,
      revenueUsd: 14820,
      aiAssistedSalesUsd: 4390,
      aiOperatingCostsUsd: 14.82,
      advertisingSpendUsd: 1240,
      estimatedTimeSavedHours: 62.5,
    },
    auditTrail,
    lastSupervisorSummary: {
      generatedAt: now,
      headline: 'Yahivo Operations Ready — 3 Approvals Awaiting Owner Review',
      highlights: [
        'All 8 specialized AI agents are configured with Gemini primary routing and fallback models.',
        'Workflows A–F are loaded with strict approval checkpoints on paid ads, discounts, and refunds.',
        'Order #YH-1047 (Tapstitch POD via Shopify) is queued with honest Configuration Required notice until Shopify API tokens are configured.',
      ],
      escalations: [
        'Approve or edit Meta & Snapchat Winter Capsule Campaign ($450 budget) before publication.',
        'Review $25 partial refund request for Order #YH-1042.',
      ],
      recommendations: [
        'Activate Smart Autopilot to automate routine order picking lists, Shopify tracking sync, and consented customer replies.',
        'Configure SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_ACCESS_TOKEN, and SHOPIFY_ADMIN_ACCESS_TOKEN in Settings > Secrets for live checkout, shipping rates, and Tapstitch tracking.',
      ],
      modelUsed: 'gemini-4-carbon',
    },
  };

  return recomputeMetrics(state);
}

export function recomputeMetrics(state: OrchestratorWorkspaceState): OrchestratorWorkspaceState {
  const pendingApprovals = state.approvals.filter((a) => a.status === 'pending');
  const totalAgentCost = state.agents.reduce((s, a) => s + a.costUsd, 0);
  const totalAgentTokens = state.agents.reduce((s, a) => s + a.tokensUsed, 0);

  state.modelManagement.totalTokensUsed = totalAgentTokens;
  state.modelManagement.dailySpendUsd = Number(totalAgentCost.toFixed(4));

  state.metrics = {
    ...state.metrics,
    activeAgentsCount: state.emergencyStopped
      ? 0
      : state.agents.filter((a) => a.enabled && a.status !== 'paused').length,
    runningWorkflowsCount: state.runs.filter((r) => r.status === 'running').length,
    completedWorkflowsCount: state.workflows.reduce((s, w) => s + w.successCount, 0),
    failedWorkflowsCount: state.workflows.reduce((s, w) => s + w.failureCount, 0),
    pendingApprovalsCount: pendingApprovals.length,
    ordersAwaitingPicking: state.fulfillmentPipeline.filter((o) => o.stage === 'awaiting_picking').length,
    ordersAwaitingPacking: state.fulfillmentPipeline.filter((o) => o.stage === 'awaiting_packing').length,
    ordersAwaitingFulfillment: state.fulfillmentPipeline.filter((o) => o.stage === 'awaiting_fulfillment').length,
    shippedOrders: state.fulfillmentPipeline.filter((o) => o.stage === 'shipped').length,
    deliveryIssues: state.fulfillmentPipeline.filter((o) => o.stage === 'delivery_issue').length,
    adsAwaitingApproval: pendingApprovals.filter(
      (a) => a.category === 'ad_campaign' || a.category === 'ad_budget_change'
    ).length,
    aiOperatingCostsUsd: Number(state.modelManagement.monthlySpendUsd.toFixed(2)),
  };
  return state;
}

function loadStoreFile(): PersistedOrchestratorFile {
  if (memoryStore) return memoryStore;
  ensureDataDir();
  if (fs.existsSync(STATE_FILE)) {
    try {
      const raw = fs.readFileSync(STATE_FILE, 'utf8');
      const parsed = JSON.parse(raw) as PersistedOrchestratorFile;
      if (parsed && typeof parsed === 'object' && parsed.workspaces) {
        memoryStore = {
          workspaces: parsed.workspaces,
          dedupeKeys: parsed.dedupeKeys || {},
        };
        return memoryStore;
      }
    } catch (err) {
      console.warn('Could not parse persisted orchestrator state; re-seeding:', err);
    }
  }
  memoryStore = {
    workspaces: {
      'ws-yahivo-demo': buildSeedWorkspace('ws-yahivo-demo'),
    },
    dedupeKeys: {},
  };
  saveStoreFile();
  return memoryStore;
}

export function saveStoreFile(): void {
  if (!memoryStore) return;
  try {
    ensureDataDir();
    // Atomic write within confined DATA_DIR
    const tmpPath = path.resolve(DATA_DIR, `orchestrator-state.${process.pid}.tmp`);
    if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid state path');
    }
    fs.writeFileSync(tmpPath, JSON.stringify(memoryStore, null, 2), 'utf8');
    fs.renameSync(tmpPath, STATE_FILE);
  } catch (err) {
    console.warn('Failed to persist orchestrator state to disk:', err);
  }
}

export function getWorkspaceState(workspaceIdInput?: string): OrchestratorWorkspaceState {
  const wsId = sanitizeWorkspaceId(workspaceIdInput);
  const store = loadStoreFile();
  if (!store.workspaces[wsId]) {
    store.workspaces[wsId] = buildSeedWorkspace(wsId);
    saveStoreFile();
  } else {
    const existing = store.workspaces[wsId];
    let dirty = false;
    if (!existing.workflows.some((w) => w.id === 'wf-template-g')) {
      existing.workflows.push(createWorkflowTemplate('G'));
      dirty = true;
    }
    if (!existing.agents.some((a) => a.id === 'career_ai')) {
      const careerAgent = createInitialAgents().find((a) => a.id === 'career_ai');
      if (careerAgent) {
        existing.agents.push(careerAgent);
        dirty = true;
      }
    }
    if (dirty) saveStoreFile();
  }
  return recomputeMetrics(store.workspaces[wsId]);
}

export function listAllWorkspaceIds(): string[] {
  const store = loadStoreFile();
  return Object.keys(store.workspaces);
}

export function updateWorkspaceState(
  workspaceIdInput: string | undefined,
  mutator: (state: OrchestratorWorkspaceState) => void
): OrchestratorWorkspaceState {
  const state = getWorkspaceState(workspaceIdInput);
  mutator(state);
  recomputeMetrics(state);
  saveStoreFile();
  return state;
}

export function isDuplicateOrchestratorEvent(key: string, ttlMs = 15 * 60_000): boolean {
  const store = loadStoreFile();
  const now = Date.now();
  for (const [k, ts] of Object.entries(store.dedupeKeys)) {
    if (now - ts > ttlMs) {
      delete store.dedupeKeys[k];
    }
  }
  if (store.dedupeKeys[key]) {
    return true;
  }
  store.dedupeKeys[key] = now;
  saveStoreFile();
  return false;
}

export function appendAudit(
  state: OrchestratorWorkspaceState,
  actor: string,
  action: string,
  target: string,
  detail: string
): void {
  state.auditTrail.unshift({
    id: `oaud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor: actor.slice(0, 80),
    action: action.slice(0, 80),
    target: target.slice(0, 120),
    detail: detail.slice(0, 400),
  });
  if (state.auditTrail.length > 200) {
    state.auditTrail.length = 200;
  }
}

export function appendExecutionLog(
  state: OrchestratorWorkspaceState,
  entry: Omit<ExecutionLogEntry, 'id' | 'timestamp'>
): void {
  state.logs.unshift({
    id: `olog-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    ...entry,
  });
  if (state.logs.length > 250) {
    state.logs.length = 250;
  }
}

export function resetMemoryStoreForTests(): void {
  memoryStore = {
    workspaces: {
      'ws-yahivo-demo': buildSeedWorkspace('ws-yahivo-demo'),
    },
    dedupeKeys: {},
  };
}
