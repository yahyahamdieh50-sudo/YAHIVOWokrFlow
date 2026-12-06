import { jsPDF } from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { FinancialMetrics } from './analyticsMath';
import type { Product, WorkspaceConfig } from '../types/saas';

export interface ChannelPerformanceRow {
  channel: string;
  spend: number;
  revenue: number;
  roas: number;
  orders: number;
}

export interface AnalyticsExportPayload {
  workspace: WorkspaceConfig;
  dateRange: '7d' | '30d' | '90d';
  rangeMultiplier: number;
  financials: FinancialMetrics;
  returningRate: number;
  channels: ChannelPerformanceRow[];
  products: Product[];
}

export function sanitizeCsvCell(value: string | number | null | undefined): string {
  if (value === null || value === undefined) return '';
  let str = String(value);
  // Prevent CSV formula injection in spreadsheet tools (Excel, Google Sheets)
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

function buildFilename(businessName: string, dateRange: string, ext: 'csv' | 'pdf'): string {
  const slug =
    businessName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'store';
  const dateStamp = new Date().toISOString().slice(0, 10);
  return `${slug}-performance-report-${dateRange}-${dateStamp}.${ext}`;
}

export function buildAnalyticsCsv(payload: AnalyticsExportPayload): string {
  const { workspace, dateRange, rangeMultiplier, financials, returningRate, channels, products } =
    payload;
  const generatedAt = new Date().toISOString();
  const dataMode = workspace.isDemoData ? 'Demo Dataset' : 'Live Store Data';

  const scaledGross = Number((financials.grossRevenue * rangeMultiplier).toFixed(2));
  const scaledRefunds = Number((financials.refunds * rangeMultiplier).toFixed(2));
  const scaledNet = Number((financials.netSales * rangeMultiplier).toFixed(2));
  const scaledCogs = Number((financials.knownCogs * rangeMultiplier).toFixed(2));
  const scaledGrossProfit = Number((financials.grossProfit * rangeMultiplier).toFixed(2));
  const scaledShipping = Number((financials.shippingCosts * rangeMultiplier).toFixed(2));
  const scaledFees = Number((financials.paymentFees * rangeMultiplier).toFixed(2));
  const scaledAdSpend = Number((financials.adSpend * rangeMultiplier).toFixed(2));
  const scaledNetProfit = Number((financials.estimatedNetProfit * rangeMultiplier).toFixed(2));
  const scaledAiSales = Number((financials.aiGeneratedSales * rangeMultiplier).toFixed(2));

  const row = (cols: Array<string | number | null | undefined>) =>
    cols.map(sanitizeCsvCell).join(',');

  const lines: string[] = [
    row(['YAHIVO Commerce OS — Executive Performance Report']),
    row(['Business', workspace.businessName]),
    row(['Store Domain', workspace.storeDomain]),
    row(['Date Window', dateRange.toUpperCase()]),
    row(['Data Mode', dataMode]),
    row(['Generated At (UTC)', generatedAt]),
    '',
    row(['EXECUTIVE FINANCIAL SUMMARY']),
    row(['Metric', 'Value', 'Unit', 'Verification Status']),
    row(['Gross Revenue', scaledGross.toFixed(2), 'USD', dataMode]),
    row(['Refunds', scaledRefunds.toFixed(2), 'USD', dataMode]),
    row(['Net Sales', scaledNet.toFixed(2), 'USD', dataMode]),
    row([
      'Known Product COGS',
      scaledCogs.toFixed(2),
      'USD',
      financials.isProfitEstimateOnly
        ? `Incomplete (Missing: ${financials.missingCostSkus.join(' | ')})`
        : 'Verified',
    ]),
    row(['Gross Profit', scaledGrossProfit.toFixed(2), 'USD', financials.isProfitEstimateOnly ? 'Estimate' : 'Verified']),
    row(['Shipping Costs', scaledShipping.toFixed(2), 'USD', 'Recorded']),
    row(['Payment Gateway Fees', scaledFees.toFixed(2), 'USD', 'Recorded']),
    row(['Advertising Spend', scaledAdSpend.toFixed(2), 'USD', 'Recorded']),
    row([
      financials.isProfitEstimateOnly ? 'Estimated Net Profit' : 'Confirmed Net Profit',
      scaledNetProfit.toFixed(2),
      'USD',
      financials.isProfitEstimateOnly ? 'Estimate Only' : 'Verified',
    ]),
    row(['ROAS', financials.roas.toFixed(2), 'x', 'Derived']),
    row(['Customer Acquisition Cost (CAC)', financials.cac.toFixed(2), 'USD', 'Derived']),
    row(['Average Order Value (AOV)', financials.averageOrderValue.toFixed(2), 'USD', 'Derived']),
    row(['Returning Customer Rate', `${returningRate}%`, 'Percent', 'Derived']),
    row(['AI-Generated Sales', scaledAiSales.toFixed(2), 'USD', 'Attributed']),
    '',
    row(['CHANNEL PERFORMANCE (SPEND VS. REVENUE)']),
    row(['Channel', 'Spend (USD)', 'Attributed Revenue (USD)', 'ROAS (x)', 'Orders']),
    ...channels.map((ch) =>
      row([
        ch.channel,
        (ch.spend * rangeMultiplier).toFixed(2),
        (ch.revenue * rangeMultiplier).toFixed(2),
        ch.roas.toFixed(2),
        Math.round(ch.orders * rangeMultiplier),
      ])
    ),
    '',
    row(['TOP-PERFORMING PRODUCTS']),
    row(['Product Title', 'SKU', 'Category', 'Units Sold', 'Revenue (USD)', 'Unit Price (USD)', 'Unit COGS (USD)', 'Gross Margin %', 'Inventory']),
    ...products.map((p) => {
      const margin = p.cost !== null && p.price > 0 ? `${Math.round(((p.price - p.cost) / p.price) * 100)}%` : 'COGS Missing';
      return row([
        p.title,
        p.sku,
        p.category,
        Math.round(p.unitsSold30d * rangeMultiplier),
        (p.revenue30d * rangeMultiplier).toFixed(2),
        p.price.toFixed(2),
        p.cost !== null ? p.cost.toFixed(2) : 'Missing',
        margin,
        p.inventory,
      ]);
    }),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}

export function downloadAnalyticsCsv(payload: AnalyticsExportPayload): string {
  const csv = buildAnalyticsCsv(payload);
  const filename = buildFilename(payload.workspace.businessName, payload.dateRange, 'csv');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  return filename;
}

export function downloadAnalyticsPdf(payload: AnalyticsExportPayload): string {
  const { workspace, dateRange, rangeMultiplier, financials, returningRate, channels, products } =
    payload;
  const filename = buildFilename(workspace.businessName, dateRange, 'pdf');
  const doc = new jsPDF({ orientation: 'portrait', unit: 'pt', format: 'a4' });

  const pageWidth = doc.internal.pageSize.getWidth();
  const marginX = 40;
  const dataMode = workspace.isDemoData ? 'Demo Dataset' : 'Live Store Data';
  const generatedLabel = new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC';

  const fmtMoney = (n: number) =>
    `$${(n * rangeMultiplier).toLocaleString('en-US', {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // Executive Header Banner
  doc.setFillColor(15, 23, 42);
  doc.rect(0, 0, pageWidth, 88, 'F');
  doc.setTextColor(255, 255, 255);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(17);
  doc.text('Executive Performance & Profitability Report', marginX, 36);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(203, 213, 225);
  doc.text(
    `${workspace.businessName} (${workspace.storeDomain})  |  Window: Last ${dateRange.toUpperCase()}  |  ${dataMode}`,
    marginX,
    56
  );
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(`Generated: ${generatedLabel}`, marginX, 72);

  let cursorY = 108;

  // COGS Completeness Warning Callout (honest reporting)
  if (financials.isProfitEstimateOnly) {
    doc.setFillColor(254, 243, 199);
    doc.setDrawColor(217, 119, 6);
    doc.roundedRect(marginX, cursorY, pageWidth - marginX * 2, 42, 4, 4, 'FD');
    doc.setTextColor(146, 64, 14);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.text('Net Profit Shown as Estimate — Missing Unit COGS Detected', marginX + 10, cursorY + 16);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.text(
      `SKUs without recorded unit cost: ${financials.missingCostSkus.join(', ')}. Update unit COGS in Shopify Store > Products.`,
      marginX + 10,
      cursorY + 31
    );
    cursorY += 56;
  }

  // 4 KPI Summary Cards
  const kpiWidth = (pageWidth - marginX * 2 - 24) / 4;
  const kpis = [
    { label: 'TOTAL REVENUE', value: fmtMoney(financials.grossRevenue), sub: `${financials.totalOrders} orders` },
    { label: 'NET SALES', value: fmtMoney(financials.netSales), sub: `Refunds ${fmtMoney(financials.refunds)}` },
    {
      label: financials.isProfitEstimateOnly ? 'EST. NET PROFIT' : 'CONFIRMED PROFIT',
      value: fmtMoney(financials.estimatedNetProfit),
      sub: `COGS ${fmtMoney(financials.knownCogs)}`,
    },
    {
      label: 'BLENDED ROAS / CAC',
      value: `${financials.roas.toFixed(2)}x`,
      sub: `CAC $${financials.cac.toFixed(2)} · ${returningRate}% ret.`,
    },
  ];

  kpis.forEach((kpi, idx) => {
    const x = marginX + idx * (kpiWidth + 8);
    doc.setFillColor(248, 250, 252);
    doc.setDrawColor(226, 232, 240);
    doc.roundedRect(x, cursorY, kpiWidth, 56, 4, 4, 'FD');
    doc.setTextColor(100, 116, 139);
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(7);
    doc.text(kpi.label, x + 8, cursorY + 15);
    doc.setTextColor(15, 23, 42);
    doc.setFontSize(13);
    doc.text(kpi.value, x + 8, cursorY + 34);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(7.5);
    doc.setTextColor(71, 85, 105);
    doc.text(kpi.sub, x + 8, cursorY + 47);
  });

  cursorY += 74;

  // Section 1: Financial Ledger Table
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('1. Financial & Profitability Ledger', marginX, cursorY);

  autoTable(doc, {
    startY: cursorY + 8,
    margin: { left: marginX, right: marginX },
    head: [['Metric', 'Amount / Value', 'Status']],
    body: [
      ['Gross Revenue', fmtMoney(financials.grossRevenue), dataMode],
      ['Refunds & Returns', fmtMoney(financials.refunds), dataMode],
      ['Net Sales (After Refunds)', fmtMoney(financials.netSales), dataMode],
      [
        'Known Product COGS',
        fmtMoney(financials.knownCogs),
        financials.isProfitEstimateOnly ? 'Incomplete COGS' : 'Verified',
      ],
      ['Gross Profit', fmtMoney(financials.grossProfit), financials.isProfitEstimateOnly ? 'Estimate' : 'Verified'],
      ['Shipping Costs', fmtMoney(financials.shippingCosts), 'Recorded'],
      ['Payment Gateway Fees', fmtMoney(financials.paymentFees), 'Recorded'],
      ['Advertising Spend', fmtMoney(financials.adSpend), 'Recorded'],
      [
        financials.isProfitEstimateOnly ? 'Estimated Net Profit' : 'Confirmed Net Profit',
        fmtMoney(financials.estimatedNetProfit),
        financials.isProfitEstimateOnly ? 'Estimate Only' : 'Verified',
      ],
      ['AI-Generated Attributed Sales', fmtMoney(financials.aiGeneratedSales), 'Attributed'],
    ],
    theme: 'striped',
    headStyles: { fillColor: [29, 78, 216], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    columnStyles: {
      1: { halign: 'right', fontStyle: 'bold' },
      2: { halign: 'right', textColor: [71, 85, 105] },
    },
  });

  const afterLedgerY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? cursorY + 180;

  // Section 2: Channel Spend vs Attributed Revenue
  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text('2. Channel Spend vs. Attributed Revenue', marginX, afterLedgerY + 24);

  autoTable(doc, {
    startY: afterLedgerY + 32,
    margin: { left: marginX, right: marginX },
    head: [['Channel', 'Ad Spend', 'Attributed Revenue', 'ROAS', 'Orders']],
    body: channels.map((ch) => [
      ch.channel,
      fmtMoney(ch.spend),
      fmtMoney(ch.revenue),
      ch.roas > 0 ? `${ch.roas.toFixed(2)}x` : '—',
      String(Math.round(ch.orders * rangeMultiplier)),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    columnStyles: {
      1: { halign: 'right' },
      2: { halign: 'right', fontStyle: 'bold' },
      3: { halign: 'right' },
      4: { halign: 'right' },
    },
  });

  const afterChannelsY = (doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY ?? afterLedgerY + 160;

  // Section 3: Top-Performing Products
  const needsPageBreak = afterChannelsY > 650;
  let productsHeaderY = afterChannelsY + 24;
  if (needsPageBreak) {
    doc.addPage();
    productsHeaderY = 48;
  }

  doc.setTextColor(15, 23, 42);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(11);
  doc.text(`3. Top-Performing Products (${dateRange.toUpperCase()})`, marginX, productsHeaderY);

  autoTable(doc, {
    startY: productsHeaderY + 8,
    margin: { left: marginX, right: marginX },
    head: [['Product', 'SKU', 'Units', 'Revenue', 'Margin', 'Stock']],
    body: products.map((p) => [
      p.title,
      p.sku,
      String(Math.round(p.unitsSold30d * rangeMultiplier)),
      fmtMoney(p.revenue30d),
      p.cost !== null && p.price > 0
        ? `${Math.round(((p.price - p.cost) / p.price) * 100)}%`
        : 'COGS missing',
      String(p.inventory),
    ]),
    theme: 'striped',
    headStyles: { fillColor: [15, 23, 42], textColor: 255, fontSize: 8.5 },
    bodyStyles: { fontSize: 8.5, textColor: [15, 23, 42] },
    columnStyles: {
      2: { halign: 'right' },
      3: { halign: 'right', fontStyle: 'bold' },
      4: { halign: 'right' },
      5: { halign: 'right' },
    },
  });

  // Footer across all pages
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i += 1) {
    doc.setPage(i);
    const pageHeight = doc.internal.pageSize.getHeight();
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8);
    doc.setTextColor(148, 163, 184);
    doc.text(
      `YAHIVO Commerce OS · ${workspace.businessName} · ${dataMode}`,
      marginX,
      pageHeight - 22
    );
    doc.text(`Page ${i} of ${pageCount}`, pageWidth - marginX, pageHeight - 22, { align: 'right' });
  }

  doc.save(filename);
  return filename;
}
