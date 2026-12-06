import React, { useEffect, useRef, useState } from 'react';
import { BookOpen, CheckCircle2, ExternalLink, Loader2, Send, Sparkles } from 'lucide-react';

interface DeepResearchPanelProps {
  workspaceId: string;
}

interface ResearchSnapshot {
  interactionId: string;
  agent: string;
  status: 'in_progress' | 'completed' | 'failed';
  thinkingSummaries: string[];
  reportText: string;
  citations: Array<{ title: string; uri: string }>;
  error?: string;
}

const RESEARCH_PRESETS = [
  {
    id: 'checkout_ux',
    title: 'Checkout & Payment Conversion Benchmarks',
    prompt:
      'Research 2025-2026 e-commerce checkout abandonment causes, 3D Secure payment failure recovery strategies, and promo code UX best practices for luxury Shopify stores in the GCC and global markets. Structure as: 1. Executive Summary, 2. Top Checkout & Payment Drop-off Root Causes, 3. Step-by-Step UX Recovery Playbook.',
  },
  {
    id: 'luxury_gcc',
    title: 'GCC Luxury Leather & Oud Market Analysis',
    prompt:
      'Research the current luxury leather goods, fine timepieces, and artisanal oud fragrance e-commerce landscape across Saudi Arabia and the UAE. Include consumer preferences, average order value benchmarks, and social commerce (WhatsApp, Instagram, Snapchat) conversion drivers.',
  },
  {
    id: 'support_automation',
    title: '24/7 AI Customer Rescue & Retention Impact',
    prompt:
      'Analyze how proactive AI website problem detection and instant ticket escalation impact customer lifetime value (LTV), cart recovery rates, and CSAT in modern direct-to-consumer retail.',
  },
];

export const DeepResearchPanel: React.FC<DeepResearchPanelProps> = ({ workspaceId }) => {
  const [prompt, setPrompt] = useState(RESEARCH_PRESETS[0].prompt);
  const [collaborativePlanning, setCollaborativePlanning] = useState(false);
  const [followUpInput, setFollowUpInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [snapshot, setSnapshot] = useState<ResearchSnapshot | null>(null);
  const [awaitingPlanApproval, setAwaitingPlanApproval] = useState(false);

  const pollTimerRef = useRef<number | null>(null);

  const stopPolling = () => {
    if (pollTimerRef.current !== null) {
      window.clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  useEffect(() => {
    return () => stopPolling();
  }, []);

  const beginPolling = (interactionId: string) => {
    stopPolling();
    pollTimerRef.current = window.setInterval(async () => {
      try {
        const res = await fetch(`/api/ai/deep-research/${encodeURIComponent(interactionId)}`);
        const json = await res.json();
        if (!res.ok) {
          throw new Error(json.error || 'Failed to poll Deep Research status.');
        }
        setSnapshot(json);
        if (json.status === 'completed' || json.status === 'failed') {
          stopPolling();
          setBusy(false);
          if (json.status === 'failed' && json.error) {
            setError(json.error);
          }
        }
      } catch (err) {
        stopPolling();
        setBusy(false);
        setError(err instanceof Error ? err.message : 'Lost connection to Deep Research polling endpoint.');
      }
    }, 5000);
  };

  const handleStartResearch = async () => {
    if (!prompt.trim() || busy) return;
    setBusy(true);
    setError(null);
    setSnapshot(null);
    setAwaitingPlanApproval(collaborativePlanning);

    try {
      const res = await fetch('/api/ai/deep-research/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          prompt,
          collaborativePlanning,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.interactionId) {
        throw new Error(json.error || 'Could not start Deep Research agent.');
      }
      setSnapshot(json);
      if (json.status === 'in_progress') {
        beginPolling(json.interactionId);
      } else {
        setBusy(false);
      }
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Unable to start Deep Research interaction.');
    }
  };

  const handleContinueOrApprove = async (approvePlan: boolean) => {
    if (!snapshot?.interactionId || busy) return;
    const text = approvePlan
      ? 'Plan looks good! Execute the full research report with citations.'
      : followUpInput.trim();
    if (!text) return;

    setBusy(true);
    setError(null);
    setFollowUpInput('');
    if (approvePlan) setAwaitingPlanApproval(false);

    try {
      const res = await fetch('/api/ai/deep-research/continue', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          previousInteractionId: snapshot.interactionId,
          input: text,
          approvePlan,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.interactionId) {
        throw new Error(json.error || 'Could not continue Deep Research interaction.');
      }
      // Dynamic Thread Continuation: update active interactionId to the newly returned child ID
      setSnapshot(json);
      if (json.status === 'in_progress') {
        beginPolling(json.interactionId);
      } else {
        setBusy(false);
      }
    } catch (err) {
      setBusy(false);
      setError(err instanceof Error ? err.message : 'Unable to continue Deep Research thread.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              INTERACTIONS API · DEEP-RESEARCH-PREVIEW-04-2026
            </span>
            <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white flex items-center gap-2">
              <BookOpen className="w-5 h-5 text-[#2563eb]" />
              Autonomous Deep Web Research Agent
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Autonomously plans, searches the live web, and synthesizes cited multi-step e-commerce, checkout UX, and
              market intelligence reports in the background.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {RESEARCH_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={busy}
                onClick={() => setPrompt(preset.prompt)}
                className="px-3 py-1.5 rounded-md text-xs font-medium border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-[#2563eb] disabled:opacity-50"
              >
                {preset.title}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-3">
          <label
            htmlFor="deep-research-prompt"
            className="block font-mono text-[11px] uppercase tracking-wider text-slate-500"
          >
            RESEARCH OBJECTIVE &amp; REPORT STRUCTURE
          </label>
          <textarea
            id="deep-research-prompt"
            rows={4}
            disabled={busy}
            value={prompt}
            onChange={(e) => setPrompt(e.target.value)}
            className="w-full rounded-md border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 p-3.5 text-sm text-[#1a1a1a] dark:text-slate-100 leading-relaxed focus:outline-none focus:border-[#2563eb] disabled:opacity-60"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                disabled={busy}
                checked={collaborativePlanning}
                onChange={(e) => setCollaborativePlanning(e.target.checked)}
                className="accent-[#2563eb]"
              />
              <span>Collaborative Planning (review and approve research plan before full execution)</span>
            </label>

            <button
              type="button"
              disabled={busy || !prompt.trim()}
              onClick={handleStartResearch}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
            >
              {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Sparkles className="w-3.5 h-3.5" />}
              {busy ? 'Deep Research Agent Running…' : 'Run Deep Research'}
            </button>
          </div>

          {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}
        </div>
      </div>

      {/* Live Progress, Thinking Summaries & Synthesized Report */}
      {snapshot && (
        <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb] dark:border-slate-800">
            <div className="flex items-center gap-2">
              {snapshot.status === 'in_progress' ? (
                <Loader2 className="w-4 h-4 text-[#2563eb] animate-spin" />
              ) : (
                <CheckCircle2 className="w-4 h-4 text-emerald-600" />
              )}
              <span className="font-mono text-xs uppercase font-semibold text-[#1a1a1a] dark:text-white">
                STATUS: {snapshot.status.replace(/_/g, ' ')}
              </span>
            </div>
            <span className="font-mono text-[11px] text-slate-500">
              ID: {snapshot.interactionId} · {snapshot.agent}
            </span>
          </div>

          {snapshot.thinkingSummaries.length > 0 && (
            <div className="rounded-md border border-[#e5e7eb] dark:border-slate-800 bg-[#f8f9fa] dark:bg-slate-950 p-4 space-y-2">
              <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 block">
                LIVE AGENT THINKING &amp; SEARCH STEPS ({snapshot.thinkingSummaries.length})
              </span>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-300 font-mono">
                {snapshot.thinkingSummaries.map((thought, idx) => (
                  <li key={idx} className="flex items-start gap-2">
                    <span className="text-[#2563eb]">→</span>
                    <span>{thought}</span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {snapshot.reportText ? (
            <div className="space-y-4">
              <div className="prose prose-sm dark:prose-invert max-w-none whitespace-pre-wrap text-sm text-[#1a1a1a] dark:text-slate-100 leading-relaxed bg-[#f8f9fa] dark:bg-slate-950 p-5 rounded-lg border border-[#e5e7eb] dark:border-slate-800">
                {snapshot.reportText}
              </div>

              {snapshot.citations.length > 0 && (
                <div className="space-y-2 pt-2">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500 block">
                    CITED WEB SOURCES ({snapshot.citations.length})
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {snapshot.citations.map((cit) => (
                      <a
                        key={cit.uri}
                        href={cit.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900 text-xs text-[#2563eb] dark:text-blue-400 hover:underline max-w-xs truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{cit.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            snapshot.status === 'in_progress' && (
              <p className="text-xs text-slate-500 font-mono">
                Autonomous Deep Research is gathering and cross-checking web sources… Polling every 5s.
              </p>
            )
          )}

          {/* Collaborative Plan Approval or Follow-up Continuation */}
          {snapshot.status === 'completed' && (
            <div className="pt-4 border-t border-[#e5e7eb] dark:border-slate-800 flex flex-wrap items-center gap-2.5">
              {awaitingPlanApproval && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleContinueOrApprove(true)}
                  className="px-4 py-2 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                >
                  Approve Plan &amp; Execute Full Research
                </button>
              )}
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleContinueOrApprove(false);
                }}
                className="flex-1 flex gap-2 min-w-[260px]"
              >
                <input
                  type="text"
                  disabled={busy}
                  value={followUpInput}
                  onChange={(e) => setFollowUpInput(e.target.value)}
                  placeholder={
                    awaitingPlanApproval
                      ? 'Or refine the research plan before execution…'
                      : 'Ask a follow-up question on this research report…'
                  }
                  className="flex-1 rounded-md border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 px-3 py-2 text-xs"
                />
                <button
                  type="submit"
                  disabled={busy || !followUpInput.trim()}
                  className="px-3.5 py-2 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold inline-flex items-center gap-1 disabled:opacity-50"
                >
                  <Send className="w-3.5 h-3.5" />
                  Continue
                </button>
              </form>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
