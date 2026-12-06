import React, { useState } from 'react';
import { ArrowRight, Plus, ShieldCheck, Trash2 } from 'lucide-react';
import { PlatformLogo } from '../components/BrandLogos';
import type { AutomationWorkflow, WorkflowNode } from '../types/saas';

interface AutomationViewProps {
  workflows: AutomationWorkflow[];
  onUpdateWorkflow: (id: string, updater: (w: AutomationWorkflow) => AutomationWorkflow) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

const NODE_TYPE_LABELS: Record<WorkflowNode['type'], string> = {
  trigger: 'Trigger',
  condition: 'Condition',
  delay: 'Delay',
  ai_action: 'AI Action',
  channel: 'Channel Dispatch',
  approval: 'Human Approval',
};

export const AutomationView: React.FC<AutomationViewProps> = ({
  workflows,
  onUpdateWorkflow,
  onRecordAudit,
}) => {
  const [selectedId, setSelectedId] = useState(workflows[0]?.id || '');
  const [newNodeType, setNewNodeType] = useState<WorkflowNode['type']>('condition');
  const [newNodeLabel, setNewNodeLabel] = useState('');
  const [newNodeConfig, setNewNodeConfig] = useState('');

  const active = workflows.find((w) => w.id === selectedId) || workflows[0];

  const handleToggleEnabled = (wf: AutomationWorkflow) => {
    const next = !wf.enabled;
    onUpdateWorkflow(wf.id, (w) => ({ ...w, enabled: next }));
    onRecordAudit(
      next ? 'WORKFLOW_ENABLED' : 'WORKFLOW_PAUSED',
      wf.id,
      `${wf.name} (${wf.channel}) set to ${next ? 'active' : 'paused'}.`
    );
  };

  const handleAddNode = (e: React.FormEvent) => {
    e.preventDefault();
    if (!active || !newNodeLabel.trim()) return;
    const node: WorkflowNode = {
      id: `node-${Date.now().toString(36)}`,
      type: newNodeType,
      label: newNodeLabel.trim(),
      configSummary: newNodeConfig.trim() || 'Configured in workflow builder',
    };
    onUpdateWorkflow(active.id, (w) => ({
      ...w,
      nodes: [...w.nodes, node],
    }));
    setNewNodeLabel('');
    setNewNodeConfig('');
    onRecordAudit('WORKFLOW_NODE_ADDED', active.id, `Added ${node.type} step "${node.label}"`);
  };

  const handleRemoveNode = (nodeId: string) => {
    if (!active) return;
    onUpdateWorkflow(active.id, (w) => ({
      ...w,
      nodes: w.nodes.filter((n) => n.id !== nodeId),
    }));
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
      {/* 13 Automation Templates List */}
      <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden">
        <div className="p-4 border-b border-slate-200 dark:border-slate-800">
          <h2 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
            Automation Templates ({workflows.length})
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
            Consent-verified &amp; WhatsApp policy-compliant flows
          </p>
        </div>

        <div className="max-h-[640px] overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
          {workflows.map((wf) => (
            <button
              key={wf.id}
              type="button"
              onClick={() => setSelectedId(wf.id)}
              className={`w-full text-left p-4 space-y-1 transition-colors ${
                active?.id === wf.id
                  ? 'bg-blue-50/70 dark:bg-blue-950/40'
                  : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-2 min-w-0">
                  <PlatformLogo id={wf.channel} size="xs" />
                  <span className="text-sm font-medium text-slate-950 dark:text-white truncate">{wf.name}</span>
                </span>
                <span
                  className={`text-xs font-medium shrink-0 ${
                    wf.enabled ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                  }`}
                >
                  {wf.enabled ? 'Active' : 'Paused'}
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                {wf.channel} · {wf.runs30d} runs · {wf.conversions30d} conversions
              </p>
            </button>
          ))}
        </div>
      </div>

      {/* Visual Node Workflow Canvas */}
      <div className="lg:col-span-8 space-y-6">
        {active && (
          <>
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="flex items-start gap-3.5 max-w-xl">
                  <PlatformLogo id={active.channel} size="md" withTile className="mt-0.5" />
                  <div className="space-y-1">
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      Channel: {active.channel} · Trigger: {active.trigger}
                    </p>
                    <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
                      {active.name}
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300">{active.description}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleToggleEnabled(active)}
                  className={`px-4 py-2 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                    active.enabled
                      ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                      : 'bg-blue-700 text-white hover:bg-blue-800'
                  }`}
                >
                  {active.enabled ? 'Pause Workflow' : 'Activate Workflow'}
                </button>
              </div>

              {/* Policy & Consent Guardrail Toggles */}
              <div className="flex flex-wrap items-center gap-6 pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={active.respectConsent}
                    onChange={(e) =>
                      onUpdateWorkflow(active.id, (w) => ({ ...w, respectConsent: e.target.checked }))
                    }
                  />
                  <span>Enforce Customer Consent &amp; Instant Opt-Out</span>
                </label>

                <label className="flex items-center gap-2 text-slate-700 dark:text-slate-300">
                  <input
                    type="checkbox"
                    checked={active.requireHumanApproval}
                    onChange={(e) =>
                      onUpdateWorkflow(active.id, (w) => ({ ...w, requireHumanApproval: e.target.checked }))
                    }
                  />
                  <span>Require Human Approval Before Dispatch</span>
                </label>

                {active.channel === 'whatsapp' && (
                  <span className="inline-flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400 font-medium">
                    <ShieldCheck className="w-3.5 h-3.5" /> Meta Template &amp; 24h Window Verified
                  </span>
                )}
              </div>

              {/* Visual Node Graph (n8n-inspired structured pipeline) */}
              <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 p-5">
                <div className="flex flex-wrap items-stretch gap-3">
                  {active.nodes.map((node, index) => (
                    <React.Fragment key={node.id}>
                      <div className="w-full sm:w-[210px] rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-2 relative">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-mono text-blue-700 dark:text-blue-400 font-medium">
                            {String(index + 1).padStart(2, '0')} · {NODE_TYPE_LABELS[node.type]}
                          </span>
                          {active.nodes.length > 2 && (
                            <button
                              type="button"
                              aria-label={`Remove node ${node.label}`}
                              onClick={() => handleRemoveNode(node.id)}
                              className="text-slate-400 hover:text-red-600 p-0.5"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                        <p className="text-sm font-semibold text-slate-950 dark:text-white leading-snug">
                          {node.label}
                        </p>
                        <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                          {node.configSummary}
                        </p>
                      </div>
                      {index < active.nodes.length - 1 && (
                        <div className="hidden sm:flex items-center text-slate-400 shrink-0">
                          <ArrowRight className="w-4 h-4" />
                        </div>
                      )}
                    </React.Fragment>
                  ))}
                </div>
              </div>

              {/* Add Node Form */}
              <form
                onSubmit={handleAddNode}
                className="pt-4 border-t border-slate-200 dark:border-slate-800 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
              >
                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="wf-node-type" className="block text-xs font-medium">Step Type</label>
                  <select
                    id="wf-node-type"
                    value={newNodeType}
                    onChange={(e) => setNewNodeType(e.target.value as WorkflowNode['type'])}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  >
                    <option value="condition">Condition</option>
                    <option value="delay">Delay</option>
                    <option value="ai_action">AI Action</option>
                    <option value="approval">Human Approval</option>
                    <option value="channel">Channel Dispatch</option>
                  </select>
                </div>
                <div className="sm:col-span-4 space-y-1">
                  <label htmlFor="wf-node-label" className="block text-xs font-medium">Step Name</label>
                  <input
                    id="wf-node-label"
                    type="text"
                    required
                    placeholder="e.g., Check VIP Segment"
                    value={newNodeLabel}
                    onChange={(e) => setNewNodeLabel(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-3 space-y-1">
                  <label htmlFor="wf-node-cfg" className="block text-xs font-medium">Rule / Config</label>
                  <input
                    id="wf-node-cfg"
                    type="text"
                    placeholder="e.g., LTV >= $500"
                    value={newNodeConfig}
                    onChange={(e) => setNewNodeConfig(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
                  >
                    <Plus className="w-3.5 h-3.5" /> Add Step
                  </button>
                </div>
              </form>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
