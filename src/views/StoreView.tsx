import React, { useMemo, useState } from 'react';
import {
  Download,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Trash2,
  AlertTriangle,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { SafeImage } from '../components/SafeImage';
import { calculateDiscountedOrderTotal } from '../lib/analyticsMath';
import type {
  Customer,
  DiscountCode,
  Order,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface StoreViewProps {
  initialSubTab: 'products' | 'orders' | 'customers' | 'discounts';
  workspace: WorkspaceConfig;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  discounts: DiscountCode[];
  onAddProduct: (product: Product) => void;
  onUpdateProduct: (id: string, patch: Partial<Product>) => void;
  onDeleteProduct: (id: string) => void;
  onBulkAdjustPrices: (percentDelta: number) => void;
  onUpdateOrder: (id: string, patch: Partial<Order>) => void;
  onAddDiscount: (discount: DiscountCode) => void;
  onToggleDiscount: (id: string) => void;
  onSyncLiveShopify: () => Promise<string>;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

export const StoreView: React.FC<StoreViewProps> = ({
  initialSubTab,
  workspace,
  products,
  orders,
  customers,
  discounts,
  onAddProduct,
  onUpdateProduct,
  onDeleteProduct,
  onBulkAdjustPrices,
  onUpdateOrder,
  onAddDiscount,
  onToggleDiscount,
  onSyncLiveShopify,
  onRecordAudit,
}) => {
  const [subTab, setSubTab] = useState<'products' | 'orders' | 'customers' | 'discounts'>(initialSubTab);
  const [search, setSearch] = useState('');
  const [syncing, setSyncing] = useState(false);
  const [syncFeedback, setSyncFeedback] = useState<string | null>(null);

  // Add Product Form
  const [showAddProduct, setShowAddProduct] = useState(false);
  const [newProd, setNewProd] = useState({
    title: '',
    sku: '',
    price: 120,
    cost: 45,
    inventory: 15,
    category: 'Accessories',
    description: '',
  });

  // Bulk Price Change
  const [bulkPercent, setBulkPercent] = useState(5);

  // Inline Product Edit (Price, COGS, Stock)
  const [editingProdId, setEditingProdId] = useState<string | null>(null);
  const [editDraft, setEditDraft] = useState<{ price: string; cost: string; inventory: string }>({
    price: '',
    cost: '',
    inventory: '',
  });

  // SEO Generation
  const [seoBusyId, setSeoBusyId] = useState<string | null>(null);
  const [seoFeedback, setSeoFeedback] = useState<string | null>(null);

  // New Discount
  const [newDisc, setNewDisc] = useState({
    code: '',
    type: 'percentage' as 'percentage' | 'fixed_amount' | 'free_shipping',
    value: 10,
    minOrderUsd: 100,
    usageLimit: 100,
    expiresAt: '2026-12-31',
  });

  // Mandatory Human Confirmation Modal state
  const [confirmState, setConfirmState] = useState<{
    title: string;
    description: string;
    impactSummary: string;
    confirmLabel: string;
    destructive?: boolean;
    requireTypedKeyword?: string;
    action: () => void;
  } | null>(null);

  const handleShopifySyncClick = async () => {
    setSyncing(true);
    setSyncFeedback(null);
    const msg = await onSyncLiveShopify();
    setSyncFeedback(msg);
    setSyncing(false);
  };

  const handleCreateProduct = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newProd.title.trim() || !newProd.sku.trim()) return;
    const item: Product = {
      id: `prod-${Date.now().toString(36)}`,
      title: newProd.title.trim(),
      sku: newProd.sku.trim().toUpperCase(),
      price: Number(newProd.price),
      cost: Number(newProd.cost) > 0 ? Number(newProd.cost) : null,
      inventory: Number(newProd.inventory),
      status: 'active',
      category: newProd.category.trim() || 'General',
      collection: 'New Arrivals',
      variants: ['Standard'],
      description: newProd.description.trim() || 'Managed via YAHIVO Shopify Store Hub.',
      image: products[0]?.image || '',
      url: `https://${workspace.storeDomain}/products/${newProd.sku.toLowerCase()}`,
      unitsSold30d: 0,
      revenue30d: 0,
    };
    onAddProduct(item);
    onRecordAudit('PRODUCT_CREATED', item.sku, `Added "${item.title}" at $${item.price.toFixed(2)}`);
    setNewProd({ title: '', sku: '', price: 120, cost: 45, inventory: 15, category: 'Accessories', description: '' });
    setShowAddProduct(false);
  };

  const handleGenerateSeo = async (prod: Product) => {
    setSeoBusyId(prod.id);
    setSeoFeedback(null);
    try {
      const res = await fetch('/api/ai/seo-description', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: workspace.aiProvider,
          title: prod.title,
          category: prod.category,
          price: prod.price,
          currentDescription: prod.description,
          language: 'English',
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setSeoFeedback(json.error || 'SEO generator error.');
      } else {
        onUpdateProduct(prod.id, {
          seoTitle: json.data?.seoTitle || prod.seoTitle,
          description: json.data?.productDescription || prod.description,
        });
        setSeoFeedback(`Updated SEO copy for ${prod.title} using ${json.usage?.modelUsed}.`);
        onRecordAudit('SEO_DESCRIPTION_UPDATED', prod.sku, `Updated SEO description via AI.`);
      }
    } catch {
      setSeoFeedback('Network error generating SEO copy.');
    } finally {
      setSeoBusyId(null);
    }
  };

  const handleExportOrdersCsv = () => {
    const header = 'OrderNumber,Customer,Country,Status,FinancialStatus,TotalUSD,ShippingUSD,RefundUSD,Channel,CreatedAt';
    const rows = orders.map(
      (o) =>
        `${o.orderNumber},"${o.customerName}","${o.country}",${o.fulfillmentStatus},${o.financialStatus},${o.total},${o.shippingCost},${o.refundAmount},${o.channel},${o.createdAt}`
    );
    const csv = [header, ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${workspace.businessName.toLowerCase()}-orders-report.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleCreateDiscount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newDisc.code.trim()) return;
    const item: DiscountCode = {
      id: `disc-${Date.now().toString(36)}`,
      code: newDisc.code.trim().toUpperCase().replace(/\s+/g, ''),
      type: newDisc.type,
      value: Number(newDisc.value),
      minOrderUsd: Number(newDisc.minOrderUsd),
      usageCount: 0,
      usageLimit: Number(newDisc.usageLimit),
      revenueGenerated: 0,
      expiresAt: newDisc.expiresAt,
      active: true,
    };
    onAddDiscount(item);
    onRecordAudit('DISCOUNT_CREATED', item.code, `Created ${item.type} promo code.`);
    setNewDisc({ code: '', type: 'percentage', value: 10, minOrderUsd: 100, usageLimit: 100, expiresAt: '2026-12-31' });
  };

  const filteredProducts = useMemo(() => {
    const q = search.toLowerCase();
    return products.filter(
      (p) => !q || p.title.toLowerCase().includes(q) || p.sku.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [products, search]);

  const filteredOrders = useMemo(() => {
    const q = search.toLowerCase();
    return orders.filter(
      (o) => !q || o.orderNumber.toLowerCase().includes(q) || o.customerName.toLowerCase().includes(q) || o.country.toLowerCase().includes(q)
    );
  }, [orders, search]);

  const filteredCustomers = useMemo(() => {
    const q = search.toLowerCase();
    return customers.filter(
      (c) => !q || c.name.toLowerCase().includes(q) || c.email.toLowerCase().includes(q) || c.segment.toLowerCase().includes(q)
    );
  }, [customers, search]);

  const previewDiscountCalc = calculateDiscountedOrderTotal({
    subtotal: 285,
    type: newDisc.type,
    value: newDisc.value,
    shippingFee: 15,
    minOrderUsd: newDisc.minOrderUsd,
  });

  return (
    <div className="space-y-6">
      {/* Top Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          {([
            ['products', `Products (${products.length})`],
            ['orders', `Orders (${orders.length})`],
            ['customers', `Customers (${customers.length})`],
            ['discounts', `Discounts (${discounts.length})`],
          ] as const).map(([id, label]) => (
            <button
              key={id}
              type="button"
              onClick={() => setSubTab(id)}
              className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                subTab === id
                  ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                  : 'text-slate-600 dark:text-slate-400'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              aria-label="Search store records"
              placeholder="Search SKU, order, customer…"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs w-56"
            />
          </div>
          <button
            type="button"
            disabled={syncing}
            onClick={handleShopifySyncClick}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${syncing ? 'animate-spin' : ''}`} />
            {syncing ? 'Syncing Shopify…' : 'Sync Live Shopify'}
          </button>
        </div>
      </div>

      {syncFeedback && (
        <div className="rounded-lg border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 p-3.5 text-xs text-slate-700 dark:text-slate-300">
          {syncFeedback}
        </div>
      )}

      {seoFeedback && (
        <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/50 dark:bg-blue-950/30 p-3 text-xs text-blue-800 dark:text-blue-200">
          {seoFeedback}
        </div>
      )}

      {/* PRODUCTS TAB */}
      {subTab === 'products' && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <button
              type="button"
              onClick={() => setShowAddProduct((v) => !v)}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              <Plus className="w-3.5 h-3.5" /> Add Product
            </button>

            <div className="flex items-center gap-2 text-xs">
              <label htmlFor="bulk-pct" className="text-slate-600 dark:text-slate-400">
                Bulk Price Change (%):
              </label>
              <input
                id="bulk-pct"
                type="number"
                value={bulkPercent}
                onChange={(e) => setBulkPercent(Number(e.target.value))}
                className="w-16 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 font-mono tabular-nums"
              />
              <button
                type="button"
                onClick={() =>
                  setConfirmState({
                    title: 'Confirm Bulk Price Adjustment',
                    description: `Apply a ${bulkPercent > 0 ? '+' : ''}${bulkPercent}% price change across all ${products.length} catalog products?`,
                    impactSummary: 'Bulk pricing edits affect live storefront checkout immediately and are recorded in the audit log.',
                    confirmLabel: 'Apply Bulk Price Change',
                    requireTypedKeyword: 'CONFIRM',
                    action: () => {
                      onBulkAdjustPrices(bulkPercent);
                      onRecordAudit('BULK_PRICE_ADJUSTMENT', 'catalog', `Applied ${bulkPercent}% across ${products.length} products.`);
                      setConfirmState(null);
                    },
                  })
                }
                className="px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
              >
                Review &amp; Apply
              </button>
            </div>
          </div>

          {showAddProduct && (
            <form
              onSubmit={handleCreateProduct}
              className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 grid grid-cols-1 sm:grid-cols-6 gap-3"
            >
              <input
                type="text"
                required
                aria-label="Product title"
                placeholder="Product Title"
                value={newProd.title}
                onChange={(e) => setNewProd({ ...newProd, title: e.target.value })}
                className="sm:col-span-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <input
                type="text"
                required
                aria-label="Product SKU"
                placeholder="SKU (e.g. YHV-009)"
                value={newProd.sku}
                onChange={(e) => setNewProd({ ...newProd, sku: e.target.value })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
              <input
                type="number"
                required
                aria-label="Product price USD"
                placeholder="Price ($)"
                value={newProd.price}
                onChange={(e) => setNewProd({ ...newProd, price: Number(e.target.value) })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
              <input
                type="number"
                aria-label="Product unit cost USD"
                placeholder="Unit COGS ($)"
                value={newProd.cost}
                onChange={(e) => setNewProd({ ...newProd, cost: Number(e.target.value) })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
              <input
                type="number"
                required
                aria-label="Inventory units"
                placeholder="Stock"
                value={newProd.inventory}
                onChange={(e) => setNewProd({ ...newProd, inventory: Number(e.target.value) })}
                className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
              />
              <input
                type="text"
                aria-label="Product description"
                placeholder="Short description…"
                value={newProd.description}
                onChange={(e) => setNewProd({ ...newProd, description: e.target.value })}
                className="sm:col-span-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="sm:col-span-2 rounded-lg bg-blue-700 text-white text-xs font-semibold py-2 hover:bg-blue-800"
              >
                Save Product to Catalog
              </button>
            </form>
          )}

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500 dark:text-slate-400">
                <tr>
                  <th className="py-3 px-4 font-medium">Product</th>
                  <th className="py-3 px-4 font-medium">SKU</th>
                  <th className="py-3 px-4 font-medium text-right">Price</th>
                  <th className="py-3 px-4 font-medium text-right">COGS</th>
                  <th className="py-3 px-4 font-medium text-right">Stock</th>
                  <th className="py-3 px-4 font-medium">Status</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredProducts.map((p) => {
                  const isEditing = editingProdId === p.id;
                  return (
                  <tr key={p.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <div className="w-11 h-9 rounded overflow-hidden border border-slate-200 dark:border-slate-800 shrink-0">
                          <SafeImage src={p.image} alt={p.title} />
                        </div>
                        <div className="min-w-0">
                          <p className="font-semibold text-slate-950 dark:text-white truncate max-w-[240px]">
                            {p.title}
                          </p>
                          <p className="text-slate-500 truncate max-w-[240px]">
                            {p.category} · {p.variants.length} variants
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600 dark:text-slate-300">{p.sku}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          aria-label={`Edit price for ${p.sku}`}
                          value={editDraft.price}
                          onChange={(e) => setEditDraft((d) => ({ ...d, price: e.target.value }))}
                          className="w-20 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono"
                        />
                      ) : (
                        `$${p.price.toFixed(2)}`
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          step="0.01"
                          min={0}
                          placeholder="COGS"
                          aria-label={`Edit unit COGS for ${p.sku}`}
                          value={editDraft.cost}
                          onChange={(e) => setEditDraft((d) => ({ ...d, cost: e.target.value }))}
                          className="w-20 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono"
                        />
                      ) : p.cost !== null ? (
                        `$${p.cost.toFixed(2)}`
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setEditingProdId(p.id);
                            setEditDraft({
                              price: String(p.price),
                              cost: '',
                              inventory: String(p.inventory),
                            });
                          }}
                          className="text-amber-700 dark:text-amber-400 underline underline-offset-2 hover:text-amber-800"
                        >
                          Add COGS
                        </button>
                      )}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {isEditing ? (
                        <input
                          type="number"
                          min={0}
                          aria-label={`Edit stock for ${p.sku}`}
                          value={editDraft.inventory}
                          onChange={(e) => setEditDraft((d) => ({ ...d, inventory: e.target.value }))}
                          className="w-16 text-right rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs font-mono"
                        />
                      ) : (
                        <span
                          className={
                            p.inventory === 0
                              ? 'text-red-600 dark:text-red-400 font-semibold'
                              : p.inventory <= 5
                                ? 'text-amber-700 dark:text-amber-400 font-semibold'
                                : ''
                          }
                        >
                          {p.inventory === 0 ? 'Out of stock' : p.inventory}
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">{p.status}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {isEditing ? (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                const parsedPrice = Math.max(0, Number(editDraft.price));
                                const parsedCost =
                                  editDraft.cost.trim() === '' ? null : Math.max(0, Number(editDraft.cost));
                                const parsedStock = Math.max(0, Math.floor(Number(editDraft.inventory)));
                                onUpdateProduct(p.id, {
                                  price: Number.isFinite(parsedPrice) ? parsedPrice : p.price,
                                  cost: parsedCost !== null && Number.isFinite(parsedCost) ? parsedCost : null,
                                  inventory: Number.isFinite(parsedStock) ? parsedStock : p.inventory,
                                });
                                onRecordAudit(
                                  'PRODUCT_UPDATED',
                                  p.sku,
                                  `Updated price ($${parsedPrice.toFixed(2)}), COGS (${parsedCost === null ? 'missing' : `$${parsedCost.toFixed(2)}`}), stock (${parsedStock}).`
                                );
                                setEditingProdId(null);
                              }}
                              className="px-2.5 py-1 rounded bg-blue-700 text-white font-medium hover:bg-blue-800 whitespace-nowrap"
                            >
                              Save
                            </button>
                            <button
                              type="button"
                              onClick={() => setEditingProdId(null)}
                              className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800"
                            >
                              Cancel
                            </button>
                          </>
                        ) : (
                          <>
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProdId(p.id);
                                setEditDraft({
                                  price: String(p.price),
                                  cost: p.cost === null ? '' : String(p.cost),
                                  inventory: String(p.inventory),
                                });
                              }}
                              className="px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              Edit
                            </button>
                            <button
                              type="button"
                              disabled={seoBusyId === p.id}
                              onClick={() => handleGenerateSeo(p)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 hover:bg-slate-100 dark:hover:bg-slate-800 whitespace-nowrap"
                            >
                              <Sparkles className="w-3 h-3" />
                              {seoBusyId === p.id ? 'Writing…' : 'AI SEO'}
                            </button>
                            <button
                              type="button"
                              aria-label={`Delete ${p.title}`}
                              onClick={() =>
                                setConfirmState({
                                  title: `Delete ${p.title}?`,
                                  description: `Removing SKU ${p.sku} archives it from the workspace catalog and stops AI agents from recommending it.`,
                                  impactSummary: 'Destructive product deletion requires explicit human confirmation.',
                                  confirmLabel: 'Delete Product',
                                  destructive: true,
                                  requireTypedKeyword: 'DELETE',
                                  action: () => {
                                    onDeleteProduct(p.id);
                                    onRecordAudit('PRODUCT_DELETED', p.sku, `Deleted "${p.title}" after human confirmation.`);
                                    setConfirmState(null);
                                  },
                                })
                              }
                              className="p-1.5 rounded text-slate-400 hover:text-red-600"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* ORDERS TAB */}
      {subTab === 'orders' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between">
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Refunds and cancellations require mandatory human authorization.
            </p>
            <button
              type="button"
              onClick={handleExportOrdersCsv}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
            >
              <Download className="w-3.5 h-3.5" /> Export Orders CSV
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Order</th>
                  <th className="py-3 px-4 font-medium">Customer</th>
                  <th className="py-3 px-4 font-medium">Country</th>
                  <th className="py-3 px-4 font-medium">Fulfillment</th>
                  <th className="py-3 px-4 font-medium">Financial</th>
                  <th className="py-3 px-4 font-medium text-right">Total</th>
                  <th className="py-3 px-4 font-medium text-right">Human Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {filteredOrders.map((o) => (
                  <tr key={o.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                    <td className="py-3 px-4 font-mono font-semibold text-slate-950 dark:text-white">
                      {o.orderNumber}
                      {o.trackingCode && <p className="text-[11px] font-normal text-slate-500">{o.trackingCode}</p>}
                    </td>
                    <td className="py-3 px-4">
                      <p className="font-medium text-slate-900 dark:text-slate-100">{o.customerName}</p>
                      <p className="text-slate-500">{o.customerEmail}</p>
                    </td>
                    <td className="py-3 px-4">{o.country}</td>
                    <td className="py-3 px-4 capitalize">
                      <span
                        className={
                          o.fulfillmentStatus === 'delayed'
                            ? 'text-red-600 dark:text-red-400 font-semibold inline-flex items-center gap-1'
                            : 'text-slate-700 dark:text-slate-300'
                        }
                      >
                        {o.fulfillmentStatus === 'delayed' && <AlertTriangle className="w-3.5 h-3.5" />}
                        {o.fulfillmentStatus.replace('_', ' ')}
                      </span>
                    </td>
                    <td className="py-3 px-4 capitalize">{o.financialStatus.replace('_', ' ')}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">${o.total.toFixed(2)}</td>
                    <td className="py-3 px-4 text-right">
                      <div className="inline-flex items-center gap-2">
                        {o.financialStatus === 'paid' && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: `Approve Refund for ${o.orderNumber}`,
                                description: `Issue a full refund of $${o.total.toFixed(2)} USD to ${o.customerName}?`,
                                impactSummary: 'Financially significant action: reduces net sales and records refund authorization in audit logs.',
                                confirmLabel: 'Authorize Refund',
                                destructive: true,
                                requireTypedKeyword: 'REFUND',
                                action: () => {
                                  onUpdateOrder(o.id, {
                                    financialStatus: 'refunded',
                                    refundAmount: o.total,
                                    refundRequested: false,
                                  });
                                  onRecordAudit('ORDER_REFUNDED', o.orderNumber, `Authorized $${o.total.toFixed(2)} refund.`);
                                  setConfirmState(null);
                                },
                              })
                            }
                            className="px-2.5 py-1 rounded border border-amber-400 dark:border-amber-700 text-amber-800 dark:text-amber-300 hover:bg-amber-50 dark:hover:bg-amber-950/30 whitespace-nowrap"
                          >
                            {o.refundRequested ? 'Review Refund Req' : 'Refund'}
                          </button>
                        )}
                        {o.fulfillmentStatus !== 'cancelled' && o.fulfillmentStatus !== 'fulfilled' && (
                          <button
                            type="button"
                            onClick={() =>
                              setConfirmState({
                                title: `Cancel Order ${o.orderNumber}`,
                                description: `Cancel unfulfilled order ${o.orderNumber} for ${o.customerName}?`,
                                impactSummary: 'Order cancellation stops fulfillment dispatch and requires human confirmation.',
                                confirmLabel: 'Confirm Cancellation',
                                destructive: true,
                                action: () => {
                                  onUpdateOrder(o.id, {
                                    fulfillmentStatus: 'cancelled',
                                    cancellationRequested: false,
                                  });
                                  onRecordAudit('ORDER_CANCELLED', o.orderNumber, 'Order cancelled by authorized staff.');
                                  setConfirmState(null);
                                },
                              })
                            }
                            className="px-2.5 py-1 rounded border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 whitespace-nowrap"
                          >
                            {o.cancellationRequested ? 'Approve Cancel' : 'Cancel'}
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* CUSTOMERS TAB */}
      {subTab === 'customers' && (
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
              <tr>
                <th className="py-3 px-4 font-medium">Customer</th>
                <th className="py-3 px-4 font-medium">Segment</th>
                <th className="py-3 px-4 font-medium">Country</th>
                <th className="py-3 px-4 font-medium text-right">Orders</th>
                <th className="py-3 px-4 font-medium text-right">Lifetime Value</th>
                <th className="py-3 px-4 font-medium">Consent Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {filteredCustomers.map((c) => (
                <tr key={c.id} className="hover:bg-slate-50 dark:hover:bg-slate-800/40">
                  <td className="py-3 px-4">
                    <p className="font-semibold text-slate-950 dark:text-white">{c.name}</p>
                    <p className="text-slate-500">{c.email} · {c.preferredLanguage.toUpperCase()}</p>
                  </td>
                  <td className="py-3 px-4 font-medium">{c.segment}</td>
                  <td className="py-3 px-4">{c.country}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{c.ordersCount}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                    ${c.lifetimeValue.toLocaleString()}
                  </td>
                  <td className="py-3 px-4 text-slate-600 dark:text-slate-400">
                    Email: {c.marketingConsent ? 'Opt-in' : 'Opt-out'} · WhatsApp: {c.whatsappOptIn ? 'Opt-in' : 'Opt-out'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {/* DISCOUNTS TAB */}
      {subTab === 'discounts' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <form
            onSubmit={handleCreateDiscount}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              Create Promotional Code
            </h3>
            <div className="space-y-1">
              <label htmlFor="disc-code" className="block text-xs font-medium">Code</label>
              <input
                id="disc-code"
                type="text"
                required
                placeholder="WINTER20"
                value={newDisc.code}
                onChange={(e) => setNewDisc({ ...newDisc, code: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono uppercase"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="disc-type" className="block text-xs font-medium">Type</label>
                <select
                  id="disc-type"
                  value={newDisc.type}
                  onChange={(e) =>
                    setNewDisc({ ...newDisc, type: e.target.value as 'percentage' | 'fixed_amount' | 'free_shipping' })
                  }
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value="percentage">Percentage (%)</option>
                  <option value="fixed_amount">Fixed Amount ($)</option>
                  <option value="free_shipping">Free Shipping</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="disc-val" className="block text-xs font-medium">Value</label>
                <input
                  id="disc-val"
                  type="number"
                  min={0}
                  value={newDisc.value}
                  onChange={(e) => setNewDisc({ ...newDisc, value: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="disc-min" className="block text-xs font-medium">Min Order ($)</label>
                <input
                  id="disc-min"
                  type="number"
                  min={0}
                  value={newDisc.minOrderUsd}
                  onChange={(e) => setNewDisc({ ...newDisc, minOrderUsd: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="disc-exp" className="block text-xs font-medium">Expires On</label>
                <input
                  id="disc-exp"
                  type="date"
                  value={newDisc.expiresAt}
                  onChange={(e) => setNewDisc({ ...newDisc, expiresAt: e.target.value })}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono"
                />
              </div>
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Preview on a $285 order + $15 shipping: Discount ${previewDiscountCalc.discountAmount.toFixed(2)} → Final{' '}
              <span className="font-mono font-semibold text-slate-900 dark:text-slate-100">
                ${previewDiscountCalc.finalTotal.toFixed(2)}
              </span>
            </p>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
            >
              Generate Discount Code
            </button>
          </form>

          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
                <tr>
                  <th className="py-3 px-4 font-medium">Code</th>
                  <th className="py-3 px-4 font-medium">Rule</th>
                  <th className="py-3 px-4 font-medium text-right">Usage</th>
                  <th className="py-3 px-4 font-medium text-right">Attributed Rev</th>
                  <th className="py-3 px-4 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                {discounts.map((d) => (
                  <tr key={d.id}>
                    <td className="py-3 px-4 font-mono font-semibold text-slate-950 dark:text-white">{d.code}</td>
                    <td className="py-3 px-4">
                      {d.type === 'percentage'
                        ? `${d.value}% off`
                        : d.type === 'fixed_amount'
                          ? `$${d.value} off`
                          : 'Free Shipping'}{' '}
                      (min ${d.minOrderUsd}) · exp {d.expiresAt}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">
                      {d.usageCount}/{d.usageLimit}
                    </td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-medium">
                      ${d.revenueGenerated.toLocaleString()}
                    </td>
                    <td className="py-3 px-4 text-right">
                      <button
                        type="button"
                        onClick={() => onToggleDiscount(d.id)}
                        className="text-xs font-medium text-blue-700 dark:text-blue-400 hover:underline"
                      >
                        {d.active ? 'Active (Pause)' : 'Paused (Enable)'}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(confirmState)}
        title={confirmState?.title || ''}
        description={confirmState?.description || ''}
        impactSummary={confirmState?.impactSummary || ''}
        confirmLabel={confirmState?.confirmLabel || 'Confirm'}
        destructive={confirmState?.destructive}
        requireTypedKeyword={confirmState?.requireTypedKeyword}
        onConfirm={() => confirmState?.action()}
        onCancel={() => setConfirmState(null)}
      />
    </div>
  );
};
