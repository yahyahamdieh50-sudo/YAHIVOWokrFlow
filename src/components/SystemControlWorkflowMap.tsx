import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Bot,
  Clock,
  Cpu,
  ExternalLink,
  GitBranch,
  Layers,
  Maximize2,
  OctagonX,
  PanelRightClose,
  PanelRightOpen,
  Play,
  Power,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Signpost,
  Sliders,
  Square,
  Truck,
  Workflow,
  Zap,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import { PlatformLogo, inferPlatformLogoId } from './BrandLogos';
import {
  FLOW_PRESETS,
  INITIAL_MAP_NODES,
  MAP_EDGES,
  N8N_CANVAS_H,
  N8N_CANVAS_W,
  computeEdgeGeometry,
  getNodeDimensions,
  type FlowPresetId,
  type MapNodeSpec,
} from '../lib/workflowMapLayout';
import type {
  AutopilotMode,
  OrchestratorWorkspaceState,
} from '../types/orchestrator';
import type { IntegrationDescriptorClient, WorkspaceConfig } from '../types/saas';

interface SystemControlWorkflowMapProps {
  workspace: WorkspaceConfig;
  integrations: IntegrationDescriptorClient[];
  onBackToDashboard: () => void;
  onNavigateTab: (tab: string) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

const ROLE_LABELS: Record<MapNodeSpec['role'], string> = {
  trigger: 'Trigger',
  controller: 'Controller',
  subnode: 'AI Sub-Node',
  agent: 'AI Agent',
  guardrail: 'Safety Gate',
  output: 'Output Action',
};

export const SystemControlWorkflowMap: React.FC<SystemControlWorkflowMapProps> = ({
  workspace,
  integrations,
  onBackToDashboard,
  onNavigateTab,
  onRecordAudit,
}) => {
  const [orchState, setOrchState] = useState<OrchestratorWorkspaceState | null>(null);
  const [loading, setLoading] = useState(true);
  const [positions, setPositions] = useState<Record<string, { x: number; y: number }>>(() =>
    Object.fromEntries(INITIAL_MAP_NODES.map((n) => [n.id, { x: n.x, y: n.y }]))
  );
  const [selectedNodeId, setSelectedNodeId] = useState<string>('out-messaging');
  const [activeFlow, setActiveFlow] = useState<FlowPresetId>('full');
  const [zoom, setZoom] = useState<number>(0.86);
  const [tracing, setTracing] = useState<boolean>(false);
  const [traceIndex, setTraceIndex] = useState<number>(-1);
  const [inspectorOpen, setInspectorOpen] = useState<boolean>(true);
  const [actionBanner, setActionBanner] = useState<string | null>(null);

  const viewportRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<{
    nodeId: string;
    startClientX: number;
    startClientY: number;
    originX: number;
    originY: number;
  } | null>(null);

  useEffect(() => {
    let active = true;
    fetch(`/api/orchestrator/state?workspaceId=${encodeURIComponent(workspace.id)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((json) => {
        if (active && json?.state) {
          setOrchState(json.state);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [workspace.id]);

  const updateAutopilot = async (patch: {
    autopilotActive?: boolean;
    autopilotMode?: AutopilotMode;
    emergencyStop?: boolean;
  }) => {
    setActionBanner(null);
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
          'Halted all AI Autopilot loops and running workflows from Workflow Map.'
        );
        setActionBanner('Emergency Stop engaged: all background loops and agents halted.');
      } else if (patch.autopilotActive === true) {
        onRecordAudit(
          'AI_AUTOPILOT_ACTIVATED',
          workspace.id,
          `Activated AI Autopilot in ${json.state.autopilotMode} mode from Workflow Map.`
        );
        setActionBanner('AI Autopilot is active.');
      } else if (patch.autopilotActive === false) {
        setActionBanner('AI Autopilot paused.');
      }
    }
  };

  const activePreset = useMemo(
    () => FLOW_PRESETS.find((p) => p.id === activeFlow) || FLOW_PRESETS[0],
    [activeFlow]
  );

  const nodesById = useMemo(
    () => new Map(INITIAL_MAP_NODES.map((n) => [n.id, n])),
    []
  );

  const nodeLiveStatus = useMemo(() => {
    const byIntId = new Map(integrations.map((i) => [i.id, i]));
    const pendingApprovals = orchState
      ? orchState.approvals.filter((a) => a.status === 'pending').length
      : 0;

    const map: Record<
      string,
      { state: 'live' | 'attention' | 'paused' | 'config_req'; label: string }
    > = {};

    for (const node of INITIAL_MAP_NODES) {
      if (node.id === 'ctrl-autopilot' || node.id === 'if-killswitch') {
        if (orchState?.emergencyStopped) {
          map[node.id] = { state: 'attention', label: 'Emergency Stopped' };
        } else if (orchState?.autopilotActive) {
          map[node.id] = {
            state: 'live',
            label: `Active · ${orchState.autopilotMode.replace(/_/g, ' ')}`,
          };
        } else {
          map[node.id] = {
            state: 'paused',
            label: `Standby · ${(orchState?.autopilotMode || 'smart_autopilot').replace(/_/g, ' ')}`,
          };
        }
        continue;
      }

      if (node.id === 'gate-approvals') {
        map[node.id] = {
          state: pendingApprovals > 0 ? 'attention' : 'live',
          label:
            pendingApprovals > 0
              ? `${pendingApprovals} Awaiting Owner`
              : 'Guardrails Armed',
        };
        continue;
      }

      if (node.id === 'trig-scheduler') {
        map[node.id] = orchState?.emergencyStopped
          ? { state: 'attention', label: 'Halted by Kill Switch' }
          : orchState?.autopilotActive
            ? { state: 'live', label: 'Running (30s)' }
            : { state: 'paused', label: 'Waiting for Autopilot' };
        continue;
      }

      if (node.alwaysActiveEngine) {
        map[node.id] = orchState?.emergencyStopped
          ? { state: 'paused', label: 'Paused' }
          : { state: 'live', label: 'Engine Ready' };
        continue;
      }

      const ids = node.integrationIds || [];
      const statuses = ids.map((id) => byIntId.get(id)?.status || 'not_configured');
      const connectedCount = statuses.filter((s) => s === 'connected' || s === 'ready').length;
      const hasError = statuses.some((s) => s === 'error');

      if (hasError) {
        map[node.id] = { state: 'attention', label: 'Config Error' };
      } else if (connectedCount === ids.length && ids.length > 0) {
        map[node.id] = { state: 'live', label: 'Connected Live' };
      } else if (connectedCount > 0) {
        map[node.id] = {
          state: 'live',
          label: `${connectedCount}/${ids.length} Connected`,
        };
      } else {
        map[node.id] = { state: 'config_req', label: 'Config Required' };
      }
    }
    return map;
  }, [integrations, orchState]);

  useEffect(() => {
    if (!tracing) {
      setTraceIndex(-1);
      return;
    }
    setTraceIndex(0);
    setSelectedNodeId(activePreset.traceSequence[0]);
    const timer = window.setInterval(() => {
      setTraceIndex((prev) => {
        const next = (prev + 1) % activePreset.traceSequence.length;
        setSelectedNodeId(activePreset.traceSequence[next]);
        return next;
      });
    }, 1600);
    return () => window.clearInterval(timer);
  }, [tracing, activePreset]);

  const highlightedEdges = useMemo(
    () => new Set(MAP_EDGES.filter((e) => e.flows.includes(activeFlow)).map((e) => e.id)),
    [activeFlow]
  );

  const highlightedNodes = useMemo(() => {
    if (activeFlow === 'full') return new Set(INITIAL_MAP_NODES.map((n) => n.id));
    const set = new Set<string>();
    for (const e of MAP_EDGES) {
      if (e.flows.includes(activeFlow)) {
        set.add(e.source);
        set.add(e.target);
      }
    }
    return set;
  }, [activeFlow]);

  const handlePointerDownNode = (e: React.PointerEvent, nodeId: string) => {
    e.stopPropagation();
    setSelectedNodeId(nodeId);
    setInspectorOpen(true);
    const pos = positions[nodeId];
    const spec = nodesById.get(nodeId);
    if (!pos || !spec) return;
    dragRef.current = {
      nodeId,
      startClientX: e.clientX,
      startClientY: e.clientY,
      originX: pos.x,
      originY: pos.y,
    };
  };

  const handlePointerMoveCanvas = (e: React.PointerEvent) => {
    if (!dragRef.current) return;
    const dx = (e.clientX - dragRef.current.startClientX) / zoom;
    const dy = (e.clientY - dragRef.current.startClientY) / zoom;
    const targetId = dragRef.current.nodeId;
    const spec = nodesById.get(targetId);
    const dim = getNodeDimensions(spec?.shape || 'square');
    const nx = Math.max(24, Math.min(N8N_CANVAS_W - dim.width - 24, Math.round(dragRef.current.originX + dx)));
    const ny = Math.max(24, Math.min(N8N_CANVAS_H - dim.height - 60, Math.round(dragRef.current.originY + dy)));
    setPositions((prev) => ({
      ...prev,
      [targetId]: { x: nx, y: ny },
    }));
  };

  const handlePointerUpCanvas = () => {
    dragRef.current = null;
  };

  const fitCanvas = () => {
    const el = viewportRef.current;
    if (!el) {
      setZoom(0.76);
      return;
    }
    const fitW = (el.clientWidth - 40) / N8N_CANVAS_W;
    const fitH = (el.clientHeight - 40) / N8N_CANVAS_H;
    const clamped = Math.max(0.5, Math.min(1.05, Number(Math.min(fitW, fitH).toFixed(2))));
    setZoom(clamped);
  };

  useEffect(() => {
    fitCanvas();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [inspectorOpen]);

  const resetLayout = () => {
    setPositions(Object.fromEntries(INITIAL_MAP_NODES.map((n) => [n.id, { x: n.x, y: n.y }])));
    fitCanvas();
  };

  const selectedNode = nodesById.get(selectedNodeId) || INITIAL_MAP_NODES[0];
  const selectedStatus = nodeLiveStatus[selectedNode.id];

  const handleInspectorAction = () => {
    const target = selectedNode.actionTarget;
    if (target.kind === 'main_tab') {
      onNavigateTab(target.tab);
    } else if (target.kind === 'sub_tab') {
      onNavigateTab(`command_center:${target.subTab}`);
    } else if (target.kind === 'toggle_autopilot') {
      void updateAutopilot({ autopilotActive: !(orchState?.autopilotActive ?? false) });
    }
  };

  const renderNodeGlyph = (node: MapNodeSpec) => {
    if (node.logoIds && node.logoIds.length > 0) {
      if (node.logoIds.length === 1) {
        return <PlatformLogo id={inferPlatformLogoId(node.logoIds[0])} size="lg" />;
      }
      return (
        <div className="grid grid-cols-2 gap-1.5">
          {node.logoIds.slice(0, 4).map((id) => (
            <PlatformLogo key={id} id={inferPlatformLogoId(id)} size="sm" />
          ))}
        </div>
      );
    }
    if (node.id === 'trig-scheduler') {
      return (
        <div className="w-10 h-10 rounded-full bg-[#10b981]/20 flex items-center justify-center">
          <Clock className="w-6 h-6 text-[#10b981]" />
        </div>
      );
    }
    if (node.id === 'ctrl-autopilot') {
      return <GitBranch className="w-7 h-7 text-[#22d3ee]" />;
    }
    if (node.id === 'if-killswitch' || node.id === 'gate-approvals') {
      return <Signpost className="w-7 h-7 text-[#22c55e]" />;
    }
    if (node.id === 'ctrl-supervisor') {
      return <Bot className="w-7 h-7 text-white shrink-0" />;
    }
    if (node.id === 'sub-dedupe') {
      return <Sliders className="w-6 h-6 text-slate-200" />;
    }
    if (node.id === 'agent-cs-sales') {
      return <Cpu className="w-7 h-7 text-[#818cf8]" />;
    }
    if (node.id === 'agent-ops-delivery') {
      return <RefreshCw className="w-7 h-7 text-[#34d399]" />;
    }
    if (node.id === 'agent-mkt-ads-fin') {
      return <Layers className="w-7 h-7 text-[#f59e0b]" />;
    }
    if (node.id === 'out-tapstitch') {
      return <Truck className="w-7 h-7 text-[#34d399]" />;
    }
    return <Bot className="w-7 h-7 text-slate-200" />;
  };

  return (
    <div className="fixed inset-0 z-50 flex flex-col bg-[#1f1f1f] text-slate-100 select-none">
      {/* Compact Dark n8n Studio Header Bar (fits cleanly inside 1440px without horizontal clipping) */}
      <header className="h-14 shrink-0 px-3 sm:px-4 border-b border-[#333333] bg-[#181818] flex items-center justify-between gap-2">
        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#3a3a3a] bg-[#242424] hover:bg-[#2f2f2f] text-xs font-medium text-slate-200 whitespace-nowrap shrink-0 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            <span>Dashboard</span>
          </button>

          <div className="h-5 w-px bg-[#333333]" aria-hidden="true" />

          <div className="flex items-center gap-2 shrink-0">
            <img
              src="/assets/aistudio/LOGO_Final-removebg-preview_55092bfa.png"
              alt="YAHIVO logo"
              className="h-7 w-auto object-contain invert shrink-0"
            />
            <span className="font-display text-sm font-bold text-white whitespace-nowrap hidden sm:inline">
              YAHIVO Workflow Map
            </span>
          </div>
        </div>

        {/* Flow Preset Segmented Filter Tabs */}
        <div className="flex items-center gap-0.5 p-1 rounded-lg bg-[#252525] border border-[#353535] overflow-x-auto max-w-[540px]">
          {FLOW_PRESETS.map((preset) => {
            const active = activeFlow === preset.id;
            return (
              <button
                key={preset.id}
                type="button"
                onClick={() => {
                  setActiveFlow(preset.id);
                  setTracing(false);
                  setSelectedNodeId(preset.traceSequence[0]);
                }}
                className={`px-2 py-1 rounded-md text-[11.5px] font-medium transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[#3b3b3b] text-white shadow-sm'
                    : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                {preset.label}
              </button>
            );
          })}
        </div>

        {/* Live Control & Inspector Actions */}
        <div className="flex items-center gap-1.5 shrink-0">
          <button
            type="button"
            onClick={() => setTracing((v) => !v)}
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              tracing
                ? 'bg-amber-600 hover:bg-amber-700 text-white'
                : 'bg-[#ea4b35] hover:bg-[#d63e29] text-white'
            }`}
          >
            {tracing ? <Square className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
            {tracing ? 'Stop Trace' : 'Trace Flow'}
          </button>

          <button
            type="button"
            onClick={() =>
              void updateAutopilot({ autopilotActive: !(orchState?.autopilotActive ?? false) })
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              orchState?.autopilotActive
                ? 'border-emerald-600/60 bg-emerald-950/60 text-emerald-300 hover:bg-emerald-900/60'
                : 'border-[#3e3e3e] bg-[#262626] text-slate-200 hover:bg-[#323232]'
            }`}
          >
            <Power className="w-3.5 h-3.5" />
            {orchState?.autopilotActive ? 'Autopilot ON' : 'Autopilot'}
          </button>

          <button
            type="button"
            onClick={() =>
              void updateAutopilot({ emergencyStop: !(orchState?.emergencyStopped ?? false) })
            }
            className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-semibold border transition-colors whitespace-nowrap shrink-0 ${
              orchState?.emergencyStopped
                ? 'border-amber-500/70 bg-amber-950/60 text-amber-300'
                : 'border-rose-700/60 bg-rose-950/50 text-rose-300 hover:bg-rose-900/50'
            }`}
            title="Emergency Stop All Workflows"
          >
            <OctagonX className="w-3.5 h-3.5" />
            {orchState?.emergencyStopped ? 'Clear Stop' : 'Kill Switch'}
          </button>

          <button
            type="button"
            aria-label={inspectorOpen ? 'Hide node inspector' : 'Show node inspector'}
            onClick={() => setInspectorOpen((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-[#3a3a3a] bg-[#242424] hover:bg-[#303030] text-xs font-medium text-slate-200 whitespace-nowrap shrink-0"
          >
            {inspectorOpen ? (
              <PanelRightClose className="w-3.5 h-3.5" />
            ) : (
              <PanelRightOpen className="w-3.5 h-3.5" />
            )}
            <span>Inspector</span>
          </button>
        </div>
      </header>

      {/* Main Full-Page Workspace: n8n Dot-Grid Canvas + Toggleable Right Inspector */}
      <div className="flex-1 min-h-0 flex relative">
        {/* Authentic Dark n8n Dot-Grid Canvas */}
        <div
          ref={viewportRef}
          data-testid="n8n-workflow-canvas"
          onPointerMove={handlePointerMoveCanvas}
          onPointerUp={handlePointerUpCanvas}
          onPointerLeave={handlePointerUpCanvas}
          className="flex-1 min-w-0 overflow-auto relative bg-[#252525]"
          style={{
            backgroundImage:
              'radial-gradient(circle, rgba(255, 255, 255, 0.14) 1.25px, transparent 1.25px)',
            backgroundSize: `${Math.round(22 * zoom)}px ${Math.round(22 * zoom)}px`,
          }}
        >
          {/* Floating Top-Left Context Strip */}
          <div className="sticky top-3 left-3 z-20 inline-flex items-center gap-3 ms-4 mt-3 px-3.5 py-1.5 rounded-lg bg-[#1a1a1a]/90 border border-[#383838] backdrop-blur text-xs text-slate-300 pointer-events-auto">
            <Workflow className="w-3.5 h-3.5 text-[#ea4b35] shrink-0" />
            <span className="max-w-xl truncate">{activePreset.summary}</span>
            {tracing && traceIndex >= 0 && (
              <span className="font-mono text-[#60a5fa] whitespace-nowrap">
                Step {traceIndex + 1}/{activePreset.traceSequence.length}: {selectedNode.title}
              </span>
            )}
            {actionBanner && (
              <span className="font-medium text-emerald-400 whitespace-nowrap">
                {actionBanner}
              </span>
            )}
          </div>

          <div
            className="relative origin-top-left"
            style={{
              width: N8N_CANVAS_W * zoom,
              height: N8N_CANVAS_H * zoom,
            }}
          >
            <div
              className="relative origin-top-left"
              style={{
                width: N8N_CANVAS_W,
                height: N8N_CANVAS_H,
                transform: `scale(${zoom})`,
              }}
            >
              {/* n8n Translucent Blue Sticky Note (matching reference photo 2) */}
              <div
                style={{ left: 48, top: 642, width: 390 }}
                className="absolute rounded-lg border border-[#3b82f6]/45 bg-[#1b3554]/65 px-4 py-3 text-[12px] leading-relaxed text-slate-200 pointer-events-none"
              >
                <p className="font-semibold text-white mb-0.5">
                  How YAHIVO Control &amp; Guardrails Work
                </p>
                <p className="text-slate-300">
                  Shopify webhooks, messaging channels, and the 30s server clock merge into{' '}
                  <span className="font-mono text-white">Autopilot Gate</span>, pass{' '}
                  <span className="font-mono text-white">Kill Switch Off?</span>, and route through{' '}
                  <span className="font-mono text-white">AI Supervisor Agent</span>. Paid ads,
                  refunds, and price edits always pause at{' '}
                  <span className="font-mono text-white">Owner Approved?</span> even in Advanced
                  Autopilot.
                </p>
              </div>

              {/* SVG Wires Layer (Clean Grey Bezier + Dashed Sub-Node + Loop-Back Paths) */}
              <svg
                width={N8N_CANVAS_W}
                height={N8N_CANVAS_H}
                className="absolute inset-0 pointer-events-none"
              >
                {MAP_EDGES.map((edge) => {
                  const geom = computeEdgeGeometry(edge, nodesById, positions);
                  if (!geom) return null;

                  const isHighlighted = highlightedEdges.has(edge.id);
                  const isTraced =
                    tracing &&
                    traceIndex > 0 &&
                    activePreset.traceSequence[traceIndex - 1] === edge.source &&
                    activePreset.traceSequence[traceIndex] === edge.target;
                  const isNeighbor =
                    edge.source === selectedNodeId || edge.target === selectedNodeId;

                  const stroke = isTraced
                    ? '#ea4b35'
                    : isNeighbor
                      ? '#e5e7eb'
                      : '#9ca3af';

                  return (
                    <g
                      key={edge.id}
                      style={{
                        opacity: isHighlighted ? 1 : 0.16,
                        transition: 'opacity 180ms ease',
                      }}
                    >
                      <path
                        d={geom.d}
                        fill="none"
                        stroke={stroke}
                        strokeWidth={isTraced ? 3 : isNeighbor ? 2.4 : 1.9}
                        strokeDasharray={edge.style === 'dashed' ? '5 5' : undefined}
                      />
                      {edge.label && (
                        <text
                          x={geom.labelX}
                          y={geom.labelY}
                          textAnchor="middle"
                          className="fill-slate-400 text-[11px] font-medium select-none"
                        >
                          {edge.label}
                        </text>
                      )}
                    </g>
                  );
                })}
              </svg>

              {/* Draggable n8n-Exact Nodes */}
              {INITIAL_MAP_NODES.map((node) => {
                const pos = positions[node.id] || { x: node.x, y: node.y };
                const dim = getNodeDimensions(node.shape);
                const status = nodeLiveStatus[node.id];
                const isSelected = selectedNodeId === node.id;
                const isHighlighted = highlightedNodes.has(node.id);
                const isCurrentTrace =
                  tracing &&
                  traceIndex >= 0 &&
                  activePreset.traceSequence[traceIndex] === node.id;

                const isWideToolsAgent = node.shape === 'tools_agent';
                const isCircleSubnode = node.shape === 'circle_subnode';
                const isTrigger = node.shape === 'trigger';
                const isMerge = node.shape === 'merge';
                const isIfOrLoop = node.shape === 'if_branch' || node.shape === 'loop';

                const cardRadiusClass = isCircleSubnode
                  ? 'rounded-full'
                  : isTrigger
                    ? 'rounded-l-[42px] rounded-r-xl'
                    : 'rounded-xl';

                return (
                  <div
                    key={node.id}
                    style={{
                      left: pos.x,
                      top: pos.y,
                      width: dim.width,
                      opacity: isHighlighted ? 1 : 0.22,
                    }}
                    className="absolute transition-opacity"
                  >
                    {/* Red Lightning Bolt Outside Trigger Nodes (matching Photo 1) */}
                    {isTrigger && (
                      <Zap
                        aria-hidden="true"
                        className="absolute -left-7 top-[40px] w-4 h-4 text-[#ea4b35] fill-[#ea4b35] pointer-events-none"
                      />
                    )}

                    {/* Node Box / Circle */}
                    <div
                      role="button"
                      tabIndex={0}
                      aria-label={`${node.title} (${status.label})`}
                      onPointerDown={(e) => handlePointerDownNode(e, node.id)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setSelectedNodeId(node.id);
                          setInspectorOpen(true);
                        }
                      }}
                      style={{ width: dim.width, height: dim.height }}
                      className={`relative ${cardRadiusClass} border-[1.5px] bg-[#3b3b3b] flex items-center justify-center cursor-grab active:cursor-grabbing focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white transition-shadow ${
                        isCurrentTrace
                          ? 'border-[#ea4b35] ring-[10px] ring-[#ea4b35]/25'
                          : isSelected
                            ? 'border-[#d4d4d8] ring-[10px] ring-white/15'
                            : status.state === 'attention'
                              ? 'border-amber-400/90'
                              : 'border-[#9ca3af] hover:border-white'
                      }`}
                    >
                      {/* Left Square Input Port(s) */}
                      {!isTrigger && !isCircleSubnode && !isMerge && (
                        <span
                          aria-hidden="true"
                          className="absolute -left-[5px] top-1/2 -translate-y-1/2 w-[9px] h-[14px] rounded-[2px] bg-[#c4c4c4] border border-[#252525]"
                        />
                      )}

                      {isMerge &&
                        (node.inputLabels || ['Input 1', 'Input 2', 'Input 3']).map(
                          (lbl, idx, arr) => {
                            const topPx = (dim.height / (arr.length + 1)) * (idx + 1);
                            return (
                              <React.Fragment key={lbl}>
                                <span
                                  aria-hidden="true"
                                  style={{ top: topPx }}
                                  className="absolute -left-[5px] -translate-y-1/2 w-[9px] h-[12px] rounded-[2px] bg-[#c4c4c4] border border-[#252525]"
                                />
                                <span
                                  style={{ top: topPx }}
                                  className="absolute -left-[54px] -translate-y-1/2 text-[11px] font-medium text-slate-300 pointer-events-none whitespace-nowrap"
                                >
                                  {lbl}
                                </span>
                              </React.Fragment>
                            );
                          }
                        )}

                      {/* Right Circular Output Port(s) */}
                      {!isCircleSubnode && !isIfOrLoop && (
                        <span
                          aria-hidden="true"
                          className="absolute -right-[6px] top-1/2 -translate-y-1/2 w-[11px] h-[11px] rounded-full bg-[#c4c4c4] border border-[#252525]"
                        />
                      )}

                      {isIfOrLoop &&
                        (node.outputLabels || ['true', 'false']).map((lbl, idx) => {
                          const topPx = idx === 0 ? dim.height * 0.32 : dim.height * 0.68;
                          return (
                            <React.Fragment key={lbl}>
                              <span
                                aria-hidden="true"
                                style={{ top: topPx }}
                                className="absolute -right-[6px] -translate-y-1/2 w-[11px] h-[11px] rounded-full bg-[#c4c4c4] border border-[#252525]"
                              />
                              <span
                                style={{ top: topPx }}
                                className="absolute -right-[38px] -translate-y-1/2 text-[11px] font-medium text-slate-300 pointer-events-none whitespace-nowrap"
                              >
                                {lbl}
                              </span>
                            </React.Fragment>
                          );
                        })}

                      {/* Top Diamond Port for Circle Sub-Nodes */}
                      {isCircleSubnode && (
                        <span
                          aria-hidden="true"
                          className="absolute left-1/2 -top-[5px] -translate-x-1/2 w-[9px] h-[9px] rotate-45 bg-[#c4c4c4] border border-[#252525]"
                        />
                      )}

                      {/* Bottom Diamond Ports for Wide AI Tools Agent Node */}
                      {isWideToolsAgent &&
                        (node.bottomPortLabels || ['Chat Model*', 'Memory', 'Tool']).map(
                          (lbl, idx, arr) => {
                            const leftPx = (dim.width / (arr.length + 1)) * (idx + 1);
                            return (
                              <React.Fragment key={lbl}>
                                <span
                                  aria-hidden="true"
                                  style={{ left: leftPx }}
                                  className="absolute -bottom-[5px] -translate-x-1/2 w-[9px] h-[9px] rotate-45 bg-[#c4c4c4] border border-[#252525]"
                                />
                                <span
                                  style={{ left: leftPx }}
                                  className="absolute -bottom-[21px] -translate-x-1/2 text-[10.5px] font-medium text-slate-300 pointer-events-none whitespace-nowrap"
                                >
                                  {lbl}
                                </span>
                              </React.Fragment>
                            );
                          }
                        )}

                      {/* Terminal [+] Add Stub (matching Photo 1 & 2) */}
                      {node.terminalStub && (
                        <div
                          aria-hidden="true"
                          className="absolute left-full top-1/2 -translate-y-1/2 flex items-center pointer-events-none"
                        >
                          <div className="w-8 h-[1.5px] bg-[#9ca3af]" />
                          <div className="w-5 h-5 rounded border border-[#9ca3af] bg-[#2a2a2a] flex items-center justify-center text-[13px] leading-none text-slate-200 font-semibold">
                            +
                          </div>
                        </div>
                      )}

                      {/* False Branch [+] Stub on IF Nodes (matching Photo 2) */}
                      {node.falseStub && (
                        <div
                          aria-hidden="true"
                          style={{ top: dim.height * 0.68 }}
                          className="absolute left-full -translate-y-1/2 flex items-center pointer-events-none"
                        >
                          <div className="w-10 h-[1.5px] bg-[#9ca3af]" />
                          <div className="w-5 h-5 rounded border border-[#9ca3af] bg-[#2a2a2a] flex items-center justify-center text-[13px] leading-none text-slate-200 font-semibold">
                            +
                          </div>
                        </div>
                      )}

                      {/* Inner Node Visual Content */}
                      {isWideToolsAgent ? (
                        <div className="px-4 flex items-center gap-3 w-full">
                          <div className="w-10 h-10 rounded-lg bg-[#2b2b2b] border border-[#52525b] flex items-center justify-center shrink-0">
                            {renderNodeGlyph(node)}
                          </div>
                          <div className="min-w-0">
                            <p className="text-[13px] font-semibold text-white leading-tight truncate">
                              {node.title}
                            </p>
                            <p className="text-[11px] text-slate-400 mt-0.5 truncate">
                              {node.subtitle}
                            </p>
                          </div>
                        </div>
                      ) : (
                        <div className="flex items-center justify-center">
                          {renderNodeGlyph(node)}
                        </div>
                      )}
                    </div>

                    {/* Outside Bottom Node Label & Subtitle (wider centered block so titles never wrap over lower nodes) */}
                    {!isWideToolsAgent && (
                      <div
                        style={{ width: 164, marginLeft: (dim.width - 164) / 2 }}
                        className="mt-2 text-center pointer-events-none"
                      >
                        <p className="text-[12.5px] font-semibold text-white leading-tight whitespace-nowrap truncate">
                          {node.title}
                        </p>
                        <p className="text-[11px] text-slate-400 mt-0.5 leading-tight whitespace-nowrap truncate">
                          {node.subtitle}
                        </p>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Floating Bottom-Left n8n Zoom & Fit Controls */}
          <div className="sticky bottom-3 left-3 z-20 inline-flex items-center gap-1 ms-4 mb-3 px-2 py-1.5 rounded-lg bg-[#1a1a1a]/95 border border-[#383838] backdrop-blur shadow-lg">
            <button
              type="button"
              aria-label="Zoom out workflow canvas"
              onClick={() => setZoom((z) => Math.max(0.45, Number((z - 0.1).toFixed(2))))}
              className="p-1.5 rounded-md hover:bg-[#2f2f2f] text-slate-300"
            >
              <ZoomOut className="w-3.5 h-3.5" />
            </button>
            <span className="font-mono text-[11px] tabular-nums text-slate-300 w-10 text-center">
              {Math.round(zoom * 100)}%
            </span>
            <button
              type="button"
              aria-label="Zoom in workflow canvas"
              onClick={() => setZoom((z) => Math.min(1.25, Number((z + 0.1).toFixed(2))))}
              className="p-1.5 rounded-md hover:bg-[#2f2f2f] text-slate-300"
            >
              <ZoomIn className="w-3.5 h-3.5" />
            </button>
            <div className="h-4 w-px bg-[#333333] mx-0.5" aria-hidden="true" />
            <button
              type="button"
              aria-label="Fit workflow to screen"
              onClick={fitCanvas}
              title="Fit to screen"
              className="p-1.5 rounded-md hover:bg-[#2f2f2f] text-slate-300"
            >
              <Maximize2 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              aria-label="Reset node positions"
              onClick={resetLayout}
              title="Reset layout"
              className="p-1.5 rounded-md hover:bg-[#2f2f2f] text-slate-300"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Toggleable Right Dark Control & Mechanism Inspector Drawer */}
        {inspectorOpen && (
          <aside className="w-[320px] shrink-0 border-l border-[#333333] bg-[#1a1a1a] p-5 overflow-y-auto flex flex-col justify-between gap-5">
            <div className="space-y-5">
              <div className="space-y-2 pb-4 border-b border-[#2e2e2e]">
                <div className="flex items-center justify-between gap-2 text-[11px]">
                  <span className="text-slate-400">
                    {ROLE_LABELS[selectedNode.role]} ·{' '}
                    <span className="font-mono">{selectedNode.protocolTag}</span>
                  </span>
                  <span
                    className={`font-semibold ${
                      selectedStatus.state === 'live'
                        ? 'text-emerald-400'
                        : selectedStatus.state === 'attention'
                          ? 'text-amber-400'
                          : 'text-slate-400'
                    }`}
                  >
                    {loading ? 'Loading…' : selectedStatus.label}
                  </span>
                </div>

                <div className="flex items-center gap-3 pt-1">
                  <div className="w-10 h-10 rounded-lg bg-[#2b2b2b] border border-[#444444] flex items-center justify-center shrink-0">
                    {selectedNode.logoIds && selectedNode.logoIds.length > 0 ? (
                      <PlatformLogo
                        id={inferPlatformLogoId(selectedNode.logoIds[0])}
                        size="md"
                      />
                    ) : (
                      <Cpu className="w-5 h-5 text-slate-200" />
                    )}
                  </div>
                  <div className="min-w-0">
                    <h2 className="font-display text-base font-bold text-white truncate">
                      {selectedNode.title}
                    </h2>
                    <p className="text-xs text-slate-400 truncate">{selectedNode.subtitle}</p>
                  </div>
                </div>
              </div>

              <div className="space-y-3 text-xs">
                <div>
                  <p className="font-semibold text-white mb-1.5 flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-slate-400" />
                    Controlled / Triggered By
                  </p>
                  <ul className="space-y-1 text-slate-300 ps-4 list-disc">
                    {selectedNode.controlledBy.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>

                <div>
                  <p className="font-semibold text-white mb-1.5 flex items-center gap-1.5">
                    <ArrowRight className="w-3.5 h-3.5 text-[#ea4b35]" />
                    What It Controls Downstream
                  </p>
                  <ul className="space-y-1 text-slate-300 ps-4 list-disc">
                    {selectedNode.controls.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <div className="pt-4 border-t border-[#2e2e2e] space-y-2 text-xs">
                <p className="font-semibold text-white">How It Controls &amp; Works</p>
                <ol className="space-y-2 text-slate-300 ps-4 list-decimal leading-relaxed">
                  {selectedNode.howItWorks.map((step) => (
                    <li key={step}>{step}</li>
                  ))}
                </ol>
              </div>

              {selectedNode.envVars && selectedNode.envVars.length > 0 && (
                <div className="pt-4 border-t border-[#2e2e2e] space-y-1.5 text-xs">
                  <p className="font-semibold text-white">Server Environment Secrets</p>
                  <p className="font-mono text-[11px] text-slate-400 leading-relaxed break-all">
                    {selectedNode.envVars.join(' · ')}
                  </p>
                </div>
              )}
            </div>

            <div className="pt-4 border-t border-[#2e2e2e] space-y-2">
              <button
                type="button"
                onClick={handleInspectorAction}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-[#ea4b35] hover:bg-[#d63e29] text-white text-xs font-semibold transition-colors"
              >
                <span>{selectedNode.actionLabel}</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>

              <button
                type="button"
                onClick={() => onNavigateTab('command_center:approvals')}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 rounded-lg border border-[#3a3a3a] bg-[#242424] hover:bg-[#2f2f2f] text-slate-200 text-xs font-medium transition-colors"
              >
                <ShieldCheck className="w-3.5 h-3.5 text-amber-400" />
                <span>
                  Open Approval Center (
                  {orchState
                    ? orchState.approvals.filter((a) => a.status === 'pending').length
                    : 0}{' '}
                  Pending)
                </span>
              </button>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
};
