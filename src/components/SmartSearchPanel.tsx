import React, { useMemo, useState } from 'react';
import { Image as ImageIcon, Search, Sparkles, Upload, X } from 'lucide-react';
import type { AdCampaign, Product, WorkspaceConfig } from '../types/saas';

interface SmartSearchPanelProps {
  workspace: WorkspaceConfig;
  products: Product[];
  campaigns: AdCampaign[];
}

interface SearchCatalogItem {
  id: string;
  kind: 'product' | 'campaign' | 'policy';
  title: string;
  subtitle: string;
  text: string;
  price?: number;
  stock?: number;
  image?: string;
  meta?: string;
}

interface SearchResultRow {
  item: SearchCatalogItem;
  score: number;
  matchPercent: number;
}

const SAMPLE_QUERIES = [
  'Luxury weekend travel bag with brass hardware',
  'Evening woody oud fragrance running low on stock',
  'Executive timepiece gift under $300',
  'What is our return and international shipping policy?',
];

export const SmartSearchPanel: React.FC<SmartSearchPanelProps> = ({
  workspace,
  products,
  campaigns,
}) => {
  const [queryText, setQueryText] = useState(SAMPLE_QUERIES[0]);
  const [refImage, setRefImage] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [filterKind, setFilterKind] = useState<'all' | 'product' | 'campaign' | 'policy'>('all');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState<{ modelUsed: string; queryMode: string; dimensions: number } | null>(null);
  const [results, setResults] = useState<SearchResultRow[]>([]);

  const indexedItems = useMemo<SearchCatalogItem[]>(() => {
    const productItems: SearchCatalogItem[] = products.map((p) => ({
      id: `prod-${p.id}`,
      kind: 'product',
      title: p.title,
      subtitle: `${p.collection} · SKU ${p.sku}`,
      text: `${p.title}. ${p.description}. Category: ${p.collection}. Price: $${p.price}. Stock available: ${p.inventory} units. Variants: ${p.variants.join(', ')}.`,
      price: p.price,
      stock: p.inventory,
      image: p.image,
      meta: `$${p.price.toFixed(2)} · ${p.inventory} in stock`,
    }));

    const campaignItems: SearchCatalogItem[] = campaigns.map((c) => ({
      id: `camp-${c.id}`,
      kind: 'campaign',
      title: c.name,
      subtitle: `${c.platform} · ${c.status}`,
      text: `Advertising campaign ${c.name} on ${c.platform}. Objective: ${c.objective}. Audience: ${c.audience}. Headline: ${c.headline}. Copy: ${c.caption}. Max budget $${c.maxBudgetUsd}.`,
      meta: `${c.platform} · $${c.maxBudgetUsd} budget`,
    }));

    const policyItems: SearchCatalogItem[] = [
      {
        id: 'policy-shipping',
        kind: 'policy',
        title: 'Store Shipping & Delivery Policy',
        subtitle: workspace.storeDomain,
        text: workspace.shippingPolicy,
        meta: 'Store Operations Policy',
      },
      {
        id: 'policy-returns',
        kind: 'policy',
        title: 'Returns, Exchanges & Refund Governance',
        subtitle: workspace.storeDomain,
        text: workspace.returnPolicy,
        meta: 'Customer Service Policy',
      },
      {
        id: 'policy-brand',
        kind: 'policy',
        title: 'Brand Voice & AI Grounding Rules',
        subtitle: workspace.businessName,
        text: workspace.brandVoice,
        meta: 'Brand Guidelines',
      },
    ];

    return [...productItems, ...campaignItems, ...policyItems];
  }, [products, campaigns, workspace]);

  const handleImageUpload = (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Only PNG, JPEG, and WebP images are supported for visual matching.');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setRefImage({ base64: reader.result, mimeType: file.type, name: file.name });
        setError(null);
      }
    };
    reader.readAsDataURL(file);
  };

  const runSearch = async (overrideText?: string) => {
    const q = (overrideText ?? queryText).trim();
    if (!q && !refImage) return;
    if (overrideText !== undefined) setQueryText(overrideText);

    setBusy(true);
    setError(null);
    try {
      const targetItems =
        filterKind === 'all' ? indexedItems : indexedItems.filter((it) => it.kind === filterKind);
      const res = await fetch('/api/ai/smart-search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId: workspace.id,
          queryText: q,
          queryImageBase64: refImage?.base64,
          queryImageMimeType: refImage?.mimeType,
          items: targetItems,
          topK: 9,
        }),
      });
      const json = await res.json();
      if (!res.ok || !Array.isArray(json.results)) {
        throw new Error(json.error || 'Semantic search failed.');
      }
      setMeta({
        modelUsed: json.modelUsed,
        queryMode: json.queryMode,
        dimensions: json.dimensions,
      });
      setResults(json.results);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to run gemini-embedding-2 semantic search.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              MULTIMODAL EMBEDDINGS · GEMINI-EMBEDDING-2
            </span>
            <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white flex items-center gap-2">
              <Search className="w-5 h-5 text-[#2563eb]" />
              Smart Semantic Search &amp; Visual Catalog Match
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Search across {products.length} Shopify products, {campaigns.length} campaigns, and store policies by
              meaning or uploaded reference photo using cosine similarity over{' '}
              <span className="font-mono text-xs">gemini-embedding-2</span> vectors.
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            {(['all', 'product', 'campaign', 'policy'] as const).map((kind) => (
              <button
                key={kind}
                type="button"
                onClick={() => setFilterKind(kind)}
                className={`px-3 py-1.5 rounded-md text-xs font-medium capitalize border transition-colors ${
                  filterKind === kind
                    ? 'bg-[#1a1a1a] dark:bg-[#2563eb] text-white border-[#1a1a1a] dark:border-[#2563eb]'
                    : 'bg-white dark:bg-slate-950 text-slate-600 dark:text-slate-300 border-[#e5e7eb] dark:border-slate-700 hover:border-[#2563eb]'
                }`}
              >
                {kind === 'all' ? 'All Corpus' : `${kind}s`}
              </button>
            ))}
          </div>
        </div>

        <form
          onSubmit={(e) => {
            e.preventDefault();
            runSearch();
          }}
          className="flex flex-col sm:flex-row gap-2.5"
        >
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Describe what a shopper is looking for in English or Arabic…"
              className="w-full rounded-md border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 pl-10 pr-4 py-2.5 text-sm text-[#1a1a1a] dark:text-white focus:outline-none focus:border-[#2563eb]"
            />
          </div>

          <label className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 rounded-md border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-950 text-xs font-medium cursor-pointer hover:border-[#2563eb] shrink-0">
            <Upload className="w-3.5 h-3.5" />
            {refImage ? 'Change Photo' : 'Visual Match'}
            <input
              type="file"
              accept="image/png,image/jpeg,image/webp"
              className="hidden"
              onChange={(e) => handleImageUpload(e.target.files?.[0])}
            />
          </label>

          <button
            type="submit"
            disabled={busy || (!queryText.trim() && !refImage)}
            className="inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 shrink-0"
          >
            <Sparkles className="w-3.5 h-3.5" />
            {busy ? 'Embedding & Ranking…' : 'Search & Match'}
          </button>
        </form>

        {refImage && (
          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-md bg-blue-50 dark:bg-blue-950/40 text-xs text-[#2563eb] dark:text-blue-300">
            <ImageIcon className="w-3.5 h-3.5" />
            <span>Reference image attached: {refImage.name}</span>
            <button type="button" onClick={() => setRefImage(null)} aria-label="Clear reference image">
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {/* Quick semantic query chips */}
        <div className="flex flex-wrap gap-2">
          {SAMPLE_QUERIES.map((sq) => (
            <button
              key={sq}
              type="button"
              onClick={() => runSearch(sq)}
              className="px-3 py-1 rounded border border-[#e5e7eb] dark:border-slate-800 bg-[#f8f9fa] dark:bg-slate-950 text-[11px] text-slate-600 dark:text-slate-300 hover:border-[#2563eb] hover:text-[#2563eb] transition-colors"
            >
              {sq}
            </button>
          ))}
        </div>

        {error && (
          <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>
        )}
      </div>

      {/* Ranked Vector Results */}
      {results.length > 0 && (
        <div className="space-y-3">
          {meta && (
            <div className="flex items-center justify-between text-xs text-slate-500 font-mono">
              <span>
                MODEL: {meta.modelUsed} · MODE: {meta.queryMode.toUpperCase()} · {meta.dimensions}D VECTORS
              </span>
              <span>{results.length} RANKED MATCHES</span>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {results.map((row, idx) => (
              <div
                key={row.item.id}
                className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
                      #{idx + 1} · {row.item.kind}
                    </span>
                    <span className="font-mono text-xs font-semibold tabular-nums text-[#2563eb]">
                      {row.matchPercent.toFixed(1)}% match
                    </span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                    <div
                      className="h-full bg-[#2563eb]"
                      style={{ width: `${Math.min(100, Math.max(4, row.matchPercent))}%` }}
                    />
                  </div>

                  <div>
                    <h3 className="font-display text-sm font-semibold text-[#1a1a1a] dark:text-white">
                      {row.item.title}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">{row.item.subtitle}</p>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed line-clamp-3">
                    {row.item.text}
                  </p>
                </div>

                {row.item.meta && (
                  <div className="pt-3 border-t border-[#e5e7eb] dark:border-slate-800 flex items-center justify-between text-[11px] font-mono text-slate-500">
                    <span>{row.item.meta}</span>
                    <span>cos={row.score.toFixed(3)}</span>
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
