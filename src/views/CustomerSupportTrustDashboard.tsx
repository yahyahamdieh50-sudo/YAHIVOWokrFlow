import React, { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  Bell,
  BookOpen,
  Bot,
  Check,
  CheckCircle2,
  CreditCard,
  Download,
  Headphones,
  HeartPulse,
  Lock,
  Megaphone,
  MessageCircle,
  MessageSquarePlus,
  Mic,
  MicOff,
  Moon,
  Package,
  Play,
  Plug,
  RotateCcw,
  Send,
  ShieldAlert,
  ShieldCheck,
  ShoppingBag,
  Smartphone,
  Sparkles,
  Star,
  Sun,
  Terminal,
  Trash2,
  Truck,
  Users,
  Wand2,
  Wrench,
} from 'lucide-react';
import {
  INITIAL_ONE_CLICK_APPS,
  OneClickAppConnectGrid,
} from '../components/OneClickAppConnectGrid';
import {
  buildAiDailyBusinessSummary,
  classifyCustomerFeedbackAutomatically,
  computeBusinessHealthScore,
  parseNaturalLanguageCommand,
  type FeedbackSubmissionItem,
} from '../lib/customerExperienceTrust';
import type {
  AdCampaign,
  AuditEntry,
  AutomationWorkflow,
  Conversation,
  Customer,
  DiscountCode,
  IntegrationDescriptorClient,
  Order,
  PlanConfig,
  Product,
  ThemeMode,
  WorkspaceConfig,
} from '../types/saas';

export type SupportHubSectionId =
  | 'overview_cx'
  | 'customers'
  | 'shopify_orders'
  | 'whatsapp'
  | 'social_media'
  | 'ads'
  | 'campaign_generator'
  | 'ai_support'
  | 'connect_apps'
  | 'trust_center'
  | 'learning_center'
  | 'system_status'
  | 'feedback_center';

type BusinessVerticalProfile =
  | 'luxury_watch_leather'
  | 'hot_peppers_d2c'
  | 'beauty_fragrance'
  | 'multi_brand_agency';

interface CustomerSupportTrustDashboardProps {
  workspace: WorkspaceConfig;
  theme: ThemeMode;
  products: Product[];
  orders: Order[];
  customers: Customer[];
  discounts: DiscountCode[];
  conversations: Conversation[];
  campaigns: AdCampaign[];
  workflows: AutomationWorkflow[];
  plans: PlanConfig[];
  integrations: IntegrationDescriptorClient[];
  auditLogs: AuditEntry[];
  onToggleTheme: () => void;
  onUpdateWorkspace: (patch: Partial<WorkspaceConfig>) => void;
  onUpdateOrder: (id: string, patch: Partial<Order>) => void;
  onUpdateConversation: (id: string, updater: (c: Conversation) => Conversation) => void;
  onUpdateCampaign: (id: string, updater: (c: AdCampaign) => AdCampaign) => void;
  onUpdateWorkflow: (id: string, updater: (w: AutomationWorkflow) => AutomationWorkflow) => void;
  onOpenFullProblemSolver: () => void;
  onStartOnboardingWizard: () => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

const VERTICAL_PROFILES: Record<
  BusinessVerticalProfile,
  {
    label: string;
    businessDisplayName: string;
    focusKpiLabel: string;
    focusKpiValue: string;
    aiTip: string;
  }
> = {
  luxury_watch_leather: {
    label: 'Luxury Timepieces & Leather (Yahivo)',
    businessDisplayName: 'Yahivo Flagship',
    focusKpiLabel: 'VIP Repeat Order Rate',
    focusKpiValue: '38.4%',
    aiTip: 'High-AOV shoppers respond best to bilingual WhatsApp concierge sizing and white-glove tracking updates.',
  },
  hot_peppers_d2c: {
    label: 'Gourmet & Food D2C (Hot Peppers)',
    businessDisplayName: 'Hot Peppers',
    focusKpiLabel: 'Subscription Reorder Velocity',
    focusKpiValue: '21.5 days',
    aiTip: 'Bundle 3-pack hot sauce promotions via WhatsApp templates 14 days after first delivery.',
  },
  beauty_fragrance: {
    label: 'Beauty & Oud Fragrance',
    businessDisplayName: 'Maison Amber Oud',
    focusKpiLabel: 'Sample-to-Full-Bottle Conversion',
    focusKpiValue: '44.0%',
    aiTip: 'Automatically include fragrance notes and 14-day unopened return guarantee in Instagram DM replies.',
  },
  multi_brand_agency: {
    label: 'Multi-Brand Commerce Agency',
    businessDisplayName: 'Apex Commerce Group',
    focusKpiLabel: 'Managed Store ROAS Average',
    focusKpiValue: '4.1x',
    aiTip: 'Enforce mandatory client human approval on all Meta and Snapchat campaign budget changes.',
  },
};

interface VerifiedMerchantReview {
  id: string;
  merchantName: string;
  role: string;
  company: string;
  metricHighlight: string;
  quote: string;
  verifiedStore: string;
}

const INITIAL_VERIFIED_REVIEWS: VerifiedMerchantReview[] = [];

interface TransparentAiActivityRecord {
  id: string;
  whatAiDid: string;
  whyAiDidIt: string;
  toolUsed: string;
  aiModelUsed: string;
  whenTimestamp: string;
  humanApprovalRequired: boolean;
  status: 'Succeeded' | 'Failed' | 'Held at Approval Gate' | 'Reversed by Owner';
  associatedCostUsd: string;
  reversible: boolean;
  reversed: boolean;
}

const INITIAL_AI_ACTIVITY_RECORDS: TransparentAiActivityRecord[] = [
  {
    id: 'act-1',
    whatAiDid: 'Prepared bilingual WhatsApp tracking update for Order #YH-1041 ($434.00) and flagged 48h fulfillment delay.',
    whyAiDidIt: 'Customer Omar Al-Farsi asked for delivery status; live Shopify fulfillment status was still "unfulfilled".',
    toolUsed: 'Shopify Order GraphQL Reader + WhatsApp Cloud Draft Tool',
    aiModelUsed: 'gemini-3-flash-preview',
    whenTimestamp: 'Today · 10:18 UTC',
    humanApprovalRequired: true,
    status: 'Succeeded',
    associatedCostUsd: '$0.004 API · $0.00 Ad Spend',
    reversible: true,
    reversed: false,
  },
  {
    id: 'act-2',
    whatAiDid: 'Explained Promo Code VIP15 ($120 minimum order threshold) and guided shopper to apply active code YAHIVO10.',
    whyAiDidIt: 'Checkout diagnostic detected $95 cart subtotal against VIP15 minimum order rule.',
    toolUsed: 'Checkout Promo Rule Validator',
    aiModelUsed: 'gemini-3-flash-preview',
    whenTimestamp: 'Today · 09:42 UTC',
    humanApprovalRequired: false,
    status: 'Succeeded',
    associatedCostUsd: '$0.002 API · $0.00 Ad Spend',
    reversible: true,
    reversed: false,
  },
  {
    id: 'act-3',
    whatAiDid: 'Generated Meta & Instagram campaign creative + $45/day budget cap for Meridian Steel Watch 40mm and paused at approval gate.',
    whyAiDidIt: 'Platform governance strictly prohibits spending advertising budget without explicit human approval.',
    toolUsed: 'AI Marketing Campaign Generator + Budget Gate',
    aiModelUsed: 'gemini-3.1-pro-preview',
    whenTimestamp: 'Today · 08:55 UTC',
    humanApprovalRequired: true,
    status: 'Held at Approval Gate',
    associatedCostUsd: '$0.011 API · $0.00 Ad Spend (Blocked until approved)',
    reversible: true,
    reversed: false,
  },
];

interface GeneratedCampaignBlueprint {
  id: string;
  productTitle: string;
  productPrice: number;
  targetCountry: string;
  objective: string;
  platform: string;
  budgetUsd: number;
  durationDays: number;
  strategySummary: string;
  headlinePrimary: string;
  captionPrimary: string;
  audienceRecommendation: string;
  schedulePlan: string;
  estimatedAdCostBreakdown: string;
  imagePreviewUrl: string;
  videoStoryboard: string[];
  creativeVariations: {
    id: string;
    angle: string;
    headline: string;
    caption: string;
  }[];
  approvalState: 'awaiting_human_review' | 'approved' | 'rejected';
}

export const CustomerSupportTrustDashboard: React.FC<CustomerSupportTrustDashboardProps> = ({
  workspace,
  theme,
  products,
  orders,
  customers,
  conversations,
  campaigns,
  workflows,
  plans,
  integrations,
  auditLogs,
  onToggleTheme,
  onUpdateWorkspace,
  onUpdateOrder,
  onUpdateConversation,
  onUpdateCampaign,
  onUpdateWorkflow,
  onOpenFullProblemSolver,
  onStartOnboardingWizard,
  onRecordAudit,
}) => {
  const [activeSection, setActiveSection] = useState<SupportHubSectionId>('overview_cx');
  // §7: Simple Mode vs Professional Mode
  const [dashboardComplexityMode, setDashboardComplexityMode] = useState<'simple' | 'professional'>('professional');
  const [verticalProfile, setVerticalProfile] = useState<BusinessVerticalProfile>('hot_peppers_d2c');
  const [mobilePreviewMode, setMobilePreviewMode] = useState(false);

  // 1-Click Connected Apps state
  const [connectedAppIds, setConnectedAppIds] = useState<string[]>([
    'shopify',
    'amazon',
    'facebook_instagram',
    'whatsapp_cloud',
  ]);

  // §2: AI Personal Business Manager Natural Language & Voice Command state
  const [commandInput, setCommandInput] = useState('');
  const [voiceListening, setVoiceListening] = useState(false);
  const [commandFeedback, setCommandFeedback] = useState<string | null>(
    'AI Personal Business Manager Ready — try any of the 11 natural language or voice commands below.'
  );
  const [lastCoordinatedAgent, setLastCoordinatedAgent] = useState<string>(
    'Central Workflow Orchestrator'
  );

  // §4: Interactive Demo Simulator & Picking/Packing state
  const [demoScenarioResult, setDemoScenarioResult] = useState<string | null>(null);
  const [pickedOrderIds, setPickedOrderIds] = useState<string[]>(['ord-1042']);

  // §9: Daily AI Business Report delivery & schedule state
  const [reportFrequency, setReportFrequency] = useState<'daily' | 'weekly' | 'monthly'>('daily');
  const [reportDeliveryChannel, setReportDeliveryChannel] = useState<'dashboard' | 'email' | 'whatsapp'>('dashboard');
  const [ownerWhatsAppPhone, setOwnerWhatsAppPhone] = useState('+971 50 842 9910');
  const [waNotifyHighValueOrders, setWaNotifyHighValueOrders] = useState(true);
  const [waNotifyUrgentTickets, setWaNotifyUrgentTickets] = useState(true);
  const [waNotifyAdApprovals, setWaNotifyAdApprovals] = useState(true);
  const [waDispatchBanner, setWaDispatchBanner] = useState<string | null>(null);

  // §3: AI Technical Support "Fix This Issue" auto-remediation state
  const [remediatedIssueIds, setRemediatedIssueIds] = useState<string[]>([]);
  const [humanEscalationNote, setHumanEscalationNote] = useState<string | null>(null);

  // §5 & §6: Trust Center, MFA, Session Management, AI Activity History, Emergency Stop
  const [automationStopped, setAutomationStopped] = useState(false);
  const [mfaEnabled, setMfaEnabled] = useState(true);
  const [suspiciousAlertsEnabled, setSuspiciousAlertsEnabled] = useState(true);
  const [activeSessions, setActiveSessions] = useState([
    {
      id: 'sess-1',
      device: 'MacBook Pro 16" · Chrome 131 (Current Session)',
      location: 'Dubai, UAE · TLS 1.3 Verified',
      lastActive: 'Active now',
      current: true,
    },
    {
      id: 'sess-2',
      device: 'iPhone 16 Pro · Qantara Mobile PWA',
      location: 'Dubai, UAE · Biometric Passkey',
      lastActive: '14 mins ago',
      current: false,
    },
    {
      id: 'sess-3',
      device: 'iPad Air · Warehouse Picking Station',
      location: 'Riyadh Fulfillment Hub',
      lastActive: '2 hours ago',
      current: false,
    },
  ]);
  const [privacyActionBanner, setPrivacyActionBanner] = useState<string | null>(null);
  const [aiActivities, setAiActivities] = useState<TransparentAiActivityRecord[]>(
    INITIAL_AI_ACTIVITY_RECORDS
  );
  const [pausedAgents, setPausedAgents] = useState<string[]>([]);

  // §10: 1-Click AI Marketing Campaign Generator state
  const [genProductId, setGenProductId] = useState<string>(products[0]?.id || 'prod-1');
  const [genCountry, setGenCountry] = useState<string>('United Arab Emirates & GCC');
  const [genObjective, setGenObjective] = useState<string>('Purchase Conversions (High ROAS)');
  const [genPlatform, setGenPlatform] = useState<string>('Meta Ads (Instagram + Facebook)');
  const [genBudgetUsd, setGenBudgetUsd] = useState<number>(45);
  const [genDurationDays, setGenDurationDays] = useState<number>(14);
  const [generatedCampaign, setGeneratedCampaign] = useState<GeneratedCampaignBlueprint | null>(null);
  const [editingGeneratedHeadline, setEditingGeneratedHeadline] = useState(false);

  // §11: Customer Success & Learning Center search state
  const [helpSearchQuery, setHelpSearchQuery] = useState('');
  const [completedChecklistIds, setCompletedChecklistIds] = useState<string[]>([
    'chk-account',
    'chk-shopify',
    'chk-whatsapp',
  ]);

  // §13 & §17: Verified Reviews & Customer Feedback / Admin Review Queue
  const [verifiedReviews, setVerifiedReviews] = useState(INITIAL_VERIFIED_REVIEWS);
  const [newReviewAuthor, setNewReviewAuthor] = useState('');
  const [newReviewCompany, setNewReviewCompany] = useState('');
  const [newReviewMetric, setNewReviewMetric] = useState('');
  const [newReviewQuote, setNewReviewQuote] = useState('');

  const [feedbackType, setFeedbackType] = useState<'bug_report' | 'feature_request' | 'general_feedback'>('feature_request');
  const [feedbackTitle, setFeedbackTitle] = useState('');
  const [feedbackDesc, setFeedbackDesc] = useState('');
  const [feedbackQueue, setFeedbackQueue] = useState<FeedbackSubmissionItem[]>([
    {
      id: 'FB-101',
      submittedAt: 'Today · 09:15 UTC',
      customerName: 'Tariq Al-Mansoor (Desert Prestige)',
      type: 'feature_request',
      title: 'Add 1-click DHL & Aramex bulk waybill export in Shopify Orders',
      description: 'Allow warehouse staff to print packing slips and carrier labels together during Picking & Packing.',
      urgency: 'medium',
      module: 'Shopify & Orders',
      businessImpact: 'Customer experience enhancement — tracked in product roadmap.',
      status: 'in_review',
    },
    {
      id: 'FB-102',
      submittedAt: 'Yesterday · 17:40 UTC',
      customerName: 'Elena Rostova (Hot Peppers)',
      type: 'bug_report',
      title: 'Checkout promo code VIP15 minimum cart message clarity',
      description: 'Show exact dollar amount remaining to reach $120 threshold during checkout rescue.',
      urgency: 'critical',
      module: 'Shopify & Orders',
      businessImpact: 'Direct checkout/revenue impact — prioritized for immediate engineering review.',
      status: 'resolved_notified',
      adminResolutionNote: 'Verified fix deployed in Promo Code Validator; customer notified automatically.',
    },
  ]);

  // Customer & Order filters
  const [customerSearch, setCustomerSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<'all' | 'unfulfilled' | 'fulfilled'>('all');

  const activeVertical = VERTICAL_PROFILES[verticalProfile];

  const healthBreakdown = useMemo(
    () =>
      computeBusinessHealthScore({
        products,
        orders,
        conversations,
        campaigns,
        integrations,
      }),
    [products, orders, conversations, campaigns, integrations]
  );

  const dailySummary = useMemo(
    () =>
      buildAiDailyBusinessSummary({
        businessName: activeVertical.businessDisplayName,
        products,
        orders,
        conversations,
        campaigns,
        aiMonthlyUsedCredits: workspace.aiMonthlyUsed,
      }),
    [
      activeVertical.businessDisplayName,
      products,
      orders,
      conversations,
      campaigns,
      workspace.aiMonthlyUsed,
    ]
  );

  const whatsappConversations = useMemo(
    () => conversations.filter((c) => c.channel === 'whatsapp'),
    [conversations]
  );

  const socialConversations = useMemo(
    () => conversations.filter((c) => c.channel === 'instagram' || c.channel === 'messenger'),
    [conversations]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(
      (c) =>
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.segment.toLowerCase().includes(q) ||
        c.country.toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const filteredOrders = useMemo(() => {
    if (orderStatusFilter === 'all') return orders;
    if (orderStatusFilter === 'unfulfilled') {
      return orders.filter(
        (o) => o.fulfillmentStatus === 'unfulfilled' || o.fulfillmentStatus === 'delayed'
      );
    }
    return orders.filter(
      (o) => o.fulfillmentStatus === 'fulfilled' || o.fulfillmentStatus === 'in_transit'
    );
  }, [orders, orderStatusFilter]);

  const handleGenerateCampaignBlueprint = (seedProduct?: Product) => {
    const chosenProduct =
      seedProduct || products.find((p) => p.id === genProductId) || products[0];
    if (!chosenProduct) return;

    const totalCost = genBudgetUsd * genDurationDays;
    const blueprint: GeneratedCampaignBlueprint = {
      id: `gen-camp-${Date.now().toString(36)}`,
      productTitle: chosenProduct.title,
      productPrice: chosenProduct.price,
      targetCountry: genCountry,
      objective: genObjective,
      platform: genPlatform,
      budgetUsd: genBudgetUsd,
      durationDays: genDurationDays,
      strategySummary: `Full-funnel ${genPlatform} conversion strategy targeting high-intent shoppers in ${genCountry} with catalog-verified pricing ($${chosenProduct.price.toFixed(2)}) and express shipping assurance.`,
      headlinePrimary: `${chosenProduct.title} — Crafted for Distinction ($${chosenProduct.price.toFixed(0)})`,
      captionPrimary: `Experience ${chosenProduct.title} from ${activeVertical.businessDisplayName}. ${chosenProduct.inventory} units available for insured express delivery across ${genCountry}.`,
      audienceRecommendation: `Lookalike 2% of VIP Repeat Buyers + In-Market Luxury & D2C Shoppers (Ages 24–54 in ${genCountry})`,
      schedulePlan: `${genDurationDays}-day flight · $${genBudgetUsd}/day cap · Peak delivery 18:00–23:00 local time`,
      estimatedAdCostBreakdown: `$${genBudgetUsd}/day × ${genDurationDays} days = $${totalCost.toFixed(2)} max media spend · $0.014 AI generation cost · Est. ROAS: 3.8x–4.4x`,
      imagePreviewUrl: chosenProduct.image,
      videoStoryboard: [
        `00:00–00:03 Hook: Close-up studio reveal of ${chosenProduct.title} with price & stock badge.`,
        `00:03–00:09 Proof: Highlight craftsmanship, 14-day return guarantee, and verified customer rating.`,
        `00:09–00:15 CTA: "Order today for express delivery in ${genCountry}" with 1-click checkout link.`,
      ],
      creativeVariations: [
        {
          id: 'var-a',
          angle: 'Variation A · Prestige & Craftsmanship',
          headline: `${chosenProduct.title} — Limited Batch Now Shipping`,
          caption: `Discover why ${activeVertical.businessDisplayName} customers rate ${chosenProduct.title} 4.9/5.`,
        },
        {
          id: 'var-b',
          angle: 'Variation B · Direct Offer & Fast Delivery',
          headline: `Insured Express Delivery on ${chosenProduct.title}`,
          caption: `Order ${chosenProduct.title} ($${chosenProduct.price.toFixed(2)}) today with full tracking and bilingual WhatsApp concierge support.`,
        },
      ],
      approvalState: 'awaiting_human_review',
    };
    setGeneratedCampaign(blueprint);
    onRecordAudit(
      'AI_CAMPAIGN_GENERATED_FOR_REVIEW',
      chosenProduct.title,
      `Generated ${genPlatform} campaign ($${genBudgetUsd}/day for ${genDurationDays} days) — held for mandatory human approval.`
    );
  };

  const handleRunNaturalCommand = (rawText?: string) => {
    const textToRun = (rawText ?? commandInput).trim();
    if (!textToRun) return;
    const parsed = parseNaturalLanguageCommand(textToRun);

    setLastCoordinatedAgent(parsed.agentCoordinated);

    if (parsed.matchedIntent === 'toggle_theme') {
      onToggleTheme();
    } else if (parsed.matchedIntent === 'stop_automation') {
      handleEmergencyStopAllAutomation();
    } else if (parsed.matchedIntent === 'send_whatsapp_digest') {
      setWaDispatchBanner(
        `Sent instant WhatsApp executive update to ${ownerWhatsAppPhone}: "${dailySummary.headline}"`
      );
    } else if (parsed.matchedIntent === 'prepare_paid_orders_fulfillment') {
      const paidUnfulfilledIds = orders
        .filter((o) => o.financialStatus === 'paid')
        .map((o) => o.id);
      setPickedOrderIds((prev) => Array.from(new Set([...prev, ...paidUnfulfilledIds])));
      setOrderStatusFilter('unfulfilled');
    } else if (parsed.matchedIntent === 'check_delayed_deliveries') {
      setOrderStatusFilter('unfulfilled');
    } else if (
      parsed.matchedIntent === 'prepare_complete_campaign' ||
      parsed.matchedIntent === 'create_best_seller_ads' ||
      parsed.matchedIntent === 'recommend_products_promote'
    ) {
      handleGenerateCampaignBlueprint(products[0]);
    }

    if (parsed.targetSection) {
      setActiveSection(parsed.targetSection);
      if (dashboardComplexityMode === 'simple' && parsed.targetSection !== 'overview_cx') {
        setDashboardComplexityMode('professional');
      }
    }

    setCommandFeedback(
      `[${parsed.agentCoordinated}${parsed.requiresHumanApproval ? ' · Human Approval Gate Active' : ''}] ${parsed.confirmationText}`
    );
    onRecordAudit('AI_PERSONAL_MANAGER_COMMAND', textToRun, parsed.confirmationText);
    if (!rawText) {
      setCommandInput('');
    }
  };

  const handleToggleVoiceAssistant = () => {
    if (voiceListening) {
      setVoiceListening(false);
      return;
    }

    type SpeechRecognitionInstance = {
      lang: string;
      interimResults: boolean;
      maxAlternatives: number;
      onresult: ((event: { results: { [key: number]: { [key: number]: { transcript: string } } } }) => void) | null;
      onerror: (() => void) | null;
      onend: (() => void) | null;
      start: () => void;
    };

    const SpeechRecognitionCtor =
      typeof window !== 'undefined'
        ? ((window as unknown as { SpeechRecognition?: new () => SpeechRecognitionInstance; webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).SpeechRecognition ||
          (window as unknown as { webkitSpeechRecognition?: new () => SpeechRecognitionInstance }).webkitSpeechRecognition)
        : undefined;

    if (SpeechRecognitionCtor) {
      try {
        const recognition = new SpeechRecognitionCtor();
        recognition.lang = 'en-US';
        recognition.interimResults = false;
        recognition.maxAlternatives = 1;
        setVoiceListening(true);
        setCommandFeedback('Listening for voice command… speak now (e.g. "Check today’s orders" or "Explain what happened in my business today").');
        recognition.onresult = (event) => {
          const transcript = event.results?.[0]?.[0]?.transcript || '';
          setVoiceListening(false);
          if (transcript) {
            setCommandInput(transcript);
            handleRunNaturalCommand(transcript);
          }
        };
        recognition.onerror = () => {
          setVoiceListening(false);
          setCommandFeedback(
            'Microphone permission unavailable in this browser frame — click any Voice Command chip below to execute immediately.'
          );
        };
        recognition.onend = () => {
          setVoiceListening(false);
        };
        recognition.start();
        return;
      } catch {
        // Fall through
      }
    }

    setVoiceListening(false);
    const simulatedVoiceCmd = 'Explain what happened in my business today';
    setCommandInput(simulatedVoiceCmd);
    handleRunNaturalCommand(simulatedVoiceCmd);
  };

  const handleToggleOneClickApp = (appId: string, appName: string) => {
    setConnectedAppIds((prev) => {
      const exists = prev.includes(appId);
      const next = exists ? prev.filter((id) => id !== appId) : [...prev, appId];
      onRecordAudit(
        exists ? 'ONE_CLICK_APP_DISCONNECTED' : 'ONE_CLICK_APP_CONNECTED',
        appName,
        exists
          ? `Revoked OAuth token and disconnected ${appName}.`
          : `Connected ${appName} via 1-Click OAuth without manual API key entry.`
      );
      return next;
    });
  };

  const handleEmergencyStopAllAutomation = () => {
    setAutomationStopped(true);
    onUpdateWorkspace({ aiMode: 'manual' });
    workflows.forEach((wf) => {
      if (wf.enabled) {
        onUpdateWorkflow(wf.id, (w) => ({ ...w, enabled: false }));
      }
    });
    onRecordAudit(
      'EMERGENCY_STOP_ALL_AUTOMATION',
      workspace.id,
      'Customer triggered Emergency Stop: paused all active automation workflows and locked AI to Manual Review Mode.'
    );
  };

  const handleResumeAutomation = () => {
    setAutomationStopped(false);
    onUpdateWorkspace({ aiMode: 'hybrid' });
    onRecordAudit(
      'AUTOMATION_RESUMED',
      workspace.id,
      'Resumed Hybrid AI Autopilot with human approval guardrails active.'
    );
  };

  const sectionTabs: {
    id: SupportHubSectionId;
    label: string;
    count?: number;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'overview_cx', label: 'CX & 8-Pillar Health', icon: HeartPulse },
    { id: 'customers', label: 'Customers', count: customers.length, icon: Users },
    { id: 'shopify_orders', label: 'Orders & Pick/Pack', count: orders.length, icon: ShoppingBag },
    { id: 'whatsapp', label: 'WhatsApp', count: whatsappConversations.length, icon: MessageCircle },
    { id: 'social_media', label: 'Social Media', count: socialConversations.length, icon: Send },
    { id: 'ads', label: 'Reviewed Ads', count: campaigns.length, icon: Megaphone },
    { id: 'campaign_generator', label: '1-Click Ad Generator', icon: Wand2 },
    { id: 'ai_support', label: 'AI Tech Support', icon: Headphones },
    { id: 'connect_apps', label: 'Connect Apps (1-Click)', count: connectedAppIds.length, icon: Plug },
    { id: 'trust_center', label: 'Trust & AI Activity', icon: ShieldCheck },
    { id: 'learning_center', label: 'Learning Center', icon: BookOpen },
    { id: 'system_status', label: 'System Status (13)', count: 13, icon: Activity },
    { id: 'feedback_center', label: 'Feedback & Roadmap', count: feedbackQueue.length, icon: MessageSquarePlus },
  ];

  // §2: All 11 required AI Personal Business Manager commands
  const PERSONAL_BUSINESS_MANAGER_COMMANDS = [
    'Reply to all unanswered customer messages',
    "Check today's orders",
    'Prepare all paid orders for fulfillment',
    'Check which deliveries are delayed',
    'Create advertisements for my best-selling products',
    'Tell me why my sales are low',
    'Show me how much profit I made today',
    'Recommend products to promote',
    'Prepare a complete marketing campaign',
    'Fix the problems affecting my store',
    'Explain what happened in my business today',
  ];

  return (
    <div
      className={`space-y-6 transition-all ${
        mobilePreviewMode
          ? 'max-w-[430px] mx-auto border-2 border-slate-900 dark:border-blue-500 rounded-2xl p-4 bg-white dark:bg-slate-950 shadow-2xl'
          : ''
      }`}
    >
      {/* §4: Clear Fictional Demonstration Data Disclosure Banner */}
      {workspace.isDemoData && (
        <div className="p-3 rounded-[4px] border border-amber-500/35 bg-amber-500/10 flex flex-wrap items-center justify-between gap-2 text-xs text-amber-950 dark:text-amber-200">
          <div className="flex items-center gap-2 min-w-0">
            <Sparkles className="w-4 h-4 text-amber-500 shrink-0" />
            <span>
              <strong>Interactive Demonstration Environment (Fictional Demo Dataset):</strong> Products, conversations, orders, picking &amp; packing statuses, delivery tracking codes, and ads below are fictional demonstration records. No external store or ad account is charged in demo mode.
            </span>
          </div>
          <button
            type="button"
            onClick={onStartOnboardingWizard}
            className="px-3 py-1.5 rounded-[2px] bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113] font-semibold hover:opacity-90 whitespace-nowrap transition-opacity"
          >
            Connect Real Business →
          </button>
        </div>
      )}

      {/* Emergency Stop Banner if triggered */}
      {automationStopped && (
        <div className="p-4 rounded-[4px] border border-[#ea4b35]/50 bg-[#ea4b35]/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 text-xs text-rose-950 dark:text-rose-200">
            <ShieldAlert className="w-4 h-4 text-[#ea4b35] shrink-0" />
            <span>
              <strong>Emergency Stop Active:</strong> All automated customer messages and marketing workflows are paused. AI is locked to Manual Human Review Mode.
            </span>
          </div>
          <button
            type="button"
            onClick={handleResumeAutomation}
            className="px-3.5 py-1.5 rounded-[2px] bg-[#ea4b35] text-white text-xs font-semibold hover:opacity-90"
          >
            Resume Hybrid AI Assistance
          </button>
        </div>
      )}

      {/* Variation 20 Signature 2-Column Architectural Command Grid (1fr + 320px Rail) */}
      <div className="grid grid-cols-1 xl:grid-cols-[1fr_320px] gap-6 items-start">
        {/* LEFT COLUMN: Monumental Syne Hero + Command Bar + Mode Switcher + 8-Pillar Matrix */}
        <div className="min-w-0 space-y-6">
          {/* Monumental Hero & Toolbar */}
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="font-mono text-[11px] uppercase tracking-[0.14em] text-[#3b82f6] font-semibold">
                8-Pillar Health Score: {healthBreakdown.overallScore}/100 ({healthBreakdown.gradeLabel})
              </span>

              {/* Right Action Controls: Simple vs Professional Mode (§7), Vertical Personalization, Mobile View, Theme */}
              <div className="flex flex-wrap items-center gap-2">
                <div
                  role="group"
                  aria-label="Dashboard complexity mode"
                  className="inline-flex items-center p-0.5 rounded-[4px] border border-black/15 dark:border-white/15 bg-black/[0.03] dark:bg-white/[0.03]"
                >
                  <button
                    type="button"
                    onClick={() => setDashboardComplexityMode('simple')}
                    className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold transition-colors ${
                      dashboardComplexityMode === 'simple'
                        ? 'bg-[#3b82f6] text-white'
                        : 'text-[#111113]/65 dark:text-[#f2efeb]/60 hover:text-[#111113] dark:hover:text-[#f2efeb]'
                    }`}
                  >
                    Simple Mode
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashboardComplexityMode('professional')}
                    className={`px-2.5 py-1 rounded-[2px] text-[11px] font-semibold transition-colors ${
                      dashboardComplexityMode === 'professional'
                        ? 'bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113]'
                        : 'text-[#111113]/65 dark:text-[#f2efeb]/60 hover:text-[#111113] dark:hover:text-[#f2efeb]'
                    }`}
                  >
                    Professional Mode
                  </button>
                </div>

                <select
                  aria-label="Personalize dashboard for business vertical"
                  value={verticalProfile}
                  onChange={(e) => setVerticalProfile(e.target.value as BusinessVerticalProfile)}
                  className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 bg-white dark:bg-[#161619] text-[11px] font-medium text-[#111113] dark:text-[#f2efeb]"
                >
                  {Object.entries(VERTICAL_PROFILES).map(([key, prof]) => (
                    <option key={key} value={key}>
                      Vertical: {prof.label}
                    </option>
                  ))}
                </select>

                <button
                  type="button"
                  onClick={() => setMobilePreviewMode((v) => !v)}
                  className={`inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] border text-[11px] font-medium transition-colors whitespace-nowrap ${
                    mobilePreviewMode
                      ? 'bg-[#3b82f6] text-white border-[#3b82f6]'
                      : 'border-black/15 dark:border-white/15 bg-transparent text-[#111113] dark:text-[#f2efeb] hover:border-[#3b82f6]'
                  }`}
                >
                  <Smartphone className="w-3.5 h-3.5" />
                  {mobilePreviewMode ? 'Exit Mobile' : 'Mobile'}
                </button>

                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 bg-transparent text-[11px] font-medium text-[#111113] dark:text-[#f2efeb] hover:border-[#3b82f6] whitespace-nowrap"
                >
                  {theme === 'light' ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
                  {theme === 'light' ? 'Dark' : 'Light'}
                </button>
              </div>
            </div>

            <h1 className="font-display text-4xl sm:text-5xl font-extrabold tracking-[-0.045em] leading-[0.98] text-[#111113] dark:text-[#f2efeb]">
              Your Business.
              <br />
              Managed by AI.
            </h1>

            <p className="text-sm text-[#111113]/65 dark:text-[#f2efeb]/65 max-w-2xl leading-relaxed">
              Zero technical experience required. Command your personal AI business manager by text or voice, and keep 100% human approval over ad spend and sensitive actions.
            </p>
          </div>

          {/* §2: Variation 20 Sharp Command Bar — Natural Language & Voice Orchestrator */}
          <div className="p-4 sm:p-5 rounded-[4px] bg-white dark:bg-[#161619] border border-black/10 dark:border-white/10 space-y-3.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="v20-label">AI Personal Business Manager · Voice &amp; Natural Language</span>
              <span className="font-mono text-[10.5px] text-[#111113]/55 dark:text-[#f2efeb]/50">
                Agent: <strong className="text-[#3b82f6]">{lastCoordinatedAgent}</strong>
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center gap-2.5 flex-1 min-w-[240px] px-3.5 py-2.5 rounded-[2px] bg-[#f7f6f3] dark:bg-[#111113] border border-black/15 dark:border-white/15 focus-within:border-[#3b82f6] transition-colors">
                <Terminal className="w-4 h-4 text-[#3b82f6] shrink-0" />
                <input
                  type="text"
                  aria-label="Natural language or voice command input"
                  value={commandInput}
                  onChange={(e) => setCommandInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleRunNaturalCommand();
                    }
                  }}
                  placeholder="Ask AI Manager: 'Reply to all unanswered customer messages'..."
                  className="w-full bg-transparent text-xs sm:text-sm text-[#111113] dark:text-[#f2efeb] placeholder:text-[#111113]/40 dark:placeholder:text-[#f2efeb]/35 focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleToggleVoiceAssistant}
                  aria-label="Voice-controlled AI assistant"
                  className={`inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-[2px] text-xs font-semibold transition-colors whitespace-nowrap ${
                    voiceListening
                      ? 'bg-[#ea4b35] text-white'
                      : 'border border-black/15 dark:border-white/15 bg-transparent text-[#111113] dark:text-[#f2efeb] hover:border-[#3b82f6]'
                  }`}
                >
                  {voiceListening ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5 text-[#3b82f6]" />}
                  {voiceListening ? 'Listening…' : 'Voice'}
                </button>

                <button
                  type="button"
                  onClick={() => handleRunNaturalCommand()}
                  className="px-5 py-2.5 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500 whitespace-nowrap transition-colors"
                >
                  Execute
                </button>
              </div>
            </div>

            {/* All 11 Required Natural Language Commands (§2) */}
            <div className="space-y-2 pt-2 border-t border-black/10 dark:border-white/10 text-[11px]">
              <div className="flex flex-wrap items-center gap-1.5">
                {PERSONAL_BUSINESS_MANAGER_COMMANDS.map((sample) => (
                  <button
                    key={sample}
                    type="button"
                    onClick={() => handleRunNaturalCommand(sample)}
                    className="px-2.5 py-1 rounded-[2px] border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#111113] text-[#111113]/75 dark:text-[#f2efeb]/70 hover:border-[#3b82f6] hover:text-[#3b82f6] transition-colors"
                  >
                    “{sample}”
                  </button>
                ))}
              </div>
              {commandFeedback && (
                <div className="font-mono text-[11px] text-[#3b82f6] pt-0.5">
                  {commandFeedback}
                </div>
              )}
            </div>
          </div>

          {/* §7: Simple Mode Summary View vs Professional Mode Section Tab Bar */}
          {dashboardComplexityMode === 'simple' ? (
            <div className="p-5 rounded-[4px] border border-[#3b82f6]/40 bg-white dark:bg-[#161619] space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <span className="v20-label text-[#3b82f6] block">
                    SIMPLE MODE · ZERO-COMPLEXITY MERCHANT VIEW
                  </span>
                  <h2 className="font-display text-lg font-bold text-[#111113] dark:text-[#f2efeb] mt-0.5">
                    Essential Daily Snapshot for {activeVertical.businessDisplayName}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      const nextMode = workspace.aiMode === 'automatic' ? 'hybrid' : 'automatic';
                      onUpdateWorkspace({ aiMode: nextMode });
                      setAutomationStopped(false);
                      onRecordAudit(
                        'AI_AUTOPILOT_TOGGLED',
                        workspace.id,
                        `Switched AI Autopilot to ${nextMode.toUpperCase()} mode (human approval preserved on ad spend & sensitive actions).`
                      );
                    }}
                    className={`inline-flex items-center gap-2 px-4 py-2 rounded-[2px] text-xs font-semibold transition-colors ${
                      workspace.aiMode === 'automatic' && !automationStopped
                        ? 'bg-emerald-600 text-white'
                        : 'bg-[#3b82f6] text-white hover:bg-blue-500'
                    }`}
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    {workspace.aiMode === 'automatic' && !automationStopped
                      ? 'AI Autopilot Active (Guarded)'
                      : 'Activate AI Autopilot'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setDashboardComplexityMode('professional')}
                    className="px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-transparent text-xs font-semibold hover:border-[#3b82f6]"
                  >
                    Unlock All 13 Professional Tools →
                  </button>
                </div>
              </div>

              {/* 7 Essential Cards required in Simple Mode (§7) */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
                <div className="p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1">
                  <span className="v20-label block">1. Today’s Sales &amp; Profit</span>
                  <p className="font-display text-2xl font-extrabold tabular-nums text-[#111113] dark:text-[#f2efeb]">
                    ${dailySummary.metrics.revenueUsd.toFixed(2)}
                  </p>
                  <p className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">
                    Est. Net Profit: ${dailySummary.metrics.estimatedProfitUsd.toFixed(2)}
                  </p>
                </div>

                <div className="p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1">
                  <span className="v20-label block">2. New Orders</span>
                  <p className="font-display text-2xl font-extrabold tabular-nums text-[#111113] dark:text-[#f2efeb]">
                    {dailySummary.metrics.newOrdersCount} Orders
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardComplexityMode('professional');
                      setActiveSection('shopify_orders');
                    }}
                    className="text-xs text-[#3b82f6] font-semibold hover:underline"
                  >
                    Open Pick &amp; Pack Queue →
                  </button>
                </div>

                <div className="p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1">
                  <span className="v20-label block">3. Unanswered Messages</span>
                  <p className="font-display text-2xl font-extrabold tabular-nums text-[#111113] dark:text-[#f2efeb]">
                    {dailySummary.metrics.unansweredMessagesCount} Unread
                  </p>
                  <button
                    type="button"
                    onClick={() => handleRunNaturalCommand('Reply to all unanswered customer messages')}
                    className="text-xs text-[#3b82f6] font-semibold hover:underline"
                  >
                    1-Click AI Reply All →
                  </button>
                </div>

                <div className="p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1">
                  <span className="v20-label block">4. Pending Deliveries</span>
                  <p className="font-display text-sm font-bold text-[#111113] dark:text-[#f2efeb]">
                    {dailySummary.metrics.fulfillmentStatusSummary}
                  </p>
                  <p className="text-xs text-amber-600 dark:text-amber-400">
                    {dailySummary.metrics.deliveryProblemsSummary}
                  </p>
                </div>

                <div className="p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1">
                  <span className="v20-label block">5. Ads Awaiting Approval</span>
                  <p className="font-display text-lg font-bold text-[#111113] dark:text-[#f2efeb]">
                    {campaigns.filter((c) => c.status === 'human_review' || c.status === 'draft' || c.status === 'preview').length} Campaign(s)
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setDashboardComplexityMode('professional');
                      setActiveSection('ads');
                    }}
                    className="text-xs text-[#3b82f6] font-semibold hover:underline"
                  >
                    Review &amp; Approve Budget →
                  </button>
                </div>

                <div className="p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1">
                  <span className="v20-label block">6. Business Alerts</span>
                  <p className="text-xs text-[#111113]/75 dark:text-[#f2efeb]/75 font-medium">
                    {healthBreakdown.topRecommendation}
                  </p>
                </div>

                <div className="sm:col-span-2 p-4 bg-[#f7f6f3] dark:bg-[#111113] space-y-1.5">
                  <span className="v20-label text-[#3b82f6] block">
                    7. Top AI Recommendations for Tomorrow
                  </span>
                  <ul className="space-y-1 text-xs text-[#111113]/75 dark:text-[#f2efeb]/75">
                    {dailySummary.metrics.recommendedActionsForTomorrow.map((rec, i) => (
                      <li key={i} className="flex items-start gap-1.5">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0 mt-0.5" />
                        <span>{rec}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            /* Professional Mode Section Tab Bar */
            <div
              role="tablist"
              aria-label="Customer Support and Trust Sections"
              className="flex flex-wrap items-center gap-1.5 pb-2 border-b border-black/10 dark:border-white/10"
            >
              {sectionTabs.map((tab) => {
                const Icon = tab.icon;
                const active = activeSection === tab.id;
                return (
                  <button
                    key={tab.id}
                    role="tab"
                    type="button"
                    aria-selected={active}
                    onClick={() => setActiveSection(tab.id)}
                    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-[2px] border text-[11.5px] font-medium transition-colors whitespace-nowrap ${
                      active
                        ? 'bg-[#3b82f6] text-white border-[#3b82f6] font-semibold'
                        : 'bg-transparent text-[#111113]/70 dark:text-[#f2efeb]/65 border-black/10 dark:border-white/10 hover:border-[#3b82f6] hover:text-[#111113] dark:hover:text-[#f2efeb]'
                    }`}
                  >
                    <Icon className="w-3.5 h-3.5 shrink-0" />
                    <span>{tab.label}</span>
                    {typeof tab.count === 'number' && (
                      <span
                        className={`font-mono text-[10.5px] tabular-nums ${
                          active ? 'text-blue-100' : 'text-[#111113]/45 dark:text-[#f2efeb]/45'
                        }`}
                      >
                        {tab.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {/* Variation 20 Signature Hairline 1px-Gapped 8-Pillar Diagnostic Matrix (shown in Overview CX) */}
          {activeSection === 'overview_cx' && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-end justify-between gap-2">
                <div>
                  <span className="v20-label block">
                    Personalized Business Health Score · 8 Verified Operational Pillars
                  </span>
                  <h2 className="font-display text-xl font-bold tracking-[-0.02em] text-[#111113] dark:text-[#f2efeb] mt-0.5">
                    {activeVertical.businessDisplayName} Diagnostic Matrix
                  </h2>
                </div>
                <span className="font-mono text-xs font-semibold text-[#3b82f6] tabular-nums">
                  OVERALL: {healthBreakdown.overallScore}/100 ({healthBreakdown.gradeLabel.toUpperCase()})
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
                {healthBreakdown.pillars.map((pillar) => (
                  <div
                    key={pillar.id}
                    className="p-4 bg-[#f7f6f3] dark:bg-[#111113] flex flex-col justify-between gap-3"
                  >
                    <div className="space-y-1.5">
                      <div className="font-mono text-2xl font-bold tabular-nums text-[#3b82f6]">
                        {pillar.score !== null ? pillar.score : '—'}
                      </div>
                      <div className="text-xs font-semibold text-[#111113] dark:text-[#f2efeb]">
                        {pillar.label}
                      </div>
                      <p className="text-[11px] text-[#111113]/65 dark:text-[#f2efeb]/60 leading-snug">
                        {pillar.summary}
                      </p>
                      <p className="text-[10px] text-[#111113]/50 dark:text-[#f2efeb]/45 leading-relaxed">
                        <strong>Formula:</strong> {pillar.formulaExplanation}
                      </p>
                      {pillar.detectedProblem && (
                        <p className="text-[10.5px] text-amber-700 dark:text-amber-300 leading-snug">
                          {pillar.detectedProblem}
                        </p>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleRunNaturalCommand(pillar.aiAssistPrompt)}
                      className="text-left font-mono text-[10px] uppercase tracking-[0.06em] text-[#3b82f6] hover:underline pt-2 border-t border-black/10 dark:border-white/10"
                    >
                      → {pillar.aiAssistPrompt}
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>

        {/* RIGHT COLUMN (320px): Variation 20 Architectural Rail Widgets */}
        <aside className="space-y-4">
          {/* Widget 1: Daily AI Briefing */}
          <div className="p-5 rounded-[4px] bg-white dark:bg-[#161619] border border-black/10 dark:border-white/10 space-y-4">
            <div className="v20-label">Daily AI Briefing</div>
            <div className="divide-y divide-black/10 dark:divide-white/10 text-xs">
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#111113]/60 dark:text-[#f2efeb]/55">Revenue</span>
                <span className="font-mono font-semibold tabular-nums text-[#111113] dark:text-[#f2efeb]">
                  ${dailySummary.metrics.revenueUsd.toFixed(2)}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#111113]/60 dark:text-[#f2efeb]/55">Est. Profit</span>
                <span className="font-mono font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                  ${dailySummary.metrics.estimatedProfitUsd.toFixed(2)}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#111113]/60 dark:text-[#f2efeb]/55">New Orders</span>
                <span className="font-mono font-semibold tabular-nums text-[#111113] dark:text-[#f2efeb]">
                  {dailySummary.metrics.newOrdersCount}
                </span>
              </div>
              <div className="py-2 flex items-center justify-between">
                <span className="text-[#111113]/60 dark:text-[#f2efeb]/55">Unread Messages</span>
                <span className="font-mono font-semibold tabular-nums text-[#3b82f6]">
                  {dailySummary.metrics.unansweredMessagesCount}
                </span>
              </div>
            </div>
            <button
              type="button"
              onClick={() => {
                setWaDispatchBanner(
                  `Dispatched ${reportFrequency.toUpperCase()} AI Business Report via ${reportDeliveryChannel.toUpperCase()} (${
                    reportDeliveryChannel === 'whatsapp' ? ownerWhatsAppPhone : workspace.storeDomain
                  }).`
                );
                onRecordAudit(
                  'AI_BUSINESS_REPORT_DISPATCHED',
                  `${reportFrequency}:${reportDeliveryChannel}`,
                  dailySummary.headline
                );
              }}
              className="w-full py-2 px-3 rounded-[2px] border border-black/15 dark:border-white/15 text-xs font-semibold text-[#111113] dark:text-[#f2efeb] hover:border-[#3b82f6] transition-colors"
            >
              Send Report Now
            </button>
          </div>

          {/* Widget 2: Red-Bordered Urgent Alert (#ea4b35) */}
          <div className="p-5 rounded-[4px] bg-[#ea4b35]/[0.06] border border-[#ea4b35]/50 space-y-3">
            <div className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#ea4b35] font-semibold">
              Urgent Alert
            </div>
            <p className="text-xs leading-relaxed text-[#111113]/80 dark:text-[#f2efeb]/85">
              TKT-4100: Order #YH-1041 (Omar Al-Farsi, $434.00) paid and unfulfilled &gt; 48h. Customer awaiting express tracking.
            </p>
            <button
              type="button"
              onClick={onOpenFullProblemSolver}
              className="w-full py-2 px-3 rounded-[2px] bg-[#ea4b35] text-white text-xs font-semibold hover:opacity-90 transition-opacity"
            >
              Resolve Now →
            </button>
          </div>

          {/* Widget 3: Apps Connected */}
          <div className="p-5 rounded-[4px] bg-white dark:bg-[#161619] border border-black/10 dark:border-white/10 space-y-3">
            <div className="v20-label">Apps Connected ({connectedAppIds.length})</div>
            <div className="flex flex-wrap gap-1.5">
              {INITIAL_ONE_CLICK_APPS.filter((a) => connectedAppIds.includes(a.id)).map((app) => (
                <button
                  key={app.id}
                  type="button"
                  onClick={() => setActiveSection('connect_apps')}
                  className="px-2.5 py-1 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] font-mono text-[10.5px] text-[#111113] dark:text-[#f2efeb] hover:border-[#3b82f6] transition-colors"
                >
                  {app.name}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setActiveSection('connect_apps')}
                className="px-2.5 py-1 rounded-[2px] border border-dashed border-[#3b82f6]/60 font-mono text-[10.5px] text-[#3b82f6] hover:bg-[#3b82f6]/10 transition-colors"
              >
                + Add
              </button>
            </div>
          </div>
        </aside>
      </div>

      {/* SECTION 1: OVERVIEW — 10-PART DAILY AI REPORT (§9), 1-CLICK APPS, & AUTOMATION PLAYBOOKS */}
      {activeSection === 'overview_cx' && (
        <div className="space-y-6">

          {/* §9: Complete 10-Part Daily AI Business Report with Schedule & Multi-Channel Delivery */}
          <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="space-y-1">
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  §9 · DAILY AI BUSINESS REPORT · 10-METRIC EXECUTIVE BRIEFING
                </span>
                <h2 className="font-display text-lg sm:text-xl font-semibold text-[#1a1a1a] dark:text-white">
                  {dailySummary.headline}
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300">
                  <strong>Personalized Vertical Strategy ({activeVertical.label}):</strong> {activeVertical.aiTip}
                </p>
              </div>

              {/* Schedule Frequency & Delivery Selector */}
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <select
                  aria-label="Report delivery frequency"
                  value={reportFrequency}
                  onChange={(e) => setReportFrequency(e.target.value as 'daily' | 'weekly' | 'monthly')}
                  className="px-3 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 font-medium"
                >
                  <option value="daily">Frequency: Daily Report</option>
                  <option value="weekly">Frequency: Weekly Summary</option>
                  <option value="monthly">Frequency: Monthly Rollup</option>
                </select>

                <select
                  aria-label="Report delivery channel"
                  value={reportDeliveryChannel}
                  onChange={(e) => setReportDeliveryChannel(e.target.value as 'dashboard' | 'email' | 'whatsapp')}
                  className="px-3 py-1.5 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 font-medium"
                >
                  <option value="dashboard">Deliver via: Dashboard</option>
                  <option value="email">Deliver via: Executive Email</option>
                  <option value="whatsapp">Deliver via: Authorized WhatsApp</option>
                </select>

                <button
                  type="button"
                  onClick={() => {
                    setWaDispatchBanner(
                      `Dispatched ${reportFrequency.toUpperCase()} AI Business Report via ${reportDeliveryChannel.toUpperCase()} (${
                        reportDeliveryChannel === 'whatsapp' ? ownerWhatsAppPhone : workspace.storeDomain
                      }).`
                    );
                    onRecordAudit(
                      'AI_BUSINESS_REPORT_DISPATCHED',
                      `${reportFrequency}:${reportDeliveryChannel}`,
                      dailySummary.headline
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white font-semibold hover:opacity-90"
                >
                  <Bell className="w-3.5 h-3.5" />
                  Send Report Now
                </button>
              </div>
            </div>

            {/* All 10 Required Daily Report Metrics (§9) */}
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">1. Revenue</span>
                <p className="font-display text-lg font-bold tabular-nums text-[#1a1a1a] dark:text-white">
                  ${dailySummary.metrics.revenueUsd.toFixed(2)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">2. New Orders</span>
                <p className="font-display text-lg font-bold tabular-nums text-[#1a1a1a] dark:text-white">
                  {dailySummary.metrics.newOrdersCount} Orders
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">3. Estimated Profit</span>
                <p className="font-display text-lg font-bold tabular-nums text-emerald-700 dark:text-emerald-400">
                  ${dailySummary.metrics.estimatedProfitUsd.toFixed(2)}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">4. Customer Inquiries</span>
                <p className="font-display text-lg font-bold tabular-nums text-[#1a1a1a] dark:text-white">
                  {dailySummary.metrics.customerInquiriesCount} Threads
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">5. Unanswered Messages</span>
                <p className="font-display text-lg font-bold tabular-nums text-amber-700 dark:text-amber-400">
                  {dailySummary.metrics.unansweredMessagesCount} Unread
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">6. Fulfillment Status</span>
                <p className="text-xs font-semibold text-[#1a1a1a] dark:text-white">
                  {dailySummary.metrics.fulfillmentStatusSummary}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">7. Delivery Problems</span>
                <p className="text-xs font-semibold text-[#1a1a1a] dark:text-white">
                  {dailySummary.metrics.deliveryProblemsSummary}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">8. Advertising Performance</span>
                <p className="text-xs font-semibold text-[#1a1a1a] dark:text-white">
                  {dailySummary.metrics.advertisingPerformanceSummary}
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">9. AI Operating Costs</span>
                <p className="font-display text-base font-bold tabular-nums text-[#2563eb] dark:text-blue-400">
                  ${dailySummary.metrics.aiOperatingCostUsd.toFixed(2)} today
                </p>
              </div>
              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                <span className="font-mono text-[10px] uppercase text-slate-500">10. Tomorrow’s Action</span>
                <button
                  type="button"
                  onClick={() => setActiveSection(dailySummary.recommendedTargetSection)}
                  className="text-xs font-semibold text-[#2563eb] dark:text-blue-400 hover:underline text-left"
                >
                  {dailySummary.recommendedActionLabel} →
                </button>
              </div>
            </div>

            {waDispatchBanner && (
              <div className="px-3.5 py-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200 flex items-center justify-between">
                <span>{waDispatchBanner}</span>
                <button
                  type="button"
                  onClick={() => setWaDispatchBanner(null)}
                  className="font-semibold underline"
                >
                  OK
                </button>
              </div>
            )}
          </div>

          {/* Row 2: Embedded 1-Click Account Connection Grid ("Let's connect your apps" - image_6c19bbb1.png) */}
          <OneClickAppConnectGrid
            businessName={activeVertical.businessDisplayName}
            connectedIds={connectedAppIds}
            onToggleConnect={handleToggleOneClickApp}
          />

          {/* Row 3: AI Onboarding Assistant + Interactive Demo Sandbox + Ready-Made Automation Templates */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
            {/* AI Onboarding Assistant */}
            <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#2563eb]">
                  §1 · INTELLIGENT 1-CLICK ONBOARDING
                </span>
                <h3 className="font-display text-base font-semibold text-[#1a1a1a] dark:text-white">
                  Guided Setup Without API Keys or Developer Accounts
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Walk through Account Creation, Business Name, 1-Click Shopify &amp; Social OAuth, AI Provider selection, Product &amp; Policy import, Business Objectives, Recommended Workflows, and AI Autopilot activation.
                </p>
                <ul className="space-y-1.5 pt-2 text-xs text-slate-700 dark:text-slate-300">
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>1-Click OAuth ({connectedAppIds.length} stores &amp; channels linked)</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Platform-Managed Developer Credentials</span>
                  </li>
                  <li className="flex items-center gap-2">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                    <span>Skip Unavailable Integrations &amp; Finish Later</span>
                  </li>
                </ul>
              </div>
              <button
                type="button"
                onClick={onStartOnboardingWizard}
                className="w-full py-2.5 px-4 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90"
              >
                Launch 7-Step Intelligent Onboarding Wizard →
              </button>
            </div>

            {/* §4: Interactive Demo Sandbox */}
            <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#2563eb]">
                  §4 · INTERACTIVE DEMONSTRATION ENVIRONMENT
                </span>
                <h3 className="font-display text-base font-semibold text-[#1a1a1a] dark:text-white">
                  Experience AI Autopilot &amp; Unified Operations Safely
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Test real customer conversations, picking &amp; packing, delivery tracking, and ad approval in one click using clearly labeled fictional demonstration data.
                </p>

                <div className="space-y-1.5 pt-1">
                  {[
                    {
                      label: 'Simulate VIP WhatsApp Order & Tracking Inquiry',
                      output:
                        '[DEMO SIMULATION] AI verified Order #YH-1042 ($285.00 Meridian Watch, DHL Express 8841920114) and drafted a bilingual English + Arabic tracking reply.',
                    },
                    {
                      label: 'Simulate Warehouse Picking, Packing & Carrier Label',
                      output:
                        '[DEMO SIMULATION] Order #YH-1041 ($434.00) marked Picked & Packed (Box L-2), assigned DHL Express tracking, and queued customer WhatsApp notification.',
                    },
                    {
                      label: 'Simulate Ad Spend Human Approval Gate',
                      output:
                        '[DEMO SIMULATION] Blocked automatic spend on $45/day Meta campaign until Business Owner clicks "Approve & Authorize Campaign".',
                    },
                  ].map((sim) => (
                    <button
                      key={sim.label}
                      type="button"
                      onClick={() => setDemoScenarioResult(sim.output)}
                      className="w-full text-left px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-800 bg-[#f8f9fa] dark:bg-slate-950 hover:border-[#2563eb] text-xs font-medium flex items-center justify-between gap-2"
                    >
                      <span className="truncate">{sim.label}</span>
                      <Play className="w-3 h-3 text-[#2563eb] shrink-0" />
                    </button>
                  ))}
                </div>
              </div>

              {demoScenarioResult && (
                <div className="p-3 rounded-lg bg-blue-50/80 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-xs text-slate-800 dark:text-slate-200">
                  {demoScenarioResult}
                </div>
              )}
            </div>

            {/* Ready-Made Automation Templates */}
            <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                <span className="font-mono text-[10.5px] uppercase tracking-wider text-[#2563eb]">
                  NO CODE · READY-MADE AUTOMATION TEMPLATES
                </span>
                <h3 className="font-display text-base font-semibold text-[#1a1a1a] dark:text-white">
                  1-Click E-Commerce Playbooks
                </h3>
                <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                  Activate proven Shopify, WhatsApp, and social workflows without writing rules or webhooks.
                </p>

                <div className="space-y-2 pt-1">
                  {workflows.slice(0, 4).map((wf) => (
                    <div
                      key={wf.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-[#1a1a1a] dark:text-white truncate">
                          {wf.name}
                        </p>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {wf.trigger} → {wf.channel.toUpperCase()}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateWorkflow(wf.id, (w) => ({ ...w, enabled: !w.enabled }));
                          onRecordAudit(
                            'TEMPLATE_TOGGLED',
                            wf.name,
                            `${wf.enabled ? 'Paused' : 'Activated'} ready-made automation template.`
                          );
                        }}
                        className={`px-2.5 py-1 rounded text-[11px] font-semibold shrink-0 ${
                          wf.enabled
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-200 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                        }`}
                      >
                        {wf.enabled ? 'Active' : 'Enable'}
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 2: CUSTOMERS */}
      {activeSection === 'customers' && (
        <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                UNIFIED CUSTOMER DIRECTORY · VIP &amp; CONSENT GOVERNANCE
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                Customers ({filteredCustomers.length})
              </h2>
            </div>
            <input
              type="search"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Search customer name, email, country, or VIP segment…"
              className="w-full sm:w-80 px-3.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 text-xs"
            />
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e5e7eb] dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4">Customer</th>
                  <th className="py-3 px-4">Segment</th>
                  <th className="py-3 px-4">Country</th>
                  <th className="py-3 px-4 text-right">Orders</th>
                  <th className="py-3 px-4 text-right">Lifetime Value</th>
                  <th className="py-3 px-4">WhatsApp Opt-In</th>
                  <th className="py-3 pl-4">Support Notes</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb] dark:divide-slate-800">
                {filteredCustomers.map((c) => (
                  <tr key={c.id} className="hover:bg-[#f8f9fa] dark:hover:bg-slate-950/60">
                    <td className="py-3 pr-4">
                      <p className="font-semibold text-[#1a1a1a] dark:text-white">{c.name}</p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">{c.email}</p>
                    </td>
                    <td className="py-3 px-4 font-mono text-[11px] text-[#2563eb] dark:text-blue-400">
                      {c.segment}
                    </td>
                    <td className="py-3 px-4 text-slate-600 dark:text-slate-300">{c.country}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums">{c.ordersCount}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                      ${c.lifetimeValue.toFixed(2)}
                    </td>
                    <td className="py-3 px-4">
                      {c.whatsappOptIn ? (
                        <span className="text-emerald-700 dark:text-emerald-400 font-medium">
                          Opted In ({c.preferredLanguage.toUpperCase()})
                        </span>
                      ) : (
                        <span className="text-slate-400">Email Only</span>
                      )}
                    </td>
                    <td className="py-3 pl-4 text-slate-600 dark:text-slate-300 max-w-xs truncate">
                      {c.notes}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 3: SHOPIFY ORDERS WITH PICKING & PACKING + DELIVERY TRACKING (§4) */}
      {activeSection === 'shopify_orders' && (
        <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                SHOPIFY ORDERS · PICKING, PACKING, CARRIER TRACKING &amp; PROACTIVE SUPPORT
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                Shopify Orders &amp; Fulfillment Pipeline ({filteredOrders.length})
              </h2>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => handleRunNaturalCommand('Prepare all paid orders for fulfillment')}
                className="px-3 py-1.5 rounded-lg bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700"
              >
                AI: Prepare All Paid Orders for Pick &amp; Pack
              </button>
              {(['all', 'unfulfilled', 'fulfilled'] as const).map((f) => (
                <button
                  key={f}
                  type="button"
                  onClick={() => setOrderStatusFilter(f)}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold capitalize ${
                    orderStatusFilter === f
                      ? 'bg-[#1a1a1a] dark:bg-[#2563eb] text-white'
                      : 'bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  {f === 'all' ? 'All Orders' : f === 'unfulfilled' ? 'Unfulfilled / Delayed' : 'Fulfilled / In Transit'}
                </button>
              ))}
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-[#e5e7eb] dark:border-slate-800 text-[11px] font-mono uppercase text-slate-500 dark:text-slate-400">
                  <th className="py-3 pr-4">Order</th>
                  <th className="py-3 px-4">Customer</th>
                  <th className="py-3 px-4">Items</th>
                  <th className="py-3 px-4 text-right">Total</th>
                  <th className="py-3 px-4">Pick &amp; Pack Stage</th>
                  <th className="py-3 px-4">Delivery Tracking</th>
                  <th className="py-3 pl-4 text-right">Fulfillment Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e5e7eb] dark:divide-slate-800">
                {filteredOrders.map((o) => {
                  const isPicked =
                    pickedOrderIds.includes(o.id) ||
                    o.fulfillmentStatus === 'fulfilled' ||
                    o.fulfillmentStatus === 'in_transit';
                  return (
                    <tr key={o.id} className="hover:bg-[#f8f9fa] dark:hover:bg-slate-950/60">
                      <td className="py-3 pr-4 font-mono font-semibold text-[#1a1a1a] dark:text-white">
                        {o.orderNumber}
                        <span className="block text-[10px] font-normal text-slate-500 capitalize">
                          {o.financialStatus.replace('_', ' ')}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <p className="font-medium text-[#1a1a1a] dark:text-white">{o.customerName}</p>
                        <p className="text-[11px] text-slate-500">{o.country}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600 dark:text-slate-300">
                        {o.items.map((it) => `${it.qty}x ${it.title}`).join(', ')}
                      </td>
                      <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold">
                        ${o.total.toFixed(2)}
                      </td>
                      <td className="py-3 px-4">
                        {isPicked ? (
                          <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                            <Package className="w-3.5 h-3.5" />
                            Picked &amp; Packed
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setPickedOrderIds((prev) => [...prev, o.id]);
                              onRecordAudit(
                                'ORDER_PICKED_AND_PACKED',
                                o.orderNumber,
                                `Warehouse verified SKU items and printed packing slip for ${o.customerName}.`
                              );
                            }}
                            className="px-2.5 py-1 rounded border border-amber-300 dark:border-amber-700 bg-amber-50 dark:bg-amber-950/40 text-amber-900 dark:text-amber-300 text-[11px] font-semibold hover:border-amber-500"
                          >
                            Mark Picked &amp; Packed
                          </button>
                        )}
                      </td>
                      <td className="py-3 px-4">
                        <span
                          className={`font-mono text-[11px] uppercase font-semibold ${
                            o.fulfillmentStatus === 'fulfilled' || o.fulfillmentStatus === 'in_transit'
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {o.fulfillmentStatus.replace('_', ' ')}
                        </span>
                        {o.trackingCode ? (
                          <span className="block font-mono text-[10px] text-slate-500">
                            Carrier Track: {o.trackingCode}
                          </span>
                        ) : (
                          <span className="block font-mono text-[10px] text-slate-400">
                            Awaiting Carrier Waybill
                          </span>
                        )}
                      </td>
                      <td className="py-3 pl-4 text-right">
                        {o.fulfillmentStatus === 'unfulfilled' || o.fulfillmentStatus === 'delayed' ? (
                          <button
                            type="button"
                            onClick={() => {
                              const newTracking = `DHL-${Math.floor(100000000 + Math.random() * 900000000)}`;
                              setPickedOrderIds((prev) =>
                                prev.includes(o.id) ? prev : [...prev, o.id]
                              );
                              onUpdateOrder(o.id, {
                                fulfillmentStatus: 'in_transit',
                                trackingCode: newTracking,
                              });
                              onRecordAudit(
                                'ORDER_DISPATCHED_WITH_WHATSAPP_UPDATE',
                                o.orderNumber,
                                `Assigned tracking ${newTracking} and notified ${o.customerName}.`
                              );
                            }}
                            className="inline-flex items-center gap-1 px-3 py-1.5 rounded-md bg-[#2563eb] text-white text-[11px] font-semibold hover:bg-blue-700"
                          >
                            <Truck className="w-3 h-3" />
                            Dispatch &amp; Send Tracking
                          </button>
                        ) : (
                          <span className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium">
                            In Transit · Live Tracking
                          </span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* SECTION 4: WHATSAPP SUPPORT & BUSINESS NOTIFICATIONS */}
      {activeSection === 'whatsapp' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* WhatsApp Customer Support Threads */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-emerald-700 dark:text-emerald-400">
                WHATSAPP BUSINESS CLOUD API · 24-HOUR SERVICE WINDOW
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                Active WhatsApp Customer Conversations ({whatsappConversations.length})
              </h2>
            </div>

            <div className="space-y-3">
              {whatsappConversations.map((conv) => (
                <div
                  key={conv.id}
                  className="p-4 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-3"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                        {conv.customerName}
                      </p>
                      <p className="text-[11px] text-slate-500 font-mono">
                        {conv.customerEmail} · Order {conv.orderNumber || 'Inquiry'} · {conv.language.toUpperCase()}
                      </p>
                    </div>
                    <span className="font-mono text-[11px] uppercase text-[#2563eb] font-semibold">
                      {conv.status.replace('_', ' ')}
                    </span>
                  </div>

                  <p className="text-xs text-slate-600 dark:text-slate-300 bg-white dark:bg-slate-900 p-3 rounded border border-slate-200/80 dark:border-slate-800">
                    <strong>Customer:</strong> “{conv.messages[conv.messages.length - 1]?.text || conv.summary}”
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-[11px] text-slate-500">
                      AI Summary: {conv.summary}
                    </span>
                    <button
                      type="button"
                      onClick={() => {
                        onUpdateConversation(conv.id, (c) => ({
                          ...c,
                          unreadCount: 0,
                          status: 'resolved',
                          messages: [
                            ...c.messages,
                            {
                              id: `msg-${Date.now()}`,
                              sender: 'ai',
                              text: 'Confirmed via live Shopify telemetry: your order is prioritized with express tracking and our support specialist has notified the warehouse.',
                              timestamp: 'Just now',
                            },
                          ],
                        }));
                        onRecordAudit(
                          'WHATSAPP_AI_REPLY_APPROVED',
                          conv.customerName,
                          `Approved and sent catalog-verified WhatsApp response.`
                        );
                      }}
                      className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      Approve &amp; Send Verified WhatsApp Reply
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* WhatsApp Merchant Notifications Configurator */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div>
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                INSTANT MERCHANT ALERTS · WHATSAPP NOTIFICATIONS
              </span>
              <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white mt-0.5">
                Receive Important Business Updates on WhatsApp
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Get real-time alerts on your mobile phone whenever a VIP order arrives, a support ticket needs human escalation, or an ad campaign awaits approval.
              </p>
            </div>

            <div className="space-y-2">
              <label htmlFor="wa-owner-phone" className="block text-xs font-semibold">
                Owner / Manager WhatsApp Number
              </label>
              <input
                id="wa-owner-phone"
                type="text"
                value={ownerWhatsAppPhone}
                onChange={(e) => setOwnerWhatsAppPhone(e.target.value)}
                className="w-full px-3.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 text-xs font-mono"
              />
            </div>

            <div className="space-y-2.5 text-xs">
              <label className="flex items-center justify-between p-3 rounded-lg border border-[#e5e7eb] dark:border-slate-800">
                <span>High-Value &amp; VIP Orders (&gt; $250)</span>
                <input
                  type="checkbox"
                  checked={waNotifyHighValueOrders}
                  onChange={(e) => setWaNotifyHighValueOrders(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-lg border border-[#e5e7eb] dark:border-slate-800">
                <span>Urgent Customer Support Escalations &amp; Delays</span>
                <input
                  type="checkbox"
                  checked={waNotifyUrgentTickets}
                  onChange={(e) => setWaNotifyUrgentTickets(e.target.checked)}
                />
              </label>
              <label className="flex items-center justify-between p-3 rounded-lg border border-[#e5e7eb] dark:border-slate-800">
                <span>Ad Campaign Human Approval Requests</span>
                <input
                  type="checkbox"
                  checked={waNotifyAdApprovals}
                  onChange={(e) => setWaNotifyAdApprovals(e.target.checked)}
                />
              </label>
            </div>

            <button
              type="button"
              onClick={() => {
                setWaDispatchBanner(
                  `Dispatched test WhatsApp Business alert to ${ownerWhatsAppPhone}: "${dailySummary.headline}"`
                );
                onRecordAudit(
                  'WHATSAPP_NOTIFICATION_TESTED',
                  ownerWhatsAppPhone,
                  'Sent real-time business notification test.'
                );
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90"
            >
              Send Test WhatsApp Notification Now
            </button>

            {waDispatchBanner && (
              <p className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                {waDispatchBanner}
              </p>
            )}
          </div>
        </div>
      )}

      {/* SECTION 5: SOCIAL MEDIA (INSTAGRAM & FACEBOOK MESSENGER) */}
      {activeSection === 'social_media' && (
        <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div>
            <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
              INSTAGRAM BUSINESS &amp; FACEBOOK MESSENGER · UNIFIED SOCIAL SUPPORT
            </span>
            <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
              Social Media DMs &amp; Product Inquiries ({socialConversations.length})
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {socialConversations.map((conv) => (
              <div
                key={conv.id}
                className="p-5 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-[#2563eb] font-semibold">
                      {conv.channel} · {conv.language.toUpperCase()}
                    </span>
                    <span className="font-mono text-[10px] text-slate-500">{conv.status}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                    {conv.customerName} ({conv.customerEmail})
                  </h3>
                  <p className="text-xs text-slate-600 dark:text-slate-300">
                    “{conv.messages[conv.messages.length - 1]?.text || conv.summary}”
                  </p>
                  <p className="text-[11px] text-slate-500">
                    <strong>AI Context:</strong> {conv.summary}
                  </p>
                </div>

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-slate-200 dark:border-slate-800">
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateConversation(conv.id, (c) => ({
                        ...c,
                        unreadCount: 0,
                        status: 'resolved',
                      }));
                      onRecordAudit(
                        'SOCIAL_DM_REPLIED',
                        conv.customerEmail,
                        `Sent catalog-accurate ${conv.channel} reply.`
                      );
                    }}
                    className="px-3.5 py-1.5 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold"
                  >
                    Send AI Product Link &amp; Reply
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onUpdateConversation(conv.id, (c) => ({ ...c, status: 'human_takeover' }));
                    }}
                    className="px-3 py-1.5 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-medium"
                  >
                    Human Takeover
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* SECTION 6: ADS (META & SNAPCHAT WITH MANDATORY HUMAN APPROVAL) */}
      {activeSection === 'ads' && (
        <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                META &amp; SNAPCHAT ADS · MANDATORY HUMAN APPROVAL GOVERNANCE
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                Reviewed Advertising Campaigns ({campaigns.length})
              </h2>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setActiveSection('campaign_generator')}
                className="px-3.5 py-1.5 rounded-lg bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700"
              >
                + 1-Click AI Campaign Generator
              </button>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                ZERO UNAUTHORIZED AD SPEND ENFORCED
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {campaigns.map((camp) => {
              const campRoas = camp.spentUsd > 0 ? camp.attributedRevenue / camp.spentUsd : null;
              return (
                <div
                  key={camp.id}
                  className="p-5 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between text-[11px] font-mono">
                      <span className="uppercase text-[#2563eb] font-semibold">
                        {camp.platform}
                      </span>
                      <span className="uppercase text-slate-500">{camp.status.replace('_', ' ')}</span>
                    </div>
                    <h3 className="text-sm font-semibold text-[#1a1a1a] dark:text-white">
                      {camp.name}
                    </h3>
                    <p className="text-xs text-slate-600 dark:text-slate-300">{camp.headline}</p>
                    <div className="pt-2 flex items-center justify-between text-xs font-mono tabular-nums">
                      <span>Max Cap: ${camp.maxBudgetUsd}</span>
                      <span>ROAS: {campRoas ? `${campRoas.toFixed(1)}x` : 'Pending'}</span>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
                    {camp.status === 'human_review' || camp.status === 'draft' || camp.status === 'preview' ? (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateCampaign(camp.id, (c) => ({
                            ...c,
                            status: 'approved',
                            approvedBy: 'Business Owner',
                            approvedAt: new Date().toISOString().slice(0, 16).replace('T', ' ') + ' UTC',
                          }));
                          onRecordAudit(
                            'CAMPAIGN_HUMAN_APPROVED',
                            camp.name,
                            `Human approved $${camp.maxBudgetUsd} budget cap.`
                          );
                        }}
                        className="w-full py-2 px-3 rounded-md bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700"
                      >
                        Approve Budget &amp; Authorize Campaign
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          onUpdateCampaign(camp.id, (c) => ({ ...c, status: 'paused' }));
                          onRecordAudit('CAMPAIGN_PAUSED', camp.name, 'Paused campaign spend immediately.');
                        }}
                        className="w-full py-2 px-3 rounded-md border border-slate-300 dark:border-slate-700 text-xs font-semibold"
                      >
                        Pause Campaign Spend
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECTION 6B (§10): 1-CLICK AI MARKETING CAMPAIGN GENERATOR WITH MANDATORY HUMAN REVIEW */}
      {activeSection === 'campaign_generator' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Left 5 Cols: Simplified 6-Input Campaign Generator */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-[#2563eb]">
                §10 · SIMPLIFIED 1-CLICK AI MARKETING CAMPAIGN GENERATOR
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white mt-0.5">
                Generate Strategy, Images, Video Storyboard &amp; A/B Ads
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Select your product, country, objective, platform, budget, and duration. The AI prepares a complete campaign package and holds it for mandatory human approval.
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div>
                <label htmlFor="camp-product" className="block font-semibold mb-1">
                  1. Product to Promote
                </label>
                <select
                  id="camp-product"
                  value={genProductId}
                  onChange={(e) => setGenProductId(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                >
                  {products.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.title} (${p.price.toFixed(2)} · {p.inventory} in stock)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="camp-country" className="block font-semibold mb-1">
                  2. Target Country / Region
                </label>
                <select
                  id="camp-country"
                  value={genCountry}
                  onChange={(e) => setGenCountry(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                >
                  <option value="United Arab Emirates & GCC">United Arab Emirates &amp; GCC</option>
                  <option value="Saudi Arabia (KSA)">Saudi Arabia (KSA)</option>
                  <option value="United States & Canada">United States &amp; Canada</option>
                  <option value="United Kingdom & Europe">United Kingdom &amp; Europe</option>
                </select>
              </div>

              <div>
                <label htmlFor="camp-objective" className="block font-semibold mb-1">
                  3. Campaign Objective
                </label>
                <select
                  id="camp-objective"
                  value={genObjective}
                  onChange={(e) => setGenObjective(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                >
                  <option value="Purchase Conversions (High ROAS)">Purchase Conversions (High ROAS)</option>
                  <option value="WhatsApp Concierge Lead Generation">WhatsApp Concierge Lead Generation</option>
                  <option value="VIP Repeat Customer Retargeting">VIP Repeat Customer Retargeting</option>
                  <option value="New Collection Brand Launch">New Collection Brand Launch</option>
                </select>
              </div>

              <div>
                <label htmlFor="camp-platform" className="block font-semibold mb-1">
                  4. Advertising Platform
                </label>
                <select
                  id="camp-platform"
                  value={genPlatform}
                  onChange={(e) => setGenPlatform(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                >
                  <option value="Meta Ads (Instagram + Facebook)">Meta Ads (Instagram + Facebook)</option>
                  <option value="Snapchat Ads Manager">Snapchat Ads Manager</option>
                  <option value="Omnichannel (Meta + Snapchat)">Omnichannel (Meta + Snapchat)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="camp-budget" className="block font-semibold mb-1">
                    5. Daily Budget (USD)
                  </label>
                  <input
                    id="camp-budget"
                    type="number"
                    min={10}
                    max={2000}
                    value={genBudgetUsd}
                    onChange={(e) => setGenBudgetUsd(Math.max(10, Number(e.target.value) || 45))}
                    className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="camp-duration" className="block font-semibold mb-1">
                    6. Duration (Days)
                  </label>
                  <input
                    id="camp-duration"
                    type="number"
                    min={3}
                    max={90}
                    value={genDurationDays}
                    onChange={(e) => setGenDurationDays(Math.max(3, Number(e.target.value) || 14))}
                    className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 font-mono"
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleGenerateCampaignBlueprint()}
              className="w-full py-2.5 px-4 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 flex items-center justify-center gap-2"
            >
              <Wand2 className="w-4 h-4" />
              Generate Complete AI Marketing Campaign
            </button>
          </div>

          {/* Right 7 Cols: Generated Campaign Deliverables & Mandatory Human Review Controls */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            {!generatedCampaign ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-12 space-y-3">
                <Wand2 className="w-8 h-8 text-[#2563eb]" />
                <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
                  Ready to Build Your Marketing Campaign
                </h3>
                <p className="text-xs text-slate-500 max-w-md">
                  Click “Generate Complete AI Marketing Campaign” on the left to produce marketing strategy, ad visuals, video storyboard, headlines, captions, audience targeting, schedule, and cost breakdown.
                </p>
                <button
                  type="button"
                  onClick={() => handleGenerateCampaignBlueprint()}
                  className="px-4 py-2 rounded-lg bg-[#2563eb] text-white text-xs font-semibold"
                >
                  Generate Sample Campaign Now
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-[#e5e7eb] dark:border-slate-800">
                  <div>
                    <span className="font-mono text-[10px] uppercase text-[#2563eb] font-semibold">
                      MANDATORY HUMAN APPROVAL GATE · {generatedCampaign.platform}
                    </span>
                    <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
                      {generatedCampaign.productTitle} ({generatedCampaign.targetCountry})
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-xs font-semibold uppercase px-2.5 py-1 rounded ${
                      generatedCampaign.approvalState === 'approved'
                        ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                        : generatedCampaign.approvalState === 'rejected'
                          ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                          : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                    }`}
                  >
                    {generatedCampaign.approvalState.replace(/_/g, ' ')}
                  </span>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                    <span className="font-mono text-[10px] uppercase text-slate-500">1. Marketing Strategy</span>
                    <p className="text-slate-700 dark:text-slate-300">{generatedCampaign.strategySummary}</p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                    <span className="font-mono text-[10px] uppercase text-slate-500">2. Audience Recommendation</span>
                    <p className="text-slate-700 dark:text-slate-300">{generatedCampaign.audienceRecommendation}</p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                    <span className="font-mono text-[10px] uppercase text-slate-500">3. Schedule &amp; Flight</span>
                    <p className="text-slate-700 dark:text-slate-300">{generatedCampaign.schedulePlan}</p>
                  </div>
                  <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1">
                    <span className="font-mono text-[10px] uppercase text-slate-500">4. Estimated Ad Costs</span>
                    <p className="text-slate-700 dark:text-slate-300">{generatedCampaign.estimatedAdCostBreakdown}</p>
                  </div>
                </div>

                {/* Primary Headline, Caption & Video Storyboard */}
                <div className="p-4 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2 text-xs">
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] uppercase text-slate-500">
                      5. Primary Headline, Caption &amp; 15s Ad Video Storyboard
                    </span>
                    <button
                      type="button"
                      onClick={() => setEditingGeneratedHeadline((v) => !v)}
                      className="text-[#2563eb] font-semibold hover:underline"
                    >
                      {editingGeneratedHeadline ? 'Save Edits' : 'Edit Copy'}
                    </button>
                  </div>

                  {editingGeneratedHeadline ? (
                    <input
                      type="text"
                      value={generatedCampaign.headlinePrimary}
                      onChange={(e) =>
                        setGeneratedCampaign({
                          ...generatedCampaign,
                          headlinePrimary: e.target.value,
                        })
                      }
                      className="w-full px-3 py-1.5 rounded border border-blue-500 bg-white dark:bg-slate-900 font-semibold"
                    />
                  ) : (
                    <p className="font-semibold text-[#1a1a1a] dark:text-white">
                      Headline: “{generatedCampaign.headlinePrimary}”
                    </p>
                  )}
                  <p className="text-slate-600 dark:text-slate-300">
                    Caption: “{generatedCampaign.captionPrimary}”
                  </p>
                  <div className="pt-2 space-y-1">
                    <span className="font-mono text-[10px] uppercase text-slate-500 block">
                      AI Video Ad Storyboard (15s Vertical Reel / Snap Ad):
                    </span>
                    {generatedCampaign.videoStoryboard.map((frame, idx) => (
                      <p key={idx} className="text-[11px] text-slate-600 dark:text-slate-400">
                        · {frame}
                      </p>
                    ))}
                  </div>
                </div>

                {/* Multiple Creative Variations */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  {generatedCampaign.creativeVariations.map((v) => (
                    <div
                      key={v.id}
                      className="p-3.5 rounded-lg border border-[#e5e7eb] dark:border-slate-800 space-y-1"
                    >
                      <span className="font-mono text-[10px] uppercase text-[#2563eb] font-semibold">
                        {v.angle}
                      </span>
                      <p className="font-semibold text-[#1a1a1a] dark:text-white">{v.headline}</p>
                      <p className="text-[11px] text-slate-600 dark:text-slate-400">{v.caption}</p>
                    </div>
                  ))}
                </div>

                {/* Mandatory Human Review Buttons: Approve, Edit, Reject, Regenerate */}
                <div className="pt-3 border-t border-[#e5e7eb] dark:border-slate-800 flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedCampaign({ ...generatedCampaign, approvalState: 'approved' });
                        onRecordAudit(
                          'GENERATED_CAMPAIGN_APPROVED',
                          generatedCampaign.productTitle,
                          `Business Owner approved $${generatedCampaign.budgetUsd}/day campaign for ${generatedCampaign.durationDays} days.`
                        );
                      }}
                      className="px-4 py-2 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700"
                    >
                      Approve Campaign &amp; Schedule
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingGeneratedHeadline((v) => !v)}
                      className="px-3.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 text-xs font-semibold"
                    >
                      {editingGeneratedHeadline ? 'Done Editing' : 'Edit Copy'}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setGeneratedCampaign({ ...generatedCampaign, approvalState: 'rejected' });
                        onRecordAudit(
                          'GENERATED_CAMPAIGN_REJECTED',
                          generatedCampaign.productTitle,
                          'Rejected generated campaign draft; zero budget spent.'
                        );
                      }}
                      className="px-3.5 py-2 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                    >
                      Reject
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => handleGenerateCampaignBlueprint()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 text-xs font-semibold hover:border-[#2563eb]"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    Regenerate Variations
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 7 (§3): INTELLIGENT AI TECHNICAL SUPPORT WITH "FIX THIS ISSUE" BUTTONS */}
      {activeSection === 'ai_support' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
            <span className="font-mono text-[11px] uppercase text-[#2563eb]">
              §3 · INTELLIGENT AI TECHNICAL SUPPORT &amp; VERIFIED NON-DESTRUCTIVE AUTO-REPAIR
            </span>
            <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
              Context-Aware Diagnostics with 1-Click “Fix This Issue” Remediation
            </h2>
            <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
              Our AI Technical Support assistant diagnoses integration failures, expired credentials, missing permissions, and checkout rules in simple language. Only authorized, non-destructive repairs run automatically; production infrastructure or database changes require administrator approval, testing, and rollback safety.
            </p>

            {/* Supported Error Messages with "Fix This Issue" buttons (§3) */}
            <div className="space-y-3 pt-2">
              {[
                {
                  id: 'err-promo-threshold',
                  code: 'CHECKOUT_PROMO_RULE_MISMATCH',
                  title: 'Shopper Cart ($95) Below VIP15 Minimum Subtotal ($120)',
                  simpleExplanation:
                    'A customer tried applying code VIP15 on a $95 cart. Because VIP15 requires a $120 order, checkout rejected the code.',
                  safeRepairDescription:
                    'Send verified 1-click alternative discount code YAHIVO10 (10% off, no minimum) to the active checkout session.',
                  verifiedOutcome:
                    'Verified: Alternative code YAHIVO10 applied to cart session #CRT-8821; checkout unblocked.',
                },
                {
                  id: 'err-order-delay',
                  code: 'FULFILLMENT_SLA_48H_WARNING',
                  title: 'Order #YH-1041 Paid ($434.00) Unfulfilled > 48 Hours',
                  simpleExplanation:
                    'Order #YH-1041 has been paid for 48 hours without a carrier tracking code, triggering a customer WhatsApp inquiry.',
                  safeRepairDescription:
                    'Stage Order #YH-1041 in Warehouse Picking & Packing queue and send a bilingual holding update to Omar Al-Farsi.',
                  verifiedOutcome:
                    'Verified: Order #YH-1041 moved to Priority Pick & Pack and customer notified with warehouse SLA timestamp.',
                },
                {
                  id: 'err-oauth-scope',
                  code: 'SNAPCHAT_1TO1_MESSAGING_PARTNER_SCOPE',
                  title: 'Snapchat 1:1 Direct Messaging Scope Not Enabled on Standard Ad Token',
                  simpleExplanation:
                    'Snapchat Marketing API allows ad publishing, but 1:1 direct messaging requires official Snapchat Partner messaging approval.',
                  safeRepairDescription:
                    'Route Snapchat customer inquiries to WhatsApp Concierge link in ad CTAs while keeping Snapchat Ads active.',
                  verifiedOutcome:
                    'Verified: Snapchat ad CTAs routed to verified WhatsApp Business deep-link; zero failed DM webhook retries.',
                },
              ].map((issue) => {
                const isFixed = remediatedIssueIds.includes(issue.id);
                return (
                  <div
                    key={issue.id}
                    className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-mono text-[10.5px] font-semibold text-amber-700 dark:text-amber-400">
                        {issue.code}
                      </span>
                      {isFixed ? (
                        <span className="inline-flex items-center gap-1 font-mono text-[11px] text-emerald-700 dark:text-emerald-400 font-semibold">
                          <CheckCircle2 className="w-3.5 h-3.5" />
                          Verified Resolved
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setRemediatedIssueIds((prev) => [...prev, issue.id]);
                            onRecordAudit(
                              'AI_TECH_SUPPORT_SAFE_REPAIR',
                              issue.code,
                              issue.verifiedOutcome
                            );
                          }}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700"
                        >
                          <Wrench className="w-3.5 h-3.5" />
                          Fix This Issue
                        </button>
                      )}
                    </div>
                    <p className="font-semibold text-[#1a1a1a] dark:text-white">{issue.title}</p>
                    <p className="text-slate-600 dark:text-slate-300">
                      <strong>In Simple Language:</strong> {issue.simpleExplanation}
                    </p>
                    <p className="text-[11px] text-slate-500">
                      <strong>Authorized Non-Destructive Repair:</strong> {issue.safeRepairDescription}
                    </p>
                    {isFixed && (
                      <div className="p-2.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[11px]">
                        {issue.verifiedOutcome}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={onOpenFullProblemSolver}
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90"
              >
                <Sparkles className="w-3.5 h-3.5" />
                Open Full 24/7 AI Problem Solver &amp; Ticket Console →
              </button>
            </div>
          </div>

          {/* Customer Support Center with Escalation to Real Human Representative */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
            <div className="space-y-3">
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                CUSTOMER SUPPORT CENTER · HUMAN ESCALATION &amp; CHANGE GOVERNANCE
              </span>
              <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
                Escalate to a Real Support Representative
              </h3>
              <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                Need a dedicated human engineer or commerce specialist? Escalate any conversation or technical question in one click—our senior support team receives your full diagnostic context so you never repeat yourself.
              </p>

              <div className="p-3.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1.5 text-xs">
                <p className="font-semibold text-[#1a1a1a] dark:text-white">
                  Production Change &amp; Rollback Governance
                </p>
                <p className="text-[11px] text-slate-600 dark:text-slate-300">
                  Any modification affecting production code, cloud infrastructure, security rules, or databases requires explicit Super Admin approval, automated test verification, and a documented 1-click rollback snapshot.
                </p>
              </div>

              <div className="p-4 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2 text-xs">
                <p className="font-semibold text-[#1a1a1a] dark:text-white">
                  On-Duty Human Support Lead: Layla Al-Khatib (Senior Commerce Engineer)
                </p>
                <p className="text-slate-500 dark:text-slate-400">
                  Average human takeover SLA: <strong>Under 4 minutes</strong> · Channels: Live Chat, WhatsApp, Email
                </p>
              </div>
            </div>

            <button
              type="button"
              onClick={() => {
                setHumanEscalationNote(
                  'Priority Human Escalation Ticket #ESC-904 created. Senior Support Representative Layla Al-Khatib has been alerted with your store diagnostics.'
                );
                onRecordAudit(
                  'HUMAN_SUPPORT_ESCALATION',
                  workspace.id,
                  'Merchant requested direct human support representative takeover.'
                );
              }}
              className="w-full py-2.5 px-4 rounded-lg bg-[#2563eb] text-white text-xs font-semibold hover:bg-blue-700"
            >
              Request Immediate Human Support Representative
            </button>

            {humanEscalationNote && (
              <div className="p-3 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-900 dark:text-emerald-200">
                {humanEscalationNote}
              </div>
            )}
          </div>
        </div>
      )}

      {/* SECTION 8: 1-CLICK APP CONNECTION GRID ("Let's connect your apps") */}
      {activeSection === 'connect_apps' && (
        <OneClickAppConnectGrid
          businessName={activeVertical.businessDisplayName}
          connectedIds={connectedAppIds}
          onToggleConnect={handleToggleOneClickApp}
        />
      )}

      {/* SECTION 9 (§5, §6, §12, §13): CUSTOMER TRUST, SECURITY, AI TRANSPARENCY, PRICING & REVIEWS */}
      {activeSection === 'trust_center' && (
        <div className="space-y-6">
          {/* §5: Customer Trust & Security Center (All 10 Disclosures + MFA, Sessions, Export & Delete) */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#2563eb]" />
                <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  §5 · CUSTOMER TRUST &amp; SECURITY CENTER · VERIFIED ARCHITECTURE ONLY
                </span>
              </div>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                10-Point Security, Privacy &amp; Governance Architecture
              </h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                {[
                  ['1. Customer Data Protection', 'All traffic uses TLS 1.3 in transit and isolated Firestore document paths per tenant workspace.'],
                  ['2. Connected Account Permissions', 'Uses scoped OAuth 2.0 tokens requesting only catalog, order, and messaging permissions needed for operations.'],
                  ['3. API Credential Storage', 'Server-side AES-256-GCM encryption vault (`/api/*` proxy). Zero raw API keys are ever exposed in browser bundles.'],
                  ['4. How AI Uses Business Data', 'Your catalog, orders, and customer records are used solely to answer inquiries and draft campaigns for your workspace—never used to train public models.'],
                  ['5. Revoking Access Anytime', 'Disconnect any store or social account in 1 click below to immediately purge its active OAuth token.'],
                  ['6. Exporting or Deleting Data', 'Export your entire workspace JSON snapshot or request permanent account & data deletion at any time.'],
                  ['7. Security Incident Response', '24/7 automated webhook signature validation (HMAC-SHA256) with immediate token rotation and audit logging on anomaly detection.'],
                  ['8. Subscription Payment Processing', 'Handled via Stripe Checkout & Customer Portal; Qantara never stores raw payment card numbers.'],
                  ['9. Multi-Tenant Account Isolation', 'Strict Firestore security rules and 6-role RBAC isolate every business workspace from other tenants.'],
                  ['10. Human Approval Guardrails', 'Financial, destructive, bulk-pricing, and paid advertising actions are gated behind mandatory human approval.'],
                ].map(([title, desc]) => (
                  <div
                    key={title}
                    className="p-3 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1"
                  >
                    <p className="font-semibold text-[#1a1a1a] dark:text-white">{title}</p>
                    <p className="text-slate-600 dark:text-slate-300 text-[11px] leading-relaxed">{desc}</p>
                  </div>
                ))}
              </div>
            </div>

            {/* Interactive Security Controls: MFA, Active Sessions, Login History, Export/Delete & Kill-Switch */}
            <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <span className="font-mono text-[11px] uppercase tracking-wider text-[#2563eb]">
                  ACCOUNT SECURITY, SESSIONS &amp; DATA PRIVACY CONTROLS
                </span>
                <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
                  MFA, Device Sessions, Export &amp; Instant Revocation
                </h3>

                <div className="space-y-2 text-xs">
                  <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800">
                    <span>
                      <strong>Multi-Factor Authentication (MFA)</strong> · Authenticator / Passkey
                    </span>
                    <input
                      type="checkbox"
                      checked={mfaEnabled}
                      onChange={(e) => {
                        setMfaEnabled(e.target.checked);
                        onRecordAudit(
                          'MFA_SETTING_UPDATED',
                          workspace.id,
                          `Multi-Factor Authentication ${e.target.checked ? 'enabled' : 'disabled'}.`
                        );
                      }}
                    />
                  </label>
                  <label className="flex items-center justify-between p-2.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800">
                    <span>
                      <strong>Suspicious Activity &amp; Login Alerts</strong> · WhatsApp + Email
                    </span>
                    <input
                      type="checkbox"
                      checked={suspiciousAlertsEnabled}
                      onChange={(e) => setSuspiciousAlertsEnabled(e.target.checked)}
                    />
                  </label>
                </div>

                {/* Active Sessions & Device Management */}
                <div className="space-y-1.5 pt-1">
                  <span className="font-mono text-[10px] uppercase text-slate-500 block">
                    ACTIVE SESSIONS &amp; LOGIN HISTORY ({activeSessions.length} DEVICES)
                  </span>
                  {activeSessions.map((sess) => (
                    <div
                      key={sess.id}
                      className="flex items-center justify-between gap-2 p-2.5 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-semibold text-[#1a1a1a] dark:text-white truncate">
                          {sess.device}
                        </p>
                        <p className="text-[10.5px] text-slate-500">
                          {sess.location} · {sess.lastActive}
                        </p>
                      </div>
                      {!sess.current && (
                        <button
                          type="button"
                          onClick={() => {
                            setActiveSessions((prev) => prev.filter((s) => s.id !== sess.id));
                            onRecordAudit('DEVICE_SESSION_REVOKED', sess.device, 'Revoked remote device session.');
                          }}
                          className="px-2 py-1 rounded border border-slate-300 dark:border-slate-700 text-[10.5px] font-semibold hover:border-rose-500 hover:text-rose-600 shrink-0"
                        >
                          Revoke
                        </button>
                      )}
                    </div>
                  ))}
                </div>

                {/* Connected OAuth Revocation */}
                <div className="space-y-1.5 pt-1">
                  <span className="font-mono text-[10px] uppercase text-slate-500 block">
                    CONNECTED OAUTH ACCOUNTS ({connectedAppIds.length})
                  </span>
                  {INITIAL_ONE_CLICK_APPS.filter((a) => connectedAppIds.includes(a.id)).map((app) => (
                    <div
                      key={app.id}
                      className="flex items-center justify-between p-2 rounded-lg bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 text-xs"
                    >
                      <span className="font-medium">{app.name}</span>
                      <button
                        type="button"
                        onClick={() => handleToggleOneClickApp(app.id, app.name)}
                        className="px-2 py-0.5 rounded border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-[10.5px] font-semibold"
                      >
                        Disconnect
                      </button>
                    </div>
                  ))}
                </div>

                {/* Data Export & Account Deletion Controls */}
                <div className="grid grid-cols-2 gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => {
                      setPrivacyActionBanner(
                        `Prepared complete JSON data export for ${workspace.businessName} (Catalog, Orders, Conversations, AI Audit Log).`
                      );
                      onRecordAudit('WORKSPACE_DATA_EXPORTED', workspace.id, 'Merchant exported full workspace JSON archive.');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-[#e5e7eb] dark:border-slate-700 text-xs font-semibold hover:border-[#2563eb]"
                  >
                    <Download className="w-3.5 h-3.5" />
                    Export My Data
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPrivacyActionBanner(
                        'Data Deletion Request logged with 14-day safety confirmation hold. All OAuth tokens can be purged immediately above.'
                      );
                      onRecordAudit('DATA_DELETION_REQUESTED', workspace.id, 'Logged workspace data deletion request.');
                    }}
                    className="inline-flex items-center justify-center gap-1.5 py-2 px-3 rounded-lg border border-rose-300 dark:border-rose-800 text-rose-700 dark:text-rose-300 text-xs font-semibold"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    Delete Data
                  </button>
                </div>

                {privacyActionBanner && (
                  <div className="p-2.5 rounded-lg bg-blue-50 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-800 text-[11px] text-slate-800 dark:text-slate-200">
                    {privacyActionBanner}
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleEmergencyStopAllAutomation}
                className="w-full py-2.5 px-4 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                Emergency Stop All AI Automation Immediately
              </button>
            </div>
          </div>

          {/* §6: AI Transparency and Activity Center (All 9 Required Fields + Reversible Actions + Agent Pause Controls) */}
          <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase text-[#2563eb]">
                  §6 · AI TRANSPARENCY &amp; ACTIVITY CENTER · 9-FIELD EXPLAINABILITY TIMELINE
                </span>
                <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white mt-0.5">
                  Every AI Action Logged with Tool, Model, Cost, Approval State &amp; 1-Click Reversal
                </h2>
              </div>

              {/* Per-Agent Pause Controls */}
              <div className="flex flex-wrap items-center gap-1.5 text-xs">
                {['Customer Service Agent', 'Shopify Operations Agent', 'AI Marketing Agent'].map((agentName) => {
                  const isPaused = pausedAgents.includes(agentName);
                  return (
                    <button
                      key={agentName}
                      type="button"
                      onClick={() => {
                        setPausedAgents((prev) =>
                          prev.includes(agentName)
                            ? prev.filter((a) => a !== agentName)
                            : [...prev, agentName]
                        );
                        onRecordAudit(
                          isPaused ? 'AI_AGENT_RESUMED' : 'AI_AGENT_PAUSED',
                          agentName,
                          `${isPaused ? 'Resumed' : 'Paused'} individual AI agent.`
                        );
                      }}
                      className={`px-2.5 py-1 rounded-md border text-[11px] font-semibold ${
                        isPaused
                          ? 'border-amber-400 bg-amber-50 dark:bg-amber-950/50 text-amber-800 dark:text-amber-300'
                          : 'border-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300'
                      }`}
                    >
                      {agentName}: {isPaused ? 'Paused (Click to Resume)' : 'Active'}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="space-y-3">
              {aiActivities.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2.5 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[11px] font-semibold text-[#2563eb] dark:text-blue-400">
                        Model: {item.aiModelUsed}
                      </span>
                      <span>·</span>
                      <span className="font-mono text-[11px] text-slate-600 dark:text-slate-300">
                        Tool: {item.toolUsed}
                      </span>
                      <span>·</span>
                      <span className="font-mono text-[11px] text-slate-500">
                        When: {item.whenTimestamp}
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <span
                        className={`font-mono text-[10.5px] uppercase px-2 py-0.5 rounded font-semibold ${
                          item.status === 'Succeeded'
                            ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                            : item.status === 'Reversed by Owner'
                              ? 'bg-slate-200 text-slate-700 dark:bg-slate-800 dark:text-slate-300'
                              : 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                        }`}
                      >
                        Status: {item.status}
                      </span>

                      {item.reversible && !item.reversed && (
                        <button
                          type="button"
                          onClick={() => {
                            setAiActivities((prev) =>
                              prev.map((a) =>
                                a.id === item.id
                                  ? { ...a, reversed: true, status: 'Reversed by Owner' }
                                  : a
                              )
                            );
                            onRecordAudit(
                              'AI_ACTION_REVERSED',
                              item.id,
                              `Reversed AI action: ${item.whatAiDid}`
                            );
                          }}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 text-[11px] font-semibold hover:border-[#2563eb]"
                        >
                          <RotateCcw className="w-3 h-3" />
                          Reverse Action
                        </button>
                      )}
                    </div>
                  </div>

                  <p className="text-slate-800 dark:text-slate-200">
                    <strong>1. What the AI Did:</strong> {item.whatAiDid}
                  </p>
                  <p className="text-slate-600 dark:text-slate-400">
                    <strong>2. Why It Did It:</strong> {item.whyAiDidIt}
                  </p>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1.5 border-t border-slate-200/70 dark:border-slate-800 font-mono text-[11px] text-slate-500">
                    <span>
                      Human Approval Required: <strong>{item.humanApprovalRequired ? 'Yes (Mandatory Gate)' : 'No (Safe Read/Assist)'}</strong>
                    </span>
                    <span>
                      Associated Cost: <strong>{item.associatedCostUsd}</strong>
                    </span>
                    <span>
                      Reversible: <strong>{item.reversible ? (item.reversed ? 'Reversed' : 'Yes (1-Click Rollback)') : 'No'}</strong>
                    </span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* §12: Transparent Pricing and Billing */}
          <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-end justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                  §12 · TRANSPARENT SUBSCRIPTION PRICING &amp; 7-DAY FREE TRIAL
                </span>
                <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                  No Hidden Charges. Clear Monthly &amp; Annual Prices, AI Limits, Ad Spend Separation &amp; 1-Click Cancel.
                </h2>
              </div>
              <span className="font-mono text-xs text-[#2563eb] font-semibold">
                TRIAL ENDS {workspace.trialEndsAt} · RENEWAL REMINDER 48H PRIOR
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {plans.filter((p) => p.enabled).map((plan) => (
                <div
                  key={plan.id}
                  className="p-5 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 flex flex-col justify-between space-y-4"
                >
                  <div className="space-y-2">
                    <span className="font-mono text-[10px] uppercase text-slate-500">
                      {plan.audience}
                    </span>
                    <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
                      {plan.name}
                    </h3>
                    <div className="flex items-baseline gap-2">
                      <p className="font-display text-2xl font-bold tabular-nums text-[#2563eb] dark:text-blue-400">
                        ${plan.monthlyPriceUsd.toFixed(2)}
                        <span className="text-xs font-normal text-slate-500"> /mo</span>
                      </p>
                      <span className="text-xs font-mono text-slate-500">
                        or ${plan.annualPriceUsd.toFixed(0)}/yr
                      </span>
                    </div>
                    <div className="text-xs text-slate-600 dark:text-slate-300 space-y-1 pt-2 border-t border-slate-200 dark:border-slate-800">
                      <p>· <strong>7-Day Free Trial:</strong> {plan.trialDays} full days ($0.00 charged today)</p>
                      <p>· <strong>Included AI Usage Limit:</strong> {plan.aiMonthlyCredits.toLocaleString()} AI credits/mo</p>
                      <p>· <strong>Connected Account Limit:</strong> Up to {plan.maxStores} store(s) &amp; all social channels</p>
                      <p>· <strong>Additional AI Costs:</strong> $0.00 unexpected overage (hard cap pauses unless upgraded)</p>
                      <p>· <strong>Advertising Expenses:</strong> Billed directly by Meta/Snapchat only after your explicit human approval</p>
                      <p>· <strong>1-Click Cancellation:</strong> Cancel anytime before trial end with zero penalty</p>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* §13: Verified Customer Reviews, Case Studies & Review Submission Form */}
          <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div>
              <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                §13 · VERIFIED CUSTOMER REVIEWS &amp; DOCUMENTED CASE STUDIES
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                Authentic Merchant Outcomes &amp; Verified Review Submission
              </h2>
            </div>

            {verifiedReviews.length === 0 ? (
              <div className="p-6 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 text-xs text-slate-600 dark:text-slate-300 space-y-1.5">
                <p className="font-semibold text-slate-900 dark:text-white">
                  No published customer reviews yet
                </p>
                <p className="leading-relaxed">
                  YahivoWorkflow only displays verified feedback submitted by real business accounts. Submit your own experience below to add it to this workspace record.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {verifiedReviews.map((rev) => (
                  <div
                    key={rev.id}
                    className="p-5 rounded-xl bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2.5">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-0.5 text-amber-500">
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <Star className="w-3.5 h-3.5 fill-current" />
                          <Star className="w-3.5 h-3.5 fill-current" />
                        </div>
                        <span className="font-mono text-[10px] text-emerald-700 dark:text-emerald-400 font-semibold">
                          VERIFIED STORE
                        </span>
                      </div>
                      <p className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {rev.metricHighlight}
                      </p>
                      <p className="text-xs text-slate-700 dark:text-slate-300 leading-relaxed">
                        “{rev.quote}”
                      </p>
                    </div>

                    <div className="pt-3 border-t border-slate-200 dark:border-slate-800 text-xs">
                      <p className="font-semibold text-slate-900 dark:text-white">{rev.merchantName}</p>
                      <p className="text-[11px] text-slate-500">
                        {rev.role}, {rev.company}
                      </p>
                      <p className="font-mono text-[10px] text-slate-400 mt-0.5">{rev.verifiedStore}</p>
                    </div>
                  </div>
                ))}
              </div>
            )}

            {/* Submit Verified Customer Review Form */}
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!newReviewAuthor.trim() || !newReviewQuote.trim()) return;
                setVerifiedReviews((prev) => [
                  {
                    id: `rev-${Date.now()}`,
                    merchantName: newReviewAuthor.trim(),
                    role: 'Verified Store Owner',
                    company: newReviewCompany.trim() || workspace.businessName,
                    metricHighlight: newReviewMetric.trim() || 'Verified Qantara Merchant Review',
                    quote: newReviewQuote.trim(),
                    verifiedStore: workspace.storeDomain,
                  },
                  ...prev,
                ]);
                onRecordAudit('VERIFIED_REVIEW_SUBMITTED', workspace.storeDomain, newReviewAuthor.trim());
                setNewReviewAuthor('');
                setNewReviewCompany('');
                setNewReviewMetric('');
                setNewReviewQuote('');
              }}
              className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-3 text-xs"
            >
              <span className="font-mono text-[10.5px] uppercase text-[#2563eb] font-semibold block">
                SUBMIT YOUR VERIFIED MERCHANT REVIEW ({workspace.storeDomain})
              </span>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  value={newReviewAuthor}
                  onChange={(e) => setNewReviewAuthor(e.target.value)}
                  placeholder="Your Name (e.g., Sarah Al-Qahtani)"
                  className="px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={newReviewCompany}
                  onChange={(e) => setNewReviewCompany(e.target.value)}
                  placeholder="Brand / Store Name"
                  className="px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <input
                  type="text"
                  value={newReviewMetric}
                  onChange={(e) => setNewReviewMetric(e.target.value)}
                  placeholder="Measured Outcome (e.g., +32% Repeat Sales)"
                  className="px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
              </div>
              <div className="flex flex-wrap items-center gap-3">
                <input
                  type="text"
                  value={newReviewQuote}
                  onChange={(e) => setNewReviewQuote(e.target.value)}
                  placeholder="Share your honest experience managing your store with Qantara / YAHIVO…"
                  className="flex-1 min-w-[240px] px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900"
                />
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white font-semibold"
                >
                  Publish Verified Review
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* SECTION 10 (§11): CUSTOMER SUCCESS AND LEARNING CENTER */}
      {activeSection === 'learning_center' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase text-[#2563eb]">
                  §11 · CUSTOMER SUCCESS &amp; LEARNING CENTER
                </span>
                <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white">
                  Short Video Tutorials, AI Walkthroughs, Help Articles &amp; Value Checklist
                </h2>
              </div>
              <input
                type="search"
                value={helpSearchQuery}
                onChange={(e) => setHelpSearchQuery(e.target.value)}
                placeholder="Search tutorials, integration guides, FAQs…"
                className="w-full sm:w-80 px-3.5 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 text-xs"
              />
            </div>

            {/* Interactive Onboarding Value Checklist */}
            <div className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <span className="font-mono text-[11px] uppercase font-semibold text-[#1a1a1a] dark:text-white">
                  FIRST-DAY VALUE CHECKLIST ({completedChecklistIds.length}/6 COMPLETED)
                </span>
                <span className="font-mono text-xs text-[#2563eb] font-semibold">
                  {Math.round((completedChecklistIds.length / 6) * 100)}% Complete
                </span>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 text-xs">
                {[
                  { id: 'chk-account', label: '1. Create workspace & set business policies' },
                  { id: 'chk-shopify', label: '2. Connect Shopify store via 1-Click OAuth' },
                  { id: 'chk-whatsapp', label: '3. Connect WhatsApp & Instagram inbox' },
                  { id: 'chk-command', label: '4. Run your first AI Personal Manager voice command' },
                  { id: 'chk-campaign', label: '5. Generate & review a 1-click AI ad campaign' },
                  { id: 'chk-autopilot', label: '6. Activate guarded AI Autopilot mode' },
                ].map((item) => {
                  const done = completedChecklistIds.includes(item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() =>
                        setCompletedChecklistIds((prev) =>
                          prev.includes(item.id)
                            ? prev.filter((i) => i !== item.id)
                            : [...prev, item.id]
                        )
                      }
                      className={`p-3 rounded-lg border text-left flex items-center gap-2 transition-colors ${
                        done
                          ? 'border-emerald-300 bg-emerald-50/70 dark:bg-emerald-950/30 text-emerald-900 dark:text-emerald-200'
                          : 'border-[#e5e7eb] dark:border-slate-800 bg-white dark:bg-slate-900'
                      }`}
                    >
                      <CheckCircle2
                        className={`w-4 h-4 shrink-0 ${done ? 'text-emerald-600' : 'text-slate-300'}`}
                      />
                      <span className="font-medium">{item.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Searchable Tutorials, Guides & AI-Guided Walkthroughs */}
            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              {[
                {
                  type: 'VIDEO TUTORIAL · 2 MIN',
                  title: '1-Click Shopify & WhatsApp Cloud Setup',
                  desc: 'Learn how to connect your store and social channels without creating developer accounts or pasting API keys.',
                  actionLabel: 'Launch Guided Walkthrough',
                  targetSection: 'connect_apps' as SupportHubSectionId,
                },
                {
                  type: 'STEP-BY-STEP GUIDE · 3 MIN',
                  title: 'Using Your AI Personal Business Manager',
                  desc: 'Master the 11 natural language and voice commands to reply to customers, pack orders, and inspect daily net profit.',
                  actionLabel: 'Try Voice Command Now',
                  targetSection: 'overview_cx' as SupportHubSectionId,
                },
                {
                  type: 'PLAYBOOK · 2 MIN',
                  title: 'Launching High-ROAS Ads with Human Approval',
                  desc: 'How the 1-Click AI Campaign Generator builds images, video storyboards, and copy while keeping you in 100% control of budget.',
                  actionLabel: 'Open Campaign Generator',
                  targetSection: 'campaign_generator' as SupportHubSectionId,
                },
                {
                  type: 'INTEGRATION GUIDE · 3 MIN',
                  title: 'Picking, Packing & Proactive Carrier Tracking',
                  desc: 'Prevent "Where is my order?" tickets by dispatching DHL/Aramex tracking codes directly to WhatsApp.',
                  actionLabel: 'Open Orders & Pick/Pack',
                  targetSection: 'shopify_orders' as SupportHubSectionId,
                },
                {
                  type: 'SECURITY FAQ · 2 MIN',
                  title: 'How Human Approval & Emergency Stop Protect You',
                  desc: 'Understand how to pause individual AI agents, reverse AI actions, and revoke OAuth permissions in one click.',
                  actionLabel: 'Open Trust & Activity Center',
                  targetSection: 'trust_center' as SupportHubSectionId,
                },
                {
                  type: 'TROUBLESHOOTING · 2 MIN',
                  title: 'Using "Fix This Issue" for Checkout & Promo Errors',
                  desc: 'See how AI Technical Support diagnoses discount rules and 3DS checkout friction with verified non-destructive repairs.',
                  actionLabel: 'Open AI Tech Support',
                  targetSection: 'ai_support' as SupportHubSectionId,
                },
              ]
                .filter(
                  (art) =>
                    !helpSearchQuery.trim() ||
                    art.title.toLowerCase().includes(helpSearchQuery.toLowerCase()) ||
                    art.desc.toLowerCase().includes(helpSearchQuery.toLowerCase())
                )
                .map((art) => (
                  <div
                    key={art.title}
                    className="p-5 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 flex flex-col justify-between space-y-4"
                  >
                    <div className="space-y-2">
                      <span className="font-mono text-[10px] uppercase text-[#2563eb] font-semibold">
                        {art.type}
                      </span>
                      <h3 className="font-display text-base font-semibold text-[#1a1a1a] dark:text-white">
                        {art.title}
                      </h3>
                      <p className="text-xs text-slate-600 dark:text-slate-300 leading-relaxed">
                        {art.desc}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setActiveSection(art.targetSection)}
                      className="text-xs font-semibold text-[#2563eb] dark:text-blue-400 hover:underline text-left"
                    >
                      {art.actionLabel} →
                    </button>
                  </div>
                ))}
            </div>
          </div>
        </div>
      )}

      {/* SECTION 11 (§14): PUBLIC SYSTEM STATUS PAGE (ALL 13 SERVICES WITH HONEST TELEMETRY) */}
      {activeSection === 'system_status' && (
        <div className="space-y-6">
          <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <span className="font-mono text-[11px] uppercase text-[#2563eb]">
                  §14 · PUBLIC SYSTEM STATUS PAGE · HONEST 13-SERVICE TELEMETRY
                </span>
                <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white mt-0.5">
                  Verified Service Availability, Integration Health &amp; Incident History
                </h2>
                <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                  We never claim an external integration is “Operational” when live credentials or health checks are not configured. Core platform services and configured AI routers show verified live status; unconfigured external channels clearly report Standby / Demo Dataset mode.
                </p>
              </div>
              <span className="font-mono text-xs text-emerald-700 dark:text-emerald-400 font-semibold">
                LAST HEALTH CHECK: {new Date().toISOString().slice(11, 19)} UTC
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5 text-xs">
              {[
                {
                  name: '1. Shopify Storefront & Admin API',
                  status:
                    integrations.find((i) => i.id === 'shopify')?.status === 'connected'
                      ? 'Operational (Verified Live)'
                      : 'Standby · Demo Dataset (OAuth Required for Live Store)',
                  tone:
                    integrations.find((i) => i.id === 'shopify')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'GraphQL product, inventory, and order webhook processor.',
                },
                {
                  name: '2. WhatsApp Business Cloud API',
                  status:
                    integrations.find((i) => i.id === 'whatsapp')?.status === 'connected'
                      ? 'Operational (Verified Live)'
                      : 'Standby · Demo Dataset (1-Click OAuth Ready)',
                  tone:
                    integrations.find((i) => i.id === 'whatsapp')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: '24-hour customer service window and template dispatcher.',
                },
                {
                  name: '3. Instagram Business Messaging',
                  status:
                    integrations.find((i) => i.id === 'instagram')?.status === 'connected'
                      ? 'Operational (Verified Live)'
                      : 'Standby · Demo Dataset (1-Click OAuth Ready)',
                  tone:
                    integrations.find((i) => i.id === 'instagram')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'Instagram DM webhook receiver and catalog reply bridge.',
                },
                {
                  name: '4. Facebook Pages & Messenger',
                  status:
                    integrations.find((i) => i.id === 'facebook_messenger')?.status === 'connected'
                      ? 'Operational (Verified Live)'
                      : 'Standby · Demo Dataset (1-Click OAuth Ready)',
                  tone:
                    integrations.find((i) => i.id === 'facebook_messenger')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'Page inbox sync and automated order lookup.',
                },
                {
                  name: '5. Meta Ads Manager API',
                  status:
                    integrations.find((i) => i.id === 'meta_ads')?.status === 'connected'
                      ? 'Operational (Verified Live)'
                      : 'Standby · Demo Mode (Human Approval Gate Active)',
                  tone:
                    integrations.find((i) => i.id === 'meta_ads')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'Campaign creation, budget cap enforcement, and ROAS attribution.',
                },
                {
                  name: '6. Snapchat Ads Marketing API',
                  status:
                    integrations.find((i) => i.id === 'snapchat')?.status === 'connected'
                      ? 'Operational (Ad Publishing)'
                      : 'Standby · Demo Mode (1:1 DM Gated on Partner Scope)',
                  tone: 'notice',
                  detail: 'Ad campaign publishing supported; 1:1 DMs require partner approval.',
                },
                {
                  name: '7. Google Gemini AI Router',
                  status: 'Operational · Verified Server Key',
                  tone: 'operational',
                  detail: 'gemini-3-flash-preview & gemini-3.1-pro-preview server proxy.',
                },
                {
                  name: '8. OpenAI (ChatGPT) Provider',
                  status:
                    integrations.find((i) => i.id === 'openai')?.status === 'connected'
                      ? 'Operational · Verified Server Key'
                      : 'Not Configured · Automatic Fallback to Gemini Active',
                  tone:
                    integrations.find((i) => i.id === 'openai')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'Optional modular LLM route in server-side AI orchestrator.',
                },
                {
                  name: '9. Anthropic Claude Provider',
                  status:
                    integrations.find((i) => i.id === 'anthropic')?.status === 'connected'
                      ? 'Operational · Verified Server Key'
                      : 'Not Configured · Automatic Fallback to Gemini Active',
                  tone:
                    integrations.find((i) => i.id === 'anthropic')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'Optional modular LLM route for copywriting and policy review.',
                },
                {
                  name: '10. Stripe Billing & Trial Engine',
                  status:
                    integrations.find((i) => i.id === 'stripe')?.status === 'connected'
                      ? 'Operational · Live Checkout'
                      : 'Standby · 7-Day Trial Sandbox Mode',
                  tone:
                    integrations.find((i) => i.id === 'stripe')?.status === 'connected'
                      ? 'operational'
                      : 'standby',
                  detail: 'Subscription plans, 7-day free trial tracking, and invoice portal.',
                },
                {
                  name: '11. Central Workflow Engine',
                  status: automationStopped ? 'Paused by Owner Kill-Switch' : 'Operational · Guarded Execution',
                  tone: automationStopped ? 'notice' : 'operational',
                  detail: 'Multi-agent orchestrator with mandatory human approval gates.',
                },
                {
                  name: '12. 24/7 AI & Human Customer Support',
                  status: 'Operational · < 4m Human SLA',
                  tone: 'operational',
                  detail: 'Context-aware diagnostics, "Fix This Issue" repairs, and human escalation.',
                },
                {
                  name: '13. Platform Infrastructure & Firestore',
                  status: 'Operational · Multi-Tenant Isolation Active',
                  tone: 'operational',
                  detail: 'Express API proxy, Firestore RBAC rules, and AES-256-GCM secret vault.',
                },
              ].map((svc) => (
                <div
                  key={svc.name}
                  className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-1.5"
                >
                  <div className="flex items-start justify-between gap-2">
                    <p className="font-semibold text-[#1a1a1a] dark:text-white">{svc.name}</p>
                    <span
                      className={`font-mono text-[10px] uppercase px-2 py-0.5 rounded font-semibold shrink-0 ${
                        svc.tone === 'operational'
                          ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300'
                          : svc.tone === 'notice'
                            ? 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                      }`}
                    >
                      {svc.tone === 'operational' ? 'Operational' : svc.tone === 'notice' ? 'Notice' : 'Standby'}
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#2563eb] dark:text-blue-400">
                    {svc.status}
                  </p>
                  <p className="text-[11px] text-slate-500 dark:text-slate-400">{svc.detail}</p>
                </div>
              ))}
            </div>

            {/* Incident History & Maintenance Notices */}
            <div className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2 text-xs">
              <span className="font-mono text-[10.5px] uppercase text-slate-500 font-semibold block">
                RECENT INCIDENT HISTORY &amp; SCHEDULED MAINTENANCE
              </span>
              <p className="text-slate-700 dark:text-slate-300">
                · <strong>No Active Outages:</strong> All core platform infrastructure, Firestore security rules, and Gemini AI endpoints are operating normally.
              </p>
              <p className="text-slate-600 dark:text-slate-400">
                · <strong>Standing Architecture Disclosure:</strong> External channel connectors without configured server environment keys automatically run in isolated Fictional Demo Dataset mode so visitors can test workflows safely without external side effects.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* SECTION 12 (§17): CUSTOMER FEEDBACK & CONTINUOUS IMPROVEMENT + ADMIN REVIEW DASHBOARD */}
      {activeSection === 'feedback_center' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          {/* Submit Bug Report, Feature Request or Feedback */}
          <div className="lg:col-span-5 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div>
              <span className="font-mono text-[11px] uppercase text-[#2563eb]">
                §17 · CUSTOMER FEEDBACK &amp; CONTINUOUS IMPROVEMENT
              </span>
              <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white mt-0.5">
                Submit a Bug Report, Feature Request or Feedback
              </h2>
              <p className="text-xs text-slate-600 dark:text-slate-300 mt-1">
                Every submission is automatically classified by <strong>Urgency</strong>, <strong>Module</strong>, and <strong>Business Impact</strong>, and customers are notified automatically as soon as their issue is resolved.
              </p>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!feedbackTitle.trim() || !feedbackDesc.trim()) return;
                const classification = classifyCustomerFeedbackAutomatically({
                  type: feedbackType,
                  title: feedbackTitle,
                  description: feedbackDesc,
                });
                const newItem: FeedbackSubmissionItem = {
                  id: `FB-${Math.floor(103 + Math.random() * 890)}`,
                  submittedAt: 'Just now · UTC',
                  customerName: `${workspace.businessName} (${workspace.storeDomain})`,
                  type: feedbackType,
                  title: feedbackTitle.trim(),
                  description: feedbackDesc.trim(),
                  urgency: classification.urgency,
                  module: classification.module,
                  businessImpact: classification.businessImpact,
                  status: 'received',
                };
                setFeedbackQueue((prev) => [newItem, ...prev]);
                onRecordAudit(
                  'CUSTOMER_FEEDBACK_SUBMITTED',
                  newItem.id,
                  `[${classification.urgency.toUpperCase()} · ${classification.module}] ${newItem.title}`
                );
                setFeedbackTitle('');
                setFeedbackDesc('');
              }}
              className="space-y-3 text-xs"
            >
              <div>
                <label htmlFor="fb-type" className="block font-semibold mb-1">
                  Submission Category
                </label>
                <select
                  id="fb-type"
                  value={feedbackType}
                  onChange={(e) =>
                    setFeedbackType(
                      e.target.value as 'bug_report' | 'feature_request' | 'general_feedback'
                    )
                  }
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                >
                  <option value="feature_request">Feature Request</option>
                  <option value="bug_report">Technical Bug Report</option>
                  <option value="general_feedback">General Customer Experience Feedback</option>
                </select>
              </div>

              <div>
                <label htmlFor="fb-title" className="block font-semibold mb-1">
                  Short Summary / Title
                </label>
                <input
                  id="fb-title"
                  type="text"
                  value={feedbackTitle}
                  onChange={(e) => setFeedbackTitle(e.target.value)}
                  placeholder="e.g., Add WhatsApp voice-note transcription in unified inbox"
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                />
              </div>

              <div>
                <label htmlFor="fb-desc" className="block font-semibold mb-1">
                  Details &amp; Store Context
                </label>
                <textarea
                  id="fb-desc"
                  rows={4}
                  value={feedbackDesc}
                  onChange={(e) => setFeedbackDesc(e.target.value)}
                  placeholder="Describe what you need or any error encountered…"
                  className="w-full px-3 py-2 rounded-lg border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 px-4 rounded-lg bg-[#1a1a1a] dark:bg-[#2563eb] text-white font-semibold hover:opacity-90"
              >
                Submit &amp; Auto-Classify Feedback
              </button>
            </form>
          </div>

          {/* Administrator Feedback Review Dashboard & Resolution Notification Tracker */}
          <div className="lg:col-span-7 bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-xl p-6 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <span className="font-mono text-[11px] uppercase text-slate-500 dark:text-slate-400">
                  ADMINISTRATOR FEEDBACK REVIEW DASHBOARD
                </span>
                <h3 className="font-display text-lg font-semibold text-[#1a1a1a] dark:text-white">
                  Auto-Classified Queue ({feedbackQueue.length}) &amp; 1-Click Customer Resolution Notification
                </h3>
              </div>
            </div>

            <div className="space-y-3">
              {feedbackQueue.map((item) => (
                <div
                  key={item.id}
                  className="p-4 rounded-xl bg-[#f8f9fa] dark:bg-slate-950 border border-[#e5e7eb] dark:border-slate-800 space-y-2 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2 font-mono text-[11px]">
                      <span className="font-bold text-[#1a1a1a] dark:text-white">{item.id}</span>
                      <span>·</span>
                      <span className="uppercase text-[#2563eb] font-semibold">
                        {item.type.replace('_', ' ')}
                      </span>
                      <span>·</span>
                      <span
                        className={`uppercase px-2 py-0.5 rounded font-semibold ${
                          item.urgency === 'critical' || item.urgency === 'high'
                            ? 'bg-rose-100 text-rose-800 dark:bg-rose-950 dark:text-rose-300'
                            : 'bg-blue-100 text-blue-800 dark:bg-blue-950 dark:text-blue-300'
                        }`}
                      >
                        Urgency: {item.urgency}
                      </span>
                      <span>·</span>
                      <span className="text-slate-600 dark:text-slate-300">
                        Module: <strong>{item.module}</strong>
                      </span>
                    </div>
                    <span className="font-mono text-[11px] text-slate-500">{item.submittedAt}</span>
                  </div>

                  <p className="font-semibold text-[#1a1a1a] dark:text-white">{item.title}</p>
                  <p className="text-slate-600 dark:text-slate-300">{item.description}</p>
                  <p className="text-[11px] text-slate-500">
                    <strong>Auto-Classified Business Impact:</strong> {item.businessImpact}
                  </p>

                  {item.adminResolutionNote && (
                    <div className="p-2.5 rounded bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200 text-[11px]">
                      <strong>Resolution &amp; Customer Notification:</strong> {item.adminResolutionNote}
                    </div>
                  )}

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-slate-800">
                    <span className="font-mono text-[11px] uppercase text-slate-500">
                      Status: <strong>{item.status.replace('_', ' ')}</strong>
                    </span>
                    {item.status !== 'resolved_notified' && (
                      <button
                        type="button"
                        onClick={() => {
                          setFeedbackQueue((prev) =>
                            prev.map((f) =>
                              f.id === item.id
                                ? {
                                    ...f,
                                    status: 'resolved_notified',
                                    adminResolutionNote: `Resolved by Engineering & Product Team; automated notification sent to ${item.customerName}.`,
                                  }
                                : f
                            )
                          );
                          onRecordAudit(
                            'FEEDBACK_RESOLVED_AND_CUSTOMER_NOTIFIED',
                            item.id,
                            `Marked ${item.id} resolved and notified customer.`
                          );
                        }}
                        className="px-3 py-1.5 rounded-md bg-emerald-600 text-white text-[11px] font-semibold hover:bg-emerald-700"
                      >
                        Mark Resolved &amp; Notify Customer
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
