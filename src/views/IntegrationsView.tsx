import React, { useEffect, useState } from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  RefreshCw,
  ShieldCheck,
  Unlink,
  X,
} from 'lucide-react';
import { PlatformLogo, inferPlatformLogoId } from '../components/BrandLogos';
import { ChatWidgetPreview } from '../components/ChatWidgetPreview';
import type {
  IntegrationDescriptorClient,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface IntegrationsViewProps {
  workspace: WorkspaceConfig;
  products: Product[];
  integrations: IntegrationDescriptorClient[];
  loading: boolean;
  onRefreshStatus: () => Promise<void>;
  onUpdateWorkspace: (patch: Partial<WorkspaceConfig>) => void;
  onCaptureLead: (name: string, email: string) => void;
}

export const IntegrationsView: React.FC<IntegrationsViewProps> = ({
  workspace,
  products,
  integrations,
  loading,
  onRefreshStatus,
  onUpdateWorkspace,
  onCaptureLead,
}) => {
  const [tab, setTab] = useState<'center' | 'widget'>('center');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [oauthBusy, setOauthBusy] = useState(false);
  const [oauthFeedback, setOauthFeedback] = useState<{
    kind: 'success' | 'error';
    message: string;
  } | null>(null);
  const [copiedUri, setCopiedUri] = useState(false);

  const selected = selectedId
    ? integrations.find((item) => item.id === selectedId) || null
    : null;

  useEffect(() => {
    const handleMessage = (event: MessageEvent) => {
      const origin = event.origin || '';
      const isAllowedOrigin =
        origin === window.location.origin ||
        origin.endsWith('.run.app') ||
        origin.startsWith('http://localhost') ||
        origin.startsWith('http://127.0.0.1');
      if (!isAllowedOrigin || !event.data || typeof event.data !== 'object') {
        return;
      }

      const data = event.data as {
        type?: string;
        provider?: string;
        organizationName?: string | null;
        error?: string;
      };

      if (data.type === 'OAUTH_AUTH_SUCCESS' && data.provider === 'snapchat') {
        setOauthFeedback({
          kind: 'success',
          message: data.organizationName
            ? `Connected Snapchat Business (${data.organizationName}) via OAuth.`
            : 'Connected Snapchat Business via OAuth.',
        });
        void onRefreshStatus();
      } else if (data.type === 'OAUTH_AUTH_ERROR' && data.provider === 'snapchat') {
        setOauthFeedback({
          kind: 'error',
          message: data.error || 'Snapchat OAuth authorization did not complete.',
        });
      }
    };

    window.addEventListener('message', handleMessage);
    return () => window.removeEventListener('message', handleMessage);
  }, [onRefreshStatus]);

  const handleConnectSnapchat = async () => {
    setOauthBusy(true);
    setOauthFeedback(null);
    try {
      const res = await fetch('/api/oauth/snapchat/url');
      const json = (await res.json()) as { ok?: boolean; url?: string; error?: string };
      if (!res.ok || !json.url) {
        setOauthFeedback({
          kind: 'error',
          message:
            json.error ||
            'Configure SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET in Settings > Secrets before connecting.',
        });
        return;
      }

      const popup = window.open(
        json.url,
        'snapchat_oauth',
        'width=600,height=720,noopener=no'
      );
      if (!popup) {
        setOauthFeedback({
          kind: 'error',
          message: 'Popup was blocked by your browser. Please allow popups for this site and click Connect Snapchat again.',
        });
      }
    } catch {
      setOauthFeedback({
        kind: 'error',
        message: 'Could not reach the server to start Snapchat OAuth.',
      });
    } finally {
      setOauthBusy(false);
    }
  };

  const handleDisconnectSnapchat = async () => {
    setOauthBusy(true);
    setOauthFeedback(null);
    try {
      await fetch('/api/oauth/snapchat/disconnect', { method: 'POST' });
      setOauthFeedback({
        kind: 'success',
        message: 'Disconnected Snapchat OAuth session.',
      });
      await onRefreshStatus();
    } catch {
      setOauthFeedback({
        kind: 'error',
        message: 'Failed to disconnect Snapchat session.',
      });
    } finally {
      setOauthBusy(false);
    }
  };

  const handleCopyRedirectUri = async (uri: string) => {
    try {
      await navigator.clipboard.writeText(uri);
      setCopiedUri(true);
      setTimeout(() => setCopiedUri(false), 2000);
    } catch {
      // Fallback silently if clipboard permission denied
    }
  };

  const visible = integrations.filter(
    (item) => categoryFilter === 'all' || item.category === categoryFilter
  );

  const connectedCount = integrations.filter(
    (i) => i.status === 'connected' || i.status === 'ready'
  ).length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setTab('center')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'center'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Integration Center ({connectedCount}/{integrations.length} Active)
          </button>
          <button
            type="button"
            onClick={() => setTab('widget')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold ${
              tab === 'widget'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Website AI Chat Widget
          </button>
        </div>

        {tab === 'center' && (
          <button
            type="button"
            disabled={loading}
            onClick={onRefreshStatus}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Verify Live Server Status
          </button>
        )}
      </div>

      {tab === 'center' && (
        <>
          <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900/60 p-4 text-xs text-slate-600 dark:text-slate-300 flex items-start gap-2.5">
            <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400 shrink-0 mt-0.5" />
            <span>
              Honest Connection Policy: Statuses below reflect live server-side environment verification. Unconfigured APIs always display as <strong>Not Configured</strong> with full developer setup, OAuth, webhook, and testing instructions—never simulated as connected.
            </span>
          </div>

          {oauthFeedback && (
            <div
              className={`rounded-xl border p-3.5 text-xs flex items-center justify-between gap-3 ${
                oauthFeedback.kind === 'success'
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                  : 'border-rose-300 dark:border-rose-800 bg-rose-50 dark:bg-rose-950/30 text-rose-900 dark:text-rose-200'
              }`}
            >
              <span>{oauthFeedback.message}</span>
              <button
                type="button"
                onClick={() => setOauthFeedback(null)}
                aria-label="Dismiss notification"
                className="p-1 rounded hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}

          {/* Category Filter */}
          <div className="flex flex-wrap items-center gap-1.5">
            {(['all', 'commerce', 'fulfillment', 'messaging', 'advertising', 'analytics', 'ai', 'payments'] as const).map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium capitalize transition-colors ${
                  categoryFilter === cat
                    ? 'bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900'
                    : 'border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-400 hover:bg-slate-50 dark:hover:bg-slate-900'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>

          {/* Integrations Grid */}
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {visible.map((item) => {
              const isOk = item.status === 'connected' || item.status === 'ready';
              const isErr = item.status === 'error';
              return (
                <div
                  key={item.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-center gap-3 min-w-0">
                        <PlatformLogo id={inferPlatformLogoId(item.id)} size="md" withTile />
                        <div className="min-w-0">
                          <span className="block text-[11px] capitalize text-slate-500 dark:text-slate-400">
                            {item.category}
                          </span>
                          <h3 className="font-display text-sm font-semibold text-slate-950 dark:text-white leading-snug">
                            {item.name}
                          </h3>
                        </div>
                      </div>
                      <span
                        className={`inline-flex items-center gap-1 text-xs font-medium shrink-0 ${
                          isOk
                            ? 'text-emerald-700 dark:text-emerald-400'
                            : isErr
                              ? 'text-rose-700 dark:text-rose-400'
                              : 'text-amber-700 dark:text-amber-400'
                        }`}
                      >
                        {isOk ? <CheckCircle2 className="w-3.5 h-3.5" /> : <AlertCircle className="w-3.5 h-3.5" />}
                        {item.status === 'connected'
                          ? 'Connected'
                          : item.status === 'ready'
                            ? 'Ready'
                            : isErr
                              ? 'Config Error'
                              : 'Not Configured'}
                      </span>
                    </div>

                    <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{item.summary}</p>

                    {item.errorNotification && (
                      <p className="text-[11px] text-amber-800 dark:text-amber-300 pt-1">
                        Notice: {item.errorNotification}
                      </p>
                    )}
                    {item.lastSyncedAt && (
                      <p className="text-[11px] font-mono text-slate-400">
                        Last verified: {new Date(item.lastSyncedAt).toLocaleTimeString()}
                      </p>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                    {item.id === 'snapchat' ? (
                      item.oauthConnected ? (
                        <button
                          type="button"
                          disabled={oauthBusy}
                          onClick={handleDisconnectSnapchat}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-slate-300 dark:border-slate-700 text-[11px] font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                        >
                          <Unlink className="w-3 h-3" />
                          Disconnect
                        </button>
                      ) : (
                        <button
                          type="button"
                          disabled={oauthBusy}
                          onClick={handleConnectSnapchat}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 text-[11px] font-semibold hover:opacity-90 disabled:opacity-50"
                        >
                          <ExternalLink className="w-3 h-3" />
                          Connect Snapchat
                        </button>
                      )
                    ) : (
                      <span className="text-[11px] font-mono text-slate-500">
                        {item.envVars.length} env var{item.envVars.length === 1 ? '' : 's'}
                      </span>
                    )}
                    <button
                      type="button"
                      onClick={() => setSelectedId(item.id)}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                    >
                      Configure &amp; Setup Docs →
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        </>
      )}

      {tab === 'widget' && (
        <ChatWidgetPreview
          workspace={workspace}
          products={products}
          onUpdateWorkspace={onUpdateWorkspace}
          onCaptureLead={onCaptureLead}
        />
      )}

      {/* Detailed Integration Technical Blueprint Modal */}
      {selected && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="int-modal-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-4"
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-xl bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 p-6 space-y-5 text-xs">
            <div className="flex items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
              <div className="flex items-center gap-3.5">
                <PlatformLogo id={inferPlatformLogoId(selected.id)} size="lg" withTile />
                <div>
                  <p className="text-slate-500 capitalize">
                    {selected.category} · Status: {selected.status.replace('_', ' ')}
                  </p>
                  <h3 id="int-modal-title" className="font-display text-lg font-bold text-slate-950 dark:text-white mt-0.5">
                    {selected.name} — Production Integration Blueprint
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                aria-label="Close integration setup guide"
                className="p-1.5 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {selected.oauthRedirectUri && (
              <div className="rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/30 p-3.5 space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <p className="font-semibold text-blue-950 dark:text-blue-100">
                    Exact OAuth Redirect / Callback URI
                  </p>
                  <button
                    type="button"
                    onClick={() => handleCopyRedirectUri(selected.oauthRedirectUri!)}
                    className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-blue-300 dark:border-blue-700 bg-white dark:bg-slate-900 text-blue-800 dark:text-blue-200 font-semibold hover:bg-blue-50 dark:hover:bg-slate-800"
                  >
                    {copiedUri ? <Check className="w-3 h-3" /> : <Copy className="w-3 h-3" />}
                    {copiedUri ? 'Copied' : 'Copy URI'}
                  </button>
                </div>
                <p className="font-mono text-[11px] text-slate-900 dark:text-slate-100 break-all select-all">
                  {selected.oauthRedirectUri}
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Required Developer Account</p>
                <p className="text-slate-600 dark:text-slate-300">{selected.developerAccount}</p>
              </div>
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 dark:text-slate-100">Server Environment Variables</p>
                <p className="font-mono text-slate-700 dark:text-slate-300">{selected.envVars.join(', ')}</p>
              </div>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Required API Credentials</p>
              <ul className="space-y-0.5 text-slate-600 dark:text-slate-300">
                {selected.requiredCredentials.map((c) => <li key={c}>· {c}</li>)}
              </ul>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Required Permissions / Scopes</p>
              <p className="font-mono text-slate-600 dark:text-slate-300">{selected.requiredPermissions.join(' · ')}</p>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">OAuth Configuration</p>
              <p className="text-slate-600 dark:text-slate-300 break-all">{selected.oauthConfiguration}</p>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Webhook Configuration</p>
              <p className="font-mono text-slate-600 dark:text-slate-300 break-all">{selected.webhookConfiguration}</p>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Step-by-Step Setup Instructions</p>
              <ol className="list-decimal list-inside space-y-1 text-slate-600 dark:text-slate-300">
                {selected.setupInstructions.map((s, idx) => <li key={idx}>{s}</li>)}
              </ol>
            </div>

            <div className="space-y-1">
              <p className="font-semibold text-slate-900 dark:text-slate-100">Testing Procedures</p>
              <ul className="space-y-0.5 text-slate-600 dark:text-slate-300">
                {selected.testingProcedures.map((tItem, idx) => <li key={idx}>· {tItem}</li>)}
              </ul>
            </div>

            <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-3 space-y-1">
              <p className="font-semibold text-amber-900 dark:text-amber-200">Known API Restrictions &amp; Compliance</p>
              <ul className="space-y-0.5 text-amber-900 dark:text-amber-200">
                {selected.knownRestrictions.map((r, idx) => <li key={idx}>· {r}</li>)}
              </ul>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              {selected.id === 'snapchat' && (
                selected.oauthConnected ? (
                  <button
                    type="button"
                    disabled={oauthBusy}
                    onClick={handleDisconnectSnapchat}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 disabled:opacity-50"
                  >
                    <Unlink className="w-3.5 h-3.5" />
                    Disconnect Snapchat
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={oauthBusy}
                    onClick={handleConnectSnapchat}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white font-semibold hover:bg-blue-800 disabled:opacity-50"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    Connect Snapchat
                  </button>
                )
              )}
              <button
                type="button"
                onClick={() => setSelectedId(null)}
                className="px-4 py-2 rounded-lg bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 font-semibold"
              >
                Close Blueprint
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
