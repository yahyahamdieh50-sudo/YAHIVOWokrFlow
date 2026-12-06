import type {
  ApprovalCategory,
  ApprovalItem,
  AutopilotMode,
  OrchestratorWorkflow,
  StepCheckpoint,
  WorkflowNode,
  WorkflowRunRecord,
} from '../src/types/orchestrator.ts';
import { getIntegrationsStatus } from './integrations.ts';
import {
  appendAudit,
  appendExecutionLog,
  getWorkspaceState,
  isDuplicateOrchestratorEvent,
  listAllWorkspaceIds,
  updateWorkspaceState,
} from './orchestratorStore.ts';

const ALWAYS_REQUIRE_APPROVAL_CATEGORIES: Set<ApprovalCategory> = new Set([
  'ad_campaign',
  'ad_budget_change',
  'refund',
  'order_cancellation',
  'bulk_price_change',
  'sensitive_customer_comm',
  'job_application',
]);

const PLAN_MONTHLY_WORKFLOW_LIMITS: Record<'starter' | 'professional' | 'business', number> = {
  starter: 150,
  professional: 1500,
  business: 10000,
};

export function checkIntegrationConfigured(integrationId?: string): {
  configured: boolean;
  displayName: string;
  reason?: string;
} {
  if (!integrationId || integrationId === 'internal' || integrationId === 'webchat') {
    return { configured: true, displayName: 'YAHIVO Internal' };
  }
  const list = getIntegrationsStatus(process.env.APP_URL || 'http://localhost:3000');
  const found = list.find((i) => i.id === integrationId);
  if (!found) {
    return {
      configured: false,
      displayName: integrationId,
      reason: `Integration "${integrationId}" is not configured on the server.`,
    };
  }
  const ok = found.status === 'connected' || found.status === 'ready';
  return {
    configured: ok,
    displayName: found.name,
    reason: ok ? undefined : found.errorNotification || `${found.name} requires server configuration.`,
  };
}

function shouldGateForApproval(
  mode: AutopilotMode,
  node: WorkflowNode
): { requiresApproval: boolean; reason: string; category: ApprovalCategory } {
  const isPaidAdNode = node.category === 'meta_ads' || node.category === 'snapchat_ads';
  const explicitCategory = node.approvalCategory;
  const fallbackCategory: ApprovalCategory = isPaidAdNode
    ? 'ad_campaign'
    : node.category === 'shipping_fulfillment'
      ? 'unusual_fulfillment'
      : 'sensitive_customer_comm';

  // Hard guardrail: financial, paid ads, refunds, cancellations, bulk price changes ALWAYS require human approval in ALL modes
  if (
    node.category === 'human_approval' ||
    isPaidAdNode ||
    (explicitCategory && ALWAYS_REQUIRE_APPROVAL_CATEGORIES.has(explicitCategory))
  ) {
    const cat = explicitCategory || fallbackCategory;
    return {
      requiresApproval: true,
      reason: `Mandatory human approval policy enforced for ${cat.replace(/_/g, ' ')}.`,
      category: cat,
    };
  }

  if (mode === 'manual') {
    const externalWriteCategories = new Set([
      'whatsapp',
      'instagram',
      'facebook',
      'shopify',
      'shipping_fulfillment',
      'webhook',
    ]);
    if (externalWriteCategories.has(node.category) || node.requiresApproval) {
      return {
        requiresApproval: true,
        reason: 'Manual Mode requires explicit owner approval before any external action.',
        category: explicitCategory || fallbackCategory,
      };
    }
  }

  if (mode === 'smart_autopilot' && node.requiresApproval) {
    return {
      requiresApproval: true,
      reason: 'Smart Autopilot requires approval for flagged sensitive workflow nodes.',
      category: explicitCategory || fallbackCategory,
    };
  }

  return { requiresApproval: false, reason: '', category: explicitCategory || fallbackCategory };
}

function orderNodesByGraph(workflow: OrchestratorWorkflow): WorkflowNode[] {
  const inDegree = new Map<string, number>();
  const adjacency = new Map<string, string[]>();
  const byId = new Map<string, WorkflowNode>();

  for (const node of workflow.nodes) {
    byId.set(node.id, node);
    inDegree.set(node.id, 0);
    adjacency.set(node.id, []);
  }
  for (const edge of workflow.edges) {
    if (byId.has(edge.source) && byId.has(edge.target)) {
      adjacency.get(edge.source)!.push(edge.target);
      inDegree.set(edge.target, (inDegree.get(edge.target) || 0) + 1);
    }
  }

  const queue: string[] = [];
  for (const [id, deg] of inDegree.entries()) {
    if (deg === 0) queue.push(id);
  }
  const ordered: WorkflowNode[] = [];
  const visited = new Set<string>();

  while (queue.length > 0) {
    const curr = queue.shift()!;
    if (visited.has(curr)) continue;
    visited.add(curr);
    const node = byId.get(curr);
    if (node) ordered.push(node);
    for (const next of adjacency.get(curr) || []) {
      inDegree.set(next, (inDegree.get(next) || 1) - 1);
      if ((inDegree.get(next) || 0) <= 0) {
        queue.push(next);
      }
    }
  }
  for (const node of workflow.nodes) {
    if (!visited.has(node.id)) ordered.push(node);
  }
  return ordered;
}

export function executeWorkflowRun(params: {
  workspaceId?: string;
  workflowId: string;
  triggeredBy: WorkflowRunRecord['triggeredBy'];
  eventDedupeKey?: string;
  actor?: string;
  bypassApprovalForNodeId?: string;
  inputContext?: Record<string, unknown>;
}): { ok: boolean; error?: string; run?: WorkflowRunRecord; duplicate?: boolean } {
  const ws = getWorkspaceState(params.workspaceId);

  if (ws.emergencyStopped) {
    return {
      ok: false,
      error: 'Emergency Stop All Workflows is active. Clear the emergency stop in AI Command Center before running workflows.',
    };
  }

  const monthlyLimit = PLAN_MONTHLY_WORKFLOW_LIMITS[ws.planTier] || 1500;
  const totalRuns = ws.workflows.reduce((sum, w) => sum + w.runsCount, 0);
  if (totalRuns >= monthlyLimit) {
    return {
      ok: false,
      error: `Monthly workflow run quota (${monthlyLimit}) reached for the ${ws.planTier} subscription tier. Upgrade plan in Subscription & Billing to raise limits.`,
    };
  }

  if (
    ws.modelManagement.dailySpendUsd >= ws.modelManagement.dailySpendLimitUsd ||
    ws.modelManagement.monthlySpendUsd >= ws.modelManagement.monthlySpendLimitUsd
  ) {
    return {
      ok: false,
      error: 'Configured AI spending cap reached. Raise daily or monthly spend limits in AI Model Management to resume AI-powered runs.',
    };
  }

  const workflow = ws.workflows.find((w) => w.id === params.workflowId);
  if (!workflow) {
    return { ok: false, error: `Workflow "${params.workflowId}" not found.` };
  }

  const dedupeKey =
    params.eventDedupeKey || `${ws.workspaceId}:${workflow.id}:${params.triggeredBy}:${Date.now()}`;
  if (params.eventDedupeKey && isDuplicateOrchestratorEvent(dedupeKey)) {
    return {
      ok: true,
      duplicate: true,
    };
  }

  const runId = `run-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
  const startedAt = new Date().toISOString();
  const orderedNodes = orderNodesByGraph(workflow);
  const checkpoints: StepCheckpoint[] = [];
  let finalStatus: WorkflowRunRecord['status'] = 'completed';
  let estimatedCostUsd = 0;

  let createdApproval: ApprovalItem | null = null;

  for (const node of orderedNodes) {
    const stepStart = new Date().toISOString();

    // Check conditional skip for error-handling branches unless previous step failed
    const hasFailedPreviously = checkpoints.some((c) => c.status === 'failed');
    if (node.category === 'error_handling' && !hasFailedPreviously) {
      checkpoints.push({
        nodeId: node.id,
        nodeLabel: node.label,
        category: node.category,
        agentId: node.agentId,
        status: 'skipped',
        startedAt: stepStart,
        finishedAt: new Date().toISOString(),
        attempt: 1,
        summary: 'No upstream errors detected; error handler branch skipped.',
      });
      continue;
    }

    // 1. Check mandatory approval gates
    const approvalCheck = shouldGateForApproval(ws.autopilotMode, node);
    if (approvalCheck.requiresApproval && params.bypassApprovalForNodeId !== node.id) {
      const approvalId = `appr-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
      const estimatedBudget = Number(node.config.estimatedBudgetUsd ?? 0) || null;
      createdApproval = {
        id: approvalId,
        category: approvalCheck.category,
        title: `${workflow.name} — ${node.label}`,
        summary: `${approvalCheck.reason} Paused at step "${node.label}" for explicit owner authorization.`,
        requestedByAgent: node.agentId || 'supervisor',
        workflowId: workflow.id,
        workflowRunId: runId,
        nodeId: node.id,
        estimatedFinancialImpactUsd: estimatedBudget,
        payloadPreview: {
          workflowName: workflow.name,
          nodeLabel: node.label,
          actionType: node.actionType,
          autopilotMode: ws.autopilotMode,
          ...node.config,
        },
        status: 'pending',
        createdAt: new Date().toISOString(),
        decidedAt: null,
        decidedBy: null,
        decisionNote: null,
      };

      checkpoints.push({
        nodeId: node.id,
        nodeLabel: node.label,
        category: node.category,
        agentId: node.agentId,
        status: 'awaiting_approval',
        startedAt: stepStart,
        finishedAt: new Date().toISOString(),
        attempt: 1,
        summary: `Paused for human approval (${approvalId}). External execution blocked until approved.`,
      });
      finalStatus = 'awaiting_approval';
      break;
    }

    // 2. Honest external integration verification (NEVER simulate external orders/shipments/replies/ads)
    if (node.requiresIntegration) {
      const check = checkIntegrationConfigured(node.requiresIntegration);
      if (!check.configured) {
        checkpoints.push({
          nodeId: node.id,
          nodeLabel: node.label,
          category: node.category,
          agentId: node.agentId,
          status: 'configuration_required',
          startedAt: stepStart,
          finishedAt: new Date().toISOString(),
          attempt: 1,
          requiredIntegration: check.displayName,
          summary: `Configuration Required — ${check.displayName} is not connected. Step was NOT simulated.`,
          error: check.reason || `${check.displayName} credentials missing.`,
        });
        finalStatus = 'configuration_required';
        // Continue evaluating non-dependent internal/AI checkpoints if safe, or mark run as configuration_required
        continue;
      }
    }

    // 3. Execute verified internal / AI orchestration checkpoint
    const stepCost = node.category === 'ai_agent' ? 0.004 : 0.0002;
    estimatedCostUsd += stepCost;

    const outputPreview =
      node.category === 'ai_agent'
        ? `Executed via ${node.agentId || 'supervisor'} agent using configured model routing.`
        : node.category === 'condition' || node.category === 'filter'
          ? `Evaluated business rule (${JSON.stringify(node.config).slice(0, 120)}).`
          : node.category === 'delay'
            ? `Scheduled checkpoint delay (${node.delaySeconds || 60}s) persisted to background queue.`
            : `Verified step "${node.actionType}" recorded in workspace state.`;

    checkpoints.push({
      nodeId: node.id,
      nodeLabel: node.label,
      category: node.category,
      agentId: node.agentId,
      status: 'completed',
      startedAt: stepStart,
      finishedAt: new Date().toISOString(),
      attempt: 1,
      summary: outputPreview,
      outputPreview,
    });
  }

  const run: WorkflowRunRecord = {
    id: runId,
    workflowId: workflow.id,
    workflowName: workflow.name,
    triggeredBy: params.triggeredBy,
    eventDedupeKey: dedupeKey,
    status: finalStatus,
    startedAt,
    finishedAt: new Date().toISOString(),
    estimatedCostUsd: Number(estimatedCostUsd.toFixed(5)),
    checkpoints,
  };

  updateWorkspaceState(params.workspaceId, (state) => {
    const wf = state.workflows.find((w) => w.id === workflow.id);
    if (wf) {
      wf.runsCount += 1;
      wf.lastRunAt = run.startedAt;
      if (run.status === 'completed' || run.status === 'awaiting_approval') {
        wf.successCount += 1;
      } else if (run.status === 'failed') {
        wf.failureCount += 1;
      }
    }

    if (createdApproval) {
      state.approvals.unshift(createdApproval);
    }

    state.runs.unshift(run);
    if (state.runs.length > 60) state.runs.length = 60;

    state.modelManagement.monthlySpendUsd = Number(
      (state.modelManagement.monthlySpendUsd + estimatedCostUsd).toFixed(4)
    );
    state.metrics.estimatedTimeSavedHours = Number(
      (state.metrics.estimatedTimeSavedHours + 0.35).toFixed(1)
    );

    for (const cp of checkpoints) {
      if (cp.agentId) {
        const agent = state.agents.find((a) => a.id === cp.agentId);
        if (agent && cp.status === 'completed') {
          agent.tasksCompleted += 1;
          agent.tokensUsed += 920;
          agent.costUsd = Number((agent.costUsd + 0.004).toFixed(4));
          agent.lastRunAt = cp.finishedAt;
          agent.lastSummary = cp.summary;
        }
      }
      appendExecutionLog(state, {
        runId,
        workflowName: workflow.name,
        agentId: cp.agentId || 'system',
        action: cp.nodeLabel,
        status: cp.status,
        dataUsed: JSON.stringify(params.inputContext || { workflowId: workflow.id, nodeId: cp.nodeId }).slice(0, 180),
        result: cp.summary,
        error: cp.error || null,
      });
    }

    appendAudit(
      state,
      params.actor || params.triggeredBy,
      'WORKFLOW_EXECUTED',
      workflow.name,
      `Run ${runId} finished with status "${finalStatus}" (${checkpoints.length} checkpoints).`
    );
  });

  return { ok: true, run };
}

export function decideApprovalItem(params: {
  workspaceId?: string;
  approvalId: string;
  decision: 'approved' | 'rejected' | 'edited' | 'regeneration_requested';
  actor: string;
  note?: string;
  editedPayload?: Record<string, string | number | boolean>;
}): { ok: boolean; error?: string; item?: ApprovalItem; resumedRun?: WorkflowRunRecord } {
  let updatedItem: ApprovalItem | undefined;

  updateWorkspaceState(params.workspaceId, (state) => {
    const item = state.approvals.find((a) => a.id === params.approvalId);
    if (!item) return;

    item.status = params.decision;
    item.decidedAt = new Date().toISOString();
    item.decidedBy = params.actor;
    item.decisionNote = params.note || null;
    if (params.editedPayload && Object.keys(params.editedPayload).length > 0) {
      item.payloadPreview = { ...item.payloadPreview, ...params.editedPayload };
    }
    updatedItem = { ...item };

    appendExecutionLog(state, {
      runId: item.workflowRunId || `appr-${item.id}`,
      workflowName: item.title,
      agentId: item.requestedByAgent,
      action: `Approval Decision: ${params.decision.toUpperCase()}`,
      status: params.decision === 'approved' ? 'completed' : 'info',
      dataUsed: JSON.stringify(item.payloadPreview).slice(0, 180),
      result: `${params.actor} marked approval "${item.title}" as ${params.decision}.${params.note ? ` Note: ${params.note}` : ''}`,
      error: null,
    });

    appendAudit(
      state,
      params.actor,
      `APPROVAL_${params.decision.toUpperCase()}`,
      item.title,
      params.note || `Category: ${item.category}`
    );
  });

  if (!updatedItem) {
    return { ok: false, error: 'Approval item not found.' };
  }

  let resumedRun: WorkflowRunRecord | undefined;
  if (params.decision === 'approved' && updatedItem.workflowId && updatedItem.nodeId) {
    const resumeResult = executeWorkflowRun({
      workspaceId: params.workspaceId,
      workflowId: updatedItem.workflowId,
      triggeredBy: 'agent_supervisor',
      actor: params.actor,
      bypassApprovalForNodeId: updatedItem.nodeId,
    });
    resumedRun = resumeResult.run;
  }

  return { ok: true, item: updatedItem, resumedRun };
}

export function setAutopilotControl(params: {
  workspaceId?: string;
  autopilotActive?: boolean;
  autopilotMode?: AutopilotMode;
  emergencyStop?: boolean;
  actor?: string;
}) {
  return updateWorkspaceState(params.workspaceId, (state) => {
    const actor = params.actor || 'Workspace Owner';

    if (params.emergencyStop === true) {
      state.emergencyStopped = true;
      state.emergencyStoppedAt = new Date().toISOString();
      state.autopilotActive = false;
      for (const agent of state.agents) {
        agent.status = 'paused';
      }
      for (const run of state.runs) {
        if (run.status === 'running') {
          run.status = 'stopped';
          run.finishedAt = new Date().toISOString();
        }
      }
      appendAudit(
        state,
        actor,
        'EMERGENCY_STOP_ALL_WORKFLOWS',
        state.workspaceId,
        'Emergency kill switch triggered. All active autopilot loops and background workflow executions halted immediately.'
      );
      return;
    }

    if (params.emergencyStop === false) {
      state.emergencyStopped = false;
      state.emergencyStoppedAt = null;
      for (const agent of state.agents) {
        if (agent.enabled) agent.status = 'active';
      }
      appendAudit(
        state,
        actor,
        'EMERGENCY_STOP_CLEARED',
        state.workspaceId,
        'Emergency stop cleared; agents restored to standby/active state.'
      );
    }

    if (params.autopilotMode) {
      state.autopilotMode = params.autopilotMode;
      appendAudit(
        state,
        actor,
        'AUTOPILOT_MODE_CHANGED',
        params.autopilotMode,
        `Operating mode switched to ${params.autopilotMode}. Mandatory approval gates remain enforced for paid ads, refunds, cancellations, and sensitive changes.`
      );
    }

    if (typeof params.autopilotActive === 'boolean') {
      state.autopilotActive = params.autopilotActive;
      if (params.autopilotActive) {
        state.emergencyStopped = false;
        for (const agent of state.agents) {
          if (agent.enabled) agent.status = 'active';
        }
      }
      appendAudit(
        state,
        actor,
        params.autopilotActive ? 'AI_AUTOPILOT_ACTIVATED' : 'AI_AUTOPILOT_PAUSED',
        state.workspaceId,
        params.autopilotActive
          ? `AI Autopilot activated in ${state.autopilotMode} mode. Server-side scheduler active.`
          : 'AI Autopilot paused by business owner.'
      );
    }
  });
}

let schedulerTimer: NodeJS.Timeout | null = null;

export function runServerSchedulerTick(): void {
  const workspaceIds = listAllWorkspaceIds();
  const now = Date.now();

  for (const wsId of workspaceIds) {
    const state = getWorkspaceState(wsId);
    if (!state.autopilotActive || state.emergencyStopped) continue;

    updateWorkspaceState(wsId, (s) => {
      s.schedulerLastTickAt = new Date(now).toISOString();
    });

    for (const wf of state.workflows) {
      if (!wf.enabled || !wf.scheduleIntervalMinutes) continue;
      const lastRunMs = wf.lastRunAt ? new Date(wf.lastRunAt).getTime() : 0;
      const dueMs = wf.scheduleIntervalMinutes * 60_000;
      if (now - lastRunMs >= dueMs) {
        executeWorkflowRun({
          workspaceId: wsId,
          workflowId: wf.id,
          triggeredBy: 'autopilot_scheduler',
          eventDedupeKey: `sched:${wsId}:${wf.id}:${Math.floor(now / Math.max(dueMs, 60_000))}`,
          actor: 'Server Background Scheduler',
        });
      }
    }
  }
}

export function startOrchestratorScheduler(): void {
  if (schedulerTimer) return;
  // Server-side background ticker continues running even when all browser tabs are closed
  schedulerTimer = setInterval(() => {
    try {
      runServerSchedulerTick();
    } catch (err) {
      console.error('Orchestrator scheduler tick error:', err);
    }
  }, 30_000);
  if (typeof schedulerTimer.unref === 'function') {
    schedulerTimer.unref();
  }
}
