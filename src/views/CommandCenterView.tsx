import React, { useEffect, useState } from 'react';
import {
  Activity,
  AlertOctagon,
  Bot,
  CheckCircle2,
  Cpu,
  Edit3,
  ExternalLink,
  Film,
  GitBranch,
  MessageSquare,
  OctagonX,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Truck,
  Workflow,
  XCircle,
} from 'lucide-react';
import { PlatformLogo, inferPlatformLogoId } from '../components/BrandLogos';
import { CreativeMediaStudio } from '../components/CreativeMediaStudio';
import { LiveVoiceConsole } from '../components/LiveVoiceConsole';
import { Orchestrator3DCanvas } from '../components/Orchestrator3DCanvas';
import { SupervisorChatbot } from '../components/SupervisorChatbot';
import { VisualWorkflowBuilder } from '../components/VisualWorkflowBuilder';
import type {
  AgentId,
  AIModelTier,
  AIProviderName,
  AutopilotMode,
  OrchestratorWorkflow,
  OrchestratorWorkspaceState,
  WorkflowNodeCategory,
  WorkflowRunRecord,
} from '../types/orchestrator';
import type { IntegrationDescriptorClient, WorkspaceConfig } from '../types/saas';

type CommandSubTab =
  | 'operations'
  | 'builder'
  | 'approvals'
  | 'agents'
  | 'assistant_voice'
  | 'creative_studio';

interface CommandCenterViewProps {
  workspace: WorkspaceConfig;
  integrations: IntegrationDescriptorClient[];
  requestedSubTab?: CommandSubTab;
  onNavigateTab: (tab: string) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

interface PaletteItem {
  category: WorkflowNodeCategory;
  title: string;
  description: string;
  defaultActionType: string;
  requiresIntegration?: string;
  requiresApproval?: boolean;
}

interface AgentRunOutput {
  agentId: AgentId;
  modelUsed: string;
  headline: string;
  summary: string;
  highlights: string[];
  escalations: string[];
  recommendations: string[];
  sources: { title: string; uri: string }[];
}

export const CommandCenterView: React.FC<CommandCenterViewProps> = ({
  workspace,
  integrations,
  requestedSubTab,
  onNavigateTab,
  onRecordAudit,
}) => {
  const [subTab, setSubTab] = useState<CommandSubTab>(requestedSubTab || 'operations');
  const [orchState, setOrchState] = useState<OrchestratorWorkspaceState | null>(null);
  const [palette, setPalette] = useState<PaletteItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [bannerMsg, setBannerMsg] = useState<string | null>(null);
  const [busyAgentId, setBusyAgentId] = useState<AgentId | null>(null);
  const [agentOutput, setAgentOutput] = useState<AgentRunOutput | null>(null);
  const [editingApprovalId, setEditingApprovalId] = useState<string | null>(null);
  const [editApprovalNote, setEditApprovalNote] = useState('');
  const [editApprovalBudget, setEditApprovalBudget] = useState('');

  useEffect(() => {
    if (requestedSubTab) {
      setSubTab(requestedSubTab);
    }
  }, [requestedSubTab]);

  const fetchState = async () => {
    try {
      const res = await fetch(
        `/api/orchestrator/state?workspaceId=${encodeURIComponent(workspace.id)}`
      );
      if (res.ok) {
        const json = await res.json();
        if (json.state) setOrchState(json.state);
        if (Array.isArray(json.palette)) setPalette(json.palette);
      }
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchState();
  }, [workspace.id]);

  const updateAutopilot = async (patch: {
    autopilotActive?: boolean;
    autopilotMode?: AutopilotMode;
    emergencyStop?: boolean;
  }) => {
    setBannerMsg(null);
    const res = await fetch('/api/orchestrator/autopilot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: workspace.id,
        ...patch,
      }),
    });
    const json = await res.json();
    if (res.ok && json.state) {
      setOrchState(json.state);
      if (patch.emergencyStop) {
        onRecordAudit(
          'EMERGENCY_STOP_ALL_WORKFLOWS',
          workspace.id,
          'Halted all AI Autopilot loops and running workflows immediately.'
        );
        setBannerMsg('Emergency Stop engaged: all background workflows and AI agents halted.');
      } else if (patch.autopilotActive === true) {
        onRecordAudit(
          'AI_AUTOPILOT_ACTIVATED',
          workspace.id,
          `Activated AI Autopilot in ${json.state.autopilotMode} mode.`
        );
        setBannerMsg('AI Autopilot is active. Server-side scheduler & event monitors are running.');
      }
    }
  };

  const handleSaveWorkflow = async (wf: OrchestratorWorkflow, versionNote?: string) => {
    const res = await fetch('/api/orchestrator/workflows', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        workspaceId: workspace.id,
        workflow: wf,
        versionNote,
      }),
    });
    const json = await res.json();
    if (res.ok && json.state) {
      setOrchState(json.state);
      setBannerMsg(`Saved workflow "${wf.name}" (version incremented).`);
    }
  };

  const handleInstallTemplate = async (key: 'A' | 'B' | 'C' | 'D' | 'E' | 'F') => {
    const res = await fetch(`/api/orchestrator/workflows/template/${key}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: workspace.id }),
    });
    const json = await res.json();
    if (res.ok && json.state) {
      setOrchState(json.state);
      setBannerMsg(`Installed One-Click Workflow Template ${key}.`);
    }
  };

  const handleDuplicateWorkflow = async (id: string) => {
    const res = await fetch(`/api/orchestrator/workflows/${encodeURIComponent(id)}/duplicate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: workspace.id }),
    });
    const json = await res.json();
    if (res.ok && json.state) {
      setOrchState(json.state);
      setBannerMsg('Duplicated workflow successfully.');
    }
  };

  const handleRunWorkflow = async (id: string): Promise<WorkflowRunRecord | null> => {
    const res = await fetch(`/api/orchestrator/workflows/${encodeURIComponent(id)}/run`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: workspace.id }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBannerMsg(json.error || 'Workflow execution blocked.');
      return null;
    }
    if (json.state) setOrchState(json.state);
    return json.run || null;
  };

  const handleApprovalDecision = async (
    approvalId: string,
    decision: 'approved' | 'rejected' | 'edited' | 'regeneration_requested',
    note?: string,
    editedPayload?: Record<string, string | number | boolean>
  ) => {
    const res = await fetch(
      `/api/orchestrator/approvals/${encodeURIComponent(approvalId)}/decision`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: workspace.id,
          decision,
          note,
          editedPayload,
        }),
      }
    );
    const json = await res.json();
    if (res.ok && json.state) {
      setOrchState(json.state);
      setEditingApprovalId(null);
      setEditApprovalNote('');
      setEditApprovalBudget('');
      onRecordAudit(
        `APPROVAL_${decision.toUpperCase()}`,
        approvalId,
        note || `Decision recorded in Central Approval Center.`
      );
      setBannerMsg(`Approval item marked as ${decision.replace(/_/g, ' ')}.`);
    }
  };

  const handleUpdateModelConfig = async (payload: Record<string, unknown>) => {
    const res = await fetch('/api/orchestrator/models', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ workspaceId: workspace.id, ...payload }),
    });
    const json = await res.json();
    if (res.ok && json.state) {
      setOrchState(json.state);
    }
  };

  const handleRunAgent = async (agentId: AgentId, objective?: string) => {
    setBusyAgentId(agentId);
    setBannerMsg(null);
    try {
      const res = await fetch('/api/orchestrator/agents/run', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: workspace.id,
          agentId,
          objective,
          useGoogleSearch: agentId === 'marketing',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setBannerMsg(json.error || 'Agent execution failed.');
        return;
      }
      if (json.state) setOrchState(json.state);
      if (json.result) setAgentOutput(json.result);
    } finally {
      setBusyAgentId(null);
    }
  };

  if (loading || !orchState) {
    return (
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 text-sm text-slate-500">
        Initializing Central AI Workflow Orchestrator…
      </div>
    );
  }

  const m = orchState.metrics;
  const pendingApprovals = orchState.approvals.filter((a) => a.status === 'pending');

  const connectedEcosystem = [
    { id: 'shopify', label: 'Shopify & Tapstitch POD' },
    { id: 'whatsapp', label: 'WhatsApp' },
    { id: 'instagram', label: 'Instagram' },
    { id: 'messenger', label: 'Messenger' },
    { id: 'meta_ads', label: 'Meta Ads' },
    { id: 'snapchat', label: 'Snapchat Ads' },
    { id: 'webchat', label: 'Live Chat' },
    { id: 'google_analytics', label: 'GA4' },
    { id: 'openai', label: 'ChatGPT' },
    { id: 'anthropic', label: 'Claude' },
    { id: 'gemini', label: 'Gemini' },
  ];

  const getStatusForId = (id: string) => {
    const found = integrations.find((i) => i.id === id);
    return found?.status || 'not_configured';
  };

  return (
    <div className="space-y-6">
      {/* Executive AI Autopilot Command Header */}
      <section className="rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-[11px] font-mono uppercase tracking-wider px-2 py-0.5 rounded bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold">
                Central AI Workflow Orchestrator
              </span>
              <span className="text-[11px] font-mono text-slate-500">
                Plan: {workspace.planTier.toUpperCase()} · Store: {workspace.storeDomain}
              </span>
            </div>
            <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
              AI Command Center
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 max-w-2xl">
              Coordinate all 8 specialized AI agents, visual drag-and-drop workflows, fulfillment suppliers (including Tapstitch POD), and human-approved advertising from one cockpit.
            </p>
          </div>

          {/* Primary Autopilot Activation & Emergency Stop Controls */}
          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => updateAutopilot({ autopilotActive: !orchState.autopilotActive })}
              className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold shadow-sm transition-colors ${
                orchState.autopilotActive
                  ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                  : 'bg-blue-700 hover:bg-blue-800 text-white'
              }`}
            >
              <Power className="w-4 h-4" />
              {orchState.autopilotActive ? 'AI Autopilot Active (Pause)' : 'Activate AI Autopilot'}
            </button>

            <button
              type="button"
              onClick={() => onNavigateTab('workflow_map')}
              className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-300 dark:border-slate-700 bg-slate-50 dark:bg-slate-800 hover:bg-slate-100 dark:hover:bg-slate-700 text-slate-900 dark:text-white text-xs font-semibold"
            >
              <Workflow className="w-4 h-4" />
              Open Full-Page Workflow Map
            </button>

            {orchState.emergencyStopped ? (
              <button
                type="button"
                onClick={() => updateAutopilot({ emergencyStop: false })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold"
              >
                <RotateCcw className="w-4 h-4" />
                Clear Emergency Stop
              </button>
            ) : (
              <button
                type="button"
                onClick={() => updateAutopilot({ emergencyStop: true })}
                className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold"
              >
                <OctagonX className="w-4 h-4" />
                Stop All Workflows
              </button>
            )}
          </div>
        </div>

        {/* Operating Modes Selector */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 border-t border-slate-100 dark:border-slate-800">
          {(
            [
              {
                id: 'manual',
                title: 'Manual Mode',
                desc: 'AI prepares recommendations & drafts. Business owner approves every external action.',
              },
              {
                id: 'smart_autopilot',
                title: 'Smart Autopilot',
                desc: 'Automatically runs routine customer replies, order checks & tracking updates. Financial & sensitive actions require approval.',
              },
              {
                id: 'advanced_autopilot',
                title: 'Advanced Autopilot',
                desc: 'Executes authorized workflows within explicit rules & budgets. Paid ads, refunds, cancellations & sensitive edits still require human approval.',
              },
            ] as const
          ).map((mode) => {
            const active = orchState.autopilotMode === mode.id;
            return (
              <button
                key={mode.id}
                type="button"
                onClick={() => updateAutopilot({ autopilotMode: mode.id })}
                className={`text-left rounded-xl border p-3 transition-colors ${
                  active
                    ? 'border-blue-600 bg-blue-50/60 dark:bg-blue-950/40'
                    : 'border-slate-200 dark:border-slate-800 hover:border-slate-400 dark:hover:border-slate-600'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold text-slate-900 dark:text-white">{mode.title}</span>
                  {active && (
                    <span className="text-[10px] font-mono font-semibold text-blue-700 dark:text-blue-400">
                      ACTIVE MODE
                    </span>
                  )}
                </div>
                <p className="text-[11px] text-slate-600 dark:text-slate-400 mt-1 leading-relaxed">
                  {mode.desc}
                </p>
              </button>
            );
          })}
        </div>

        {/* Connected Ecosystem Honest Status Bar */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 me-1">Connected Channels:</span>
          {connectedEcosystem.map((item) => {
            const st = getStatusForId(item.id);
            const ok = st === 'connected' || st === 'ready';
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onNavigateTab('integrations')}
                title={`${item.label}: ${ok ? 'Connected' : 'Configuration Required'}`}
                className={`inline-flex items-center gap-1.5 px-2 py-1 rounded-md border text-[11px] font-medium ${
                  ok
                    ? 'border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300'
                    : 'border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-slate-500'
                }`}
              >
                <PlatformLogo id={inferPlatformLogoId(item.id)} size="xs" />
                <span>{item.label}</span>
                <span className="font-mono text-[9px] uppercase">
                  {ok ? 'OK' : 'Config Req'}
                </span>
              </button>
            );
          })}
        </div>

        {bannerMsg && (
          <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 px-3 py-2 text-xs text-blue-900 dark:text-blue-200 flex items-center justify-between gap-2">
            <span>{bannerMsg}</span>
            <button type="button" onClick={() => setBannerMsg(null)} className="text-[11px] underline">
              Dismiss
            </button>
          </div>
        )}
      </section>

      {/* Command Center Sub-Navigation */}
      <div className="flex flex-wrap gap-1.5 border-b border-slate-200 dark:border-slate-800 pb-3">
        {(
          [
            { id: 'operations', label: 'Live Operations & 3D Hub', icon: Activity },
            { id: 'builder', label: 'Visual Workflow Builder', icon: GitBranch },
            {
              id: 'approvals',
              label: `Approval Center (${pendingApprovals.length})`,
              icon: ShieldCheck,
            },
            { id: 'agents', label: '8 AI Agents & Models', icon: Cpu },
            { id: 'assistant_voice', label: 'Gemini Chat & Live Voice', icon: MessageSquare },
            { id: 'creative_studio', label: 'AI Image & Video Studio', icon: Film },
          ] as const
        ).map((tab) => {
          const Icon = tab.icon;
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-slate-900 dark:bg-blue-700 text-white'
                  : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* TAB 1: LIVE OPERATIONS DASHBOARD & 3D MULTI-AGENT HUB */}
      {subTab === 'operations' && (
        <div className="space-y-6">
          {/* Interactive Three.js 3D Multi-Agent Orchestration Hub */}
          <Orchestrator3DCanvas
            agents={orchState.agents}
            autopilotActive={orchState.autopilotActive}
            autopilotMode={orchState.autopilotMode}
            emergencyStopped={orchState.emergencyStopped}
          />

          {/* AI Supervisor Daily Executive Summary */}
          {orchState.lastSupervisorSummary && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-mono uppercase text-blue-700 dark:text-blue-400 font-semibold">
                    AI Supervisor Executive Summary · {orchState.lastSupervisorSummary.modelUsed}
                  </p>
                  <h3 className="font-display text-base font-bold">
                    {orchState.lastSupervisorSummary.headline}
                  </h3>
                </div>
                <button
                  type="button"
                  disabled={busyAgentId === 'supervisor'}
                  onClick={() =>
                    handleRunAgent(
                      'supervisor',
                      'Generate fresh daily executive summary covering sales, pending approvals, fulfillment bottlenecks, and top recommendations.'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${busyAgentId === 'supervisor' ? 'animate-spin' : ''}`} />
                  {busyAgentId === 'supervisor' ? 'Synthesizing…' : 'Refresh Supervisor Summary'}
                </button>
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-3">
                  <p className="font-semibold mb-1.5">Operational Highlights</p>
                  <ul className="space-y-1 list-disc ps-4 text-slate-600 dark:text-slate-300">
                    {orchState.lastSupervisorSummary.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg bg-amber-50/50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900 p-3">
                  <p className="font-semibold mb-1.5 text-amber-900 dark:text-amber-300">Owner Escalations</p>
                  <ul className="space-y-1 list-disc ps-4 text-slate-700 dark:text-slate-300">
                    {orchState.lastSupervisorSummary.escalations.map((e, i) => (
                      <li key={i}>{e}</li>
                    ))}
                  </ul>
                </div>
                <div className="rounded-lg bg-emerald-50/50 dark:bg-emerald-950/20 border border-emerald-200 dark:border-emerald-900 p-3">
                  <p className="font-semibold mb-1.5 text-emerald-900 dark:text-emerald-300">
                    Profitability & Automation Actions
                  </p>
                  <ul className="space-y-1 list-disc ps-4 text-slate-700 dark:text-slate-300">
                    {orchState.lastSupervisorSummary.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          )}

          {/* Live Operations Real-Time KPI Grid (All 19 Requested Metrics) */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
            {[
              { label: 'Active AI Agents', val: `${m.activeAgentsCount} / 8` },
              { label: 'Running Workflows', val: String(m.runningWorkflowsCount) },
              { label: 'Completed Workflows', val: String(m.completedWorkflowsCount) },
              { label: 'Failed Workflows', val: String(m.failedWorkflowsCount) },
              { label: 'Pending Approvals', val: String(m.pendingApprovalsCount), accent: 'text-amber-600' },
              { label: 'Messages Answered by AI', val: String(m.messagesAnsweredByAi) },
              { label: 'Awaiting Picking', val: String(m.ordersAwaitingPicking) },
              { label: 'Awaiting Packing', val: String(m.ordersAwaitingPacking) },
              { label: 'Awaiting Fulfillment', val: String(m.ordersAwaitingFulfillment) },
              { label: 'Shipped Orders', val: String(m.shippedOrders), accent: 'text-emerald-600' },
              { label: 'Delivery Issues', val: String(m.deliveryIssues), accent: 'text-rose-600' },
              { label: 'Ads Generated', val: String(m.adsGenerated) },
              { label: 'Ads Awaiting Approval', val: String(m.adsAwaitingApproval) },
              { label: 'Active Published Ads', val: String(m.activeAds) },
              { label: 'Store Revenue (Demo)', val: `$${m.revenueUsd.toLocaleString()}` },
              { label: 'AI-Assisted Sales', val: `$${m.aiAssistedSalesUsd.toLocaleString()}`, accent: 'text-emerald-600' },
              { label: 'AI Operating Costs', val: `$${m.aiOperatingCostsUsd.toFixed(2)}` },
              { label: 'Advertising Spend', val: `$${m.advertisingSpendUsd.toLocaleString()}` },
              { label: 'Est. Time Saved', val: `${m.estimatedTimeSavedHours} hrs`, accent: 'text-blue-700 dark:text-blue-400' },
            ].map((kpi) => (
              <div
                key={kpi.label}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3.5"
              >
                <p className="text-[11px] text-slate-500 truncate">{kpi.label}</p>
                <p className={`font-display text-lg font-bold tabular-nums mt-1 ${kpi.accent || ''}`}>
                  {kpi.val}
                </p>
              </div>
            ))}
          </div>

          {/* Fulfillment & Tapstitch Print-on-Demand Pipeline */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold flex items-center gap-2">
                  <Truck className="w-4 h-4 text-blue-600" />
                  Order Fulfillment & Delivery Operations (Warehouse · 3PL · Tapstitch POD)
                </h3>
                <p className="text-xs text-slate-500">
                  Monitored by AI Order Management Agent & AI Delivery Agent. External dispatch requires configured carrier/Tapstitch secrets.
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('integrations')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
              >
                Configure Shipping & Tapstitch →
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pe-3">Order</th>
                    <th className="py-2 pe-3">Customer</th>
                    <th className="py-2 pe-3">Items</th>
                    <th className="py-2 pe-3">Supplier / Channel</th>
                    <th className="py-2 pe-3">Stage</th>
                    <th className="py-2">Tracking / Honest Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {orchState.fulfillmentPipeline.map((ord) => (
                    <tr key={ord.id}>
                      <td className="py-2.5 pe-3 font-mono font-semibold">{ord.orderNumber}</td>
                      <td className="py-2.5 pe-3">{ord.customerName}</td>
                      <td className="py-2.5 pe-3 text-slate-600 dark:text-slate-300">{ord.itemsSummary}</td>
                      <td className="py-2.5 pe-3 font-medium">{ord.supplier}</td>
                      <td className="py-2.5 pe-3">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                            ord.stage === 'shipped'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : ord.stage === 'delivery_issue'
                                ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/50 dark:text-rose-300'
                                : 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                          }`}
                        >
                          {ord.stage.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2.5 text-[11px] text-slate-600 dark:text-slate-300">
                        {ord.trackingNumber && <span className="font-mono me-2">{ord.trackingNumber}</span>}
                        {ord.issueNote || 'Ready for next verified step'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Detailed Agent & Workflow Execution Logs */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold">
              Detailed Execution Logs (Agent · Action · Data Used · Result · Errors)
            </h3>
            <div className="overflow-x-auto max-h-80 overflow-y-auto">
              <table className="w-full text-xs text-left">
                <thead>
                  <tr className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                    <th className="py-2 pe-3">Time</th>
                    <th className="py-2 pe-3">Agent</th>
                    <th className="py-2 pe-3">Action / Workflow</th>
                    <th className="py-2 pe-3">Status</th>
                    <th className="py-2 pe-3">Data Used</th>
                    <th className="py-2">Result / Error</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                  {orchState.logs.slice(0, 25).map((log) => (
                    <tr key={log.id}>
                      <td className="py-2 pe-3 font-mono text-[11px] whitespace-nowrap text-slate-500">
                        {log.timestamp.replace('T', ' ').slice(5, 19)}
                      </td>
                      <td className="py-2 pe-3 font-mono text-[11px]">{log.agentId}</td>
                      <td className="py-2 pe-3">
                        <p className="font-semibold">{log.action}</p>
                        <p className="text-[10px] text-slate-500">{log.workflowName}</p>
                      </td>
                      <td className="py-2 pe-3">
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase ${
                            log.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/50 dark:text-emerald-300'
                              : log.status === 'awaiting_approval'
                                ? 'bg-amber-50 text-amber-800 dark:bg-amber-950/50 dark:text-amber-300'
                                : log.status === 'configuration_required'
                                  ? 'bg-orange-50 text-orange-800 dark:bg-orange-950/50 dark:text-orange-300'
                                  : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {log.status.replace(/_/g, ' ')}
                        </span>
                      </td>
                      <td className="py-2 pe-3 text-[11px] text-slate-500 max-w-[180px] truncate">
                        {log.dataUsed}
                      </td>
                      <td className="py-2 text-[11px]">
                        <p className="text-slate-700 dark:text-slate-200">{log.result}</p>
                        {log.error && (
                          <p className="text-rose-600 dark:text-rose-400 font-mono text-[10px] mt-0.5">
                            {log.error}
                          </p>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: VISUAL WORKFLOW BUILDER + TEMPLATES A-F + NL GENERATOR */}
      {subTab === 'builder' && (
        <VisualWorkflowBuilder
          workspaceId={workspace.id}
          workflows={orchState.workflows}
          palette={palette}
          recentRuns={orchState.runs}
          onSaveWorkflow={handleSaveWorkflow}
          onInstallTemplate={handleInstallTemplate}
          onDuplicateWorkflow={handleDuplicateWorkflow}
          onRunWorkflow={handleRunWorkflow}
        />
      )}

      {/* TAB 3: CENTRAL APPROVAL CENTER */}
      {subTab === 'approvals' && (
        <div className="space-y-5">
          <div className="rounded-xl border border-amber-200 dark:border-amber-900 bg-amber-50/50 dark:bg-amber-950/20 p-4 flex items-start gap-3 text-xs">
            <AlertOctagon className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <p className="font-bold text-slate-900 dark:text-white">
                Strict Human-in-the-Loop Financial & Sensitivity Policy Enforced
              </p>
              <p className="text-slate-600 dark:text-slate-300 mt-0.5">
                Paid advertising publication, ad budget changes, social posts, refunds, order cancellations, bulk price changes, discount campaigns, sensitive customer messages, and unusual fulfillment requests ALWAYS queue here before execution — even in Advanced Autopilot.
              </p>
            </div>
          </div>

          <div className="space-y-3">
            {orchState.approvals.map((item) => {
              const isPending = item.status === 'pending';
              const isEditing = editingApprovalId === item.id;
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="px-2 py-0.5 rounded bg-slate-100 dark:bg-slate-800 font-mono text-[10px] uppercase">
                          {item.category.replace(/_/g, ' ')}
                        </span>
                        <span className="text-[11px] font-mono text-slate-500">
                          Agent: {item.requestedByAgent}
                        </span>
                        <span
                          className={`px-2 py-0.5 rounded font-mono text-[10px] uppercase font-semibold ${
                            item.status === 'pending'
                              ? 'bg-amber-100 text-amber-900 dark:bg-amber-950 dark:text-amber-300'
                              : item.status === 'approved'
                                ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                                : 'bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                          }`}
                        >
                          {item.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <h4 className="font-display text-sm font-bold">{item.title}</h4>
                      <p className="text-xs text-slate-600 dark:text-slate-300">{item.summary}</p>
                    </div>
                    {item.estimatedFinancialImpactUsd !== null && (
                      <div className="text-right shrink-0">
                        <p className="text-[10px] uppercase text-slate-500">Est. Financial Impact</p>
                        <p className="font-display text-base font-bold text-slate-950 dark:text-white tabular-nums">
                          ${item.estimatedFinancialImpactUsd.toLocaleString()}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Payload Preview */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-2.5 text-[11px]">
                    {Object.entries(item.payloadPreview).map(([k, v]) => (
                      <div key={k}>
                        <span className="text-slate-500 block font-mono text-[10px]">{k}</span>
                        <span className="font-semibold">{String(v)}</span>
                      </div>
                    ))}
                  </div>

                  {isEditing && (
                    <div className="rounded-lg border border-blue-200 dark:border-blue-900 p-3 space-y-2 text-xs">
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        <input
                          type="text"
                          value={editApprovalNote}
                          onChange={(e) => setEditApprovalNote(e.target.value)}
                          placeholder="Revision note or conditions..."
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                        />
                        <input
                          type="number"
                          value={editApprovalBudget}
                          onChange={(e) => setEditApprovalBudget(e.target.value)}
                          placeholder="Revised budget USD (optional)"
                          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                        />
                      </div>
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => setEditingApprovalId(null)}
                          className="px-3 py-1 rounded border border-slate-300 dark:border-slate-700"
                        >
                          Cancel
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            handleApprovalDecision(
                              item.id,
                              'edited',
                              editApprovalNote || 'Edited parameters by owner',
                              editApprovalBudget
                                ? { revisedBudgetUsd: Number(editApprovalBudget) }
                                : undefined
                            )
                          }
                          className="px-3 py-1 rounded bg-blue-700 text-white font-semibold"
                        >
                          Save Edit
                        </button>
                      </div>
                    </div>
                  )}

                  {isPending ? (
                    <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                      <button
                        type="button"
                        onClick={() =>
                          handleApprovalDecision(
                            item.id,
                            'regeneration_requested',
                            'Requested fresh AI variation'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Sparkles className="w-3.5 h-3.5" />
                        Request Regeneration
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingApprovalId(item.id);
                          setEditApprovalNote(item.decisionNote || '');
                        }}
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                      >
                        <Edit3 className="w-3.5 h-3.5" />
                        Edit
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleApprovalDecision(item.id, 'rejected', 'Rejected by business owner')
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                      >
                        <XCircle className="w-3.5 h-3.5" />
                        Reject
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleApprovalDecision(
                            item.id,
                            'approved',
                            'Explicitly authorized by business owner'
                          )
                        }
                        className="inline-flex items-center gap-1 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        Approve & Authorize
                      </button>
                    </div>
                  ) : (
                    <p className="text-[11px] font-mono text-slate-500 pt-2 border-t border-slate-100 dark:border-slate-800">
                      Decision by {item.decidedBy || 'Owner'} at {item.decidedAt?.slice(0, 19).replace('T', ' ')} ·{' '}
                      {item.decisionNote || 'Recorded'}
                    </p>
                  )}
                </div>
              );
            })}
          </div>

          {/* Complete Approval & Orchestrator Audit Log */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
            <h3 className="font-display text-sm font-bold">Orchestrator & Approval Audit Trail</h3>
            <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 dark:divide-slate-800 text-xs">
              {orchState.auditTrail.slice(0, 20).map((entry) => (
                <div key={entry.id} className="py-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <span className="font-mono text-[10px] font-semibold px-1.5 py-0.5 rounded bg-slate-100 dark:bg-slate-800 me-2">
                      {entry.action}
                    </span>
                    <span className="font-semibold">{entry.target}</span>
                    <span className="text-slate-500 ms-2">{entry.detail}</span>
                  </div>
                  <span className="font-mono text-[10px] text-slate-400">
                    {entry.actor} · {entry.timestamp.replace('T', ' ').slice(0, 19)}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: 8 SPECIALIZED AI AGENTS & AI MODEL MANAGEMENT */}
      {subTab === 'agents' && (
        <div className="space-y-6">
          {/* Global AI Model Management & Spending Guardrails */}
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="font-display text-sm font-bold">
                  AI Model Management, Routing & Spending Caps
                </h3>
                <p className="text-xs text-slate-500">
                  Modular provider routing across Gemini, OpenAI (ChatGPT), and Anthropic (Claude) with complexity-based selection, automatic fallbacks, and hard daily/monthly cost ceilings.
                </p>
              </div>
              <div className="text-right font-mono text-xs">
                <p>
                  Daily Spend:{' '}
                  <strong>
                    ${orchState.modelManagement.dailySpendUsd.toFixed(3)} / $
                    {orchState.modelManagement.dailySpendLimitUsd}
                  </strong>
                </p>
                <p className="text-slate-500">
                  Monthly: ${orchState.modelManagement.monthlySpendUsd.toFixed(2)} / $
                  {orchState.modelManagement.monthlySpendLimitUsd} ·{' '}
                  {orchState.modelManagement.totalTokensUsed.toLocaleString()} tokens
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-4 gap-3 text-xs">
              <div>
                <label className="block font-semibold text-slate-500 mb-1">Default AI Provider</label>
                <select
                  value={orchState.modelManagement.defaultProvider}
                  onChange={(e) =>
                    handleUpdateModelConfig({ defaultProvider: e.target.value as AIProviderName })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                >
                  <option value="gemini">Google Gemini (Primary)</option>
                  <option value="openai">OpenAI (ChatGPT)</option>
                  <option value="anthropic">Anthropic (Claude)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-500 mb-1">Daily Spend Limit ($)</label>
                <input
                  type="number"
                  min={1}
                  max={5000}
                  value={orchState.modelManagement.dailySpendLimitUsd}
                  onChange={(e) =>
                    handleUpdateModelConfig({ dailySpendLimitUsd: Number(e.target.value) || 15 })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-500 mb-1">Monthly Spend Limit ($)</label>
                <input
                  type="number"
                  min={5}
                  max={50000}
                  value={orchState.modelManagement.monthlySpendLimitUsd}
                  onChange={(e) =>
                    handleUpdateModelConfig({ monthlySpendLimitUsd: Number(e.target.value) || 250 })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                />
              </div>

              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input
                  type="checkbox"
                  checked={orchState.modelManagement.complexityAutoRouting}
                  onChange={(e) =>
                    handleUpdateModelConfig({ complexityAutoRouting: e.target.checked })
                  }
                />
                <span>Auto-select model by task complexity</span>
              </label>
            </div>
          </div>

          {/* Live Agent Output Card */}
          {agentOutput && (
            <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-slate-900 p-5 space-y-3 text-xs">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="font-mono text-[10px] uppercase text-blue-700 dark:text-blue-400 font-bold">
                    Live Execution Output · {agentOutput.agentId} ({agentOutput.modelUsed})
                  </span>
                  <h4 className="font-display text-sm font-bold mt-0.5">{agentOutput.headline}</h4>
                </div>
                <button
                  type="button"
                  onClick={() => setAgentOutput(null)}
                  className="text-slate-500 hover:underline"
                >
                  Close
                </button>
              </div>
              <p className="text-slate-700 dark:text-slate-200 leading-relaxed">{agentOutput.summary}</p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div>
                  <p className="font-semibold mb-1">Highlights</p>
                  <ul className="list-disc ps-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                    {agentOutput.highlights.map((h, i) => (
                      <li key={i}>{h}</li>
                    ))}
                  </ul>
                </div>
                <div>
                  <p className="font-semibold mb-1">Recommendations</p>
                  <ul className="list-disc ps-4 space-y-0.5 text-slate-600 dark:text-slate-300">
                    {agentOutput.recommendations.map((r, i) => (
                      <li key={i}>{r}</li>
                    ))}
                  </ul>
                </div>
              </div>
              {agentOutput.sources.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-2 border-t border-blue-200/60 dark:border-slate-800">
                  {agentOutput.sources.slice(0, 5).map((s) => (
                    <a
                      key={s.uri}
                      href={s.uri}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-950 border border-slate-200 dark:border-slate-700 text-blue-700 dark:text-blue-400 text-[11px]"
                    >
                      <ExternalLink className="w-3 h-3" />
                      {s.title}
                    </a>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* 8 Specialized Agent Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {orchState.agents.map((agent) => (
              <div
                key={agent.id}
                className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3"
              >
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <Bot className="w-4 h-4 text-blue-600 shrink-0" />
                      <h4 className="font-display text-sm font-bold">{agent.name}</h4>
                    </div>
                    <p className="text-[11px] font-medium text-blue-700 dark:text-blue-400">
                      {agent.roleTitle}
                    </p>
                  </div>
                  <div className="flex items-center gap-2 shrink-0">
                    <label className="inline-flex items-center gap-1 text-[11px] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={agent.enabled}
                        onChange={(e) =>
                          handleUpdateModelConfig({
                            agentPatch: { id: agent.id, enabled: e.target.checked },
                          })
                        }
                      />
                      <span>{agent.enabled ? 'On' : 'Off'}</span>
                    </label>
                    <button
                      type="button"
                      disabled={busyAgentId === agent.id || !agent.enabled}
                      onClick={() => handleRunAgent(agent.id)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-[11px] font-semibold hover:bg-slate-800 disabled:opacity-50"
                    >
                      <Play className="w-3 h-3" />
                      {busyAgentId === agent.id ? 'Running…' : 'Run Now'}
                    </button>
                  </div>
                </div>

                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  {agent.description}
                </p>

                <div className="grid grid-cols-2 gap-2 text-[11px]">
                  <div>
                    <label className="block text-slate-500 mb-0.5">Primary Model</label>
                    <select
                      value={agent.model}
                      onChange={(e) =>
                        handleUpdateModelConfig({
                          agentPatch: { id: agent.id, model: e.target.value as AIModelTier },
                        })
                      }
                      className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-[11px]"
                    >
                      <option value="gemini-4-carbon">gemini-4-carbon</option>
                      <option value="gemini-4-neon">gemini-4-neon</option>
                      <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                      <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
                      <option value="gpt-4o-mini">gpt-4o-mini (OpenAI)</option>
                      <option value="claude-3-5-sonnet-latest">claude-3-5-sonnet (Anthropic)</option>
                    </select>
                  </div>
                  <div>
                    <label className="block text-slate-500 mb-0.5">Fallback Model</label>
                    <select
                      value={agent.fallbackModel}
                      onChange={(e) =>
                        handleUpdateModelConfig({
                          agentPatch: { id: agent.id, fallbackModel: e.target.value as AIModelTier },
                        })
                      }
                      className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono text-[11px]"
                    >
                      <option value="gemini-4-hydrogen">gemini-4-hydrogen</option>
                      <option value="gemini-3.1-flash-lite">gemini-3.1-flash-lite</option>
                      <option value="gemini-4-neon">gemini-4-neon</option>
                      <option value="gpt-4o-mini">gpt-4o-mini</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100 dark:border-slate-800 text-[11px] font-mono text-slate-500">
                  <span>Tasks: {agent.tasksCompleted}</span>
                  <span>Tokens: {agent.tokensUsed.toLocaleString()}</span>
                  <span>Cost: ${agent.costUsd.toFixed(3)}</span>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 5: MULTI-TURN GEMINI CHATBOT (WITH SEARCH GROUNDING) & LIVE VOICE CONSOLE */}
      {subTab === 'assistant_voice' && (
        <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
          <SupervisorChatbot workspaceId={workspace.id} />
          <LiveVoiceConsole workspaceId={workspace.id} />
        </div>
      )}

      {/* TAB 6: AI IMAGE (CREATE/EDIT) & VIDEO (TEXT-TO-VIDEO & ANIMATE PHOTO) STUDIO */}
      {subTab === 'creative_studio' && <CreativeMediaStudio workspaceId={workspace.id} />}
    </div>
  );
};
