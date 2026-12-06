import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  Clock,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import { OneClickAppConnectGrid } from '../components/OneClickAppConnectGrid';
import type { AIAgentMode, AIProviderId, PlanConfig, WorkspaceConfig } from '../types/saas';

interface OnboardingWizardProps {
  workspace: WorkspaceConfig;
  plans: PlanConfig[];
  onComplete: (patch: Partial<WorkspaceConfig>) => void;
  onExit: () => void;
  onGoogleSignIn: () => Promise<void>;
  isSignedIn: boolean;
}

const STEPS: { title: string; estMinutes: string; requirementNote: string }[] = [
  {
    title: '1. Create Account & Enter Business Name',
    estMinutes: '30 sec',
    requirementNote: 'No developer account or credit card required to begin.',
  },
  {
    title: '2. Connect Shopify & Sales Apps (1-Click)',
    estMinutes: '45 sec',
    requirementNote: 'Official OAuth — platform administrator manages developer keys & webhooks automatically.',
  },
  {
    title: '3. Connect WhatsApp, Instagram, Facebook, Meta Ads & Snapchat',
    estMinutes: '45 sec',
    requirementNote: '1-Click channel authorization. You can skip any channel and connect it later.',
  },
  {
    title: '4. Select Preferred AI Provider',
    estMinutes: '20 sec',
    requirementNote: 'Server-side AI router — zero API key setup required from your team.',
  },
  {
    title: '5. Import Products & Business Policies',
    estMinutes: '30 sec',
    requirementNote: 'Imports catalog SKUs, shipping commitments, and return rules to prevent AI hallucinations.',
  },
  {
    title: '6. Select Business Objectives & Recommended Workflows',
    estMinutes: '30 sec',
    requirementNote: 'Tailors AI Personal Business Manager and pre-configures ready-made automation.',
  },
  {
    title: '7. Activate AI Autopilot & 7-Day Free Trial',
    estMinutes: '20 sec',
    requirementNote: 'Mandatory human approval remains locked on paid ads and refunds.',
  },
];

const BUSINESS_OBJECTIVES = [
  {
    id: 'automate_support',
    title: 'Automate 24/7 Customer Support (Arabic & English)',
    detail: 'Reply to WhatsApp, Instagram, Messenger, and webchat inquiries using verified store data.',
  },
  {
    id: 'boost_sales_ads',
    title: 'Create High-ROAS Meta & Snapchat Ad Campaigns',
    detail: 'Generate product creatives, captions, and audiences with mandatory human budget approval.',
  },
  {
    id: 'fulfillment_delivery',
    title: 'Speed Up Picking, Packing & Delivery Tracking',
    detail: 'Automatically flag unfulfilled or delayed orders (>48h) and notify customers on WhatsApp.',
  },
  {
    id: 'recover_checkouts',
    title: 'Recover Abandoned Carts & Fix Checkout Friction',
    detail: 'Detect discount code or payment errors automatically and send opt-in recovery reminders.',
  },
];

const RECOMMENDED_WORKFLOW_PREVIEWS = [
  {
    id: 'wf-cart',
    name: 'Abandoned Cart WhatsApp Recovery',
    summary: 'Sends a consent-verified WhatsApp reminder 2 hours after checkout abandonment.',
  },
  {
    id: 'wf-confirm',
    name: 'Instant Order & Packing Slip Confirmation',
    summary: 'Stages paid Shopify orders for picking & packing and sends order summary.',
  },
  {
    id: 'wf-track',
    name: 'Proactive Delivery & Delay Monitor',
    summary: 'Pushes live carrier tracking and alerts support if a parcel stalls > 48 hours.',
  },
  {
    id: 'wf-ad-gate',
    name: 'Human Approval Gate for Ad Spend',
    summary: 'Holds all AI-generated Meta & Snapchat campaigns until explicit owner authorization.',
  },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({
  workspace,
  plans,
  onComplete,
  onExit,
  onGoogleSignIn,
  isSignedIn,
}) => {
  const [step, setStep] = useState(0);
  const [businessName, setBusinessName] = useState(workspace.businessName || 'Hot Peppers');
  const [storeDomain, setStoreDomain] = useState(workspace.storeDomain || 'www.yahivo.com');
  const [connectedApps, setConnectedApps] = useState<string[]>([
    'shopify',
    'amazon',
    'facebook_instagram',
    'whatsapp_cloud',
  ]);
  const [socialChannelsConnected, setSocialChannelsConnected] = useState<Record<string, boolean>>({
    whatsapp: true,
    instagram: true,
    facebook: true,
    meta_ads: true,
    snapchat: false,
  });
  const [aiProvider, setAiProvider] = useState<AIProviderId>(workspace.aiProvider);
  const [aiMode, setAiMode] = useState<AIAgentMode>('hybrid');
  const [shippingPolicy, setShippingPolicy] = useState(workspace.shippingPolicy);
  const [returnPolicy, setReturnPolicy] = useState(workspace.returnPolicy);
  const [brandVoice, setBrandVoice] = useState(workspace.brandVoice);
  const [selectedObjectives, setSelectedObjectives] = useState<string[]>([
    'automate_support',
    'boost_sales_ads',
    'fulfillment_delivery',
    'recover_checkouts',
  ]);
  const [enabledWorkflows, setEnabledWorkflows] = useState<string[]>([
    'wf-cart',
    'wf-confirm',
    'wf-track',
    'wf-ad-gate',
  ]);
  const [selectedPlan, setSelectedPlan] = useState<'starter' | 'professional' | 'business'>(
    workspace.planTier
  );
  const [importStatus, setImportStatus] = useState<string | null>(
    'Imported 6 catalog products, 3 active discount rules, shipping SLAs, and return policies.'
  );
  const [acceptedTrialTerms, setAcceptedTrialTerms] = useState(true);

  const activePlan = plans.find((p) => p.id === selectedPlan) || plans[1];
  const progressPct = Math.round(((step + 1) / STEPS.length) * 100);

  return (
    <div className="min-h-screen bg-[#f8f9fa] dark:bg-slate-950 text-[#1a1a1a] dark:text-slate-100 py-8 px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-6">
        {/* Top Header with Progress & Estimated Setup Time */}
        <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="flex items-center gap-2 text-xs font-mono text-[#2563eb] dark:text-blue-400">
                <span>INTELLIGENT ONE-CLICK ONBOARDING</span>
                <span>·</span>
                <span>STEP {step + 1} OF {STEPS.length} ({progressPct}%)</span>
              </div>
              <h1 className="font-display text-xl sm:text-2xl font-bold text-[#1a1a1a] dark:text-white mt-1">
                {STEPS[step].title}
              </h1>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-0.5">
                {STEPS[step].requirementNote}
              </p>
            </div>

            <div className="flex items-center gap-3">
              <span className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 text-xs font-mono text-slate-600 dark:text-slate-300">
                <Clock className="w-3.5 h-3.5 text-[#2563eb]" />
                Est. step time: {STEPS[step].estMinutes}
              </span>
              <button
                type="button"
                onClick={onExit}
                className="px-3.5 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-slate-700 text-xs font-semibold hover:border-[#2563eb]"
              >
                Skip to Dashboard
              </button>
            </div>
          </div>

          {/* Interactive Step Progress Bar */}
          <div className="grid grid-cols-7 gap-1.5" aria-label="Onboarding progress">
            {STEPS.map((s, i) => (
              <button
                key={s.title}
                type="button"
                onClick={() => setStep(i)}
                aria-label={s.title}
                className={`h-2 rounded-full transition-colors ${
                  i <= step ? 'bg-[#2563eb]' : 'bg-slate-200 dark:bg-slate-800'
                }`}
              />
            ))}
          </div>
        </div>

        {/* Step Body */}
        <div className="rounded-xl border border-[#e5e7eb] dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
          {/* STEP 0: Account & Business Name */}
          {step === 0 && (
            <div className="space-y-6">
              <div className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                    One-Click Account Registration
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    Authenticate with Google OAuth to persist your multi-tenant workspace, or continue immediately in interactive mode.
                  </p>
                </div>
                {isSignedIn ? (
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="w-4 h-4" /> Google Account Verified
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={onGoogleSignIn}
                    className="px-4 py-2 rounded-lg bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700"
                  >
                    Connect with Google OAuth
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="space-y-1.5">
                  <label htmlFor="ob-biz-name" className="block text-xs font-semibold">
                    Your Business or Brand Name
                  </label>
                  <input
                    id="ob-biz-name"
                    type="text"
                    value={businessName}
                    onChange={(e) => setBusinessName(e.target.value)}
                    placeholder="e.g. Qantara Luxury or Hot Peppers"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm"
                  />
                </div>
                <div className="space-y-1.5">
                  <label htmlFor="ob-store-url" className="block text-xs font-semibold">
                    Shopify or Storefront Website
                  </label>
                  <input
                    id="ob-store-url"
                    type="text"
                    value={storeDomain}
                    onChange={(e) => setStoreDomain(e.target.value)}
                    placeholder="your-store.myshopify.com"
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3.5 py-2.5 text-sm font-mono"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 1: Connect Shopify & Sales Apps (OneClickAppConnectGrid matching image_2fc44e7c.png) */}
          {step === 1 && (
            <OneClickAppConnectGrid
              businessName={businessName}
              connectedIds={connectedApps}
              onToggleConnect={(appId) => {
                setConnectedApps((prev) =>
                  prev.includes(appId) ? prev.filter((x) => x !== appId) : [...prev, appId]
                );
              }}
            />
          )}

          {/* STEP 2: Connect WhatsApp, Instagram, Facebook, Meta Ads & Snapchat */}
          {step === 2 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Click any messaging or advertising channel to authorize via official OAuth. Platform developer credentials and webhooks are managed automatically by our server administrator—you never have to copy API keys.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {[
                  {
                    id: 'whatsapp',
                    name: 'WhatsApp Business Cloud',
                    desc: 'Automated order tracking, 24h customer support window & approved templates.',
                  },
                  {
                    id: 'instagram',
                    name: 'Instagram Business DMs',
                    desc: 'Auto-reply to product story questions and DM catalog links.',
                  },
                  {
                    id: 'facebook',
                    name: 'Facebook Page & Messenger',
                    desc: 'Unified page inbox and instant customer inquiry routing.',
                  },
                  {
                    id: 'meta_ads',
                    name: 'Meta Ads Manager',
                    desc: 'Create & schedule Facebook/Instagram ads with mandatory human approval.',
                  },
                  {
                    id: 'snapchat',
                    name: 'Snapchat Marketing API',
                    desc: 'Publish Story & Collection ads (1:1 DMs gated on official partner tier).',
                  },
                ].map((ch) => {
                  const active = Boolean(socialChannelsConnected[ch.id]);
                  return (
                    <button
                      key={ch.id}
                      type="button"
                      onClick={() =>
                        setSocialChannelsConnected((prev) => ({ ...prev, [ch.id]: !prev[ch.id] }))
                      }
                      className={`text-left p-4 rounded-xl border transition-all flex flex-col justify-between gap-3 ${
                        active
                          ? 'border-[#2563eb] bg-blue-50/40 dark:bg-blue-950/30'
                          : 'border-[#e5e7eb] dark:border-slate-800 hover:border-[#2563eb]'
                      }`}
                    >
                      <div className="space-y-1">
                        <div className="flex items-center justify-between">
                          <span className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                            {ch.name}
                          </span>
                          <span
                            className={`font-mono text-[10px] uppercase font-semibold ${
                              active ? 'text-emerald-700 dark:text-emerald-400' : 'text-slate-400'
                            }`}
                          >
                            {active ? '1-Click Authorized' : 'Optional · Skip'}
                          </span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">{ch.desc}</p>
                      </div>
                      <span className="text-xs font-semibold text-[#2563eb] dark:text-blue-400">
                        {active ? 'Connected via OAuth ✓' : 'Authorize in 1 Click →'}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* STEP 3: Select Preferred AI Provider */}
          {step === 3 && (
            <div className="space-y-4">
              <p className="text-sm text-slate-600 dark:text-slate-300">
                Choose which AI engine powers your Personal Business Manager, Customer Support Agent, and Ad Creative Studio. Platform-level keys are pre-configured on the server.
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                {([
                  ['auto', 'Automatic Smart Router (Recommended)', 'Automatically selects the fastest verified model for support, decisions, embeddings, and 4K product imagery.'],
                  ['gemini', 'Google Gemini Suite', 'Powered by Gemini 4 Hydrogen, Gemini Decision 1, Gemini Embedding 2, Nano Banana 2.1 & Genie 4.'],
                  ['openai', 'OpenAI (ChatGPT)', 'Routes conversational & ad copy tasks through server-managed OpenAI credentials when configured.'],
                  ['anthropic', 'Anthropic (Claude)', 'Routes long-form brand storytelling and policy reasoning through server-managed Claude credentials.'],
                ] as const).map(([id, title, desc]) => (
                  <button
                    key={id}
                    type="button"
                    onClick={() => setAiProvider(id)}
                    className={`text-left rounded-xl border p-4 transition-colors ${
                      aiProvider === id
                        ? 'border-[#2563eb] bg-blue-50/40 dark:bg-blue-950/30'
                        : 'border-[#e5e7eb] dark:border-slate-800'
                    }`}
                  >
                    <p className="text-sm font-semibold text-[#1a1a1a] dark:text-white">{title}</p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{desc}</p>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* STEP 4: Import Products & Business Policies */}
          {step === 4 && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800">
                <div>
                  <p className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                    One-Click Product &amp; Policy Importer
                  </p>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    {importStatus}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setImportStatus(
                      `Re-verified catalog & policies for ${businessName} (${storeDomain}) at ${new Date().toLocaleTimeString()}.`
                    )
                  }
                  className="px-4 py-2 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold"
                >
                  Re-Import Store Catalog &amp; Policies
                </button>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="space-y-1">
                  <label htmlFor="ob-ship" className="block text-xs font-semibold">
                    Shipping &amp; Delivery Policy
                  </label>
                  <textarea
                    id="ob-ship"
                    rows={3}
                    value={shippingPolicy}
                    onChange={(e) => setShippingPolicy(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="ob-ret" className="block text-xs font-semibold">
                    Return &amp; Refund Policy
                  </label>
                  <textarea
                    id="ob-ret"
                    rows={3}
                    value={returnPolicy}
                    onChange={(e) => setReturnPolicy(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
                <div className="space-y-1">
                  <label htmlFor="ob-voice" className="block text-xs font-semibold">
                    Brand Voice &amp; Guardrails
                  </label>
                  <textarea
                    id="ob-voice"
                    rows={3}
                    value={brandVoice}
                    onChange={(e) => setBrandVoice(e.target.value)}
                    className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>
          )}

          {/* STEP 5: Business Objectives & Recommended Workflows */}
          {step === 5 && (
            <div className="space-y-6">
              <div className="space-y-3">
                <h2 className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                  Select Your Primary Business Objectives
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {BUSINESS_OBJECTIVES.map((obj) => {
                    const active = selectedObjectives.includes(obj.id);
                    return (
                      <button
                        key={obj.id}
                        type="button"
                        onClick={() =>
                          setSelectedObjectives((prev) =>
                            prev.includes(obj.id)
                              ? prev.filter((x) => x !== obj.id)
                              : [...prev, obj.id]
                          )
                        }
                        className={`text-left p-4 rounded-xl border transition-colors ${
                          active
                            ? 'border-[#2563eb] bg-blue-50/40 dark:bg-blue-950/30'
                            : 'border-[#e5e7eb] dark:border-slate-800'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-[#1a1a1a] dark:text-white">
                            {obj.title}
                          </span>
                          {active && <Check className="w-4 h-4 text-[#2563eb] shrink-0" />}
                        </div>
                        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
                          {obj.detail}
                        </p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="space-y-3 pt-4 border-t border-[#e5e7eb] dark:border-slate-800">
                <h2 className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                  Recommended Ready-Made Automation Workflows
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  {RECOMMENDED_WORKFLOW_PREVIEWS.map((wf) => {
                    const enabled = enabledWorkflows.includes(wf.id);
                    return (
                      <div
                        key={wf.id}
                        className="p-3.5 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 flex items-center justify-between gap-3"
                      >
                        <div>
                          <p className="text-xs font-semibold text-[#1a1a1a] dark:text-white">
                            {wf.name}
                          </p>
                          <p className="text-[11px] text-slate-500 dark:text-slate-400 mt-0.5">
                            {wf.summary}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() =>
                            setEnabledWorkflows((prev) =>
                              prev.includes(wf.id)
                                ? prev.filter((x) => x !== wf.id)
                                : [...prev, wf.id]
                            )
                          }
                          className={`px-3 py-1 rounded text-xs font-semibold shrink-0 ${
                            enabled
                              ? 'bg-emerald-600 text-white'
                              : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                          }`}
                        >
                          {enabled ? 'Enabled' : 'Paused'}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {/* STEP 6: Activate AI Autopilot & 7-Day Free Trial */}
          {step === 6 && (
            <div className="space-y-6">
              <div className="space-y-2">
                <h2 className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                  Select AI Autopilot Governance Mode
                </h2>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  {([
                    ['manual', 'Manual Co-Pilot', 'AI drafts all replies and campaigns; humans click approve before anything is sent.'],
                    ['hybrid', 'Smart Autopilot (Recommended)', 'AI answers routine catalog & tracking questions automatically; humans approve ad spend & refunds.'],
                    ['automatic', 'Full Catalog Autopilot', 'AI handles 24/7 support and order staging automatically; paid ad spend still requires human sign-off.'],
                  ] as const).map(([id, title, desc]) => (
                    <button
                      key={id}
                      type="button"
                      onClick={() => setAiMode(id)}
                      className={`text-left rounded-xl border p-4 ${
                        aiMode === id
                          ? 'border-[#2563eb] bg-blue-50/50 dark:bg-blue-950/30'
                          : 'border-[#e5e7eb] dark:border-slate-800'
                      }`}
                    >
                      <p className="text-sm font-semibold text-[#1a1a1a] dark:text-white">{title}</p>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">{desc}</p>
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                {plans.filter((p) => p.enabled).map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => setSelectedPlan(p.id)}
                    className={`text-left rounded-xl border p-4 ${
                      selectedPlan === p.id
                        ? 'border-[#2563eb] bg-blue-50/50 dark:bg-blue-950/30'
                        : 'border-[#e5e7eb] dark:border-slate-800'
                    }`}
                  >
                    <p className="text-sm font-semibold">{p.name}</p>
                    <p className="text-lg font-display font-bold tabular-nums mt-1">
                      ${p.monthlyPriceUsd.toFixed(2)}/mo
                    </p>
                    <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                      {p.trialDays}-day free trial · {p.aiMonthlyCredits.toLocaleString()} AI credits
                    </p>
                  </button>
                ))}
              </div>

              <div className="rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 p-4 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                <p className="font-semibold text-[#1a1a1a] dark:text-slate-100 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#2563eb]" /> Transparent 7-Day Free Trial &amp; Zero Hidden Fees
                </p>
                <p>
                  You are activating <strong>{activePlan.name}</strong> with <strong>$0.00 charged today</strong>. Your 7-day free trial runs through <strong>December 10, 2026</strong>, then renews at <strong>${activePlan.monthlyPriceUsd.toFixed(2)}/month</strong> unless canceled in one click.
                </p>
              </div>

              <label className="flex items-center gap-2.5 text-xs text-slate-700 dark:text-slate-300">
                <input
                  type="checkbox"
                  checked={acceptedTrialTerms}
                  onChange={(e) => setAcceptedTrialTerms(e.target.checked)}
                />
                <span>
                  I confirm my 7-day free trial terms, transparent renewal pricing, and human approval protection on ad spend.
                </span>
              </label>
            </div>
          )}

          {/* Step Navigation Footer */}
          <div className="pt-4 border-t border-[#e5e7eb] dark:border-slate-800 flex flex-wrap items-center justify-between gap-4">
            <button
              type="button"
              disabled={step === 0}
              onClick={() => setStep((s) => Math.max(0, s - 1))}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-semibold disabled:opacity-40"
            >
              <ArrowLeft className="w-4 h-4" /> Previous Step
            </button>

            <div className="flex items-center gap-3">
              {step < STEPS.length - 1 && (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                  className="px-3.5 py-2 text-xs font-medium text-slate-500 hover:text-[#1a1a1a] dark:hover:text-white"
                >
                  Skip &amp; Complete Later
                </button>
              )}

              {step < STEPS.length - 1 ? (
                <button
                  type="button"
                  onClick={() => setStep((s) => Math.min(STEPS.length - 1, s + 1))}
                  className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90"
                >
                  Continue <ArrowRight className="w-4 h-4" />
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!acceptedTrialTerms}
                  onClick={() =>
                    onComplete({
                      businessName: businessName.trim() || 'Hot Peppers',
                      storeDomain: storeDomain.trim() || 'www.yahivo.com',
                      aiProvider,
                      aiMode,
                      shippingPolicy,
                      returnPolicy,
                      brandVoice,
                      planTier: selectedPlan,
                      aiMonthlyLimit: activePlan.aiMonthlyCredits,
                      subscriptionStatus: 'trialing',
                    })
                  }
                  className="inline-flex items-center gap-2 px-6 py-2.5 rounded-lg bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700 disabled:opacity-40"
                >
                  <Sparkles className="w-4 h-4" />
                  Activate AI Autopilot &amp; Launch Workspace
                </button>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
