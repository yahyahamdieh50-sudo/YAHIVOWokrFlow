import React, { useMemo, useState } from 'react';
import {
  Bot,
  Search,
  Send,
  ShieldAlert,
  UserCheck,
  AlertCircle,
  CheckCircle2,
  Sparkles,
} from 'lucide-react';
import { PlatformLogo } from '../components/BrandLogos';
import { evaluateAiQuota } from '../lib/analyticsMath';
import { validateWhatsAppOutboundCompliance } from '../lib/workflowEngine';
import type {
  AIAgentMode,
  AIProviderId,
  ChannelType,
  Conversation,
  Customer,
  Order,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface InboxViewProps {
  workspace: WorkspaceConfig;
  conversations: Conversation[];
  products: Product[];
  orders: Order[];
  customers: Customer[];
  onUpdateWorkspace: (patch: Partial<WorkspaceConfig>) => void;
  onUpdateConversation: (id: string, updater: (c: Conversation) => Conversation) => void;
  onConsumeAiCredits: (credits: number) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

export const InboxView: React.FC<InboxViewProps> = ({
  workspace,
  conversations,
  products,
  orders,
  customers,
  onUpdateWorkspace,
  onUpdateConversation,
  onConsumeAiCredits,
  onRecordAudit,
}) => {
  const [selectedId, setSelectedId] = useState<string>(conversations[0]?.id || '');
  const [channelFilter, setChannelFilter] = useState<'all' | ChannelType>('all');
  const [search, setSearch] = useState('');
  const [draftReply, setDraftReply] = useState('');
  const [aiBusy, setAiBusy] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiMetadata, setAiMetadata] = useState<{
    detectedLanguage: string;
    sentiment: string;
    intent: string;
    shouldEscalate: boolean;
    escalationReason: string;
    salesOpportunity: string;
    providerUsed: string;
    modelUsed: string;
  } | null>(null);

  const filtered = useMemo(() => {
    return conversations.filter((c) => {
      if (channelFilter !== 'all' && c.channel !== channelFilter) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        return (
          c.customerName.toLowerCase().includes(q) ||
          c.summary.toLowerCase().includes(q) ||
          (c.orderNumber || '').toLowerCase().includes(q)
        );
      }
      return true;
    });
  }, [conversations, channelFilter, search]);

  const activeConv = conversations.find((c) => c.id === selectedId) || filtered[0] || null;
  const activeCustomer = activeConv
    ? customers.find((c) => c.id === activeConv.customerId) || null
    : null;
  const customerOrders = activeConv
    ? orders.filter((o) => o.customerId === activeConv.customerId)
    : [];
  const linkedOrder = activeConv?.orderNumber
    ? orders.find((o) => o.orderNumber === activeConv.orderNumber) || null
    : null;

  const whatsappCompliance = useMemo(() => {
    if (!activeConv || activeConv.channel !== 'whatsapp') return null;
    return validateWhatsAppOutboundCompliance({
      lastCustomerMessageIso: activeConv.lastCustomerMessageAt,
      nowIso: new Date().toISOString(),
      customerOptedIn: activeCustomer?.whatsappOptIn ?? false,
      isApprovedTemplate: false,
    });
  }, [activeConv, activeCustomer]);

  const handleSelectConversation = (conv: Conversation) => {
    setSelectedId(conv.id);
    setAiError(null);
    setAiMetadata(null);
    if (conv.unreadCount > 0) {
      onUpdateConversation(conv.id, (c) => ({ ...c, unreadCount: 0 }));
    }
  };

  const handleGenerateAiReply = async () => {
    if (!activeConv || aiBusy) return;
    const quota = evaluateAiQuota(workspace.aiMonthlyUsed, workspace.aiMonthlyLimit);
    if (!quota.allowed) {
      setAiError('Monthly AI credit cap reached. Upgrade your plan or wait for the next billing cycle.');
      return;
    }

    const latestCustomerMsg =
      [...activeConv.messages].reverse().find((m) => m.sender === 'customer')?.text ||
      activeConv.summary;

    setAiBusy(true);
    setAiError(null);
    try {
      const res = await fetch('/api/ai/customer-service', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider: workspace.aiProvider,
          storeName: workspace.businessName,
          storeDomain: workspace.storeDomain,
          customerMessage: latestCustomerMsg,
          conversationHistory: activeConv.messages.map((m) => ({
            sender: m.sender,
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
          customerOrder: linkedOrder
            ? {
                orderNumber: linkedOrder.orderNumber,
                status: linkedOrder.fulfillmentStatus,
                trackingCode: linkedOrder.trackingCode,
                total: linkedOrder.total,
                verified: activeConv.orderVerified,
              }
            : null,
          shippingPolicy: workspace.shippingPolicy,
          returnPolicy: workspace.returnPolicy,
          brandVoice: workspace.brandVoice,
        }),
      });

      const json = await res.json();
      if (!res.ok) {
        setAiError(json.error || 'AI provider returned an error.');
        return;
      }

      const data = json.data;
      const usage = json.usage;
      onConsumeAiCredits(Math.max(1, Math.ceil((usage?.estimatedTokens || 200) / 100)));

      setAiMetadata({
        detectedLanguage: data.detectedLanguage || activeConv.language,
        sentiment: data.sentiment || activeConv.sentiment,
        intent: data.intent || activeConv.intent,
        shouldEscalate: Boolean(data.shouldEscalate),
        escalationReason: data.escalationReason || '',
        salesOpportunity: data.salesOpportunity || '',
        providerUsed: usage?.providerUsed || workspace.aiProvider,
        modelUsed: usage?.modelUsed || 'gemini-4-hydrogen',
      });

      // Automatic Mode sends immediately unless escalation triggered; Manual & Hybrid populate draft for human review
      if (workspace.aiMode === 'automatic' && !data.shouldEscalate) {
        onUpdateConversation(activeConv.id, (c) => ({
          ...c,
          sentiment: data.sentiment || c.sentiment,
          intent: data.intent || c.intent,
          messages: [
            ...c.messages,
            {
              id: `msg-${Date.now()}`,
              sender: 'ai',
              text: data.reply,
              timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
              aiProvider: usage?.modelUsed || 'gemini-4-hydrogen',
            },
          ],
        }));
        onRecordAudit('AI_AUTO_REPLY', activeConv.id, `Sent grounded AI reply via ${usage?.modelUsed}`);
      } else {
        setDraftReply(data.reply || '');
        if (data.shouldEscalate) {
          onUpdateConversation(activeConv.id, (c) => ({
            ...c,
            status: 'human_takeover',
            priority: 'urgent',
            sentiment: data.sentiment || c.sentiment,
          }));
        }
      }
    } catch (err) {
      setAiError(err instanceof Error ? err.message : 'Network error calling AI service.');
    } finally {
      setAiBusy(false);
    }
  };

  const handleSendMessage = (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeConv || !draftReply.trim()) return;
    onUpdateConversation(activeConv.id, (c) => ({
      ...c,
      messages: [
        ...c.messages,
        {
          id: `msg-${Date.now()}`,
          sender: 'agent',
          text: draftReply.trim(),
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ],
    }));
    onRecordAudit('INBOX_REPLY_SENT', activeConv.id, `Sent reply on ${activeConv.channel}`);
    setDraftReply('');
  };

  const handleToggleTakeover = () => {
    if (!activeConv) return;
    const nextStatus = activeConv.status === 'human_takeover' ? 'open' : 'human_takeover';
    onUpdateConversation(activeConv.id, (c) => ({
      ...c,
      status: nextStatus,
      assignedTo: nextStatus === 'human_takeover' ? 'Human Agent (Active)' : `AI Agent (${workspace.aiMode})`,
    }));
    onRecordAudit(
      nextStatus === 'human_takeover' ? 'HUMAN_TAKEOVER_ENABLED' : 'AI_RESUMED',
      activeConv.id,
      `Conversation status set to ${nextStatus}`
    );
  };

  return (
    <div className="space-y-5">
      {/* AI Service Control Bar */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-4">
          <div className="flex items-center gap-2">
            <label htmlFor="inbox-ai-mode" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              AI Operating Mode
            </label>
            <select
              id="inbox-ai-mode"
              value={workspace.aiMode}
              onChange={(e) => onUpdateWorkspace({ aiMode: e.target.value as AIAgentMode })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              <option value="manual">Manual (AI drafts for human approval)</option>
              <option value="hybrid">Hybrid (AI routine + escalate sensitive)</option>
              <option value="automatic">Automatic (Rule-bounded auto-send)</option>
            </select>
          </div>

          <div className="flex items-center gap-2">
            <label htmlFor="inbox-ai-provider" className="text-xs font-medium text-slate-600 dark:text-slate-400">
              AI Provider
            </label>
            <select
              id="inbox-ai-provider"
              value={workspace.aiProvider}
              onChange={(e) => onUpdateWorkspace({ aiProvider: e.target.value as AIProviderId })}
              className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-medium text-slate-900 dark:text-slate-100"
            >
              <option value="auto">Automatic Selection</option>
              <option value="gemini">Google Gemini (gemini-4-hydrogen)</option>
              <option value="openai">OpenAI (ChatGPT)</option>
              <option value="anthropic">Anthropic (Claude)</option>
            </select>
          </div>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400">
          Snapchat 1:1 messaging is disabled unless official Snapchat partner API permissions are configured.
        </p>
      </div>

      {/* 3-Pane Unified Inbox */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 min-h-[620px]">
        {/* Left: Conversation List */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 dark:border-slate-800 space-y-3">
            <div className="relative">
              <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="search"
                aria-label="Search inbox conversations"
                placeholder="Search customer or order…"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                className="w-full pl-8 pr-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-xs"
              />
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(['all', 'whatsapp', 'instagram', 'messenger', 'webchat'] as const).map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannelFilter(ch)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md text-xs font-medium whitespace-nowrap shrink-0 ${
                    channelFilter === ch
                      ? 'bg-blue-700 text-white'
                      : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800'
                  }`}
                >
                  {ch !== 'all' && <PlatformLogo id={ch} size="xs" />}
                  {ch === 'whatsapp'
                    ? 'WhatsApp'
                    : ch === 'webchat'
                      ? 'Web Chat'
                      : ch.charAt(0).toUpperCase() + ch.slice(1)}
                </button>
              ))}
            </div>
          </div>

          <div className="flex-1 overflow-y-auto divide-y divide-slate-200 dark:divide-slate-800">
            {filtered.map((conv) => {
              const selected = conv.id === activeConv?.id;
              return (
                <button
                  key={conv.id}
                  type="button"
                  onClick={() => handleSelectConversation(conv)}
                  className={`w-full text-left p-3.5 transition-colors space-y-1 ${
                    selected
                      ? 'bg-blue-50/70 dark:bg-blue-950/40'
                      : 'hover:bg-slate-50 dark:hover:bg-slate-800/50'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-2 min-w-0">
                      <PlatformLogo id={conv.channel} size="xs" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 truncate">
                        {conv.customerName}
                      </span>
                    </span>
                    {conv.unreadCount > 0 && (
                      <span className="text-xs font-mono font-semibold text-blue-700 dark:text-blue-400 shrink-0">
                        {conv.unreadCount} new
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                    {conv.channel} · {conv.priority} · {conv.sentiment}
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300 line-clamp-2">
                    {conv.summary}
                  </p>
                </button>
              );
            })}
            {filtered.length === 0 && (
              <div className="p-6 text-center text-xs text-slate-500">
                No conversations match your filter.
              </div>
            )}
          </div>
        </div>

        {/* Center: Message Thread */}
        <div className="lg:col-span-6 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-col overflow-hidden">
          {activeConv ? (
            <>
              <div className="px-5 py-3.5 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <PlatformLogo id={activeConv.channel} size="sm" withTile />
                  <div>
                    <h2 className="text-sm font-semibold text-slate-950 dark:text-white">
                      {activeConv.customerName}
                    </h2>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {activeConv.channel} · Assigned: {activeConv.assignedTo} · {activeConv.language.toUpperCase()}
                    </p>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={handleToggleTakeover}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium border transition-colors whitespace-nowrap shrink-0 ${
                      activeConv.status === 'human_takeover'
                        ? 'border-amber-600 text-amber-700 dark:text-amber-400 bg-amber-50 dark:bg-amber-950/30'
                        : 'border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <UserCheck className="w-3.5 h-3.5" />
                    {activeConv.status === 'human_takeover' ? 'Human Active (Resume AI)' : 'Human Takeover'}
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConversation(activeConv.id, (c) => ({
                        ...c,
                        status: c.status === 'resolved' ? 'open' : 'resolved',
                      }))
                    }
                    className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-300 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0"
                  >
                    {activeConv.status === 'resolved' ? 'Reopen' : 'Mark Resolved'}
                  </button>
                </div>
              </div>

              {whatsappCompliance && (
                <div className="px-5 py-2 border-b border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-950 text-xs flex items-center gap-2 text-slate-600 dark:text-slate-300">
                  {whatsappCompliance.allowed ? (
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  ) : (
                    <AlertCircle className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  )}
                  <span>WhatsApp Policy Check: {whatsappCompliance.reason}</span>
                </div>
              )}

              <div className="flex-1 overflow-y-auto p-5 space-y-4 bg-slate-50/60 dark:bg-slate-950/60">
                {activeConv.messages.map((msg) => (
                  <div
                    key={msg.id}
                    className={`flex ${msg.sender === 'customer' ? 'justify-start' : 'justify-end'}`}
                  >
                    <div
                      className={`max-w-[82%] rounded-xl px-4 py-3 text-sm leading-relaxed space-y-1 ${
                        msg.sender === 'customer'
                          ? 'bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-800 text-slate-900 dark:text-slate-100'
                          : msg.sender === 'ai'
                            ? 'bg-slate-900 dark:bg-blue-950 text-white border border-slate-800 dark:border-blue-800'
                            : 'bg-blue-700 text-white'
                      }`}
                    >
                      <p className="whitespace-pre-wrap">{msg.text}</p>
                      <p className="text-[11px] opacity-70">
                        {msg.sender === 'customer'
                          ? activeConv.customerName
                          : msg.sender === 'ai'
                            ? `AI Agent (${msg.aiProvider || 'gemini'})`
                            : 'Human Representative'}{' '}
                        · {msg.timestamp}
                      </p>
                    </div>
                  </div>
                ))}
              </div>

              {/* AI Diagnostics & Suggestion Strip */}
              <div className="p-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    disabled={aiBusy}
                    onClick={handleGenerateAiReply}
                    className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-lg bg-slate-950 dark:bg-slate-100 text-white dark:text-slate-950 text-xs font-semibold hover:opacity-90 disabled:opacity-50 transition-opacity whitespace-nowrap shrink-0"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {aiBusy ? 'Generating Catalog-Grounded Reply…' : 'Generate AI Suggested Reply'}
                  </button>
                  {aiMetadata && (
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      {aiMetadata.modelUsed} · Lang: {aiMetadata.detectedLanguage} · Intent: {aiMetadata.intent}
                    </span>
                  )}
                </div>

                {aiMetadata?.shouldEscalate && (
                  <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-2.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>Escalation recommended: {aiMetadata.escalationReason}</span>
                  </div>
                )}

                {aiMetadata?.salesOpportunity && (
                  <p className="text-xs text-emerald-700 dark:text-emerald-400">
                    Sales opportunity detected: {aiMetadata.salesOpportunity}
                  </p>
                )}

                {aiError && (
                  <p className="text-xs text-red-600 dark:text-red-400">{aiError}</p>
                )}

                <form onSubmit={handleSendMessage} className="flex items-end gap-2">
                  <textarea
                    rows={2}
                    aria-label="Reply message composer"
                    value={draftReply}
                    onChange={(e) => setDraftReply(e.target.value)}
                    placeholder="Edit AI suggestion or write a reply in Arabic or English…"
                    className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm text-slate-900 dark:text-slate-100 focus:outline-none focus:ring-2 focus:ring-blue-600"
                  />
                  <button
                    type="submit"
                    disabled={!draftReply.trim()}
                    className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-40 whitespace-nowrap shrink-0"
                  >
                    <Send className="w-4 h-4" /> Send
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center text-sm text-slate-500">
              Select a conversation to view details.
            </div>
          )}
        </div>

        {/* Right: Customer Context, Order Verification & Conversion */}
        <div className="lg:col-span-3 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-5">
          {activeConv ? (
            <>
              <div className="space-y-1">
                <p className="text-xs text-slate-500 dark:text-slate-400">Customer Profile</p>
                <h3 className="text-base font-semibold text-slate-950 dark:text-white">
                  {activeConv.customerName}
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-400">{activeConv.customerEmail}</p>
                {activeCustomer && (
                  <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                    {activeCustomer.segment} · {activeCustomer.country} · LTV{' '}
                    <span className="font-mono tabular-nums font-medium text-slate-900 dark:text-slate-100">
                      ${activeCustomer.lifetimeValue.toLocaleString()}
                    </span>
                  </p>
                )}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">AI Conversation Summary</p>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">{activeConv.summary}</p>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Intent: {activeConv.intent} · Priority: {activeConv.priority}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">Order Identity Check</p>
                  <button
                    type="button"
                    onClick={() =>
                      onUpdateConversation(activeConv.id, (c) => ({ ...c, orderVerified: !c.orderVerified }))
                    }
                    className="text-xs text-blue-700 dark:text-blue-400 hover:underline"
                  >
                    {activeConv.orderVerified ? 'Verified' : 'Verify Now'}
                  </button>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {activeConv.orderVerified
                    ? 'AI is permitted to share verified tracking details for this customer.'
                    : 'Unverified — AI will request order number + email confirmation before sharing tracking.'}
                </p>
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-2.5">
                <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">
                  Previous Orders ({customerOrders.length})
                </p>
                {customerOrders.map((ord) => (
                  <div
                    key={ord.id}
                    className="rounded-lg border border-slate-200 dark:border-slate-800 p-3 text-xs space-y-1"
                  >
                    <div className="flex items-center justify-between font-medium text-slate-900 dark:text-slate-100">
                      <span className="font-mono">{ord.orderNumber}</span>
                      <span className="font-mono tabular-nums">${ord.total.toFixed(2)}</span>
                    </div>
                    <p className="text-slate-500 dark:text-slate-400 capitalize">
                      {ord.fulfillmentStatus.replace('_', ' ')} · {ord.financialStatus}
                    </p>
                    {ord.trackingCode && (
                      <p className="font-mono text-[11px] text-slate-500">{ord.trackingCode}</p>
                    )}
                  </div>
                ))}
              </div>

              <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Bot className="w-3.5 h-3.5" /> Attributed Sale
                </span>
                <span className="font-mono tabular-nums font-semibold text-slate-950 dark:text-white">
                  ${activeConv.convertedSaleUsd.toFixed(2)}
                </span>
              </div>
            </>
          ) : null}
        </div>
      </div>
    </div>
  );
};
