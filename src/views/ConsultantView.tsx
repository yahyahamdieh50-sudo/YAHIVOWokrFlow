import React, { useState } from 'react';
import { Send, Sparkles, CheckCircle2, AlertCircle, HelpCircle, Compass } from 'lucide-react';
import { computeStoreFinancials, evaluateAiQuota } from '../lib/analyticsMath';
import type {
  AdCampaign,
  Customer,
  Order,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface ConsultantViewProps {
  workspace: WorkspaceConfig;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  campaigns: AdCampaign[];
  onConsumeAiCredits: (credits: number) => void;
}

interface ConsultantAnswer {
  question: string;
  modelUsed: string;
  executiveAnswer: string;
  verifiedFindings: string[];
  estimates: string[];
  assumptions: string[];
  missingInformation: string[];
  prioritizedActions: { title: string; impact: 'high' | 'medium' | 'low'; effort: string; detail: string }[];
}

const SUGGESTED_QUESTIONS = [
  'What is my actual profit and which cost inputs are still missing?',
  'Which products are performing best and which should I promote next?',
  'Why are customers abandoning carts and how can I increase conversion rate?',
  'Which countries generate the best sales and where are shipments delayed?',
  'How can I improve my Shopify storefront and WhatsApp follow-ups?',
];

export const ConsultantView: React.FC<ConsultantViewProps> = ({
  workspace,
  products,
  orders,
  customers,
  campaigns,
  onConsumeAiCredits,
}) => {
  const [question, setQuestion] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [brief, setBrief] = useState<ConsultantAnswer | null>(null);

  const financials = computeStoreFinancials({
    orders,
    products,
    campaigns,
    newCustomerCount: Math.max(1, customers.filter((c) => c.ordersCount <= 2).length),
  });

  const askQuestion = async (promptText: string) => {
    const clean = promptText.trim();
    if (!clean || loading) return;

    const quota = evaluateAiQuota(workspace.aiMonthlyUsed, workspace.aiMonthlyLimit);
    if (!quota.allowed) {
      setError('Monthly AI credit cap reached. Increase limit or upgrade plan in Billing.');
      return;
    }

    setLoading(true);
    setError(null);
    setQuestion(clean);

    try {
      const res = await fetch('/api/ai/consultant', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: workspace.aiProvider,
          storeName: workspace.businessName,
          question: clean,
          isDemoData: workspace.isDemoData,
          metricsSnapshot: {
            financials,
            productPerformance: products.map((p) => ({
              title: p.title,
              sku: p.sku,
              price: p.price,
              cost: p.cost,
              inventory: p.inventory,
              unitsSold30d: p.unitsSold30d,
              revenue30d: p.revenue30d,
            })),
            ordersByCountry: orders.map((o) => ({
              orderNumber: o.orderNumber,
              country: o.country,
              total: o.total,
              fulfillmentStatus: o.fulfillmentStatus,
              channel: o.channel,
              refundAmount: o.refundAmount,
            })),
            campaigns: campaigns.map((c) => ({
              name: c.name,
              platform: c.platform,
              status: c.status,
              spentUsd: c.spentUsd,
              attributedRevenue: c.attributedRevenue,
              conversions: c.conversions,
            })),
          },
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setError(json.error || 'Consultant request failed.');
        return;
      }
      onConsumeAiCredits(Math.max(2, Math.ceil((json.usage?.estimatedTokens || 400) / 100)));
      setBrief({
        question: clean,
        modelUsed: json.usage?.modelUsed || 'gemini-4-hydrogen',
        executiveAnswer: json.data?.executiveAnswer || '',
        verifiedFindings: Array.isArray(json.data?.verifiedFindings) ? json.data.verifiedFindings : [],
        estimates: Array.isArray(json.data?.estimates) ? json.data.estimates : [],
        assumptions: Array.isArray(json.data?.assumptions) ? json.data.assumptions : [],
        missingInformation: Array.isArray(json.data?.missingInformation) ? json.data.missingInformation : [],
        prioritizedActions: Array.isArray(json.data?.prioritizedActions) ? json.data.prioritizedActions : [],
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Network error querying AI consultant.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
        <div className="space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Data-Grounded Advisory · Provider: {workspace.aiProvider.toUpperCase()} · {workspace.isDemoData ? 'Yahivo Demonstration Dataset' : workspace.storeDomain}
          </p>
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
            AI Business Consultant
          </h2>
          <p className="text-sm text-slate-600 dark:text-slate-300">
            Ask strategic questions in English or Arabic. Every recommendation explicitly separates verified store data, estimates, assumptions, and missing financial information.
          </p>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            askQuestion(question);
          }}
          className="flex flex-col sm:flex-row gap-3"
        >
          <input
            type="text"
            aria-label="Ask the AI Business Consultant"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Ask: What is my actual profit? Why am I losing orders? Which SKU should I promote?"
            className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-4 py-2.5 text-sm"
          />
          <button
            type="submit"
            disabled={loading || !question.trim()}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap shrink-0"
          >
            <Send className="w-4 h-4" />
            {loading ? 'Analyzing Store Data…' : 'Analyze'}
          </button>
        </form>

        <div className="flex flex-wrap gap-2">
          {SUGGESTED_QUESTIONS.map((q) => (
            <button
              key={q}
              type="button"
              disabled={loading}
              onClick={() => askQuestion(q)}
              className="text-left px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
            >
              {q}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-xs text-red-600 dark:text-red-400">{error}</p>
        )}
      </div>

      {brief && (
        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3">
            <div className="flex items-center justify-between gap-4 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5 font-medium text-blue-700 dark:text-blue-400">
                <Sparkles className="w-3.5 h-3.5" /> Executive Brief
              </span>
              <span className="font-mono">{brief.modelUsed}</span>
            </div>
            <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
              {brief.question}
            </h3>
            <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed whitespace-pre-wrap">
              {brief.executiveAnswer}
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <CheckCircle2 className="w-4 h-4" /> Verified Findings (From Store Ledger)
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {brief.verifiedFindings.map((item, idx) => (
                  <li key={idx}>· {item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <p className="text-xs font-semibold text-blue-700 dark:text-blue-400 flex items-center gap-1.5">
                <Compass className="w-4 h-4" /> Estimates &amp; Projections
              </p>
              <ul className="space-y-1.5 text-xs text-slate-700 dark:text-slate-300">
                {brief.estimates.map((item, idx) => (
                  <li key={idx}>· {item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
              <p className="text-xs font-semibold text-slate-700 dark:text-slate-300 flex items-center gap-1.5">
                <HelpCircle className="w-4 h-4" /> Explicit Assumptions
              </p>
              <ul className="space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
                {brief.assumptions.map((item, idx) => (
                  <li key={idx}>· {item}</li>
                ))}
              </ul>
            </div>

            <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50/60 dark:bg-amber-950/20 p-5 space-y-2.5">
              <p className="text-xs font-semibold text-amber-800 dark:text-amber-300 flex items-center gap-1.5">
                <AlertCircle className="w-4 h-4" /> Missing Information (Do Not Treat as Confirmed)
              </p>
              <ul className="space-y-1.5 text-xs text-amber-900 dark:text-amber-200">
                {brief.missingInformation.map((item, idx) => (
                  <li key={idx}>· {item}</li>
                ))}
              </ul>
            </div>
          </div>

          {brief.prioritizedActions.length > 0 && (
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
              <h4 className="font-display text-base font-semibold text-slate-950 dark:text-white">
                Prioritized Action Plan
              </h4>
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {brief.prioritizedActions.map((act, idx) => (
                  <div key={idx} className="py-3 flex flex-col sm:flex-row sm:items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <p className="text-sm font-semibold text-slate-950 dark:text-white">{act.title}</p>
                      <p className="text-xs text-slate-600 dark:text-slate-400">{act.detail}</p>
                    </div>
                    <p className="text-xs font-mono text-slate-500 shrink-0 capitalize">
                      Impact: {act.impact} · Effort: {act.effort}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
