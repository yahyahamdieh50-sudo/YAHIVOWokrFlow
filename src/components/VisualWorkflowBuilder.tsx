import React, { useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  Copy,
  GitBranch,
  History,
  Link2,
  Play,
  Plus,
  Save,
  ShieldAlert,
  Sparkles,
  Trash2,
  Wand2,
} from 'lucide-react';
import type {
  AgentId,
  GeneratedWorkflowProposal,
  OrchestratorWorkflow,
  WorkflowNode,
  WorkflowNodeCategory,
  WorkflowRunRecord,
} from '../types/orchestrator';

interface PaletteItem {
  category: WorkflowNodeCategory;
  title: string;
  description: string;
  defaultActionType: string;
  requiresIntegration?: string;
  requiresApproval?: boolean;
}

interface VisualWorkflowBuilderProps {
  workspaceId: string;
  workflows: OrchestratorWorkflow[];
  palette: PaletteItem[];
  recentRuns: WorkflowRunRecord[];
  onSaveWorkflow: (wf: OrchestratorWorkflow, versionNote?: string) => Promise<void>;
  onInstallTemplate: (key: 'A' | 'B' | 'C' | 'D' | 'E' | 'F') => Promise<void>;
  onDuplicateWorkflow: (id: string) => Promise<void>;
  onRunWorkflow: (id: string) => Promise<WorkflowRunRecord | null>;
}

const NL_EXAMPLES = [
  'Automatically reply to all routine customer inquiries.',
  'Process paid Shopify orders and send them to my fulfillment supplier.',
  'Notify customers when their orders are shipped.',
  'Create five advertisements for my best-selling hoodies.',
  'Generate a weekly marketing campaign for my store.',
  'Identify advertisements that are losing money.',
  'Prepare a discount campaign for customers who abandoned their carts.',
  'Manage my entire store using AI.',
];

const CATEGORY_ACCENT: Record<WorkflowNodeCategory, string> = {
  trigger: 'border-l-blue-600 bg-blue-50/40 dark:bg-blue-950/30',
  ai_agent: 'border-l-blue-700 bg-blue-50/50 dark:bg-blue-950/30',
  shopify: 'border-l-emerald-600 bg-emerald-50/40 dark:bg-emerald-950/30',
  whatsapp: 'border-l-green-600 bg-green-50/40 dark:bg-green-950/30',
  instagram: 'border-l-rose-500 bg-rose-50/40 dark:bg-rose-950/30',
  facebook: 'border-l-blue-500 bg-blue-50/40 dark:bg-blue-950/30',
  meta_ads: 'border-l-sky-600 bg-sky-50/40 dark:bg-sky-950/30',
  snapchat_ads: 'border-l-amber-500 bg-amber-50/40 dark:bg-amber-950/30',
  shipping_fulfillment: 'border-l-cyan-600 bg-cyan-50/40 dark:bg-cyan-950/30',
  condition: 'border-l-orange-500 bg-orange-50/40 dark:bg-orange-950/30',
  filter: 'border-l-teal-500 bg-teal-50/40 dark:bg-teal-950/30',
  delay: 'border-l-slate-500 bg-slate-100/60 dark:bg-slate-800/50',
  human_approval: 'border-l-rose-600 bg-rose-50/50 dark:bg-rose-950/30',
  notification: 'border-l-sky-500 bg-sky-50/40 dark:bg-sky-950/30',
  database: 'border-l-slate-700 bg-slate-100/60 dark:bg-slate-800/50',
  webhook: 'border-l-teal-700 bg-teal-50/50 dark:bg-teal-950/30',
  error_handling: 'border-l-red-600 bg-red-50/50 dark:bg-red-950/30',
  scheduled_task: 'border-l-cyan-700 bg-cyan-50/40 dark:bg-cyan-950/30',
};

const NODE_WIDTH = 216;
const NODE_HEIGHT = 86;

export const VisualWorkflowBuilder: React.FC<VisualWorkflowBuilderProps> = ({
  workspaceId,
  workflows,
  palette,
  recentRuns,
  onSaveWorkflow,
  onInstallTemplate,
  onDuplicateWorkflow,
  onRunWorkflow,
}) => {
  const [selectedWfId, setSelectedWfId] = useState<string>(workflows[0]?.id || '');
  const [draftWf, setDraftWf] = useState<OrchestratorWorkflow | null>(workflows[0] || null);
  const [selectedNodeId, setSelectedNodeId] = useState<string | null>(null);
  const [connectingFromId, setConnectingFromId] = useState<string | null>(null);
  const [edgeLabelChoice, setEdgeLabelChoice] = useState<string>('');
  const [saving, setSaving] = useState(false);
  const [running, setRunning] = useState(false);
  const [lastRun, setLastRun] = useState<WorkflowRunRecord | null>(null);
  const [showVersions, setShowVersions] = useState(false);
  const [showNlGenerator, setShowNlGenerator] = useState(false);

  // Natural Language Workflow Generator state
  const [nlPrompt, setNlPrompt] = useState('');
  const [nlLoading, setNlLoading] = useState(false);
  const [nlError, setNlError] = useState<string | null>(null);
  const [nlProposal, setNlProposal] = useState<GeneratedWorkflowProposal | null>(null);

  // Dragging state on canvas
  const canvasRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{ nodeId: string; offsetX: number; offsetY: number } | null>(null);

  const activeWorkflow = useMemo(() => {
    if (draftWf && draftWf.id === selectedWfId) return draftWf;
    return workflows.find((w) => w.id === selectedWfId) || workflows[0] || null;
  }, [draftWf, selectedWfId, workflows]);

  const selectWorkflow = (wf: OrchestratorWorkflow) => {
    setSelectedWfId(wf.id);
    setDraftWf(JSON.parse(JSON.stringify(wf)));
    setSelectedNodeId(wf.nodes[0]?.id || null);
    setConnectingFromId(null);
    setLastRun(recentRuns.find((r) => r.workflowId === wf.id) || null);
  };

  const mutateDraft = (updater: (wf: OrchestratorWorkflow) => OrchestratorWorkflow) => {
    if (!activeWorkflow) return;
    const base = draftWf && draftWf.id === activeWorkflow.id ? draftWf : JSON.parse(JSON.stringify(activeWorkflow));
    setDraftWf(updater(base));
  };

  const handleAddNode = (item: PaletteItem) => {
    mutateDraft((wf) => {
      const idx = wf.nodes.length;
      const newNode: WorkflowNode = {
        id: `node-${Date.now().toString(36)}-${idx}`,
        label: item.title,
        category: item.category,
        actionType: item.defaultActionType,
        x: 70 + (idx % 4) * 255,
        y: 80 + Math.floor(idx / 4) * 145,
        agentId: item.category === 'ai_agent' ? 'supervisor' : undefined,
        requiresIntegration: item.requiresIntegration,
        requiresApproval: Boolean(item.requiresApproval || item.category === 'human_approval'),
        approvalCategory:
          item.category === 'meta_ads' || item.category === 'snapchat_ads'
            ? 'ad_campaign'
            : item.category === 'human_approval'
              ? 'ad_campaign'
              : undefined,
        retries: wf.maxRetries,
        config: {},
      };
      const nextEdges = [...wf.edges];
      if (wf.nodes.length > 0) {
        const last = wf.nodes[wf.nodes.length - 1];
        nextEdges.push({ id: `edge-${Date.now().toString(36)}`, source: last.id, target: newNode.id });
      }
      setSelectedNodeId(newNode.id);
      return { ...wf, nodes: [...wf.nodes, newNode], edges: nextEdges };
    });
  };

  const handlePointerDownNode = (e: React.PointerEvent, node: WorkflowNode) => {
    e.stopPropagation();
    setSelectedNodeId(node.id);
    const rect = canvasRef.current?.getBoundingClientRect();
    if (!rect) return;
    dragRef.current = {
      nodeId: node.id,
      offsetX: e.clientX - rect.left + (canvasRef.current?.scrollLeft || 0) - node.x,
      offsetY: e.clientY - rect.top + (canvasRef.current?.scrollTop || 0) - node.y,
    };
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent) => {
    if (!dragRef.current || !canvasRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const x = Math.max(16, Math.round(e.clientX - rect.left + canvasRef.current.scrollLeft - dragRef.current.offsetX));
    const y = Math.max(16, Math.round(e.clientY - rect.top + canvasRef.current.scrollTop - dragRef.current.offsetY));
    const draggedId = dragRef.current.nodeId;
    mutateDraft((wf) => ({
      ...wf,
      nodes: wf.nodes.map((n) => (n.id === draggedId ? { ...n, x, y } : n)),
    }));
  };

  const handlePointerUpCanvas = () => {
    dragRef.current = null;
  };

  const handleConnectClick = (nodeId: string) => {
    if (!connectingFromId) {
      setConnectingFromId(nodeId);
      return;
    }
    if (connectingFromId === nodeId) {
      setConnectingFromId(null);
      return;
    }
    mutateDraft((wf) => {
      const exists = wf.edges.some((e) => e.source === connectingFromId && e.target === nodeId);
      if (exists) return wf;
      return {
        ...wf,
        edges: [
          ...wf.edges,
          {
            id: `edge-${Date.now().toString(36)}`,
            source: connectingFromId,
            target: nodeId,
            label: edgeLabelChoice || undefined,
          },
        ],
      };
    });
    setConnectingFromId(null);
  };

  const handleDeleteNode = (nodeId: string) => {
    mutateDraft((wf) => ({
      ...wf,
      nodes: wf.nodes.filter((n) => n.id !== nodeId),
      edges: wf.edges.filter((e) => e.source !== nodeId && e.target !== nodeId),
    }));
    if (selectedNodeId === nodeId) setSelectedNodeId(null);
  };

  const handleSave = async () => {
    if (!activeWorkflow) return;
    setSaving(true);
    try {
      await onSaveWorkflow(activeWorkflow, `Canvas update (${activeWorkflow.nodes.length} nodes)`);
    } finally {
      setSaving(false);
    }
  };

  const handleTestRun = async () => {
    if (!activeWorkflow) return;
    setRunning(true);
    try {
      await onSaveWorkflow(activeWorkflow, 'Auto-saved before test execution');
      const run = await onRunWorkflow(activeWorkflow.id);
      if (run) setLastRun(run);
    } finally {
      setRunning(false);
    }
  };

  const handleGenerateFromNl = async (promptOverride?: string) => {
    const cmd = (promptOverride ?? nlPrompt).trim();
    if (!cmd) return;
    setNlPrompt(cmd);
    setNlLoading(true);
    setNlError(null);
    try {
      const res = await fetch('/api/orchestrator/generate-workflow', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId, command: cmd }),
      });
      const json = await res.json();
      if (!res.ok || !json.proposal) {
        throw new Error(json.error || 'Workflow generation failed.');
      }
      setNlProposal(json.proposal);
    } catch (err) {
      setNlError(err instanceof Error ? err.message : 'Failed to generate workflow.');
    } finally {
      setNlLoading(false);
    }
  };

  const handleActivateProposal = async (enableImmediately: boolean) => {
    if (!nlProposal) return;
    const wfToSave: OrchestratorWorkflow = {
      ...nlProposal.workflow,
      enabled: enableImmediately,
    };
    await onSaveWorkflow(wfToSave, `Created via Natural Language Generator`);
    setSelectedWfId(wfToSave.id);
    setDraftWf(wfToSave);
    setNlProposal(null);
    setShowNlGenerator(false);
  };

  const selectedNode = activeWorkflow?.nodes.find((n) => n.id === selectedNodeId) || null;
  const checkpointMap = useMemo(() => {
    const map = new Map<string, WorkflowRunRecord['checkpoints'][number]>();
    if (lastRun) {
      for (const cp of lastRun.checkpoints) map.set(cp.nodeId, cp);
    }
    return map;
  }, [lastRun]);

  return (
    <div className="space-y-4">
      {/* Top Toolbar: Workflow Selector, One-Click Templates A–F, NL Generator */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <select
              aria-label="Select workflow to edit"
              value={activeWorkflow?.id || ''}
              onChange={(e) => {
                const found = workflows.find((w) => w.id === e.target.value);
                if (found) selectWorkflow(found);
              }}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-semibold"
            >
              {workflows.map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name} (v{w.version})
                </option>
              ))}
            </select>

            <button
              type="button"
              onClick={() => setShowNlGenerator((v) => !v)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              <Wand2 className="w-3.5 h-3.5" />
              Natural Language Builder
            </button>
          </div>

          {activeWorkflow && (
            <div className="flex flex-wrap items-center gap-1.5">
              <label className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs cursor-pointer">
                <input
                  type="checkbox"
                  checked={activeWorkflow.enabled}
                  onChange={(e) => mutateDraft((w) => ({ ...w, enabled: e.target.checked }))}
                />
                <span>{activeWorkflow.enabled ? 'Enabled' : 'Paused'}</span>
              </label>

              <button
                type="button"
                onClick={handleSave}
                disabled={saving}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Save className="w-3.5 h-3.5" />
                {saving ? 'Saving…' : 'Save Version'}
              </button>

              <button
                type="button"
                onClick={() => onDuplicateWorkflow(activeWorkflow.id)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <Copy className="w-3.5 h-3.5" />
                Duplicate
              </button>

              <button
                type="button"
                onClick={() => setShowVersions((v) => !v)}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                <History className="w-3.5 h-3.5" />
                v{activeWorkflow.version}
              </button>

              <button
                type="button"
                onClick={handleTestRun}
                disabled={running}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
              >
                <Play className="w-3.5 h-3.5" />
                {running ? 'Running…' : 'Test Run'}
              </button>
            </div>
          )}
        </div>

        {/* One-Click Workflow Templates A–F */}
        <div className="flex flex-wrap items-center gap-1.5 pt-2 border-t border-slate-100 dark:border-slate-800">
          <span className="text-[11px] font-semibold text-slate-500 uppercase tracking-wider me-1">
            One-Click Templates:
          </span>
          {(
            [
              ['A', 'Inquiry → Sale'],
              ['B', 'Order → Delivery'],
              ['C', 'AI Ad Campaign'],
              ['D', 'Cart Recovery'],
              ['E', 'Delivery Issue'],
              ['F', 'Daily Optimization'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => onInstallTemplate(key)}
              className="px-2.5 py-1 rounded-md border border-slate-200 dark:border-slate-700 text-[11px] font-medium hover:bg-blue-50 dark:hover:bg-blue-950/40 hover:border-blue-400"
            >
              + {key}: {label}
            </button>
          ))}
        </div>
      </div>

      {/* Natural Language Workflow Generator Panel */}
      {showNlGenerator && (
        <div className="rounded-xl border border-blue-200 dark:border-blue-900 bg-blue-50/40 dark:bg-slate-900 p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="font-display text-sm font-bold flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-blue-600" />
              Natural Language Workflow Generator
            </h3>
            <span className="text-[11px] font-mono text-slate-500">Powered by gemini-4-neon</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="text"
              value={nlPrompt}
              onChange={(e) => setNlPrompt(e.target.value)}
              placeholder="Describe any store workflow in plain English or Arabic..."
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
            />
            <button
              type="button"
              disabled={nlLoading || !nlPrompt.trim()}
              onClick={() => handleGenerateFromNl()}
              className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 whitespace-nowrap"
            >
              {nlLoading ? 'Generating Graph…' : 'Generate Visual Workflow'}
            </button>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {NL_EXAMPLES.map((ex) => (
              <button
                key={ex}
                type="button"
                onClick={() => handleGenerateFromNl(ex)}
                className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 text-[11px] text-slate-700 dark:text-slate-300 hover:border-blue-500 text-left"
              >
                {ex}
              </button>
            ))}
          </div>

          {nlError && (
            <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{nlError}</p>
          )}

          {/* Pre-Activation Review Card */}
          {nlProposal && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 p-4 space-y-3">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <h4 className="font-display text-sm font-bold">{nlProposal.workflow.name}</h4>
                  <p className="text-xs text-slate-500">{nlProposal.workflow.description}</p>
                </div>
                <span className="text-xs font-mono font-semibold text-emerald-700 dark:text-emerald-400">
                  Est. Cost: ${nlProposal.estimatedOperatingCostPerRunUsd.toFixed(4)} / run
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <p className="font-semibold mb-1.5">Required Integrations</p>
                  {nlProposal.requiredIntegrations.length === 0 ? (
                    <p className="text-slate-500">Internal YAHIVO Engine only</p>
                  ) : (
                    <ul className="space-y-1">
                      {nlProposal.requiredIntegrations.map((i) => (
                        <li key={i.id} className="flex items-center justify-between gap-2">
                          <span>{i.name}</span>
                          <span
                            className={`text-[10px] font-mono ${
                              i.configured ? 'text-emerald-600' : 'text-amber-600'
                            }`}
                          >
                            {i.configured ? 'Connected' : 'Config Required'}
                          </span>
                        </li>
                      ))}
                    </ul>
                  )}
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <p className="font-semibold mb-1.5">Permissions & Approvals</p>
                  <ul className="space-y-1 text-slate-600 dark:text-slate-300 list-disc ps-4">
                    {nlProposal.approvalRequirements.map((req, i) => (
                      <li key={i}>{req}</li>
                    ))}
                  </ul>
                </div>

                <div className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5">
                  <p className="font-semibold mb-1.5">
                    Expected Actions ({nlProposal.workflow.nodes.length} nodes)
                  </p>
                  <ol className="space-y-0.5 text-slate-600 dark:text-slate-300 list-decimal ps-4">
                    {nlProposal.expectedActions.slice(0, 6).map((act, i) => (
                      <li key={i}>{act}</li>
                    ))}
                  </ol>
                </div>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-slate-100 dark:border-slate-800">
                <button
                  type="button"
                  onClick={() => setNlProposal(null)}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-xs"
                >
                  Discard
                </button>
                <button
                  type="button"
                  onClick={() => handleActivateProposal(false)}
                  className="px-3 py-1.5 rounded-lg border border-blue-600 text-blue-700 dark:text-blue-400 text-xs font-semibold"
                >
                  Save as Draft in Builder
                </button>
                <button
                  type="button"
                  onClick={() => handleActivateProposal(true)}
                  className="px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  Approve & Activate Workflow
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Version History Drawer */}
      {showVersions && activeWorkflow && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2">
          <h4 className="text-xs font-bold uppercase tracking-wider text-slate-500">
            Workflow Version History ({activeWorkflow.versions.length})
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {activeWorkflow.versions.map((ver) => (
              <div
                key={ver.version}
                className="rounded-lg border border-slate-200 dark:border-slate-800 p-2.5 flex items-center justify-between gap-2 text-xs"
              >
                <div className="min-w-0">
                  <p className="font-semibold">
                    v{ver.version} · {ver.nodeCount} nodes / {ver.edgeCount} edges
                  </p>
                  <p className="text-[11px] text-slate-500 truncate">{ver.note}</p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    mutateDraft((w) => ({
                      ...w,
                      nodes: JSON.parse(JSON.stringify(ver.nodes)),
                      edges: JSON.parse(JSON.stringify(ver.edges)),
                    }))
                  }
                  className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[11px] hover:bg-slate-100 dark:hover:bg-slate-800 shrink-0"
                >
                  Restore
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Main 3-Column Visual Builder: 18-Category Node Palette | Interactive Graph Canvas | Node Inspector */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4">
        {/* Left: 18 Node Categories Palette */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-3 max-h-[560px] overflow-y-auto space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500">
              Node Library ({palette.length} Categories)
            </h3>
          </div>
          <div className="space-y-1.5">
            {palette.map((item) => (
              <button
                key={item.category}
                type="button"
                onClick={() => handleAddNode(item)}
                className={`w-full text-left p-2 rounded-lg border border-slate-200 dark:border-slate-800 border-l-4 ${
                  CATEGORY_ACCENT[item.category]
                } hover:border-blue-500 transition-colors`}
              >
                <div className="flex items-center justify-between gap-1">
                  <span className="text-xs font-semibold">{item.title}</span>
                  <Plus className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                </div>
                <p className="text-[11px] text-slate-500 dark:text-slate-400 line-clamp-2 mt-0.5">
                  {item.description}
                </p>
              </button>
            ))}
          </div>
        </div>

        {/* Center: Drag-and-Drop Interactive Visual Canvas */}
        <div className="xl:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 flex flex-col overflow-hidden">
          <div className="px-3 py-2 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-2 text-xs">
            <span className="font-medium text-slate-600 dark:text-slate-300">
              Drag nodes to reposition · Click <Link2 className="w-3 h-3 inline" /> to connect branches
            </span>
            <div className="flex items-center gap-1.5">
              <span className="text-[11px] text-slate-500">Branch label:</span>
              <select
                value={edgeLabelChoice}
                onChange={(e) => setEdgeLabelChoice(e.target.value)}
                className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-0.5 text-[11px]"
              >
                <option value="">next</option>
                <option value="true">true</option>
                <option value="false">false</option>
                <option value="parallel">parallel</option>
                <option value="on_error">on_error</option>
              </select>
            </div>
          </div>

          <div
            ref={canvasRef}
            onPointerMove={handlePointerMoveCanvas}
            onPointerUp={handlePointerUpCanvas}
            onPointerLeave={handlePointerUpCanvas}
            className="relative flex-1 min-h-[470px] max-h-[520px] overflow-auto select-none"
            style={{
              backgroundImage:
                'radial-gradient(rgba(148,163,184,0.32) 1px, transparent 1px)',
              backgroundSize: '20px 20px',
            }}
          >
            <div className="relative min-w-[1280px] min-h-[460px]">
              {/* SVG Bezier Edges */}
              <svg className="absolute inset-0 w-full h-full pointer-events-none">
                {activeWorkflow?.edges.map((edge) => {
                  const src = activeWorkflow.nodes.find((n) => n.id === edge.source);
                  const tgt = activeWorkflow.nodes.find((n) => n.id === edge.target);
                  if (!src || !tgt) return null;
                  const x1 = src.x + NODE_WIDTH;
                  const y1 = src.y + NODE_HEIGHT / 2;
                  const x2 = tgt.x;
                  const y2 = tgt.y + NODE_HEIGHT / 2;
                  const dx = Math.max(45, Math.abs(x2 - x1) * 0.45);
                  const d = `M ${x1} ${y1} C ${x1 + dx} ${y1}, ${x2 - dx} ${y2}, ${x2} ${y2}`;
                  const midX = (x1 + x2) / 2;
                  const midY = (y1 + y2) / 2;
                  return (
                    <g key={edge.id}>
                      <path
                        d={d}
                        fill="none"
                        stroke={edge.label === 'on_error' ? '#ef4444' : edge.label === 'false' ? '#f59e0b' : '#3b82f6'}
                        strokeWidth={2}
                      />
                      {edge.label && (
                        <g transform={`translate(${midX - 24}, ${midY - 10})`}>
                          <rect width="48" height="18" rx="4" fill="#0f172a" />
                          <text
                            x="24"
                            y="12"
                            textAnchor="middle"
                            fontSize="10"
                            fill="#f8fafc"
                            fontFamily="monospace"
                          >
                            {edge.label}
                          </text>
                        </g>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Draggable Visual Nodes */}
              {activeWorkflow?.nodes.map((node) => {
                const isSelected = selectedNodeId === node.id;
                const isConnectingSource = connectingFromId === node.id;
                const cp = checkpointMap.get(node.id);
                return (
                  <div
                    key={node.id}
                    onPointerDown={(e) => handlePointerDownNode(e, node)}
                    style={{
                      left: node.x,
                      top: node.y,
                      width: NODE_WIDTH,
                    }}
                    className={`absolute rounded-lg border border-l-4 p-2.5 shadow-sm cursor-grab active:cursor-grabbing bg-white dark:bg-slate-900 ${
                      CATEGORY_ACCENT[node.category]
                    } ${
                      isSelected
                        ? 'ring-2 ring-blue-600 border-blue-500'
                        : 'border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-1">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-slate-500">
                        {node.category.replace(/_/g, ' ')}
                      </span>
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleConnectClick(node.id);
                          }}
                          title="Connect edge from/to this node"
                          className={`p-1 rounded ${
                            isConnectingSource
                              ? 'bg-blue-600 text-white'
                              : 'hover:bg-slate-200 dark:hover:bg-slate-800 text-slate-500'
                          }`}
                        >
                          <Link2 className="w-3 h-3" />
                        </button>
                        <button
                          type="button"
                          onPointerDown={(e) => e.stopPropagation()}
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteNode(node.id);
                          }}
                          title="Remove node"
                          className="p-1 rounded hover:bg-rose-100 dark:hover:bg-rose-950 text-slate-400 hover:text-rose-600"
                        >
                          <Trash2 className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className="text-xs font-semibold text-slate-900 dark:text-white leading-snug mt-0.5 line-clamp-2">
                      {node.label}
                    </p>
                    <div className="flex items-center justify-between mt-1.5 text-[10px] font-mono">
                      <span className="text-slate-500 truncate max-w-[115px]">
                        {node.agentId ? `agent:${node.agentId}` : node.requiresIntegration || node.actionType}
                      </span>
                      {cp ? (
                        <span
                          className={
                            cp.status === 'completed'
                              ? 'text-emerald-600 font-semibold'
                              : cp.status === 'awaiting_approval'
                                ? 'text-amber-600 font-semibold'
                                : 'text-rose-600 font-semibold'
                          }
                        >
                          {cp.status.replace(/_/g, ' ')}
                        </span>
                      ) : node.requiresApproval ? (
                        <span className="text-rose-600 font-semibold">approval gate</span>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Execution Checkpoint Strip */}
          {lastRun && (
            <div className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold flex items-center gap-1.5">
                  {lastRun.status === 'completed' ? (
                    <CheckCircle2 className="w-4 h-4 text-emerald-600" />
                  ) : (
                    <ShieldAlert className="w-4 h-4 text-amber-600" />
                  )}
                  Last Run ({lastRun.id}): <span className="uppercase font-mono">{lastRun.status.replace(/_/g, ' ')}</span>
                </span>
                <span className="font-mono text-[11px] text-slate-500">
                  Cost: ${lastRun.estimatedCostUsd.toFixed(5)}
                </span>
              </div>
              <div className="max-h-24 overflow-y-auto space-y-1">
                {lastRun.checkpoints.map((cp) => (
                  <p key={cp.nodeId} className="text-[11px] text-slate-600 dark:text-slate-300">
                    <strong className="font-mono">[{cp.status}]</strong> {cp.nodeLabel}: {cp.summary}
                  </p>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right: Node Inspector & Workflow Settings */}
        <div className="xl:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-4">
          <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
            <GitBranch className="w-3.5 h-3.5" />
            Node & Workflow Inspector
          </h3>

          {selectedNode ? (
            <div className="space-y-3 text-xs">
              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Node Label</label>
                <input
                  type="text"
                  value={selectedNode.label}
                  onChange={(e) =>
                    mutateDraft((wf) => ({
                      ...wf,
                      nodes: wf.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, label: e.target.value } : n
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                />
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">Action Type</label>
                <input
                  type="text"
                  value={selectedNode.actionType}
                  onChange={(e) =>
                    mutateDraft((wf) => ({
                      ...wf,
                      nodes: wf.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, actionType: e.target.value } : n
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                />
              </div>

              {selectedNode.category === 'ai_agent' && (
                <div>
                  <label className="block text-[11px] font-semibold text-slate-500 mb-1">Assigned AI Agent</label>
                  <select
                    value={selectedNode.agentId || 'supervisor'}
                    onChange={(e) =>
                      mutateDraft((wf) => ({
                        ...wf,
                        nodes: wf.nodes.map((n) =>
                          n.id === selectedNode.id ? { ...n, agentId: e.target.value as AgentId } : n
                        ),
                      }))
                    }
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                  >
                    <option value="supervisor">AI Supervisor Agent</option>
                    <option value="customer_service">AI Customer Service Agent</option>
                    <option value="sales">AI Sales Agent</option>
                    <option value="order_management">AI Order Management Agent</option>
                    <option value="delivery">AI Delivery Agent</option>
                    <option value="marketing">AI Marketing Agent</option>
                    <option value="advertising">AI Advertising Agent</option>
                    <option value="finance_analytics">AI Finance & Analytics Agent</option>
                  </select>
                </div>
              )}

              <div>
                <label className="block text-[11px] font-semibold text-slate-500 mb-1">
                  Required Integration
                </label>
                <select
                  value={selectedNode.requiresIntegration || ''}
                  onChange={(e) =>
                    mutateDraft((wf) => ({
                      ...wf,
                      nodes: wf.nodes.map((n) =>
                        n.id === selectedNode.id
                          ? { ...n, requiresIntegration: e.target.value || undefined }
                          : n
                      ),
                    }))
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
                >
                  <option value="">None (Internal)</option>
                  <option value="gemini">Google Gemini API</option>
                  <option value="shopify">Shopify (Storefront, Admin &amp; Native Tapstitch POD)</option>
                  <option value="whatsapp">WhatsApp Business Cloud</option>
                  <option value="instagram">Instagram Business</option>
                  <option value="messenger">Facebook Messenger</option>
                  <option value="meta_ads">Meta Ads Manager</option>
                  <option value="snapchat">Snapchat Marketing API</option>
                  <option value="google_analytics">Google Analytics 4</option>
                </select>
              </div>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(selectedNode.requiresApproval)}
                  onChange={(e) =>
                    mutateDraft((wf) => ({
                      ...wf,
                      nodes: wf.nodes.map((n) =>
                        n.id === selectedNode.id ? { ...n, requiresApproval: e.target.checked } : n
                      ),
                    }))
                  }
                />
                <span>Require Human Approval before step runs</span>
              </label>

              {activeWorkflow && (
                <div className="pt-3 border-t border-slate-100 dark:border-slate-800 space-y-2">
                  <p className="text-[11px] font-semibold text-slate-500 uppercase">Workflow Execution Rules</p>
                  <label className="flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={activeWorkflow.parallelEnabled}
                      onChange={(e) => mutateDraft((wf) => ({ ...wf, parallelEnabled: e.target.checked }))}
                    />
                    <span>Allow parallel branch execution</span>
                  </label>
                  <div>
                    <label className="block text-[11px] text-slate-500 mb-1">
                      Scheduled Background Interval (minutes, 0 = event-only)
                    </label>
                    <input
                      type="number"
                      min={0}
                      max={10080}
                      value={activeWorkflow.scheduleIntervalMinutes || 0}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        mutateDraft((wf) => ({
                          ...wf,
                          scheduleIntervalMinutes: val > 0 ? val : null,
                        }));
                      }}
                      className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono"
                    />
                  </div>
                </div>
              )}
            </div>
          ) : (
            <p className="text-xs text-slate-500">
              Select any node on the canvas to edit its agent assignment, integration dependency, approval gate, and schedule.
            </p>
          )}
        </div>
      </div>
    </div>
  );
};
