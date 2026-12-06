import React, { useState } from 'react';
import { CheckCircle2, Scale, ShieldAlert, Sparkles, Upload, X } from 'lucide-react';
import { classifyDecisionConfidence, normalizeRubricScore } from '../lib/vectorMath';

interface DecisionScorerPanelProps {
  workspaceId: string;
}

type QuestionSpec =
  | { id: string; label: string; type: 'noul'; criteria: string }
  | { id: string; label: string; type: 'choice'; criteria: Record<string, string> }
  | { id: string; label: string; type: 'score'; criteria: string[] };

interface ScenarioPreset {
  id: string;
  title: string;
  badge: string;
  defaultText: string;
  questions: QuestionSpec[];
}

interface DecisionAnswer {
  id: string;
  type: 'noul' | 'choice' | 'score';
  noul?: number;
  choice?: string;
  score?: number;
  legend?: Record<string, string>;
  probabilities?: Record<string, number>;
  confidence?: number;
}

const SCENARIOS: ScenarioPreset[] = [
  {
    id: 'return_triage',
    title: 'Return & Defect Triage',
    badge: 'OPS GOVERNANCE',
    defaultText:
      'Order #YH-4821 — Sovereign Pebble-Grain Weekender ($340). Customer reports via WhatsApp 4 days after DHL delivery in Riyadh that the brass zipper pull detached on first use and requests either an express replacement before Friday travel or a full refund to card. VIP customer with 4 prior orders ($1,420 LTV), zero previous returns.',
    questions: [
      {
        id: 'requires_human_approval',
        label: 'Requires Manager Financial Sign-off',
        type: 'noul',
        criteria: 'This case involves a refund, high-value replacement over $200, or dispute that requires human manager approval before execution.',
      },
      {
        id: 'resolution_route',
        label: 'Recommended Resolution Track',
        type: 'choice',
        criteria: {
          express_replacement: 'Ship immediate free replacement and prepaid return label for a verified defect on a high-value customer order.',
          partial_refund_keep: 'Offer partial store credit while customer keeps the slightly imperfect item.',
          carrier_damage_claim: 'Open a shipping carrier damage investigation before issuing any refund.',
          policy_decline: 'Politely decline return because request falls outside return window or shows misuse.',
        },
      },
      {
        id: 'churn_severity',
        label: 'Customer Churn Risk Rubric',
        type: 'score',
        criteria: [
          'Negligible risk — routine informational question with no dissatisfaction.',
          'Low risk — minor inconvenience easily resolved via standard policy.',
          'Elevated risk — defective item or delivery failure affecting repeat buyer trust.',
          'Critical risk — high-LTV VIP facing urgent travel deadline with product failure.',
        ],
      },
    ],
  },
  {
    id: 'ad_compliance',
    title: 'Ad Policy & Spend Gate',
    badge: 'AD STUDIO',
    defaultText:
      'Draft Snapchat & Instagram Reels campaign for Amber Oud Extrait de Parfum ($165). Headline: "The #1 Guaranteed Longest-Lasting Oud in the Gulf — Clinically Proven 72-Hour Scent." Proposed daily budget: $450/day across UAE and KSA. Current stock: only 4 bottles remaining in warehouse.',
    questions: [
      {
        id: 'policy_or_stock_risk',
        label: 'High Compliance or Inventory Risk',
        type: 'noul',
        criteria: 'The campaign makes unsubstantiated superlative/clinical claims or spends significant ad budget on critically low inventory.',
      },
      {
        id: 'approval_decision',
        label: 'Governance Gate Action',
        type: 'choice',
        criteria: {
          approve_launch: 'Ready to schedule immediately with proposed copy and daily budget.',
          revise_copy_and_cap_budget: 'Remove unverified clinical claims and cap spend until inventory is restocked.',
          pause_for_restock: 'Hold campaign completely because stock (4 units) will sell out before ad learning finishes.',
          reject_policy: 'Reject outright due to severe platform policy violation.',
        },
      },
      {
        id: 'launch_readiness',
        label: 'Campaign Readiness Rubric',
        type: 'score',
        criteria: [
          'Not ready — major policy claim violation and critical stockout exposure.',
          'Needs revision — copy claims or budget caps must be corrected before review.',
          'Nearly ready — minor polish needed, inventory and claims are sound.',
          'Launch ready — compliant copy, verified stock depth, and bounded budget.',
        ],
      },
    ],
  },
  {
    id: 'vip_escalation',
    title: 'Support Queue Routing',
    badge: 'UNIFIED INBOX',
    defaultText:
      'Instagram DM from @noura.atelier: "Hi! We are curating corporate Eid gift sets for 35 executives in Dubai and want custom monogramming on the Meridian Steel Watch 40mm paired with Amber Oud 100ml. Can you send a wholesale invoice and confirm delivery by next Thursday?"',
    questions: [
      {
        id: 'high_value_b2b_lead',
        label: 'High-Value B2B / Wholesale Opportunity',
        type: 'noul',
        criteria: 'The inquiry represents a bulk, corporate, or high-value order exceeding $2,000 that warrants prioritized sales handling.',
      },
      {
        id: 'assigned_desk',
        label: 'Target Queue Assignment',
        type: 'choice',
        criteria: {
          tier1_ai_auto: 'Routine catalog question that AI Customer Service can answer automatically.',
          vip_sales_concierge: 'High-value corporate or bespoke order requiring dedicated human sales concierge.',
          fulfillment_ops: 'Order tracking, carrier delay, or warehouse packing inquiry.',
          finance_billing: 'Payment failure, tax invoice correction, or refund reconciliation.',
        },
      },
      {
        id: 'response_priority',
        label: 'SLA Urgency Rubric',
        type: 'score',
        criteria: [
          'Standard — general browsing inquiry, 24h SLA acceptable.',
          'Moderate — active shopper comparing options, respond within 4h.',
          'High — time-sensitive order or pre-purchase blocker, respond within 1h.',
          'Urgent VIP — bulk corporate revenue opportunity with hard delivery deadline, immediate handoff.',
        ],
      },
    ],
  },
];

export const DecisionScorerPanel: React.FC<DecisionScorerPanelProps> = ({ workspaceId }) => {
  const [scenarioId, setScenarioId] = useState<string>(SCENARIOS[0].id);
  const scenario = SCENARIOS.find((s) => s.id === scenarioId) || SCENARIOS[0];
  const [caseText, setCaseText] = useState<string>(SCENARIOS[0].defaultText);
  const [evidenceImg, setEvidenceImg] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<{
    modelUsed: string;
    answers: DecisionAnswer[];
    evaluatedAt: string;
  } | null>(null);

  const handleSelectScenario = (next: ScenarioPreset) => {
    setScenarioId(next.id);
    setCaseText(next.defaultText);
    setResult(null);
    setError(null);
  };

  const handleUploadImage = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Only PNG, JPEG, or WebP evidence images are supported.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setEvidenceImg({ base64: reader.result, mimeType: file.type, name: file.name });
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const handleEvaluate = async () => {
    if (!caseText.trim() || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch('/api/ai/decisions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          scenarioTitle: scenario.title,
          text: caseText,
          imageBase64: evidenceImg?.base64,
          imageMimeType: evidenceImg?.mimeType,
          questions: scenario.questions.map(({ id, type, criteria }) => ({ id, type, criteria })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !Array.isArray(json.answers)) {
        throw new Error(json.error || 'Decision evaluation failed.');
      }
      setResult({
        modelUsed: json.modelUsed,
        answers: json.answers,
        evaluatedAt: json.evaluatedAt,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to evaluate decision via gemini-decision-1.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Scenario Presets */}
      <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              DECISIONS API · GEMINI-DECISION-1
            </span>
            <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white flex items-center gap-2">
              <Scale className="w-5 h-5 text-[#2563eb]" />
              Sort, Score &amp; Decide Engine
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Calibrated probability gates (<span className="font-mono text-xs">noul</span>), single-select routing (
              <span className="font-mono text-xs">choice</span>), and ordered rubric scoring (
              <span className="font-mono text-xs">score</span>) evaluated in one server-side pass.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {SCENARIOS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                onClick={() => handleSelectScenario(preset)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium border transition-colors ${
                  scenarioId === preset.id
                    ? 'bg-[#1a1a1a] dark:bg-[#2563eb] text-white border-[#1a1a1a] dark:border-[#2563eb]'
                    : 'bg-white dark:bg-slate-950 text-slate-700 dark:text-slate-300 border-[#e5e7eb] dark:border-slate-700 hover:border-[#2563eb]'
                }`}
              >
                {preset.title}
              </button>
            ))}
          </div>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Case Input */}
          <div className="lg:col-span-7 space-y-3">
            <label htmlFor="decision-case-input" className="block font-mono text-[11px] uppercase tracking-wider text-slate-500">
              CASE EVIDENCE ({scenario.badge})
            </label>
            <textarea
              id="decision-case-input"
              rows={5}
              value={caseText}
              onChange={(e) => setCaseText(e.target.value)}
              className="w-full rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 p-3.5 text-sm text-[#1a1a1a] dark:text-slate-100 leading-relaxed focus:outline-none focus:border-[#2563eb]"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#e5e7eb] dark:border-slate-700 text-xs font-medium cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800">
                  <Upload className="w-3.5 h-3.5" />
                  {evidenceImg ? 'Change Evidence Image' : 'Attach Optional Photo'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleUploadImage(e.target.files?.[0])}
                  />
                </label>
                {evidenceImg && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/50 text-xs text-[#2563eb] dark:text-blue-300">
                    <span className="truncate max-w-[150px]">{evidenceImg.name}</span>
                    <button type="button" onClick={() => setEvidenceImg(null)} aria-label="Remove evidence photo">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </div>

              <button
                type="button"
                disabled={busy || !caseText.trim()}
                onClick={handleEvaluate}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity"
              >
                <Sparkles className="w-3.5 h-3.5" />
                {busy ? 'Evaluating with gemini-decision-1…' : 'Run Calibrated Evaluation'}
              </button>
            </div>

            {error && (
              <div className="rounded-md border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-700 dark:text-rose-300 flex items-start gap-2">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{error}</span>
              </div>
            )}
          </div>

          {/* Configured Rubric Criteria Preview */}
          <div className="lg:col-span-5 rounded-lg border border-[#e5e7eb] dark:border-slate-800 bg-[#f8f9fa] dark:bg-slate-950 p-4 space-y-3">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
              ACTIVE EVALUATION SCHEMA ({scenario.questions.length} GATES)
            </span>
            <div className="space-y-2.5">
              {scenario.questions.map((q) => (
                <div
                  key={q.id}
                  className="rounded-md border border-[#e5e7eb] dark:border-slate-800 bg-white dark:bg-slate-900 p-3 space-y-1"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1a1a1a] dark:text-white">{q.label}</span>
                    <span className="font-mono text-[10px] uppercase text-[#2563eb]">{q.type}</span>
                  </div>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">
                    {q.type === 'noul'
                      ? q.criteria
                      : q.type === 'choice'
                        ? `Routes: ${Object.keys(q.criteria).join(' · ')}`
                        : `${q.criteria.length}-tier ordered rubric (1 = lowest → ${q.criteria.length} = highest)`}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Calibrated Output Panels */}
      {result && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {result.answers.map((ans) => {
            const spec = scenario.questions.find((q) => q.id === ans.id);
            const confTier = classifyDecisionConfidence(ans.confidence ?? 0);

            if (ans.type === 'noul' || typeof ans.noul === 'number') {
              const prob = Math.round((ans.noul ?? 0) * 100);
              return (
                <div
                  key={ans.id}
                  className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                      BINARY GATE · NOUL
                    </span>
                    <span className="font-mono text-[11px] uppercase text-slate-500">
                      conf: {Math.round((ans.confidence ?? 0) * 100)}% ({confTier})
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-[#1a1a1a] dark:text-white">
                    {spec?.label || ans.id}
                  </h3>
                  <div className="flex items-baseline justify-between">
                    <span className="text-3xl font-display font-semibold tabular-nums text-[#2563eb]">
                      {prob}%
                    </span>
                    <span className="text-xs font-medium text-slate-600 dark:text-slate-300">
                      {prob >= 50 ? 'Gate Triggered (YES)' : 'Below Threshold (NO)'}
                    </span>
                  </div>
                  <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#2563eb] transition-all"
                      style={{ width: `${Math.min(100, Math.max(2, prob))}%` }}
                    />
                  </div>
                </div>
              );
            }

            if (ans.type === 'choice' || typeof ans.choice === 'string') {
              const probs = Object.entries(ans.probabilities || {}).sort((a, b) => b[1] - a[1]);
              return (
                <div
                  key={ans.id}
                  className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-5 space-y-4"
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                      ROUTING · CHOICE
                    </span>
                    <span className="font-mono text-[11px] uppercase text-slate-500">
                      conf: {Math.round((ans.confidence ?? 0) * 100)}%
                    </span>
                  </div>
                  <h3 className="font-display text-sm font-semibold text-[#1a1a1a] dark:text-white">
                    {spec?.label || ans.id}
                  </h3>
                  <div className="flex items-center gap-2 text-sm font-semibold text-[#2563eb]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span className="font-mono">{ans.choice}</span>
                  </div>
                  <div className="space-y-2 pt-1">
                    {probs.map(([key, val]) => {
                      const pct = Math.round(val * 100);
                      return (
                        <div key={key} className="space-y-1">
                          <div className="flex justify-between text-[11px]">
                            <span className="font-mono text-slate-700 dark:text-slate-300 truncate">{key}</span>
                            <span className="font-mono tabular-nums text-slate-500">{pct}%</span>
                          </div>
                          <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                            <div
                              className={`h-full ${key === ans.choice ? 'bg-[#2563eb]' : 'bg-slate-300 dark:bg-slate-600'}`}
                              style={{ width: `${Math.max(2, pct)}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            }

            // Score rubric
            const levels = spec?.type === 'score' ? spec.criteria : [];
            const maxLevel = Math.max(levels.length, 4);
            const numericScore = Number(ans.score ?? 1);
            const pct = normalizeRubricScore(numericScore, maxLevel);
            const nearestIdx = Math.min(maxLevel - 1, Math.max(0, Math.round(numericScore) - 1));
            return (
              <div
                key={ans.id}
                className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-5 space-y-4"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500">
                    RUBRIC · SCORE
                  </span>
                  <span className="font-mono text-[11px] uppercase text-slate-500">
                    conf: {Math.round((ans.confidence ?? 0) * 100)}%
                  </span>
                </div>
                <h3 className="font-display text-sm font-semibold text-[#1a1a1a] dark:text-white">
                  {spec?.label || ans.id}
                </h3>
                <div className="flex items-baseline justify-between">
                  <span className="text-3xl font-display font-semibold tabular-nums text-[#2563eb]">
                    {numericScore.toFixed(2)}
                    <span className="text-sm font-normal text-slate-400"> / {maxLevel}</span>
                  </span>
                  <span className="font-mono text-xs text-slate-500">{pct}% scale</span>
                </div>
                <div className="w-full h-2 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                  <div className="h-full bg-[#2563eb]" style={{ width: `${Math.max(4, pct)}%` }} />
                </div>
                {levels[nearestIdx] && (
                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed border-t border-[#e5e7eb] dark:border-slate-800 pt-2.5">
                    <strong className="font-mono text-[11px] text-[#1a1a1a] dark:text-white">
                      Level {nearestIdx + 1}:{' '}
                    </strong>
                    {levels[nearestIdx]}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
