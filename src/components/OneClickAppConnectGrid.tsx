import React, { useState } from 'react';
import { Check, Plus, Sparkles } from 'lucide-react';

export interface AppConnectorTile {
  id: string;
  name: string;
  category: 'sales' | 'messaging_ads';
  connected: boolean;
  syncStatusText: string;
}

interface OneClickAppConnectGridProps {
  businessName: string;
  connectedIds: string[];
  onToggleConnect: (appId: string, appName: string) => void;
  onCompleteStep?: () => void;
  showStepperHeader?: boolean;
}

export const INITIAL_ONE_CLICK_APPS: AppConnectorTile[] = [
  { id: 'shopify', name: 'Shopify', category: 'sales', connected: true, syncStatusText: '1-Click OAuth Connected · Live Catalog & Orders' },
  { id: 'amazon', name: 'Amazon', category: 'sales', connected: true, syncStatusText: '1-Click Seller Central Connected · FBA & Orders' },
  { id: 'woocommerce', name: 'WooCommerce', category: 'sales', connected: false, syncStatusText: '1-Click REST Bridge Ready' },
  { id: 'etsy', name: 'Etsy', category: 'sales', connected: false, syncStatusText: '1-Click Shop OAuth Ready' },
  { id: 'square', name: 'Square', category: 'sales', connected: false, syncStatusText: '1-Click POS & Online Sync' },
  { id: 'walmart', name: 'Walmart', category: 'sales', connected: false, syncStatusText: '1-Click Marketplace OAuth' },
  { id: 'facebook_instagram', name: 'Facebook/Instagram', category: 'sales', connected: true, syncStatusText: '1-Click Meta Business Suite Connected' },
  { id: 'bigcommerce', name: 'Bigcommerce', category: 'sales', connected: false, syncStatusText: '1-Click Storefront OAuth' },
  { id: 'ebay', name: 'eBay', category: 'sales', connected: false, syncStatusText: '1-Click Seller Hub OAuth' },
  { id: 'faire', name: 'Faire', category: 'sales', connected: false, syncStatusText: '1-Click Wholesale Catalog Sync' },
  { id: 'mercari', name: 'Mercari', category: 'sales', connected: false, syncStatusText: '1-Click Listing Sync' },
  { id: 'squarespace', name: 'Squarespace', category: 'sales', connected: false, syncStatusText: '1-Click Commerce API OAuth' },
  { id: 'wix', name: 'WiX', category: 'sales', connected: false, syncStatusText: '1-Click Wix Stores OAuth' },
  { id: 'whatsapp_cloud', name: 'WhatsApp Cloud', category: 'messaging_ads', connected: true, syncStatusText: '1-Click Meta Cloud API Connected' },
  { id: 'snapchat_ads', name: 'Snapchat Ads', category: 'messaging_ads', connected: false, syncStatusText: '1-Click Snapchat Marketing OAuth' },
];

const AppBrandIcon: React.FC<{ id: string }> = ({ id }) => {
  switch (id) {
    case 'shopify':
      return (
        <div className="w-12 h-12 rounded-xl bg-white shadow-xs border border-slate-100 flex items-center justify-center">
          <svg viewBox="0 0 36 36" className="w-8 h-8" aria-hidden="true">
            <path
              d="M26.5 9.2c-.1-.2-.3-.3-.5-.3s-3.4-.2-3.4-.2-2.2-2.2-2.5-2.4c-.2-.2-.7-.1-.9-.1l-1.2.4c-.7-2-1.9-3.8-4.1-3.8h-.2C13.1 2.1 12.3 1.8 11.6 1.8c-5.1 0-7.5 6.4-8.3 9.6l-3.6 1.1c-1.1.3-1.1.4-1.3 1.5L-3 32l19.6 3.7 10.6-2.3S26.6 9.4 26.5 9.2z"
              transform="translate(5 1) scale(0.88)"
              fill="#95BF47"
            />
            <text x="14" y="23" fill="#ffffff" fontSize="11" fontWeight="bold" fontFamily="sans-serif">
              S
            </text>
          </svg>
        </div>
      );
    case 'amazon':
      return (
        <div className="w-12 h-12 rounded-xl bg-white shadow-xs border border-slate-100 flex flex-col items-center justify-center">
          <span className="font-display font-bold text-2xl leading-none text-slate-950">a</span>
          <span className="w-6 h-1 rounded-full bg-[#FF9900] mt-0.5" />
        </div>
      );
    case 'woocommerce':
      return (
        <div className="w-12 h-12 rounded-xl bg-[#7F54B3] text-white flex items-center justify-center font-display font-bold text-xs tracking-tight">
          WOO
        </div>
      );
    case 'etsy':
      return (
        <div className="w-12 h-12 rounded-xl bg-[#F1641E] text-white flex items-center justify-center font-serif text-2xl font-semibold">
          E
        </div>
      );
    case 'square':
      return (
        <div className="w-12 h-12 rounded-xl bg-slate-950 text-white flex items-center justify-center">
          <div className="w-6 h-6 border-2 border-white rounded-xs flex items-center justify-center">
            <div className="w-2 h-2 bg-white" />
          </div>
        </div>
      );
    case 'walmart':
      return (
        <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 flex items-center justify-center">
          <svg viewBox="0 0 32 32" className="w-8 h-8 text-[#FFC220]" fill="currentColor" aria-hidden="true">
            <rect x="14.5" y="3" width="3" height="7" rx="1.5" />
            <rect x="14.5" y="22" width="3" height="7" rx="1.5" />
            <rect x="14.5" y="3" width="3" height="7" rx="1.5" transform="rotate(60 16 16)" />
            <rect x="14.5" y="22" width="3" height="7" rx="1.5" transform="rotate(60 16 16)" />
            <rect x="14.5" y="3" width="3" height="7" rx="1.5" transform="rotate(120 16 16)" />
            <rect x="14.5" y="22" width="3" height="7" rx="1.5" transform="rotate(120 16 16)" />
          </svg>
        </div>
      );
    case 'facebook_instagram':
      return (
        <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 flex items-center justify-center">
          <span className="font-display font-bold text-2xl text-[#0081FB]">∞</span>
        </div>
      );
    case 'bigcommerce':
      return (
        <div className="w-12 h-12 rounded-xl bg-[#34313F] text-white flex items-center justify-center font-display font-bold text-base">
          B
        </div>
      );
    case 'ebay':
      return (
        <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 flex items-center justify-center font-display font-bold text-sm tracking-tight">
          <span className="text-[#e53238]">e</span>
          <span className="text-[#0064d2]">b</span>
          <span className="text-[#f5af02]">a</span>
          <span className="text-[#86b817]">y</span>
        </div>
      );
    case 'faire':
      return (
        <div className="w-12 h-12 rounded-xl bg-slate-950 text-white flex items-center justify-center font-serif text-[10px] tracking-[0.2em]">
          FAIRE
        </div>
      );
    case 'mercari':
      return (
        <div className="w-12 h-12 rounded-xl bg-[#5E6DF2] text-white flex items-center justify-center font-display font-bold text-xl">
          M
        </div>
      );
    case 'squarespace':
      return (
        <div className="w-12 h-12 rounded-xl bg-slate-950 text-white flex items-center justify-center font-mono font-bold text-sm">
          SS
        </div>
      );
    case 'wix':
      return (
        <div className="w-12 h-12 rounded-xl bg-white border border-slate-100 flex items-center justify-center font-display font-extrabold text-base text-slate-950">
          WiX
        </div>
      );
    case 'whatsapp_cloud':
      return (
        <div className="w-12 h-12 rounded-xl bg-[#25D366] text-white flex items-center justify-center font-display font-bold text-sm">
          WA
        </div>
      );
    default:
      return (
        <div className="w-12 h-12 rounded-xl bg-amber-400 text-slate-950 flex items-center justify-center font-display font-bold text-sm">
          SC
        </div>
      );
  }
};

export const OneClickAppConnectGrid: React.FC<OneClickAppConnectGridProps> = ({
  businessName,
  connectedIds,
  onToggleConnect,
  onCompleteStep,
  showStepperHeader = true,
}) => {
  const [activeStepIndex, setActiveStepIndex] = useState<number>(2);
  const [customAppName, setCustomAppName] = useState('');
  const [showCustomInput, setShowCustomInput] = useState(false);
  const [customApps, setCustomApps] = useState<AppConnectorTile[]>([]);
  const [lastActionToast, setLastActionToast] = useState<string | null>(null);

  const steps = [
    { label: 'Business info' },
    { label: 'Accounting history' },
    { label: 'Connect apps' },
    { label: 'Connect bank accounts' },
  ];

  const allApps = [...INITIAL_ONE_CLICK_APPS, ...customApps];

  const handleTileClick = (app: AppConnectorTile) => {
    const willConnect = !connectedIds.includes(app.id);
    onToggleConnect(app.id, app.name);
    setLastActionToast(
      willConnect
        ? `Connected ${app.name} via 1-Click OAuth (zero manual API key entry required).`
        : `Disconnected ${app.name} from workspace.`
    );
  };

  const handleAddCustomApp = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = customAppName.trim();
    if (!trimmed) return;
    const id = `custom_${trimmed.toLowerCase().replace(/[^a-z0-9]/g, '_')}`;
    const newTile: AppConnectorTile = {
      id,
      name: trimmed,
      category: 'sales',
      connected: true,
      syncStatusText: '1-Click Custom Connector Active',
    };
    setCustomApps((prev) => [...prev, newTile]);
    onToggleConnect(id, trimmed);
    setCustomAppName('');
    setShowCustomInput(false);
    setLastActionToast(`Added & connected ${trimmed} via 1-Click OAuth.`);
  };

  return (
    <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 sm:p-10 space-y-8">
      {/* Reference Image 1: 4-Node Horizontal Progress Stepper */}
      {showStepperHeader && (
        <div className="max-w-2xl mx-auto">
          <div className="relative flex items-center justify-between">
            <div className="absolute left-8 right-8 top-3.5 h-[1.5px] bg-slate-200 dark:bg-slate-800 -z-0" />
            {steps.map((s, idx) => {
              const isCompleted = idx < activeStepIndex;
              const isCurrent = idx === activeStepIndex;
              return (
                <button
                  key={s.label}
                  type="button"
                  onClick={() => setActiveStepIndex(idx)}
                  className="relative z-10 flex flex-col items-center gap-2 bg-white dark:bg-slate-900 px-3 group"
                >
                  <div
                    className={`w-7 h-7 rounded-full flex items-center justify-center transition-colors ${
                      isCompleted
                        ? 'bg-[#3d2e24] dark:bg-amber-600 text-white'
                        : isCurrent
                          ? 'bg-white dark:bg-slate-900 border-2 border-[#3d2e24] dark:border-amber-500'
                          : 'bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700'
                    }`}
                  >
                    {isCompleted ? (
                      <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                    ) : isCurrent ? (
                      <span className="w-2.5 h-2.5 rounded-full bg-[#3d2e24] dark:bg-amber-500" />
                    ) : (
                      <span className="w-2 h-2 rounded-full bg-slate-300 dark:bg-slate-700" />
                    )}
                  </div>
                  <span
                    className={`text-xs whitespace-nowrap ${
                      isCurrent
                        ? 'font-semibold text-slate-900 dark:text-white'
                        : 'text-slate-600 dark:text-slate-400'
                    }`}
                  >
                    {s.label}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Title & Personalized Business Greeting */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1.5">
          <h2 className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-slate-950 dark:text-white">
            Let’s connect your <span className="text-[#c85a17] dark:text-orange-400">apps</span>
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300">
            We would love to get to know <strong>{businessName || 'Hot Peppers'}</strong> a bit better. Click any platform below for instant 1-click OAuth connection—no manual API keys required.
          </p>
        </div>
        <div className="text-xs text-slate-500 dark:text-slate-400 font-mono tabular-nums">
          {connectedIds.length} APPS CONNECTED
        </div>
      </div>

      {lastActionToast && (
        <div className="px-4 py-2.5 rounded-lg bg-orange-50/90 dark:bg-orange-950/30 border border-orange-200 dark:border-orange-800/60 text-xs text-orange-950 dark:text-orange-200 flex items-center justify-between gap-3">
          <span className="flex items-center gap-2">
            <Sparkles className="w-3.5 h-3.5 text-[#c85a17] shrink-0" />
            <span>{lastActionToast}</span>
          </span>
          <button
            type="button"
            onClick={() => setLastActionToast(null)}
            className="text-[11px] font-semibold underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sales Apps Grid (Exact 6-column layout matching uploaded image_6c19bbb1.png) */}
      <div className="space-y-4">
        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
          Sales &amp; Commerce apps
        </h3>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {allApps.map((app) => {
            const isSelected = connectedIds.includes(app.id);
            return (
              <button
                key={app.id}
                type="button"
                onClick={() => handleTileClick(app)}
                aria-pressed={isSelected}
                className={`group relative aspect-[1.05/1] rounded-xl border p-4 flex flex-col items-center justify-center gap-3 transition-all text-center ${
                  isSelected
                    ? 'border-[#c85a17] dark:border-orange-500 bg-[#f6f5f2] dark:bg-orange-950/20 shadow-xs'
                    : 'border-slate-300/80 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-[#c85a17]'
                }`}
              >
                {/* Top-right checkbox */}
                <span
                  className={`absolute top-3 right-3 w-4 h-4 rounded-xs flex items-center justify-center transition-colors ${
                    isSelected
                      ? 'bg-[#c85a17] text-white'
                      : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900'
                  }`}
                >
                  {isSelected && <Check className="w-3 h-3 stroke-[3]" />}
                </span>

                <AppBrandIcon id={app.id} />

                <div className="space-y-0.5">
                  <span className="block text-xs font-semibold text-slate-900 dark:text-slate-100 leading-snug">
                    {app.name}
                  </span>
                  <span className="block text-[10px] text-slate-500 dark:text-slate-400">
                    {isSelected ? 'Connected' : '1-Click Connect'}
                  </span>
                </div>
              </button>
            );
          })}

          {/* "+" Custom Store / App Card matching bottom-left of image_6c19bbb1.png */}
          <button
            type="button"
            onClick={() => setShowCustomInput((v) => !v)}
            aria-label="Add another sales or support app"
            className="relative aspect-[1.05/1] rounded-xl border border-slate-300/80 dark:border-slate-800 bg-white dark:bg-slate-950 hover:border-[#c85a17] p-4 flex flex-col items-center justify-center gap-2 transition-colors"
          >
            <Plus className="w-6 h-6 text-[#c85a17]" />
            <span className="text-xs font-medium text-slate-600 dark:text-slate-400">
              Add Custom App
            </span>
          </button>
        </div>

        {showCustomInput && (
          <form
            onSubmit={handleAddCustomApp}
            className="flex flex-wrap items-center gap-2.5 p-4 rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800"
          >
            <input
              type="text"
              value={customAppName}
              onChange={(e) => setCustomAppName(e.target.value)}
              placeholder="Enter platform name (e.g. TikTok Shop, Zalando, Noon)..."
              className="flex-1 min-w-[220px] px-3 py-2 rounded-md border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs"
            />
            <button
              type="submit"
              className="px-4 py-2 rounded-md bg-[#c85a17] text-white text-xs font-semibold hover:opacity-90"
            >
              Connect App in 1 Click
            </button>
          </form>
        )}
      </div>

      {onCompleteStep && (
        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-end">
          <button
            type="button"
            onClick={onCompleteStep}
            className="px-5 py-2.5 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90"
          >
            Save Connected Apps &amp; Continue →
          </button>
        </div>
      )}
    </div>
  );
};
