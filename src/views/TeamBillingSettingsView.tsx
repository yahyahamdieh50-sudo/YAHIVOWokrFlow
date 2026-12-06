import React, { useState } from 'react';
import { Check, CreditCard, Plus, ShieldCheck, Save } from 'lucide-react';
import { evaluateAiQuota } from '../lib/analyticsMath';
import { ROLE_PERMISSIONS, type PermissionKey } from '../lib/workflowEngine';
import type {
  AIAgentMode,
  AIProviderId,
  AuditEntry,
  PlanConfig,
  TeamMember,
  UserRole,
  WorkspaceConfig,
} from '../types/saas';

const ALL_ROLES: { id: UserRole; label: string }[] = [
  { id: 'super_admin', label: 'Super Administrator' },
  { id: 'business_owner', label: 'Business Owner' },
  { id: 'store_manager', label: 'Store Manager' },
  { id: 'marketing_manager', label: 'Marketing Manager' },
  { id: 'support_agent', label: 'Customer Support Agent' },
  { id: 'read_only_analyst', label: 'Read-Only Analyst' },
];

const ALL_PERMS: { id: PermissionKey; label: string }[] = [
  { id: 'manage_billing', label: 'Billing & Subscriptions' },
  { id: 'manage_team', label: 'Team & Roles' },
  { id: 'manage_products', label: 'Catalog & Inventory' },
  { id: 'approve_refunds', label: 'Refunds & Cancellations' },
  { id: 'approve_campaigns', label: 'Approve Ad Spend' },
  { id: 'manage_automations', label: 'Marketing Automation' },
  { id: 'reply_inbox', label: 'Customer Inbox' },
  { id: 'view_analytics', label: 'Analytics & Reports' },
  { id: 'access_super_admin', label: 'SaaS Super Admin' },
];

export const TeamView: React.FC<{
  team: TeamMember[];
  onAddMember: (member: TeamMember) => void;
  onUpdateRole: (id: string, role: UserRole) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}> = ({ team, onAddMember, onUpdateRole, onRecordAudit }) => {
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<UserRole>('support_agent');

  const handleInvite = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim() || !email.includes('@')) return;
    const member: TeamMember = {
      id: `tm-${Date.now().toString(36)}`,
      name: name.trim(),
      email: email.trim().toLowerCase(),
      role,
      status: 'invited',
      lastActive: 'Invite sent',
    };
    onAddMember(member);
    onRecordAudit('TEAM_MEMBER_INVITED', member.email, `Assigned role: ${role}`);
    setName('');
    setEmail('');
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleInvite}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 grid grid-cols-1 sm:grid-cols-12 gap-3 items-end"
      >
        <div className="sm:col-span-4 space-y-1">
          <label htmlFor="tm-name" className="block text-xs font-medium">Team Member Name</label>
          <input
            id="tm-name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Amira Hassan"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-4 space-y-1">
          <label htmlFor="tm-email" className="block text-xs font-medium">Work Email</label>
          <input
            id="tm-email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="amira@yahivo.com"
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </div>
        <div className="sm:col-span-2 space-y-1">
          <label htmlFor="tm-role" className="block text-xs font-medium">Role</label>
          <select
            id="tm-role"
            value={role}
            onChange={(e) => setRole(e.target.value as UserRole)}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-2 text-xs"
          >
            {ALL_ROLES.filter((r) => r.id !== 'super_admin').map((r) => (
              <option key={r.id} value={r.id}>{r.label}</option>
            ))}
          </select>
        </div>
        <div className="sm:col-span-2">
          <button
            type="submit"
            className="w-full inline-flex items-center justify-center gap-1 py-2 px-3 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" /> Invite
          </button>
        </div>
      </form>

      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-x-auto">
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-3 px-4 font-medium">Member</th>
              <th className="py-3 px-4 font-medium">Role</th>
              <th className="py-3 px-4 font-medium">Status</th>
              <th className="py-3 px-4 font-medium text-right">Last Active</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {team.map((m) => (
              <tr key={m.id}>
                <td className="py-3 px-4">
                  <p className="font-semibold text-slate-950 dark:text-white">{m.name}</p>
                  <p className="text-slate-500">{m.email}</p>
                </td>
                <td className="py-3 px-4">
                  <select
                    aria-label={`Change role for ${m.name}`}
                    value={m.role}
                    onChange={(e) => {
                      const next = e.target.value as UserRole;
                      onUpdateRole(m.id, next);
                      onRecordAudit('ROLE_UPDATED', m.email, `Role changed to ${next}`);
                    }}
                    className="rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1 text-xs"
                  >
                    {ALL_ROLES.map((r) => (
                      <option key={r.id} value={r.id}>{r.label}</option>
                    ))}
                  </select>
                </td>
                <td className="py-3 px-4 capitalize text-slate-600 dark:text-slate-300">{m.status}</td>
                <td className="py-3 px-4 text-right text-slate-500">{m.lastActive}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* RBAC Permission Matrix */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 overflow-x-auto">
        <div>
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
            Role-Based Access Control (RBAC) Matrix
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Strict tenant isolation enforced by Firestore Security Rules and server-side checks.
          </p>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-2.5 pr-4 font-medium">Permission</th>
              {ALL_ROLES.map((r) => (
                <th key={r.id} className="py-2.5 px-2 font-medium text-center">{r.label}</th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {ALL_PERMS.map((perm) => (
              <tr key={perm.id}>
                <td className="py-2.5 pr-4 font-medium text-slate-800 dark:text-slate-200">{perm.label}</td>
                {ALL_ROLES.map((r) => {
                  const granted = ROLE_PERMISSIONS[r.id].includes(perm.id);
                  return (
                    <td key={r.id} className="py-2.5 px-2 text-center">
                      {granted ? (
                        <Check className="w-4 h-4 text-blue-700 dark:text-blue-400 mx-auto" />
                      ) : (
                        <span className="text-slate-300 dark:text-slate-700">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export const BillingView: React.FC<{
  workspace: WorkspaceConfig;
  plans: PlanConfig[];
  userEmail?: string;
  onSelectPlanLocally: (planId: 'starter' | 'professional' | 'business') => void;
}> = ({ workspace, plans, userEmail, onSelectPlanLocally }) => {
  const [cycle, setCycle] = useState<'monthly' | 'annual'>('monthly');
  const [stripeFeedback, setStripeFeedback] = useState<string | null>(null);
  const [busyPlan, setBusyPlan] = useState<string | null>(null);

  const quota = evaluateAiQuota(workspace.aiMonthlyUsed, workspace.aiMonthlyLimit);
  const currentPlan = plans.find((p) => p.id === workspace.planTier) || plans[1];

  const handleStripeCheckout = async (planId: 'starter' | 'professional' | 'business') => {
    setBusyPlan(planId);
    setStripeFeedback(null);
    try {
      const res = await fetch('/api/stripe/checkout', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, billingCycle: cycle, customerEmail: userEmail }),
      });
      const json = await res.json();
      if (!res.ok) {
        setStripeFeedback(json.error || 'Stripe is not configured on the server yet.');
      } else if (json.url) {
        window.location.href = json.url;
      }
    } catch {
      setStripeFeedback('Failed to reach Stripe checkout endpoint.');
    } finally {
      setBusyPlan(null);
    }
  };

  const handleBillingPortal = async () => {
    setStripeFeedback(null);
    try {
      const res = await fetch('/api/stripe/portal', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({}),
      });
      const json = await res.json();
      if (!res.ok) {
        setStripeFeedback(json.error || 'Stripe Billing Portal requires STRIPE_SECRET_KEY and an active Stripe Customer ID.');
      } else if (json.url) {
        window.location.href = json.url;
      }
    } catch {
      setStripeFeedback('Failed to reach Stripe billing portal endpoint.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col md:flex-row md:items-center justify-between gap-6">
        <div className="space-y-1.5">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Current Subscription · Status: <span className="capitalize font-medium">{workspace.subscriptionStatus}</span>
          </p>
          <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white">
            {currentPlan.name} Plan — ${currentPlan.monthlyPriceUsd.toFixed(2)}/month
          </h2>
          <p className="text-xs text-slate-600 dark:text-slate-400">
            7-day free trial ends {new Date(workspace.trialEndsAt).toLocaleDateString()} · Reminder notification scheduled 48h prior · Cancel anytime at $0 before renewal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button
            type="button"
            onClick={handleBillingPortal}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap"
          >
            <CreditCard className="w-3.5 h-3.5" /> Open Stripe Billing Portal
          </button>
        </div>
      </div>

      {/* AI Usage Quota Meter */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5">
        <div className="flex items-center justify-between text-xs">
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            Monthly AI Usage Safeguard (Hard Cost Control)
          </span>
          <span className="font-mono tabular-nums text-slate-600 dark:text-slate-300">
            {workspace.aiMonthlyUsed.toLocaleString()} / {workspace.aiMonthlyLimit.toLocaleString()} credits ({quota.percentUsed}%)
          </span>
        </div>
        <div className="w-full h-2 rounded-full bg-slate-200 dark:bg-slate-800 overflow-hidden">
          <div className="h-full bg-blue-700 rounded-full" style={{ width: `${quota.percentUsed}%` }} />
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400">
          Usage limits prevent runaway AI operating costs. Upgrade plans or adjust limits in Super Admin Console.
        </p>
      </div>

      {stripeFeedback && (
        <div className="rounded-xl border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/30 p-4 text-xs text-amber-900 dark:text-amber-200">
          {stripeFeedback}
        </div>
      )}

      {/* Plan Selector */}
      <div className="flex items-center justify-between">
        <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
          Available Plans
        </h3>
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setCycle('monthly')}
            className={`px-3 py-1 text-xs font-medium rounded ${cycle === 'monthly' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}
          >
            Monthly
          </button>
          <button
            type="button"
            onClick={() => setCycle('annual')}
            className={`px-3 py-1 text-xs font-medium rounded ${cycle === 'annual' ? 'bg-white dark:bg-slate-800 shadow-sm' : 'text-slate-500'}`}
          >
            Annual
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
        {plans.filter((p) => p.enabled).map((plan) => {
          const isCurrent = plan.id === workspace.planTier;
          const displayPrice =
            cycle === 'monthly' ? plan.monthlyPriceUsd : Number((plan.annualPriceUsd / 12).toFixed(2));
          return (
            <div
              key={plan.id}
              className={`rounded-xl border p-6 bg-white dark:bg-slate-900 flex flex-col justify-between ${
                isCurrent ? 'border-blue-700 dark:border-blue-500' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="space-y-3">
                <p className="text-xs text-slate-500">{plan.audience}</p>
                <h4 className="font-display text-lg font-bold text-slate-950 dark:text-white">{plan.name}</h4>
                <p className="font-display text-2xl font-bold tabular-nums text-slate-950 dark:text-white">
                  ${displayPrice.toFixed(2)}<span className="text-xs font-normal text-slate-500"> /mo</span>
                </p>
                <p className="text-xs text-slate-500">
                  {plan.trialDays}-day free trial · {plan.aiMonthlyCredits.toLocaleString()} AI credits/mo
                </p>
                <ul className="space-y-1.5 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs text-slate-700 dark:text-slate-300">
                  {plan.features.map((f, idx) => (
                    <li key={idx} className="flex items-start gap-2">
                      <Check className="w-3.5 h-3.5 text-blue-700 shrink-0 mt-0.5" />
                      <span>{f}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6 space-y-2">
                <button
                  type="button"
                  disabled={busyPlan === plan.id}
                  onClick={() => handleStripeCheckout(plan.id)}
                  className="w-full py-2 px-3 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
                >
                  {busyPlan === plan.id
                    ? 'Connecting to Stripe…'
                    : isCurrent
                      ? 'Checkout Current Tier via Stripe'
                      : `Upgrade / Switch via Stripe`}
                </button>
                {!isCurrent && (
                  <button
                    type="button"
                    onClick={() => onSelectPlanLocally(plan.id)}
                    className="w-full py-1.5 px-3 rounded-lg border border-slate-300 dark:border-slate-700 text-[11px] font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                  >
                    Preview Plan Limits in Demo Mode
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const SettingsView: React.FC<{
  workspace: WorkspaceConfig;
  auditLogs: AuditEntry[];
  onUpdateWorkspace: (patch: Partial<WorkspaceConfig>) => void;
  onSaveToFirestore: () => Promise<string>;
}> = ({ workspace, auditLogs, onUpdateWorkspace, onSaveToFirestore }) => {
  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const msg = await onSaveToFirestore();
    setSaveMsg(msg);
    setSaving(false);
  };

  return (
    <div className="space-y-6">
      <form
        onSubmit={handleSave}
        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-5"
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
              Workspace, Policies &amp; AI Guardrails
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              AI Customer Service and Website Chat strictly cite these verified business policies.
            </p>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50"
          >
            <Save className="w-3.5 h-3.5" /> {saving ? 'Saving…' : 'Save Workspace Settings'}
          </button>
        </div>

        {saveMsg && <p className="text-xs text-blue-700 dark:text-blue-400">{saveMsg}</p>}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div className="space-y-1">
            <label htmlFor="set-biz" className="block text-xs font-medium">Business Name</label>
            <input
              id="set-biz"
              type="text"
              value={workspace.businessName}
              onChange={(e) => onUpdateWorkspace({ businessName: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="set-dom" className="block text-xs font-medium">Shopify Store Domain</label>
            <input
              id="set-dom"
              type="text"
              value={workspace.storeDomain}
              onChange={(e) => onUpdateWorkspace({ storeDomain: e.target.value })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm font-mono"
            />
          </div>
          <div className="space-y-1">
            <label htmlFor="set-prov" className="block text-xs font-medium">Default AI Provider</label>
            <select
              id="set-prov"
              value={workspace.aiProvider}
              onChange={(e) => onUpdateWorkspace({ aiProvider: e.target.value as AIProviderId })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="auto">Automatic Selection</option>
              <option value="gemini">Google Gemini</option>
              <option value="openai">OpenAI (ChatGPT)</option>
              <option value="anthropic">Anthropic (Claude)</option>
            </select>
          </div>
          <div className="space-y-1">
            <label htmlFor="set-mode" className="block text-xs font-medium">Customer Service AI Mode</label>
            <select
              id="set-mode"
              value={workspace.aiMode}
              onChange={(e) => onUpdateWorkspace({ aiMode: e.target.value as AIAgentMode })}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
            >
              <option value="manual">Manual Mode</option>
              <option value="hybrid">Hybrid Mode</option>
              <option value="automatic">Automatic Mode</option>
            </select>
          </div>
        </div>

        <div className="space-y-1">
          <label htmlFor="set-ship" className="block text-xs font-medium">Shipping Policy</label>
          <textarea
            id="set-ship"
            rows={2}
            value={workspace.shippingPolicy}
            onChange={(e) => onUpdateWorkspace({ shippingPolicy: e.target.value })}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="set-ret" className="block text-xs font-medium">Return &amp; Refund Policy</label>
          <textarea
            id="set-ret"
            rows={2}
            value={workspace.returnPolicy}
            onChange={(e) => onUpdateWorkspace({ returnPolicy: e.target.value })}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </div>
        <div className="space-y-1">
          <label htmlFor="set-voice" className="block text-xs font-medium">Brand Guidelines &amp; Tone</label>
          <textarea
            id="set-voice"
            rows={2}
            value={workspace.brandVoice}
            onChange={(e) => onUpdateWorkspace({ brandVoice: e.target.value })}
            className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
          />
        </div>
      </form>

      {/* Immutable Audit Log */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4 overflow-x-auto">
        <div className="flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          <h3 className="font-display text-base font-semibold text-slate-950 dark:text-white">
            Immutable Security &amp; Approval Audit Log
          </h3>
        </div>
        <table className="w-full text-left text-xs">
          <thead className="border-b border-slate-200 dark:border-slate-800 text-slate-500">
            <tr>
              <th className="py-2.5 pr-4 font-medium">Timestamp</th>
              <th className="py-2.5 px-3 font-medium">Actor</th>
              <th className="py-2.5 px-3 font-medium">Action</th>
              <th className="py-2.5 px-3 font-medium">Target</th>
              <th className="py-2.5 pl-3 font-medium">Details</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
            {auditLogs.map((log) => (
              <tr key={log.id}>
                <td className="py-2.5 pr-4 font-mono text-slate-500 whitespace-nowrap">{log.timestamp}</td>
                <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100 whitespace-nowrap">{log.actor}</td>
                <td className="py-2.5 px-3 font-mono text-blue-700 dark:text-blue-400 whitespace-nowrap">{log.action}</td>
                <td className="py-2.5 px-3 font-mono text-slate-600 dark:text-slate-300">{log.target}</td>
                <td className="py-2.5 pl-3 text-slate-600 dark:text-slate-400">{log.details}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
};
