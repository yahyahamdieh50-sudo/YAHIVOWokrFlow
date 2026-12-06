import React, { useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { AlertTriangle, Check, Download, FileSpreadsheet, FileText } from 'lucide-react';
import { PlatformLogo, inferPlatformLogoId } from '../components/BrandLogos';
import { computeStoreFinancials } from '../lib/analyticsMath';
import { CHANNEL_PERFORMANCE } from '../lib/demoData';
import { downloadAnalyticsCsv, downloadAnalyticsPdf } from '../lib/reportExport';
import type {
  AdCampaign,
  Customer,
  Order,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface AnalyticsViewProps {
  workspace: WorkspaceConfig;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  campaigns: AdCampaign[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  workspace,
  products,
  orders,
  customers,
  campaigns,
}) => {
  const [dateRange, setDateRange] = useState<'7d' | '30d' | '90d'>('30d');
  const [exportNotice, setExportNotice] = useState<'csv' | 'pdf' | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);
  const rangeMultiplier = dateRange === '7d' ? 0.3 : dateRange === '90d' ? 2.7 : 1;

  const financials = computeStoreFinancials({
    orders,
    products,
    campaigns,
    newCustomerCount: Math.max(1, customers.filter((c) => c.ordersCount <= 2).length),
  });

  const returningRate =
    customers.length > 0
      ? Math.round((customers.filter((c) => c.ordersCount > 1).length / customers.length) * 100)
      : 0;

  const topProducts = [...products].sort((a, b) => b.revenue30d - a.revenue30d);

  const scaledChannels = CHANNEL_PERFORMANCE.map((ch) => ({
    ...ch,
    spend: Number((ch.spend * rangeMultiplier).toFixed(2)),
    revenue: Number((ch.revenue * rangeMultiplier).toFixed(2)),
    orders: Math.round(ch.orders * rangeMultiplier),
  }));

  const buildExportPayload = () => ({
    workspace,
    dateRange,
    rangeMultiplier,
    financials,
    returningRate,
    channels: CHANNEL_PERFORMANCE,
    products: topProducts,
  });

  const handleDownloadCsv = () => {
    setExportError(null);
    try {
      downloadAnalyticsCsv(buildExportPayload());
      setExportNotice('csv');
      setTimeout(() => setExportNotice((prev) => (prev === 'csv' ? null : prev)), 2500);
    } catch {
      setExportError('Failed to generate CSV performance report.');
    }
  };

  const handleDownloadPdf = () => {
    setExportError(null);
    try {
      downloadAnalyticsPdf(buildExportPayload());
      setExportNotice('pdf');
      setTimeout(() => setExportNotice((prev) => (prev === 'pdf' ? null : prev)), 2500);
    } catch {
      setExportError('Failed to generate PDF performance report.');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Controls */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
            Executive Profitability &amp; Performance Ledger
          </h2>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Reconciles revenue, product COGS, shipping, payment gateway fees, refunds, and ad spend.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
            {(['7d', '30d', '90d'] as const).map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setDateRange(r)}
                className={`px-3 py-1 rounded text-xs font-medium ${
                  dateRange === r
                    ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                    : 'text-slate-500'
                }`}
              >
                {r.toUpperCase()}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={handleDownloadCsv}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            {exportNotice === 'csv' ? (
              <Check className="w-3.5 h-3.5 text-emerald-600" />
            ) : (
              <FileSpreadsheet className="w-3.5 h-3.5 text-emerald-600" />
            )}
            {exportNotice === 'csv' ? 'CSV Downloaded' : 'Export CSV'}
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 transition-colors"
          >
            {exportNotice === 'pdf' ? (
              <Check className="w-3.5 h-3.5" />
            ) : (
              <FileText className="w-3.5 h-3.5" />
            )}
            {exportNotice === 'pdf' ? 'PDF Downloaded' : 'Export PDF'}
            {exportNotice !== 'pdf' && <Download className="w-3 h-3 opacity-80" />}
          </button>
        </div>
      </div>

      {exportError && (
        <div className="rounded-xl border border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 p-3.5 text-xs text-rose-900 dark:text-rose-200">
          {exportError}
        </div>
      )}

      {/* Explicit Financial Completeness Notice */}
      {financials.isProfitEstimateOnly && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 flex items-start gap-3 text-xs text-amber-900 dark:text-amber-200">
          <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold">Net Profit Shown as Estimate — Missing Cost Inputs Detected</p>
            <p className="mt-0.5">
              SKU(s) <span className="font-mono">{financials.missingCostSkus.join(', ')}</span> do not have recorded unit COGS. YAHIVO never reports incomplete expenses as confirmed profit. Update SKU unit costs under Shopify Store &gt; Products.
            </p>
          </div>
        </div>
      )}

      {/* 8-Metric Grid */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[
          ['Total Revenue', `$${(financials.grossRevenue * rangeMultiplier).toFixed(2)}`, `${financials.totalOrders} orders`],
          ['Net Sales (After Refunds)', `$${(financials.netSales * rangeMultiplier).toFixed(2)}`, `Refunds: $${(financials.refunds * rangeMultiplier).toFixed(2)}`],
          ['Gross Profit', `$${(financials.grossProfit * rangeMultiplier).toFixed(2)}`, `Known COGS: $${(financials.knownCogs * rangeMultiplier).toFixed(2)}`],
          [
            financials.isProfitEstimateOnly ? 'Estimated Net Profit' : 'Confirmed Net Profit',
            `$${(financials.estimatedNetProfit * rangeMultiplier).toFixed(2)}`,
            `Ship $${(financials.shippingCosts * rangeMultiplier).toFixed(0)} · Fees $${(financials.paymentFees * rangeMultiplier).toFixed(0)}`,
          ],
          ['Advertising Spend & ROAS', `${financials.roas.toFixed(2)}x ROAS`, `Ad Spend: $${(financials.adSpend * rangeMultiplier).toFixed(2)}`],
          ['Customer Acquisition Cost', `$${financials.cac.toFixed(2)}`, `AOV: $${financials.averageOrderValue.toFixed(2)}`],
          ['Conversion & Cart Abandonment', '3.4% CVR', '61.2% Abandoned Cart (Demo)'],
          ['Returning Rate & AI Sales', `${returningRate}% Returning`, `AI Sales: $${(financials.aiGeneratedSales * rangeMultiplier).toFixed(2)} · Resp 18s`],
        ].map(([label, val, sub]) => (
          <div key={label} className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 space-y-1">
            <p className="text-xs text-slate-500 dark:text-slate-400">{label}</p>
            <p className="font-display text-xl font-bold tabular-nums text-slate-950 dark:text-white">{val}</p>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">{sub}</p>
          </div>
        ))}
      </div>

      {/* Charts & Tables */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              Channel Spend vs. Attributed Revenue ({dateRange.toUpperCase()})
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Comparing Meta Ads, Instagram, WhatsApp AI Concierge, Website Widget, and Snapchat Ads
            </p>
          </div>
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={scaledChannels} margin={{ top: 10, right: 12, left: 0, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" opacity={0.2} />
                <XAxis dataKey="channel" tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#64748b' }} axisLine={false} tickLine={false} tickFormatter={(v) => `$${v}`} />
                <Tooltip
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #334155',
                    backgroundColor: '#0f172a',
                    color: '#f8fafc',
                    fontSize: '12px',
                  }}
                />
                <Bar dataKey="revenue" name="Revenue ($)" fill="#1d4ed8" radius={[4, 4, 0, 0]} />
                <Bar dataKey="spend" name="Spend ($)" fill="#94a3b8" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Brand-Logo Channel Attribution Breakdown */}
          <div className="divide-y divide-slate-200 dark:divide-slate-800 border-t border-slate-200 dark:border-slate-800 text-xs">
            {scaledChannels.map((ch) => (
              <div key={ch.channel} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-2.5 min-w-0">
                  <PlatformLogo id={inferPlatformLogoId(ch.channel)} size="sm" withTile />
                  <div className="min-w-0">
                    <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{ch.channel}</p>
                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      {ch.orders} orders · Spend ${ch.spend.toLocaleString()}
                    </p>
                  </div>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="font-semibold text-slate-950 dark:text-white">${ch.revenue.toLocaleString()}</p>
                  <p className="text-[11px] text-slate-500">
                    {ch.roas > 0 ? `${ch.roas.toFixed(2)}x ROAS` : 'Organic / Pending'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
            Best-Performing Products ({dateRange.toUpperCase()})
          </h3>
          <div className="divide-y divide-slate-200 dark:divide-slate-800 text-xs">
            {topProducts.map((p) => (
              <div key={p.id} className="py-3 flex items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="font-semibold text-slate-900 dark:text-slate-100 truncate">{p.title}</p>
                  <p className="text-slate-500">
                    {p.sku} · {Math.round(p.unitsSold30d * rangeMultiplier)} units · Stock: {p.inventory}
                  </p>
                </div>
                <div className="text-right font-mono tabular-nums shrink-0">
                  <p className="font-semibold text-slate-950 dark:text-white">
                    ${Math.round(p.revenue30d * rangeMultiplier).toLocaleString()}
                  </p>
                  <p className="text-slate-500">
                    {p.cost !== null ? `${Math.round(((p.price - p.cost) / p.price) * 100)}% margin` : 'COGS missing'}
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
};
