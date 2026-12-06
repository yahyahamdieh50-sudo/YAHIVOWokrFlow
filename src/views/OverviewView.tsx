import React from 'react';
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ArrowRight, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { computeStoreFinancials, evaluateAiQuota } from '../lib/analyticsMath';
import { REVENUE_SERIES_30D } from '../lib/demoData';
import type {
  AdCampaign,
  Conversation,
  Customer,
  Order,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface OverviewViewProps {
  workspace: WorkspaceConfig;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  conversations: Conversation[];
  campaigns: AdCampaign[];
  onNavigateTab: (tab: string) => void;
}

export const OverviewView: React.FC<OverviewViewProps> = ({
  workspace,
  products,
  orders,
  customers,
  conversations,
  campaigns,
  onNavigateTab,
}) => {
  const financials = computeStoreFinancials({
    orders,
    products,
    campaigns,
    newCustomerCount: Math.max(1, customers.filter((c) => c.ordersCount <= 2).length),
  });
  const quota = evaluateAiQuota(workspace.aiMonthlyUsed, workspace.aiMonthlyLimit);
  const pendingCampaigns = campaigns.filter((c) =>
    ['draft', 'ai_generated', 'preview', 'human_review'].includes(c.status)
  );
  const lowStockProducts = products.filter((p) => p.inventory <= 5);
  const unreadInbox = conversations.reduce((sum, c) => sum + c.unreadCount, 0);

  return (
    <div className="space-y-8">
      {/* Executive KPI Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Net Sales (Tracked Orders)</p>
          <p className="font-display text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
            ${financials.netSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            {financials.totalOrders} active orders · AOV ${financials.averageOrderValue.toFixed(2)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            {financials.isProfitEstimateOnly ? 'Estimated Net Profit (Partial COGS)' : 'Verified Net Profit'}
          </p>
          <p className="font-display text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
            ${financials.estimatedNetProfit.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-amber-700 dark:text-amber-400">
            {financials.isProfitEstimateOnly
              ? `${financials.missingCostSkus.length} SKU missing COGS`
              : 'All SKU costs verified'}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">AI-Assisted Sales &amp; ROAS</p>
          <p className="font-display text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
            ${financials.aiGeneratedSales.toLocaleString(undefined, { minimumFractionDigits: 2 })}
          </p>
          <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            Blended ROAS {financials.roas.toFixed(2)}x · Ad Spend ${financials.adSpend.toFixed(0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">Monthly AI Credit Safeguard</p>
          <p dir="ltr" className="font-display text-2xl font-bold tabular-nums text-slate-950 dark:text-white inline-block">
            {workspace.aiMonthlyUsed.toLocaleString()} / {workspace.aiMonthlyLimit.toLocaleString()}
          </p>
          <div className="w-full h-1.5 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden mt-2">
            <div
              className={`h-full rounded-full ${
                quota.warningLevel === 'exceeded'
                  ? 'bg-red-600'
                  : quota.warningLevel === 'warning'
                    ? 'bg-amber-500'
                    : 'bg-blue-700'
              }`}
              style={{ width: `${quota.percentUsed}%` }}
            />
          </div>
        </div>
      </div>

      {/* Main Chart + Action Queues */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
                30-Day Revenue, AI-Assisted Sales &amp; Ad Spend
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {workspace.isDemoData
                  ? 'Demonstration dataset for www.yahivo.com · Connect Shopify Admin API for live ledger sync'
                  : `Live data synced from ${workspace.storeDomain}`}
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('analytics')}
              className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline inline-flex items-center gap-1"
            >
              Full Financial Report <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={REVENUE_SERIES_30D} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="date" tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 12, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Area type="monotone" dataKey="revenue" name="Total Revenue ($)" stroke="#1d4ed8" fill="#1d4ed8" fillOpacity={0.12} strokeWidth={2} />
                <Area type="monotone" dataKey="aiSales" name="AI-Assisted Sales ($)" stroke="#0d9488" fill="#0d9488" fillOpacity={0.1} strokeWidth={2} />
                <Area type="monotone" dataKey="adSpend" name="Ad Spend ($)" stroke="#d97706" fill="#d97706" fillOpacity={0.08} strokeWidth={1.5} />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        {/* Operational Attention Queue */}
        <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
            Requires Human Attention
          </h2>

          <div className="space-y-4 divide-y divide-slate-200 dark:divide-slate-800">
            <div className="pt-1 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900 dark:text-slate-100">Pending Ad Approvals</span>
                <span className="font-mono text-xs tabular-nums text-blue-700 dark:text-blue-400 font-semibold">
                  {pendingCampaigns.length} waiting
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                No ad campaign spends money until explicitly reviewed and approved.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('campaigns')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Review Campaign Queue →
              </button>
            </div>

            <div className="pt-4 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900 dark:text-slate-100">Unread Customer Messages</span>
                <span className="font-mono text-xs tabular-nums text-amber-700 dark:text-amber-400 font-semibold">
                  {unreadInbox} unread
                </span>
              </div>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Includes escalated customs delay on #YHV-4820 and Arabic VIP inquiry on WhatsApp.
              </p>
              <button
                type="button"
                onClick={() => onNavigateTab('inbox')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Open Unified Inbox →
              </button>
            </div>

            <div className="pt-4 space-y-1.5">
              <div className="flex items-center justify-between text-sm">
                <span className="font-medium text-slate-900 dark:text-slate-100">Low &amp; Out-of-Stock SKUs</span>
                <span className="font-mono text-xs tabular-nums text-red-600 dark:text-red-400 font-semibold">
                  {lowStockProducts.length} SKUs
                </span>
              </div>
              <ul className="space-y-1 text-xs text-slate-600 dark:text-slate-400">
                {lowStockProducts.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-2">
                    <span className="truncate">{p.title}</span>
                    <span className="font-mono tabular-nums shrink-0">
                      {p.inventory === 0 ? 'Out of stock' : `${p.inventory} left`}
                    </span>
                  </li>
                ))}
              </ul>
              <button
                type="button"
                onClick={() => onNavigateTab('products')}
                className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
              >
                Manage Inventory →
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Governance & Quick Operations Bar */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-start gap-4">
          <CheckCircle2 className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Catalog Grounding Active ({workspace.aiMode.toUpperCase()} Mode)
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              AI replies cite exact prices and stock from {products.length} synced SKUs. Order tracking requires verified order identity, and refunds trigger human takeover automatically.
            </p>
          </div>
        </div>
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex items-start gap-4">
          <AlertTriangle className="w-5 h-5 text-amber-600 dark:text-amber-400 shrink-0 mt-0.5" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-950 dark:text-white">
              Transparent Cost Accounting
            </h3>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              {financials.missingCostSkus.length > 0
                ? `SKU ${financials.missingCostSkus.join(', ')} does not have a verified unit cost yet. Net profit is explicitly marked as an estimate until COGS is recorded.`
                : 'All active SKUs have recorded COGS, shipping, and fee data.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
