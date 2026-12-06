import React, { useState } from 'react';
import { Copy, Check, MessageSquare, Send, ExternalLink, UserCheck } from 'lucide-react';
import type { Product, WorkspaceConfig } from '../types/saas';

interface ChatWidgetPreviewProps {
  workspace: WorkspaceConfig;
  products: Product[];
  onUpdateWorkspace: (patch: Partial<WorkspaceConfig>) => void;
  onCaptureLead: (name: string, email: string) => void;
}

export const ChatWidgetPreview: React.FC<ChatWidgetPreviewProps> = ({
  workspace,
  products,
  onUpdateWorkspace,
  onCaptureLead,
}) => {
  const [messages, setMessages] = useState<{ sender: 'bot' | 'visitor'; text: string }[]>([
    { sender: 'bot', text: workspace.widgetGreeting },
  ]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [leadName, setLeadName] = useState('');
  const [leadEmail, setLeadEmail] = useState('');
  const [leadSaved, setLeadSaved] = useState(false);

  const origin = typeof window !== 'undefined' ? window.location.origin : 'https://your-yahivo-domain.com';
  const embedSnippet = `<!-- YAHIVO Website AI Chat Widget (${workspace.businessName}) -->
<script>
  window.YahivoWidgetConfig = {
    workspaceId: "${workspace.id}",
    storeDomain: "${workspace.storeDomain}",
    brandColor: "${workspace.widgetColor}",
    whatsappFallback: "${workspace.whatsappNumber}",
    apiEndpoint: "${origin}/api/widget/chat"
  };
</script>
<script async src="${origin}/widget-loader.js"></script>`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(embedSnippet);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      setCopied(false);
    }
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = input.trim();
    if (!trimmed || loading) return;

    setErrorMsg(null);
    const nextHistory = [...messages, { sender: 'visitor' as const, text: trimmed }];
    setMessages(nextHistory);
    setInput('');
    setLoading(true);

    try {
      const res = await fetch('/api/widget/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: trimmed,
          storeName: workspace.businessName,
          storeDomain: workspace.storeDomain,
          shippingPolicy: workspace.shippingPolicy,
          returnPolicy: workspace.returnPolicy,
          history: nextHistory.map((m) => ({
            sender: m.sender === 'visitor' ? 'customer' : 'ai',
            text: m.text,
          })),
          catalog: products.map((p) => ({
            sku: p.sku,
            title: p.title,
            price: p.price,
            inventory: p.inventory,
            variants: p.variants,
            url: p.url,
          })),
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setErrorMsg(json.error || 'Could not reach AI chat service.');
      } else {
        setMessages((prev) => [...prev, { sender: 'bot', text: json.data?.reply || 'No response returned.' }]);
      }
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Network error calling chat widget API.');
    } finally {
      setLoading(false);
    }
  };

  const handleLeadSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!leadName.trim() || !leadEmail.includes('@')) return;
    onCaptureLead(leadName.trim(), leadEmail.trim());
    setLeadSaved(true);
    setLeadName('');
    setLeadEmail('');
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
      {/* Configuration & Embed Code */}
      <div className="lg:col-span-7 space-y-6">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5">
          <div>
            <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
              Widget Branding & Routing
            </h3>
            <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
              Customize colors, bilingual greeting copy, and WhatsApp escalation before installing on Shopify or external storefronts.
            </p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label htmlFor="widget-color" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Primary Brand Color
              </label>
              <div className="flex items-center gap-3">
                <input
                  id="widget-color"
                  type="color"
                  value={workspace.widgetColor}
                  onChange={(e) => onUpdateWorkspace({ widgetColor: e.target.value })}
                  className="h-10 w-12 rounded border border-slate-300 dark:border-slate-700 bg-transparent cursor-pointer"
                />
                <input
                  type="text"
                  aria-label="Brand color hex"
                  value={workspace.widgetColor}
                  onChange={(e) => onUpdateWorkspace({ widgetColor: e.target.value })}
                  className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
                />
              </div>
            </div>

            <div className="space-y-1.5">
              <label htmlFor="widget-whatsapp" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                WhatsApp Escalation Number
              </label>
              <input
                id="widget-whatsapp"
                type="text"
                value={workspace.whatsappNumber}
                onChange={(e) => onUpdateWorkspace({ whatsappNumber: e.target.value })}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono text-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <label htmlFor="widget-greeting" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
              Welcome Message (English / Arabic supported automatically)
            </label>
            <textarea
              id="widget-greeting"
              rows={2}
              value={workspace.widgetGreeting}
              onChange={(e) => onUpdateWorkspace({ widgetGreeting: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100"
            />
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4">
          <div className="flex items-center justify-between gap-4">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Shopify & External Website Embed Snippet
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                Paste before &lt;/body&gt; in Shopify Online Store &gt; Themes &gt; Edit code &gt; layout/theme.liquid
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopy}
              className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors whitespace-nowrap shrink-0"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : <Copy className="w-3.5 h-3.5" />}
              {copied ? 'Copied' : 'Copy Snippet'}
            </button>
          </div>
          <pre className="overflow-x-auto rounded-lg bg-slate-950 text-slate-200 p-4 text-xs font-mono leading-relaxed">
            {embedSnippet}
          </pre>
          <ol className="list-decimal list-inside space-y-1.5 text-xs text-slate-600 dark:text-slate-400">
            <li>Open Shopify Admin, go to Online Store &gt; Themes &gt; Actions &gt; Edit code.</li>
            <li>Open <span className="font-mono">layout/theme.liquid</span> and paste the script above right before the closing <span className="font-mono">&lt;/body&gt;</span> tag.</li>
            <li>Save changes; the responsive chat launcher automatically adapts to mobile, desktop, and Arabic RTL storefronts.</li>
          </ol>
        </div>
      </div>

      {/* Live Interactive Storefront Simulator */}
      <div className="lg:col-span-5">
        <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden flex flex-col h-[560px]">
          <div
            className="px-5 py-4 text-white flex items-center justify-between"
            style={{ backgroundColor: workspace.widgetColor }}
          >
            <div className="flex items-center gap-2.5">
              <MessageSquare className="w-4 h-4 shrink-0" />
              <div>
                <p className="text-sm font-semibold leading-tight">{workspace.businessName} Concierge</p>
                <p className="text-xs opacity-85">Live Storefront AI Widget Preview</p>
              </div>
            </div>
            <a
              href={`https://wa.me/${workspace.whatsappNumber.replace(/[^0-9]/g, '')}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 text-xs font-medium underline underline-offset-2 opacity-90 hover:opacity-100 whitespace-nowrap shrink-0"
            >
              WhatsApp <ExternalLink className="w-3 h-3" />
            </a>
          </div>

          <div className="flex-1 overflow-y-auto p-4 space-y-3 bg-slate-50 dark:bg-slate-950">
            {messages.map((m, idx) => (
              <div
                key={idx}
                className={`flex ${m.sender === 'visitor' ? 'justify-end' : 'justify-start'}`}
              >
                <div
                  className={`max-w-[85%] rounded-xl px-3.5 py-2.5 text-sm leading-relaxed ${
                    m.sender === 'visitor'
                      ? 'bg-blue-700 text-white'
                      : 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-800 dark:text-slate-100'
                  }`}
                >
                  {m.text}
                </div>
              </div>
            ))}
            {loading && (
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Checking {workspace.businessName} catalog and policies…
              </div>
            )}
            {errorMsg && (
              <div className="rounded-lg border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 p-3 text-xs text-red-700 dark:text-red-300">
                {errorMsg}
              </div>
            )}
          </div>

          {/* Lead capture strip */}
          <form
            onSubmit={handleLeadSubmit}
            className="px-4 py-2.5 border-t border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900/60 flex items-center gap-2"
          >
            {leadSaved ? (
              <p className="text-xs text-emerald-700 dark:text-emerald-400 flex items-center gap-1.5">
                <UserCheck className="w-3.5 h-3.5" /> Lead saved to Customers list.
              </p>
            ) : (
              <>
                <input
                  type="text"
                  aria-label="Visitor name for lead capture"
                  placeholder="Name"
                  value={leadName}
                  onChange={(e) => setLeadName(e.target.value)}
                  className="w-24 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
                <input
                  type="email"
                  aria-label="Visitor email for lead capture"
                  placeholder="Email for restock / follow-up"
                  value={leadEmail}
                  onChange={(e) => setLeadEmail(e.target.value)}
                  className="flex-1 min-w-0 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2 py-1 text-xs text-slate-900 dark:text-slate-100"
                />
                <button
                  type="submit"
                  className="px-2.5 py-1 text-xs font-medium rounded bg-slate-900 dark:bg-slate-100 text-white dark:text-slate-900 whitespace-nowrap shrink-0"
                >
                  Save Lead
                </button>
              </>
            )}
          </form>

          <form
            onSubmit={handleSend}
            className="p-3 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center gap-2"
          >
            <input
              type="text"
              aria-label="Ask the storefront chat widget"
              placeholder="Try: Is the Meridian Watch in stock? Or ask in Arabic…"
              value={input}
              onChange={(e) => setInput(e.target.value)}
              className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
            />
            <button
              type="submit"
              disabled={loading || !input.trim()}
              aria-label="Send chat widget message"
              className="p-2.5 rounded-lg bg-blue-700 text-white hover:bg-blue-800 disabled:opacity-40 transition-colors"
            >
              <Send className="w-4 h-4" />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};
