import React, { useState } from 'react';
import { Bot, ExternalLink, Globe, Send, Sparkles, Trash2 } from 'lucide-react';
import type { AgentId, AIModelTier } from '../types/orchestrator';

interface SupervisorChatbotProps {
  workspaceId: string;
}

interface ChatMessage {
  id: string;
  role: 'user' | 'model';
  text: string;
  modelUsed?: string;
  sources?: { title: string; uri: string }[];
}

const MODEL_OPTIONS: { id: AIModelTier; label: string }[] = [
  { id: 'gemini-4-hydrogen', label: 'Gemini 4 Hydrogen (General / Search)' },
  { id: 'gemini-4-neon', label: 'Gemini 4 Neon (Interactive / Strategy)' },
  { id: 'gemini-4-carbon', label: 'Gemini 4 Carbon (Deep Reasoning)' },
  { id: 'gemini-3.1-flash-lite', label: 'Gemini 3.1 Flash-Lite (Fast)' },
];

const AGENT_ROLES: { id: AgentId; label: string }[] = [
  { id: 'supervisor', label: 'AI Supervisor Agent' },
  { id: 'marketing', label: 'AI Marketing Agent' },
  { id: 'advertising', label: 'AI Advertising Agent' },
  { id: 'finance_analytics', label: 'AI Finance & Analytics Agent' },
  { id: 'customer_service', label: 'AI Customer Service Agent' },
  { id: 'sales', label: 'AI Sales Agent' },
  { id: 'order_management', label: 'AI Order Management Agent' },
  { id: 'delivery', label: 'AI Delivery Agent' },
];

const QUICK_PROMPTS = [
  'Summarize today’s operational bottlenecks and pending approvals.',
  'What are the latest 2026 GCC e-commerce shipping & COD trends? (Use Google Search)',
  'Recommend an A/B ad testing plan for Yahivo’s best-selling leather tote.',
  'How should we prioritize picking and Tapstitch POD orders today?',
];

export const SupervisorChatbot: React.FC<SupervisorChatbotProps> = ({ workspaceId }) => {
  const [model, setModel] = useState<AIModelTier>('gemini-4-hydrogen');
  const [agentRole, setAgentRole] = useState<AgentId>('supervisor');
  const [useGoogleSearch, setUseGoogleSearch] = useState(false);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'model',
      text: 'Welcome to the YAHIVO AI Command Chat. Ask any operational, marketing, finance, or fulfillment question in English or Arabic — toggle Google Search Grounding for live web market data.',
      modelUsed: 'gemini-4-hydrogen',
    },
  ]);

  const sendMessage = async (textOverride?: string) => {
    const text = (textOverride ?? input).trim();
    if (!text || busy) return;

    const userMsg: ChatMessage = {
      id: `u-${Date.now()}`,
      role: 'user',
      text,
    };
    const nextHistory = [...messages, userMsg];
    setMessages(nextHistory);
    setInput('');
    setBusy(true);
    setError(null);

    try {
      const res = await fetch('/api/orchestrator/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          model,
          agentRole,
          useGoogleSearch,
          messages: nextHistory.map((m) => ({ role: m.role, text: m.text })),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.reply) {
        throw new Error(json.error || 'Chat response failed.');
      }
      setMessages((prev) => [
        ...prev,
        {
          id: `m-${Date.now()}`,
          role: 'model',
          text: json.reply,
          modelUsed: json.modelUsed,
          sources: Array.isArray(json.sources) ? json.sources : [],
        },
      ]);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to reach Gemini chat endpoint.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="rounded-lg border border-[#e5e7eb] dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col h-[560px]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb] dark:border-slate-800">
        <div>
          <span className="font-mono text-[10px] uppercase tracking-wider text-slate-500">
            GEMINI CHATBOT · 4 MODEL TIERS
          </span>
          <h3 className="font-display text-base font-semibold flex items-center gap-2 text-[#1a1a1a] dark:text-white">
            <Bot className="w-4 h-4 text-[#2563eb]" />
            Multi-Turn Gemini Operations Chat
          </h3>
          <p className="text-[11px] text-slate-500">
            Switch between Carbon, Neon, Hydrogen, and 3.1 Flash-Lite with specialized agent personas
          </p>
        </div>

        <button
          type="button"
          onClick={() => setMessages(messages.slice(0, 1))}
          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg border border-slate-200 dark:border-slate-700 text-[11px] hover:bg-slate-50 dark:hover:bg-slate-800"
        >
          <Trash2 className="w-3 h-3" />
          Clear
        </button>
      </div>

      {/* Model, Agent Role & Google Search Grounding Controls */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 py-2.5 border-b border-slate-100 dark:border-slate-800 text-xs">
        <select
          aria-label="Select Gemini model tier"
          value={useGoogleSearch ? 'gemini-4-hydrogen' : model}
          disabled={useGoogleSearch}
          onChange={(e) => setModel(e.target.value as AIModelTier)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-[11px] disabled:opacity-75"
        >
          {MODEL_OPTIONS.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>

        <select
          aria-label="Select specialized AI agent persona"
          value={agentRole}
          onChange={(e) => setAgentRole(e.target.value as AgentId)}
          className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-[11px]"
        >
          {AGENT_ROLES.map((r) => (
            <option key={r.id} value={r.id}>
              {r.label}
            </option>
          ))}
        </select>

        <label className="inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer text-[11px] font-medium">
          <input
            type="checkbox"
            checked={useGoogleSearch}
            onChange={(e) => setUseGoogleSearch(e.target.checked)}
          />
          <Globe className="w-3.5 h-3.5 text-blue-600" />
          Google Search Grounding
        </label>
      </div>

      {/* Scrollable Chat History */}
      <div className="flex-1 overflow-y-auto py-3 space-y-3">
        {messages.map((msg) => (
          <div
            key={msg.id}
            className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
          >
            <div
              dir="auto"
              className={`max-w-[88%] rounded-xl px-3.5 py-2.5 text-xs leading-relaxed space-y-2 ${
                msg.role === 'user'
                  ? 'bg-blue-700 text-white'
                  : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="whitespace-pre-wrap">{msg.text}</div>

              {msg.modelUsed && msg.role === 'model' && (
                <div className="text-[10px] font-mono text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3" />
                  {msg.modelUsed}
                </div>
              )}

              {msg.sources && msg.sources.length > 0 && (
                <div className="pt-2 border-t border-slate-200 dark:border-slate-700 space-y-1">
                  <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">
                    Verified Web Sources (Google Search)
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {msg.sources.slice(0, 6).map((src) => (
                      <a
                        key={src.uri}
                        href={src.uri}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white dark:bg-slate-900 border border-slate-200 dark:border-slate-700 text-[11px] text-blue-700 dark:text-blue-400 hover:underline max-w-[240px] truncate"
                      >
                        <ExternalLink className="w-3 h-3 shrink-0" />
                        <span className="truncate">{src.title}</span>
                      </a>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        ))}
        {busy && (
          <div className="text-xs text-slate-500 font-mono">
            Thinking{useGoogleSearch ? ' with Google Search grounding' : ''}…
          </div>
        )}
      </div>

      {error && <p className="text-xs text-rose-600 dark:text-rose-400 pb-2">{error}</p>}

      {/* Quick Prompts */}
      <div className="flex flex-wrap gap-1.5 pb-2">
        {QUICK_PROMPTS.map((qp) => (
          <button
            key={qp}
            type="button"
            onClick={() => sendMessage(qp)}
            className="px-2 py-1 rounded border border-slate-200 dark:border-slate-700 text-[10px] text-slate-600 dark:text-slate-300 hover:border-blue-500 truncate max-w-[240px]"
          >
            {qp}
          </button>
        ))}
      </div>

      {/* Input Form */}
      <form
        onSubmit={(e) => {
          e.preventDefault();
          sendMessage();
        }}
        className="pt-2 border-t border-slate-200 dark:border-slate-800 flex gap-2"
      >
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          placeholder="Ask Supervisor, Marketing, Finance, or Support agents..."
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
        />
        <button
          type="submit"
          disabled={busy || !input.trim()}
          className="px-4 py-2 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50 inline-flex items-center gap-1"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
};
