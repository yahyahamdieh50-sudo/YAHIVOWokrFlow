import React, { useState } from 'react';
import {
  CheckCircle2,
  Copy,
  Pause,
  Play,
  ShieldCheck,
  Sparkles,
  XCircle,
  AlertTriangle,
} from 'lucide-react';
import { ConfirmModal } from '../components/ConfirmModal';
import { PlatformLogo } from '../components/BrandLogos';
import { SafeImage } from '../components/SafeImage';
import { evaluateAiQuota } from '../lib/analyticsMath';
import { canTransitionCampaign } from '../lib/workflowEngine';
import type {
  AdCampaign,
  AIProviderId,
  CampaignStatus,
  IntegrationDescriptorClient,
  Product,
  WorkspaceConfig,
} from '../types/saas';

interface AdStudioViewProps {
  initialSection: 'studio' | 'campaigns';
  workspace: WorkspaceConfig;
  products: Product[];
  campaigns: AdCampaign[];
  integrations: IntegrationDescriptorClient[];
  onAddCampaign: (campaign: AdCampaign) => void;
  onUpdateCampaign: (id: string, updater: (c: AdCampaign) => AdCampaign) => void;
  onConsumeAiCredits: (credits: number) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

const WORKFLOW_STAGES: { id: CampaignStatus; label: string }[] = [
  { id: 'draft', label: 'Draft' },
  { id: 'ai_generated', label: 'AI Generated' },
  { id: 'preview', label: 'Preview' },
  { id: 'human_review', label: 'Human Review' },
  { id: 'approved', label: 'Approved' },
  { id: 'scheduled', label: 'Scheduled' },
  { id: 'live', label: 'Monitoring' },
];

export const AdStudioView: React.FC<AdStudioViewProps> = ({
  initialSection,
  workspace,
  products,
  campaigns,
  integrations,
  onAddCampaign,
  onUpdateCampaign,
  onConsumeAiCredits,
  onRecordAudit,
}) => {
  const [section, setSection] = useState<'studio' | 'campaigns'>(initialSection);
  const [selectedProductId, setSelectedProductId] = useState(products[0]?.id || '');
  const [provider, setProvider] = useState<AIProviderId>(workspace.aiProvider);
  const [platform, setPlatform] = useState<'meta' | 'instagram' | 'snapchat' | 'multi'>('multi');
  const [campaignType, setCampaignType] = useState('Product Launch Campaign');
  const [objective, setObjective] = useState('Conversions & Sales');
  const [country, setCountry] = useState('United Arab Emirates & Saudi Arabia');
  const [audience, setAudience] = useState('Design-conscious shoppers interested in luxury watches & accessories');
  const [ageRange, setAgeRange] = useState('24-44');
  const [language, setLanguage] = useState('English');
  const [budgetUsd, setBudgetUsd] = useState(750);
  const [durationDays, setDurationDays] = useState(14);
  const [creativeStyle, setCreativeStyle] = useState('Editorial Minimalist Studio');

  const [generating, setGenerating] = useState(false);
  const [genError, setGenError] = useState<string | null>(null);
  const [generatedDraft, setGeneratedDraft] = useState<AdCampaign | null>(null);
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id || '');
  const [publishNotice, setPublishNotice] = useState<string | null>(null);

  const [pendingApprovalModal, setPendingApprovalModal] = useState<{
    campaign: AdCampaign;
    targetStatus: CampaignStatus;
  } | null>(null);

  const selectedProduct = products.find((p) => p.id === selectedProductId) || products[0];
  const activeCampaign = campaigns.find((c) => c.id === selectedCampaignId) || campaigns[0] || null;

  const metaConnected = integrations.some((i) => i.id === 'meta_ads' && i.status === 'connected');
  const snapConnected = integrations.some((i) => i.id === 'snapchat' && i.status === 'connected');

  const handleGenerate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedProduct || generating) return;
    const quota = evaluateAiQuota(workspace.aiMonthlyUsed, workspace.aiMonthlyLimit);
    if (!quota.allowed) {
      setGenError('Monthly AI credit limit reached. Upgrade your plan before generating new campaigns.');
      return;
    }

    setGenerating(true);
    setGenError(null);
    try {
      const res = await fetch('/api/ai/ad-studio', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          provider,
          storeName: workspace.businessName,
          product: {
            title: selectedProduct.title,
            sku: selectedProduct.sku,
            price: selectedProduct.price,
            description: selectedProduct.description,
            variants: selectedProduct.variants,
          },
          country,
          audience,
          ageRange,
          language,
          objective,
          budgetUsd,
          durationDays,
          creativeStyle,
          campaignType,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        setGenError(json.error || 'AI Ad Studio request failed.');
        return;
      }

      const d = json.data;
      onConsumeAiCredits(Math.max(3, Math.ceil((json.usage?.estimatedTokens || 500) / 100)));

      const draft: AdCampaign = {
        id: `camp-${Date.now().toString(36)}`,
        name: d.campaignTitle || `${selectedProduct.title} — ${campaignType}`,
        productId: selectedProduct.id,
        productTitle: selectedProduct.title,
        productImage: selectedProduct.image,
        platform,
        campaignType,
        objective,
        country,
        audience,
        ageRange,
        language,
        creativeStyle,
        aiProvider: provider,
        status: 'ai_generated',
        maxBudgetUsd: budgetUsd,
        spentUsd: 0,
        durationDays,
        headline: d.primaryHeadline || selectedProduct.title,
        caption: d.primaryCaption || selectedProduct.description,
        cta: d.callToAction || 'Shop Now',
        reelsScript: Array.isArray(d.reelsScript) ? d.reelsScript : [],
        facebookAdCopy: d.facebookAdCopy || '',
        snapchatAdCopy: d.snapchatAdCopy || '',
        retargetingAngle: d.retargetingAngle || '',
        variations: Array.isArray(d.abVariations) ? d.abVariations : [],
        impressions: 0,
        clicks: 0,
        conversions: 0,
        attributedRevenue: 0,
        createdAt: new Date().toISOString(),
      };

      setGeneratedDraft(draft);
      onRecordAudit('AD_AI_GENERATED', draft.id, `Generated ad brief for ${selectedProduct.sku} via ${json.usage?.modelUsed}`);
    } catch (err) {
      setGenError(err instanceof Error ? err.message : 'Network error calling Advertising Studio.');
    } finally {
      setGenerating(false);
    }
  };

  const handleSaveDraftToPipeline = () => {
    if (!generatedDraft) return;
    const saved: AdCampaign = { ...generatedDraft, status: 'human_review' };
    onAddCampaign(saved);
    setSelectedCampaignId(saved.id);
    setGeneratedDraft(null);
    setSection('campaigns');
    onRecordAudit('CAMPAIGN_SUBMITTED_FOR_REVIEW', saved.id, `Queued "${saved.name}" for mandatory human approval.`);
  };

  const handleRequestTransition = (camp: AdCampaign, targetStatus: CampaignStatus) => {
    setPublishNotice(null);
    const platformConnected =
      camp.platform === 'snapchat'
        ? snapConnected
        : camp.platform === 'multi'
          ? metaConnected || snapConnected
          : metaConnected;

    if (targetStatus === 'approved' || targetStatus === 'scheduled' || targetStatus === 'live') {
      const check = canTransitionCampaign({
        from: camp.status,
        to: targetStatus,
        hasExplicitHumanApproval: true,
        hasConfiguredAdPlatform: platformConnected,
      });
      if (!check.allowed) {
        setPublishNotice(check.reason || 'Transition blocked by approval policy.');
        return;
      }
      setPendingApprovalModal({ campaign: camp, targetStatus });
      return;
    }

    onUpdateCampaign(camp.id, (c) => ({ ...c, status: targetStatus }));
    onRecordAudit('CAMPAIGN_STATUS_UPDATED', camp.id, `Status changed from ${camp.status} to ${targetStatus}`);
  };

  const confirmCampaignTransition = () => {
    if (!pendingApprovalModal) return;
    const { campaign, targetStatus } = pendingApprovalModal;
    onUpdateCampaign(campaign.id, (c) => ({
      ...c,
      status: targetStatus,
      approvedBy: 'Authorized Workspace Owner',
      approvedAt: new Date().toISOString(),
      scheduledDate: targetStatus === 'scheduled' ? c.scheduledDate || '2026-12-03' : c.scheduledDate,
    }));
    onRecordAudit(
      `CAMPAIGN_${targetStatus.toUpperCase()}`,
      campaign.id,
      `Explicit human authorization recorded (Max Budget Cap: $${campaign.maxBudgetUsd}).`
    );
    setPendingApprovalModal(null);
  };

  const handleDuplicate = (camp: AdCampaign) => {
    const copy: AdCampaign = {
      ...camp,
      id: `camp-${Date.now().toString(36)}`,
      name: `${camp.name} (Copy)`,
      status: 'draft',
      spentUsd: 0,
      impressions: 0,
      clicks: 0,
      conversions: 0,
      attributedRevenue: 0,
      approvedBy: undefined,
      approvedAt: undefined,
      createdAt: new Date().toISOString(),
    };
    onAddCampaign(copy);
    setSelectedCampaignId(copy.id);
    onRecordAudit('CAMPAIGN_DUPLICATED', copy.id, `Cloned from ${camp.id} in Draft state.`);
  };

  return (
    <div className="space-y-6">
      {/* Sub-navigation */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="inline-flex items-center p-1 rounded-lg bg-slate-100 dark:bg-slate-900 border border-slate-200 dark:border-slate-800">
          <button
            type="button"
            onClick={() => setSection('studio')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              section === 'studio'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            AI Advertising Studio
          </button>
          <button
            type="button"
            onClick={() => setSection('campaigns')}
            className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
              section === 'campaigns'
                ? 'bg-white dark:bg-slate-800 text-slate-950 dark:text-white shadow-sm'
                : 'text-slate-600 dark:text-slate-400'
            }`}
          >
            Campaigns &amp; Human Approval ({campaigns.length})
          </button>
        </div>

        <p className="text-xs text-slate-500 dark:text-slate-400 flex items-center gap-1.5">
          <ShieldCheck className="w-4 h-4 text-blue-700 dark:text-blue-400" />
          Mandatory Human Approval Policy: Zero ads publish or spend budget automatically.
        </p>
      </div>

      {section === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Brief Builder Form */}
          <form
            onSubmit={handleGenerate}
            className="lg:col-span-5 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-4"
          >
            <h2 className="font-display text-base font-semibold text-slate-950 dark:text-white">
              Campaign Brief &amp; Shopify Product Source
            </h2>

            <div className="space-y-1.5">
              <label htmlFor="ad-product" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                Shopify Product (auto-loads price, imagery &amp; variants)
              </label>
              <select
                id="ad-product"
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-sm"
              >
                {products.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.title} — ${p.price.toFixed(2)} ({p.inventory} in stock)
                  </option>
                ))}
              </select>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ad-provider" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  AI Provider
                </label>
                <select
                  id="ad-provider"
                  value={provider}
                  onChange={(e) => setProvider(e.target.value as AIProviderId)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value="auto">Automatic</option>
                  <option value="gemini">Google Gemini</option>
                  <option value="openai">OpenAI (ChatGPT)</option>
                  <option value="anthropic">Anthropic (Claude)</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-platform" className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Publishing Platform
                </label>
                <select
                  id="ad-platform"
                  value={platform}
                  onChange={(e) => setPlatform(e.target.value as 'meta' | 'instagram' | 'snapchat' | 'multi')}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option value="multi">Multi-Platform (Meta + IG + Snap)</option>
                  <option value="instagram">Instagram Reels &amp; Feed</option>
                  <option value="meta">Facebook &amp; Meta Ads</option>
                  <option value="snapchat">Snapchat Ads</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ad-type" className="block text-xs font-medium">Campaign Type</label>
                <select
                  id="ad-type"
                  value={campaignType}
                  onChange={(e) => setCampaignType(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option>Product Launch Campaign</option>
                  <option>Seasonal Campaign</option>
                  <option>Discount Campaign</option>
                  <option>Retargeting Campaign</option>
                </select>
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-lang" className="block text-xs font-medium">Ad Language</label>
                <select
                  id="ad-lang"
                  value={language}
                  onChange={(e) => setLanguage(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                >
                  <option>English</option>
                  <option>Arabic</option>
                  <option>Bilingual (Arabic &amp; English)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="ad-country" className="block text-xs font-medium">Target Country / Region</label>
                <input
                  id="ad-country"
                  type="text"
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-age" className="block text-xs font-medium">Age Range</label>
                <input
                  id="ad-age"
                  type="text"
                  value={ageRange}
                  onChange={(e) => setAgeRange(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ad-audience" className="block text-xs font-medium">Target Audience</label>
              <input
                id="ad-audience"
                type="text"
                value={audience}
                onChange={(e) => setAudience(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div className="space-y-1">
                <label htmlFor="ad-budget" className="block text-xs font-medium">Max Budget ($)</label>
                <input
                  id="ad-budget"
                  type="number"
                  min={20}
                  max={100000}
                  value={budgetUsd}
                  onChange={(e) => setBudgetUsd(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-days" className="block text-xs font-medium">Duration (Days)</label>
                <input
                  id="ad-days"
                  type="number"
                  min={1}
                  max={90}
                  value={durationDays}
                  onChange={(e) => setDurationDays(Number(e.target.value))}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs font-mono tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="ad-obj" className="block text-xs font-medium">Objective</label>
                <input
                  id="ad-obj"
                  type="text"
                  value={objective}
                  onChange={(e) => setObjective(e.target.value)}
                  className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="ad-style" className="block text-xs font-medium">Creative Direction</label>
              <input
                id="ad-style"
                type="text"
                value={creativeStyle}
                onChange={(e) => setCreativeStyle(e.target.value)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs"
              />
            </div>

            {genError && (
              <p className="text-xs text-red-600 dark:text-red-400">{genError}</p>
            )}

            <button
              type="submit"
              disabled={generating}
              className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-blue-700 text-white text-sm font-semibold hover:bg-blue-800 disabled:opacity-50 transition-colors"
            >
              <Sparkles className="w-4 h-4" />
              {generating ? 'Generating Ad Assets & A/B Variants…' : 'Generate Campaign Assets'}
            </button>
          </form>

          {/* Preview Output Panel */}
          <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
            {generatedDraft ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-slate-200 dark:border-slate-800 pb-4">
                  <div>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      AI Draft Preview · Not Published · Cap ${generatedDraft.maxBudgetUsd}
                    </p>
                    <h3 className="font-display text-lg font-bold text-slate-950 dark:text-white mt-0.5">
                      {generatedDraft.name}
                    </h3>
                  </div>
                  <button
                    type="button"
                    onClick={handleSaveDraftToPipeline}
                    className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 whitespace-nowrap shrink-0"
                  >
                    Submit to Human Review Queue
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-12 gap-5">
                  <div className="sm:col-span-5 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3]">
                    <SafeImage src={generatedDraft.productImage} alt={generatedDraft.productTitle} />
                  </div>
                  <div className="sm:col-span-7 space-y-2.5 text-sm">
                    <p className="font-semibold text-slate-950 dark:text-white">{generatedDraft.headline}</p>
                    <p className="text-slate-600 dark:text-slate-300 text-xs leading-relaxed">{generatedDraft.caption}</p>
                    <p className="text-xs font-medium text-blue-700 dark:text-blue-400">CTA: {generatedDraft.cta}</p>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div className="space-y-1.5">
                    <p className="font-semibold text-slate-900 dark:text-slate-100">Instagram Reels / Short Video Script</p>
                    <ul className="space-y-1 text-slate-600 dark:text-slate-300">
                      {generatedDraft.reelsScript.map((beat, i) => (
                        <li key={i}>· {beat}</li>
                      ))}
                    </ul>
                  </div>
                  <div className="space-y-2">
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">Facebook Ad Copy</p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{generatedDraft.facebookAdCopy}</p>
                    </div>
                    <div>
                      <p className="font-semibold text-slate-900 dark:text-slate-100">Snapchat Ad Copy</p>
                      <p className="text-slate-600 dark:text-slate-300 mt-0.5">{generatedDraft.snapchatAdCopy}</p>
                    </div>
                  </div>
                </div>

                {generatedDraft.variations.length > 0 && (
                  <div className="pt-4 border-t border-slate-200 dark:border-slate-800 space-y-3">
                    <p className="text-xs font-semibold text-slate-900 dark:text-slate-100">A/B Creative Test Variations</p>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                      {generatedDraft.variations.map((v, idx) => (
                        <div key={idx} className="rounded-lg border border-slate-200 dark:border-slate-800 p-4 text-xs space-y-1.5">
                          <p className="font-semibold text-slate-950 dark:text-white">{v.variantLabel}</p>
                          <p className="text-slate-700 dark:text-slate-300">Hook: {v.hook}</p>
                          <p className="font-medium text-slate-900 dark:text-slate-100">{v.headline}</p>
                          <p className="text-slate-600 dark:text-slate-400">{v.caption}</p>
                          <p className="text-slate-500">Visual: {v.visualDirection}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            ) : (
              <div className="space-y-5">
                <div className="aspect-[16/9] rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 max-h-60">
                  <SafeImage src={selectedProduct?.image} alt={selectedProduct?.title || 'Selected product'} />
                </div>
                <div className="space-y-2">
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Synced Shopify Source · SKU {selectedProduct?.sku} · ${selectedProduct?.price.toFixed(2)}
                  </p>
                  <h3 className="font-display text-lg font-semibold text-slate-950 dark:text-white">
                    {selectedProduct?.title}
                  </h3>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    {selectedProduct?.description}
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    Variants: {selectedProduct?.variants.join(' · ')}
                  </p>
                </div>
                <p className="text-xs text-slate-500 dark:text-slate-400 pt-2 border-t border-slate-200 dark:border-slate-800">
                  Configure your targeting and click &ldquo;Generate Campaign Assets&rdquo; to produce platform-specific ad copy, Reels storyboards, retargeting angles, and A/B test variants grounded in this product&rsquo;s live catalog record.
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {section === 'campaigns' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Campaign List */}
          <div className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 divide-y divide-slate-200 dark:divide-slate-800 overflow-hidden">
            {campaigns.map((camp) => (
              <button
                key={camp.id}
                type="button"
                onClick={() => {
                  setSelectedCampaignId(camp.id);
                  setPublishNotice(null);
                }}
                className={`w-full text-left p-4 space-y-1 transition-colors ${
                  activeCampaign?.id === camp.id
                    ? 'bg-blue-50/70 dark:bg-blue-950/40'
                    : 'hover:bg-slate-50 dark:hover:bg-slate-800/40'
                }`}
              >
                <div className="flex items-center gap-2.5">
                  <PlatformLogo id={camp.platform} size="sm" withTile />
                  <div className="min-w-0">
                    <span className="block text-sm font-semibold text-slate-950 dark:text-white truncate">{camp.name}</span>
                    <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                      {camp.platform} · {camp.status.replace('_', ' ')} · Cap ${camp.maxBudgetUsd}
                    </p>
                  </div>
                </div>
              </button>
            ))}
          </div>

          {/* Right: Human Review & Approval Workspace */}
          <div className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-6">
            {activeCampaign ? (
              <>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-center gap-3.5">
                    <PlatformLogo id={activeCampaign.platform} size="md" withTile />
                    <div>
                      <p className="text-xs text-slate-500 dark:text-slate-400 capitalize">
                        {activeCampaign.campaignType} · {activeCampaign.platform} · {activeCampaign.country}
                      </p>
                      <h2 className="font-display text-xl font-bold text-slate-950 dark:text-white mt-0.5">
                        {activeCampaign.name}
                      </h2>
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleDuplicate(activeCampaign)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium hover:bg-slate-50 dark:hover:bg-slate-800"
                    >
                      <Copy className="w-3.5 h-3.5" /> Duplicate
                    </button>
                  </div>
                </div>

                {/* 7-Stage Pipeline Progress */}
                <div className="grid grid-cols-7 gap-1 text-center">
                  {WORKFLOW_STAGES.map((st, idx) => {
                    const currentIdx = WORKFLOW_STAGES.findIndex((s) => s.id === activeCampaign.status);
                    const reached = currentIdx >= idx;
                    return (
                      <div key={st.id} className="space-y-1">
                        <div className={`h-1.5 rounded-full ${reached ? 'bg-blue-700' : 'bg-slate-200 dark:bg-slate-800'}`} />
                        <p className={`text-[11px] truncate ${reached ? 'font-semibold text-slate-900 dark:text-white' : 'text-slate-400'}`}>
                          {st.label}
                        </p>
                      </div>
                    );
                  })}
                </div>

                {/* Editable Ad Creative & Budget Cap */}
                <div className="grid grid-cols-1 md:grid-cols-12 gap-5">
                  <div className="md:col-span-4 rounded-lg overflow-hidden border border-slate-200 dark:border-slate-800 aspect-[4/3]">
                    <SafeImage src={activeCampaign.productImage} alt={activeCampaign.productTitle} />
                  </div>
                  <div className="md:col-span-8 space-y-3">
                    <div className="space-y-1">
                      <label htmlFor="edit-headline" className="block text-xs font-medium">Headline</label>
                      <input
                        id="edit-headline"
                        type="text"
                        value={activeCampaign.headline}
                        onChange={(e) =>
                          onUpdateCampaign(activeCampaign.id, (c) => ({ ...c, headline: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-sm"
                      />
                    </div>
                    <div className="space-y-1">
                      <label htmlFor="edit-caption" className="block text-xs font-medium">Ad Caption</label>
                      <textarea
                        id="edit-caption"
                        rows={3}
                        value={activeCampaign.caption}
                        onChange={(e) =>
                          onUpdateCampaign(activeCampaign.id, (c) => ({ ...c, caption: e.target.value }))
                        }
                        className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs"
                      />
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <div className="space-y-1">
                        <label htmlFor="edit-budget" className="block text-xs font-medium">Hard Budget Cap ($ USD)</label>
                        <input
                          id="edit-budget"
                          type="number"
                          min={10}
                          value={activeCampaign.maxBudgetUsd}
                          onChange={(e) =>
                            onUpdateCampaign(activeCampaign.id, (c) => ({
                              ...c,
                              maxBudgetUsd: Math.max(10, Number(e.target.value)),
                            }))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono tabular-nums"
                        />
                      </div>
                      <div className="space-y-1">
                        <label htmlFor="edit-date" className="block text-xs font-medium">Scheduled Launch Date</label>
                        <input
                          id="edit-date"
                          type="date"
                          value={activeCampaign.scheduledDate || '2026-12-03'}
                          onChange={(e) =>
                            onUpdateCampaign(activeCampaign.id, (c) => ({ ...c, scheduledDate: e.target.value }))
                          }
                          className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-1.5 text-xs font-mono"
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {publishNotice && (
                  <div className="rounded-lg border border-amber-300 dark:border-amber-800 bg-amber-50 dark:bg-amber-950/40 p-3.5 text-xs text-amber-900 dark:text-amber-200 flex items-start gap-2">
                    <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{publishNotice}</span>
                  </div>
                )}

                {/* Human Decision Actions */}
                <div className="pt-4 border-t border-slate-200 dark:border-slate-800 flex flex-wrap items-center gap-3">
                  {activeCampaign.status === 'draft' && (
                    <button
                      type="button"
                      onClick={() => handleRequestTransition(activeCampaign, 'human_review')}
                      className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                    >
                      Submit for Human Review
                    </button>
                  )}

                  {activeCampaign.status === 'human_review' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRequestTransition(activeCampaign, 'approved')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                      >
                        <CheckCircle2 className="w-4 h-4" /> Approve Campaign &amp; Budget Cap
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestTransition(activeCampaign, 'rejected')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-red-300 dark:border-red-800 text-red-700 dark:text-red-400 text-xs font-semibold hover:bg-red-50 dark:hover:bg-red-950/40"
                      >
                        <XCircle className="w-4 h-4" /> Reject
                      </button>
                    </>
                  )}

                  {activeCampaign.status === 'approved' && (
                    <button
                      type="button"
                      onClick={() => handleRequestTransition(activeCampaign, 'scheduled')}
                      className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                    >
                      <Play className="w-3.5 h-3.5" /> Schedule Publication
                    </button>
                  )}

                  {activeCampaign.status === 'scheduled' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRequestTransition(activeCampaign, 'live')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                      >
                        <Play className="w-3.5 h-3.5" /> Publish via Official Ad API
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRequestTransition(activeCampaign, 'paused')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 dark:border-slate-700 text-xs font-medium"
                      >
                        <Pause className="w-3.5 h-3.5" /> Pause
                      </button>
                    </>
                  )}

                  {activeCampaign.status === 'paused' && (
                    <button
                      type="button"
                      onClick={() => handleRequestTransition(activeCampaign, 'scheduled')}
                      className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold"
                    >
                      Resume Schedule
                    </button>
                  )}

                  {activeCampaign.approvedBy && (
                    <span className="text-xs text-emerald-700 dark:text-emerald-400">
                      Approved by {activeCampaign.approvedBy}
                    </span>
                  )}
                </div>

                {/* Performance Summary */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 pt-4 border-t border-slate-200 dark:border-slate-800 text-xs">
                  <div>
                    <p className="text-slate-500">Spent / Cap</p>
                    <p className="font-mono tabular-nums font-semibold text-sm text-slate-950 dark:text-white mt-0.5">
                      ${activeCampaign.spentUsd} / ${activeCampaign.maxBudgetUsd}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Impressions</p>
                    <p className="font-mono tabular-nums font-semibold text-sm text-slate-950 dark:text-white mt-0.5">
                      {activeCampaign.impressions.toLocaleString()}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Clicks / Conversions</p>
                    <p className="font-mono tabular-nums font-semibold text-sm text-slate-950 dark:text-white mt-0.5">
                      {activeCampaign.clicks.toLocaleString()} / {activeCampaign.conversions}
                    </p>
                  </div>
                  <div>
                    <p className="text-slate-500">Attributed Revenue</p>
                    <p className="font-mono tabular-nums font-semibold text-sm text-slate-950 dark:text-white mt-0.5">
                      ${activeCampaign.attributedRevenue.toLocaleString()}
                    </p>
                  </div>
                </div>
              </>
            ) : (
              <p className="text-sm text-slate-500">No campaigns created yet.</p>
            )}
          </div>
        </div>
      )}

      <ConfirmModal
        open={Boolean(pendingApprovalModal)}
        title={`Authorize Campaign ${pendingApprovalModal?.targetStatus === 'scheduled' ? 'Scheduling' : 'Approval'}`}
        description={`You are explicitly authorizing "${pendingApprovalModal?.campaign.name}" with a maximum spending limit of $${pendingApprovalModal?.campaign.maxBudgetUsd.toLocaleString()} USD.`}
        impactSummary="YAHIVO logs your authorization in the immutable audit trail. Live ad publication requires connected Meta Ads Manager or Snapchat Marketing API credentials."
        confirmLabel="Confirm Human Authorization"
        requireTypedKeyword="APPROVE"
        onConfirm={confirmCampaignTransition}
        onCancel={() => setPendingApprovalModal(null)}
      />
    </div>
  );
};
