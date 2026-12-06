import React from 'react';
import { ShieldCheck, Sliders } from 'lucide-react';
import type {
  AuditEntry,
  IntegrationDescriptorClient,
  PlanConfig,
  TenantOverview,
} from '../types/saas';

interface SuperAdminViewProps {
  tenants: TenantOverview[];
  plans: PlanConfig[];
  featureFlags: Record<string, boolean>;
  integrations: IntegrationDescriptorClient[];
  auditLogs: AuditEntry[];
  onUpdatePlan: (id: PlanConfig['id'], patch: Partial<PlanConfig>) => void;
  onToggleFeatureFlag: (key: string) => void;
  onToggleTenantStatus: (tenantId: string) => void;
}

const FEATURE_LABELS: Record<string, string> = {
  ai_advertising_studio: 'AI Advertising Studio',
  marketing_automation: 'Visual Marketing Automation Engine',
  ai_business_consultant: 'AI Business Consultant',
  snapchat_ads_module: 'Snapchat Marketing API Module',
  whatsapp_cloud_module: 'WhatsApp Business Cloud API',
  website_chat_widget: 'Embeddable Website AI Chat Widget',
};

export const SuperAdminView: React.FC<SuperAdminViewProps> = ({
  tenants,
  plans,
  featureFlags,
  integrations,
  auditLogs,
  onUpdatePlan,
  onToggleFeatureFlag,
  onToggleTenantStatus,
}) => {
  const mrr = tenants
    .filter((t) => t.status === 'active' || t.status === 'trialing')
    .reduce((sum, t) => sum + t.mrrUsd, 0);
  const arr = mrr * 12;
  const totalAiCost = tenants.reduce((sum, t) => sum + t.aiCostUsd, 0);
  const totalAiCredits = tenants.reduce((sum, t) => sum + t.aiCreditsUsed, 0);
  const activeCount = tenants.filter((t) => t.status === 'active').length;
  const trialCount = tenants.filter((t) => t.status === 'trialing').length;
  const canceledCount = tenants.filter((t) => t.status === 'canceled').length;
  const integrationErrors = integrations.filter((i) => i.status === 'not_configured' || i.status === 'error');

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <p className="text-xs text-blue-700 dark:text-blue-400 font-medium flex items-center gap-1.5">
            <ShieldCheck className="w-4 h-4" /> Private SaaS Owner Console
          </p>
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-0.5">
            Super Administrator Operations
          </h2>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Changes to pricing and feature flags propagate immediately without redeploying code.
        </p>
      </div>

      {/* SaaS Financial KPIs */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Monthly Recurring Revenue', `$${mrr.toFixed(2)}`, `ARR: $${arr.toFixed(2)}`],
          ['Subscriptions & Trials', `${activeCount} Active · ${trialCount} Trial`, `${canceledCount} Canceled · ${tenants.length} Total Tenants`],
          ['AI Operating Costs', `$${totalAiCost.toFixed(2)}`, `${totalAiCredits.toLocaleString()} credits consumed`],
          ['Estimated Platform Margin', `$${Math.max(0, mrr - totalAiCost).toFixed(2)}`, `${integrationErrors.length} unconfigured server integrations`],
        ].map(([label, val, sub]) => (
          <div key={label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1">
            <p className="text-xs text-slate-500">{label}</p>
            <p className="font-display text-xl font-bold tabular-nums text-slate-950 dark:text-white">{val}</p>
            <p className="text-xs text-slate-500 tabular-nums">{sub}</p>
          </div>
        ))}
      </div>

      {/* Live Subscription Pricing & Usage Limits Editor */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <div className="flex items-center gap-2">
          <Sliders className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
            Editable Subscription Pricing &amp; AI Credit Caps
          </h3>
        </div>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          {plans.map((p) => (
            <div key={p.id} className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 space-y-3 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-display text-sm font-bold text-slate-950 dark:text-white">{p.name}</span>
                <label className="flex items-center gap-1.5">
                  <input
                    type="checkbox"
                    checked={p.enabled}
                    onChange={(e) => onUpdatePlan(p.id, { enabled: e.target.checked })}
                  />
                  <span>Enabled</span>
                </label>
              </div>
              <div className="space-y-1">
                <label htmlFor={`plan-price-${p.id}`} className="block text-slate-500">Monthly Price ($ USD)</label>
                <input
                  id={`plan-price-${p.id}`}
                  type="number"
                  step="0.01"
                  min={0}
                  value={p.monthlyPriceUsd}
                  onChange={(e) => {
                    const monthly = Number(e.target.value);
                    onUpdatePlan(p.id, { monthlyPriceUsd: monthly, annualPriceUsd: Number((monthly * 10).toFixed(2)) });
                  }}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor={`plan-ai-${p.id}`} className="block text-slate-500">Monthly AI Credit Limit</label>
                <input
                  id={`plan-ai-${p.id}`}
                  type="number"
                  step={500}
                  min={100}
                  value={p.aiMonthlyCredits}
                  onChange={(e) => onUpdatePlan(p.id, { aiMonthlyCredits: Number(e.target.value) })}
                  className="w-full rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 font-mono tabular-nums"
                />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Runtime Feature Flags */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
          Dynamic Feature Access Controls (No Source Code Edits Required)
        </h3>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
          {Object.entries(featureFlags).map(([key, enabled]) => (
            <label
              key={key}
              className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 dark:border-slate-800 p-3.5 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800/40"
            >
              <span className="font-medium text-slate-900 dark:text-slate-100">
                {FEATURE_LABELS[key] || key}
              </span>
              <input
                type="checkbox"
                checked={enabled}
                onChange={() => onToggleFeatureFlag(key)}
              />
            </label>
          ))}
        </div>
      </div>

      {/* Tenant Workspaces & Account Suspension/Reactivation */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <div className="p-5 border-b border-slate-200 dark:border-slate-800">
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
            Registered Business Workspaces &amp; Account Controls
          </h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-3 px-4 font-medium">Business &amp; Store</th>
              <th className="py-3 px-4 font-medium">Plan</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">MRR</th>
              <th className="py-3 px-4 font-medium text-right">AI Usage / Cost</th>
              <th className="py-3 px-4 font-medium text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {tenants.map((tenant) => (
              <tr key={tenant.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-slate-950 dark:text-white">{tenant.businessName}</p>
                  <p className="text-slate-500">{tenant.storeDomain} · {tenant.ownerEmail}</p>
                </td>
                <td className="py-3 px-4 capitalize">{tenant.planTier}</td>
                <td className="py-3 px-4 capitalize">
                  <span
                    className={
                      tenant.status === 'suspended'
                        ? 'text-red-600 dark:text-red-400 font-semibold'
                        : tenant.status === 'active'
                          ? 'text-emerald-700 dark:text-emerald-400 font-medium'
                          : 'text-slate-600 dark:text-slate-300'
                    }
                  >
                    {tenant.status}
                  </span>
                </td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">${tenant.mrrUsd.toFixed(2)}</td>
                <td className="py-3 px-4 text-right font-mono tabular-nums">
                  {tenant.aiCreditsUsed.toLocaleString()} · ${tenant.aiCostUsd.toFixed(2)}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => onToggleTenantStatus(tenant.id)}
                    className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
                  >
                    {tenant.status === 'suspended' ? 'Reactivate Account' : 'Suspend Account'}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* System Health & Recent Platform Audit */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 text-xs">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
            Unconfigured Integrations &amp; Notices ({integrationErrors.length})
          </h3>
          <ul className="space-y-1.5 text-slate-600 dark:text-slate-400">
            {integrationErrors.slice(0, 6).map((i) => (
              <li key={i.id}>
                <strong className="text-slate-900 dark:text-slate-200">{i.name}:</strong> {i.errorNotification}
              </li>
            ))}
          </ul>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3">
          <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white">
            Latest Audit Events ({auditLogs.length})
          </h3>
          <ul className="space-y-1.5 text-slate-600 dark:text-slate-400">
            {auditLogs.slice(0, 5).map((log) => (
              <li key={log.id}>
                <span className="font-mono text-blue-700 dark:text-blue-400">{log.action}</span> · {log.actor} — {log.details}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </div>
  );
};
