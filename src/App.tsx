import React, { useEffect, useMemo, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  BarChart3,
  BellRing,
  Bot,
  Box,
  Briefcase,
  ChevronDown,
  ChevronUp,
  Cpu,
  CreditCard,
  GitBranch,
  Globe,
  HeartPulse,
  Inbox,
  LayoutDashboard,
  LifeBuoy,
  LogOut,
  Megaphone,
  Menu,
  Moon,
  Package,
  Plug,
  Settings,
  Shield,
  ShoppingBag,
  ShoppingCart,
  Sparkles,
  Sun,
  Users,
  Workflow,
  X,
} from 'lucide-react';
import { ErrorBoundary } from './components/ErrorBoundary';
import { FloatingStoreRescueWidget } from './components/FloatingStoreRescueWidget';
import { PWAInstallButton } from './components/PWAInstallButton';
import { SystemControlWorkflowMap } from './components/SystemControlWorkflowMap';
import { WebsiteProblemSolverPanel } from './components/WebsiteProblemSolverPanel';
import {
  INITIAL_AUDIT_LOGS,
  INITIAL_CAMPAIGNS,
  INITIAL_CONVERSATIONS,
  INITIAL_CUSTOMERS,
  INITIAL_DISCOUNTS,
  INITIAL_ORDERS,
  INITIAL_PLANS,
  INITIAL_PRODUCTS,
  INITIAL_TEAM,
  INITIAL_TENANTS,
  INITIAL_WORKFLOWS,
  INITIAL_WORKSPACE,
} from './lib/demoData';
import {
  appendWorkspaceAuditLog,
  loadWorkspaceSnapshot,
  persistWorkspaceSnapshot,
  signInWithGooglePopup,
  signOutUser,
  subscribeAuth,
  testFirestoreConnection,
} from './lib/firebase';
import { t } from './lib/i18n';
import type {
  AdCampaign,
  AuditEntry,
  AutomationWorkflow,
  Conversation,
  Customer,
  DiscountCode,
  IntegrationDescriptorClient,
  LanguageCode,
  Order,
  PlanConfig,
  Product,
  TeamMember,
  TenantOverview,
  ThemeMode,
  UserRole,
  WorkspaceConfig,
} from './types/saas';
import { AdStudioView } from './views/AdStudioView';
import { AiStudioLabView } from './views/AiStudioLabView';
import { AnalyticsView } from './views/AnalyticsView';
import { AutomationView } from './views/AutomationView';
import { CareerAiView } from './views/CareerAiView';
import { CommandCenterView } from './views/CommandCenterView';
import { ConsultantView } from './views/ConsultantView';
import { CustomerSupportTrustDashboard } from './views/CustomerSupportTrustDashboard';
import { InboxView } from './views/InboxView';
import { IntegrationsView } from './views/IntegrationsView';
import { OnboardingWizard } from './views/OnboardingWizard';
import { OverviewView } from './views/OverviewView';
import { PublicSite } from './views/PublicSite';
import { StoreView } from './views/StoreView';
import { SuperAdminView } from './views/SuperAdminView';
import { BillingView, SettingsView, TeamView } from './views/TeamBillingSettingsView';

type AppMode = 'public' | 'onboarding' | 'dashboard';
type DashboardTab =
  | 'command_center'
  | 'career_ai'
  | 'support_trust_hub'
  | 'problem_solver'
  | 'ai_studio_lab'
  | 'workflow_map'
  | 'overview'
  | 'assistant'
  | 'inbox'
  | 'ad_studio'
  | 'campaigns'
  | 'automation'
  | 'shopify'
  | 'products'
  | 'orders'
  | 'customers'
  | 'analytics'
  | 'integrations'
  | 'team'
  | 'billing'
  | 'settings'
  | 'super_admin';

export default function App() {
  const initialAutoStart = useMemo(() => {
    if (typeof window === 'undefined') return false;
    return new URLSearchParams(window.location.search).get('autostart') === '1';
  }, []);

  const initialTab = useMemo<DashboardTab>(() => {
    if (typeof window === 'undefined') return 'overview';
    const param = new URLSearchParams(window.location.search).get('tab');
    const validTabs: DashboardTab[] = [
      'overview',
      'command_center',
      'career_ai',
      'support_trust_hub',
      'problem_solver',
      'ai_studio_lab',
      'workflow_map',
      'assistant',
      'inbox',
      'ad_studio',
      'campaigns',
      'automation',
      'shopify',
      'products',
      'orders',
      'customers',
      'analytics',
      'integrations',
      'team',
      'billing',
      'settings',
      'super_admin',
    ];
    if (param && validTabs.includes(param as DashboardTab)) {
      return param as DashboardTab;
    }
    return 'overview';
  }, []);

  const [appMode, setAppMode] = useState<AppMode>(
    initialAutoStart ||
      (typeof window !== 'undefined' && new URLSearchParams(window.location.search).has('tab'))
      ? 'dashboard'
      : 'public'
  );
  const [activeTab, setActiveTab] = useState<DashboardTab>(initialTab);
  const [commandSubTabReq, setCommandSubTabReq] = useState<
    'operations' | 'builder' | 'approvals' | 'agents' | 'assistant_voice' | 'creative_studio' | undefined
  >(undefined);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [advancedMenuOpen, setAdvancedMenuOpen] = useState(false);
  const [adminAlertBanner, setAdminAlertBanner] = useState<string | null>(
    '[ADMIN ALERT · HIGH] Ticket TKT-4100: Order #YH-1041 (Omar Al-Farsi) is paid ($434) and unfulfilled after 48h. Customer requested tracking & express dispatch.'
  );
  const [openSupportTicketCount, setOpenSupportTicketCount] = useState<number>(1);

  // Theme & Language (RTL) — Default to Clean Light SaaS
  const [theme, setTheme] = useState<ThemeMode>('light');
  const [lang, setLang] = useState<LanguageCode>('en');

  // Firebase Auth State
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  // Core SaaS Workspace State (Yahivo demonstration store by default)
  const [workspace, setWorkspace] = useState<WorkspaceConfig>(INITIAL_WORKSPACE);
  const [products, setProducts] = useState<Product[]>(INITIAL_PRODUCTS);
  const [orders, setOrders] = useState<Order[]>(INITIAL_ORDERS);
  const [customers, setCustomers] = useState<Customer[]>(INITIAL_CUSTOMERS);
  const [discounts, setDiscounts] = useState<DiscountCode[]>(INITIAL_DISCOUNTS);
  const [conversations, setConversations] = useState<Conversation[]>(INITIAL_CONVERSATIONS);
  const [campaigns, setCampaigns] = useState<AdCampaign[]>(INITIAL_CAMPAIGNS);
  const [workflows, setWorkflows] = useState<AutomationWorkflow[]>(INITIAL_WORKFLOWS);
  const [team, setTeam] = useState<TeamMember[]>(INITIAL_TEAM);
  const [plans, setPlans] = useState<PlanConfig[]>(INITIAL_PLANS);
  const [auditLogs, setAuditLogs] = useState<AuditEntry[]>(INITIAL_AUDIT_LOGS);
  const [tenants, setTenants] = useState<TenantOverview[]>(INITIAL_TENANTS);
  const [featureFlags, setFeatureFlags] = useState<Record<string, boolean>>({
    ai_advertising_studio: true,
    marketing_automation: true,
    ai_business_consultant: true,
    snapchat_ads_module: true,
    whatsapp_cloud_module: true,
    website_chat_widget: true,
  });

  // Live server-verified integrations status
  const [integrations, setIntegrations] = useState<IntegrationDescriptorClient[]>([]);
  const [integrationsLoading, setIntegrationsLoading] = useState(false);

  // Sync HTML class & dir attributes
  useEffect(() => {
    document.documentElement.classList.toggle('dark', theme === 'dark');
  }, [theme]);

  useEffect(() => {
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  // Boot Firebase connection check + auth listener + live integrations status
  useEffect(() => {
    testFirestoreConnection();
    const unsub = subscribeAuth((user) => {
      setAuthUser(user);
      if (user && user.emailVerified) {
        const tenantWsId = `ws-${user.uid}`;
        loadWorkspaceSnapshot(tenantWsId).then((saved) => {
          if (saved) {
            setWorkspace((prev) => ({
              ...prev,
              id: saved.id,
              businessName: saved.businessName,
              storeDomain: saved.storeDomain,
              aiProvider: saved.aiProvider,
              aiMode: saved.aiMode,
              shippingPolicy: saved.shippingPolicy ?? prev.shippingPolicy,
              returnPolicy: saved.returnPolicy ?? prev.returnPolicy,
              brandVoice: saved.brandVoice ?? prev.brandVoice,
            }));
          }
        });
      }
    });
    refreshIntegrations();
    return () => unsub();
  }, []);

  const refreshIntegrations = async () => {
    setIntegrationsLoading(true);
    try {
      const res = await fetch('/api/integrations/status');
      if (res.ok) {
        const json = await res.json();
        if (Array.isArray(json.integrations)) {
          setIntegrations(json.integrations);
        }
      }
    } catch {
      // Keep current list on transient error
    } finally {
      setIntegrationsLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    setAuthBusy(true);
    setAuthError(null);
    try {
      await signInWithGooglePopup();
      setAppMode('dashboard');
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'Google sign-in was cancelled or blocked. You can still use the interactive Yahivo demo workspace.'
      );
    } finally {
      setAuthBusy(false);
    }
  };

  const handleSignOut = async () => {
    try {
      await signOutUser();
    } finally {
      setAppMode('public');
    }
  };

  const recordAudit = (action: string, target: string, details: string) => {
    const actor = authUser?.displayName || authUser?.email || 'Workspace Owner';
    const entry: AuditEntry = {
      id: `aud-${Date.now().toString(36)}`,
      timestamp: new Date().toISOString().replace('T', ' ').slice(0, 16) + ' UTC',
      actor,
      role: authUser?.email === 'yahyahamdieh50@gmail.com' ? 'super_admin' : 'business_owner',
      action,
      target,
      details,
    };
    setAuditLogs((prev) => [entry, ...prev]);
    appendWorkspaceAuditLog({ workspaceId: workspace.id, action, target, details });
  };

  const handleSyncLiveShopify = async (): Promise<string> => {
    try {
      const res = await fetch('/api/shopify/sync', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ shopDomain: workspace.storeDomain }),
      });
      const json = await res.json();
      if (!res.ok || !json.connected) {
        return (
          json.error ||
          'Shopify Admin API is not configured on the server. Continuing with clearly labeled Yahivo demonstration data.'
        );
      }
      if (Array.isArray(json.products) && json.products.length > 0) {
        setProducts(
          json.products.map((p: Product) => ({
            ...p,
            cost: null,
            collection: 'Shopify Synced',
            unitsSold30d: 0,
            revenue30d: 0,
          }))
        );
      }
      if (Array.isArray(json.orders) && json.orders.length > 0) {
        setOrders(
          json.orders.map((o: Order & { trackingCarrier?: string | null }) => ({
            id: o.id,
            orderNumber: o.orderNumber,
            customerId: o.id,
            customerName: o.customerName || `Shopify ${o.orderNumber}`,
            customerEmail: o.customerEmail || '',
            country: o.country || 'International',
            items: Array.isArray(o.items) ? o.items : [],
            subtotal: Number(o.subtotal || o.total || 0),
            shippingCost: Number(o.shippingCost || 0),
            paymentFee: 0,
            refundAmount: Number(o.refundAmount || 0),
            total: Number(o.total || 0),
            fulfillmentStatus: o.fulfillmentStatus || 'unfulfilled',
            financialStatus: o.financialStatus || 'pending',
            trackingCode: o.trackingCode || undefined,
            createdAt: o.createdAt || new Date().toISOString(),
            channel: 'online_store',
          }))
        );
      }
      setWorkspace((w) => ({ ...w, isDemoData: false, storeDomain: json.shopDomain }));
      recordAudit(
        'SHOPIFY_LIVE_SYNC',
        json.shopDomain,
        `Synced ${json.products?.length || 0} Storefront products & ${json.orders?.length || 0} Admin orders.`
      );
      const warnSuffix =
        Array.isArray(json.warnings) && json.warnings.length > 0
          ? ` Note: ${json.warnings.join(' ')}`
          : '';
      return `Live sync complete from ${json.shopDomain} (${json.products?.length || 0} Storefront products, ${json.orders?.length || 0} Admin orders).${warnSuffix}`;
    } catch {
      return 'Could not connect to server Shopify sync endpoint.';
    }
  };

  const handleSaveWorkspaceToFirestore = async (): Promise<string> => {
    if (!authUser) {
      return 'Settings updated for this session. Sign in with Google (Firebase Auth) to persist changes to Firestore across devices.';
    }
    const tenantWsId = `ws-${authUser.uid}`;
    try {
      await persistWorkspaceSnapshot({
        workspaceId: tenantWsId,
        businessName: workspace.businessName,
        storeDomain: workspace.storeDomain,
        aiProvider: workspace.aiProvider,
        aiMode: workspace.aiMode,
        shippingPolicy: workspace.shippingPolicy,
        returnPolicy: workspace.returnPolicy,
        brandVoice: workspace.brandVoice,
      });
      setWorkspace((w) => ({ ...w, id: tenantWsId }));
      recordAudit('WORKSPACE_SETTINGS_SAVED', tenantWsId, 'Persisted workspace policies and AI configuration to Firestore.');
      return 'Workspace settings saved to Firestore.';
    } catch (err) {
      return err instanceof Error ? err.message : 'Failed to save workspace settings.';
    }
  };

  const unreadInboxCount = conversations.reduce((s, c) => s + c.unreadCount, 0);

  const sidebarGroups: {
    title: string;
    items: {
      id: DashboardTab;
      labelKey: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
    }[];
  }[] = [
    {
      title: 'Business Automation',
      items: [
        { id: 'overview', labelKey: 'overview', icon: LayoutDashboard },
        { id: 'command_center', labelKey: 'commandCenter', icon: Cpu },
      ],
    },
    {
      title: 'E-commerce Management',
      items: [
        { id: 'shopify', labelKey: 'shopifyStore', icon: ShoppingBag },
        { id: 'products', labelKey: 'products', icon: Package },
        { id: 'orders', labelKey: 'orders', icon: ShoppingCart },
        { id: 'customers', labelKey: 'customers', icon: Users },
      ],
    },
    {
      title: 'Customer Communication',
      items: [
        { id: 'inbox', labelKey: 'unifiedInbox', icon: Inbox, badge: unreadInboxCount },
        { id: 'support_trust_hub', labelKey: 'supportTrustHub', icon: HeartPulse },
      ],
    },
    {
      title: 'Marketing and Advertising',
      items: [
        { id: 'ad_studio', labelKey: 'adStudio', icon: Sparkles },
        { id: 'campaigns', labelKey: 'campaigns', icon: Megaphone },
      ],
    },
    {
      title: 'Career Assistant',
      items: [{ id: 'career_ai', labelKey: 'careerAi', icon: Briefcase }],
    },
    {
      title: 'Workflow Automation',
      items: [
        { id: 'automation', labelKey: 'automation', icon: Workflow },
        { id: 'workflow_map', labelKey: 'workflowMap', icon: GitBranch },
      ],
    },
    {
      title: 'Reports and Analytics',
      items: [
        { id: 'analytics', labelKey: 'analytics', icon: BarChart3 },
        { id: 'assistant', labelKey: 'aiAssistant', icon: Bot },
      ],
    },
    {
      title: 'Integrations',
      items: [{ id: 'integrations', labelKey: 'integrations', icon: Plug }],
    },
    {
      title: 'Account and Billing',
      items: [
        { id: 'billing', labelKey: 'billing', icon: CreditCard },
        { id: 'team', labelKey: 'team', icon: Users },
        { id: 'settings', labelKey: 'settings', icon: Settings },
      ],
    },
    {
      title: 'Help and Support',
      items: [
        { id: 'problem_solver', labelKey: 'problemSolver', icon: LifeBuoy, badge: openSupportTicketCount },
      ],
    },
  ];

  const advancedItems: {
    id: DashboardTab;
    labelKey: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'ai_studio_lab', labelKey: 'aiStudioLab', icon: Box },
    { id: 'super_admin', labelKey: 'superAdmin', icon: Shield },
  ];

  const sidebarItems = [...sidebarGroups.flatMap((g) => g.items), ...advancedItems];

  const activeNavMeta = sidebarItems.find((i) => i.id === activeTab) || sidebarItems[0];
  const activeGroupMeta =
    sidebarGroups.find((g) => g.items.some((i) => i.id === activeTab))?.title || 'Advanced & Admin';

  const handleAdminAlertChange = (banner: string | null, count: number) => {
    setAdminAlertBanner(banner);
    setOpenSupportTicketCount(count);
  };

  if (appMode === 'public') {
    return (
      <ErrorBoundary>
        <PublicSite
          lang={lang}
          theme={theme}
          plans={plans}
          onToggleLang={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
          onToggleTheme={() => setTheme((m) => (m === 'light' ? 'dark' : 'light'))}
          onEnterDemoDashboard={(targetTab) => {
            if (targetTab) {
              setActiveTab(targetTab as DashboardTab);
            }
            setAppMode('dashboard');
          }}
          onStartOnboarding={() => setAppMode('onboarding')}
          onGoogleSignIn={handleGoogleSignIn}
          authBusy={authBusy}
          authError={authError}
        />
      </ErrorBoundary>
    );
  }

  if (appMode === 'onboarding') {
    return (
      <ErrorBoundary>
        <OnboardingWizard
          workspace={workspace}
          plans={plans}
          isSignedIn={Boolean(authUser)}
          onGoogleSignIn={handleGoogleSignIn}
          onExit={() => setAppMode('dashboard')}
          onComplete={(patch) => {
            setWorkspace((w) => ({ ...w, ...patch }));
            recordAudit('ONBOARDING_COMPLETED', workspace.id, `Activated 7-day trial on ${patch.planTier || workspace.planTier} tier.`);
            setAppMode('dashboard');
          }}
        />
      </ErrorBoundary>
    );
  }

  if (activeTab === 'workflow_map') {
    return (
      <ErrorBoundary>
        <SystemControlWorkflowMap
          workspace={workspace}
          integrations={integrations}
          onBackToDashboard={() => setActiveTab('command_center')}
          onNavigateTab={(target) => {
            if (target.startsWith('command_center:')) {
              const sub = target.split(':')[1] as
                | 'operations'
                | 'builder'
                | 'approvals'
                | 'agents'
                | 'assistant_voice'
                | 'creative_studio';
              setCommandSubTabReq(sub);
              setActiveTab('command_center');
            } else {
              setActiveTab(target as DashboardTab);
            }
          }}
          onRecordAudit={recordAudit}
        />
      </ErrorBoundary>
    );
  }

  return (
    <ErrorBoundary>
      <div className="min-h-screen flex bg-slate-50 dark:bg-slate-950 text-slate-900 dark:text-slate-100">
        {/* Clean Commercial SaaS Desktop Sidebar */}
        <aside className="hidden lg:flex w-64 shrink-0 flex-col border-e border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 sticky top-0 h-screen">
          <div className="h-16 px-5 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => setAppMode('public')}
              className="flex items-center gap-2.5 text-left group"
            >
              <img
                src="/assets/aistudio/LOGO_Final-removebg-preview_55092bfa.png"
                alt="YahivoWorkflow"
                className="w-7 h-7 object-contain shrink-0"
              />
              <span className="font-display text-base font-bold tracking-tight text-slate-900 dark:text-white group-hover:text-blue-700 dark:group-hover:text-blue-400 transition-colors">
                {t(lang, 'brand')}
              </span>
            </button>
          </div>

          <nav aria-label="Workspace navigation" className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
            {sidebarGroups.map((group) => (
              <div key={group.title} className="space-y-1">
                <div className="px-2.5 text-[11px] font-semibold text-slate-400 dark:text-slate-500 tracking-wide">
                  {group.title}
                </div>
                <div className="space-y-0.5">
                  {group.items.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center justify-between gap-2 px-2.5 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-white'
                        }`}
                      >
                        <span className="flex items-center gap-2.5 truncate">
                          <Icon
                            className={`w-4 h-4 shrink-0 ${
                              isActive ? 'text-blue-700 dark:text-blue-400' : 'text-slate-400 dark:text-slate-500'
                            }`}
                          />
                          <span className="truncate">{t(lang, item.labelKey)}</span>
                        </span>
                        {item.badge && item.badge > 0 ? (
                          <span
                            className={`font-mono text-[11px] tabular-nums px-1.5 py-0.5 rounded-md ${
                              isActive
                                ? 'bg-blue-700 text-white'
                                : 'bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-300'
                            }`}
                          >
                            {item.badge}
                          </span>
                        ) : null}
                      </button>
                    );
                  })}
                </div>
              </div>
            ))}

            {/* Separate Advanced & Admin Technical Tools */}
            <div className="pt-2 border-t border-slate-200 dark:border-slate-800">
              <button
                type="button"
                onClick={() => setAdvancedMenuOpen((v) => !v)}
                className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-medium text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
              >
                <span>Advanced &amp; Admin Tools</span>
                {advancedMenuOpen ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
              </button>
              {advancedMenuOpen && (
                <div className="mt-1 space-y-0.5">
                  {advancedItems.map((item) => {
                    const Icon = item.icon;
                    const isActive = activeTab === item.id;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => setActiveTab(item.id)}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-[13px] transition-colors whitespace-nowrap ${
                          isActive
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-300 font-medium hover:bg-slate-100 dark:hover:bg-slate-800'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0 text-slate-400" />
                        <span className="truncate">{t(lang, item.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </nav>

          <div className="p-3.5 border-t border-slate-200 dark:border-slate-800 space-y-2 bg-slate-50/70 dark:bg-slate-900">
            <button
              type="button"
              onClick={() => setAppMode('onboarding')}
              className="w-full py-2 px-3 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors flex items-center justify-center gap-1.5"
            >
              <span>Connect Your Store →</span>
            </button>
            <button
              type="button"
              onClick={() => (authUser ? handleSignOut() : setAppMode('public'))}
              className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>{authUser ? 'Sign Out' : t(lang, 'publicSite')}</span>
            </button>
          </div>
        </aside>

        {/* Mobile Sidebar Drawer */}
        {mobileMenuOpen && (
          <div className="fixed inset-0 z-50 lg:hidden flex">
            <div className="w-72 bg-white dark:bg-slate-900 border-e border-slate-200 dark:border-slate-800 flex flex-col">
              <div className="h-16 px-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <img
                    src="/assets/aistudio/LOGO_Final-removebg-preview_55092bfa.png"
                    alt="YahivoWorkflow"
                    className="w-6 h-6 object-contain"
                  />
                  <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                    {t(lang, 'brand')}
                  </span>
                </div>
                <button
                  type="button"
                  aria-label="Close navigation menu"
                  onClick={() => setMobileMenuOpen(false)}
                  className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <nav className="flex-1 overflow-y-auto p-3.5 space-y-4">
                {sidebarGroups.map((group) => (
                  <div key={group.title} className="space-y-1">
                    <div className="px-2 text-[11px] font-semibold text-slate-400">{group.title}</div>
                    {group.items.map((item) => {
                      const Icon = item.icon;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => {
                            setActiveTab(item.id);
                            setMobileMenuOpen(false);
                          }}
                          className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium ${
                            activeTab === item.id
                              ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          <Icon className="w-4 h-4 shrink-0" />
                          <span>{t(lang, item.labelKey)}</span>
                        </button>
                      );
                    })}
                  </div>
                ))}
                <div className="pt-2 border-t border-slate-200 dark:border-slate-800 space-y-1">
                  <div className="px-2 text-[11px] font-semibold text-slate-400">Advanced &amp; Admin</div>
                  {advancedItems.map((item) => {
                    const Icon = item.icon;
                    return (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => {
                          setActiveTab(item.id);
                          setMobileMenuOpen(false);
                        }}
                        className={`w-full flex items-center gap-2.5 px-2.5 py-2 rounded-lg text-xs font-medium ${
                          activeTab === item.id
                            ? 'bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-semibold'
                            : 'text-slate-600 dark:text-slate-300'
                        }`}
                      >
                        <Icon className="w-4 h-4 shrink-0" />
                        <span>{t(lang, item.labelKey)}</span>
                      </button>
                    );
                  })}
                </div>
              </nav>
            </div>
            <button
              type="button"
              aria-label="Dismiss menu overlay"
              onClick={() => setMobileMenuOpen(false)}
              className="flex-1 bg-slate-900/40 backdrop-blur-[1px]"
            />
          </div>
        )}

        {/* Main Workspace Column */}
        <div className="flex-1 min-w-0 flex flex-col">
          {/* Clean Commercial Top Header */}
          <header className="sticky top-0 z-30 h-16 px-4 sm:px-8 border-b border-slate-200 dark:border-slate-800 bg-white/95 dark:bg-slate-900/95 backdrop-blur flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 min-w-0 flex-1">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden p-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 shrink-0"
              >
                <Menu className="w-4 h-4" />
              </button>
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 min-w-0">
                  <h1 className="font-display text-base sm:text-lg font-semibold text-slate-900 dark:text-white truncate">
                    {t(lang, activeNavMeta.labelKey)}
                  </h1>
                  <span className="hidden md:inline text-xs text-slate-400">·</span>
                  <span className="hidden md:inline text-xs text-slate-500 dark:text-slate-400 truncate">
                    {activeGroupMeta} · {workspace.storeDomain}
                    {workspace.isDemoData ? ' (Demo Store)' : ''}
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <PWAInstallButton />
              <button
                type="button"
                aria-label="Toggle language English or Arabic RTL"
                onClick={() => setLang((l) => (l === 'en' ? 'ar' : 'en'))}
                className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-xs font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 whitespace-nowrap shrink-0 transition-colors"
              >
                <Globe className="w-3.5 h-3.5 text-slate-500" />
                {lang === 'en' ? 'العربية' : 'EN'}
              </button>
              <button
                type="button"
                aria-label="Toggle dark or light theme"
                onClick={() => setTheme((m) => (m === 'light' ? 'dark' : 'light'))}
                className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 transition-colors"
              >
                {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
              </button>
              {authUser ? (
                <span className="hidden sm:inline text-xs text-slate-600 dark:text-slate-300 truncate max-w-[160px]">
                  {authUser.email}
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleGoogleSignIn}
                  disabled={authBusy}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 whitespace-nowrap shrink-0 transition-colors"
                >
                  {authBusy ? 'Signing In…' : (
                    <>
                      <span className="sm:hidden">Sign In</span>
                      <span className="hidden sm:inline">Sign In</span>
                    </>
                  )}
                </button>
              )}
            </div>
          </header>

          {/* Subtle Operational Alert Strip */}
          {adminAlertBanner && (
            <div className="px-4 sm:px-8 py-2.5 border-b border-amber-200 dark:border-amber-900/50 bg-amber-50 dark:bg-amber-950/30 text-xs text-amber-900 dark:text-amber-200 flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 min-w-0">
                <BellRing className="w-3.5 h-3.5 text-amber-700 dark:text-amber-400 shrink-0" />
                <span className="truncate">{adminAlertBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setActiveTab('problem_solver')}
                className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline whitespace-nowrap"
              >
                Review Ticket ({openSupportTicketCount} Open) →
              </button>
            </div>
          )}

          {/* Main Active View */}
          <main className="flex-1 p-5 sm:p-8 max-w-[1440px] w-full mx-auto">
            {activeTab === 'support_trust_hub' && (
              <CustomerSupportTrustDashboard
                workspace={workspace}
                theme={theme}
                products={products}
                orders={orders}
                customers={customers}
                discounts={discounts}
                conversations={conversations}
                campaigns={campaigns}
                workflows={workflows}
                plans={plans}
                integrations={integrations}
                auditLogs={auditLogs}
                onToggleTheme={() => setTheme((m) => (m === 'light' ? 'dark' : 'light'))}
                onUpdateWorkspace={(patch) => setWorkspace((w) => ({ ...w, ...patch }))}
                onUpdateOrder={(id, patch) =>
                  setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)))
                }
                onUpdateConversation={(id, updater) =>
                  setConversations((prev) => prev.map((c) => (c.id === id ? updater(c) : c)))
                }
                onUpdateCampaign={(id, updater) =>
                  setCampaigns((prev) => prev.map((c) => (c.id === id ? updater(c) : c)))
                }
                onUpdateWorkflow={(id, updater) =>
                  setWorkflows((prev) => prev.map((w) => (w.id === id ? updater(w) : w)))
                }
                onOpenFullProblemSolver={() => setActiveTab('problem_solver')}
                onStartOnboardingWizard={() => setAppMode('onboarding')}
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'command_center' && (
              <CommandCenterView
                workspace={workspace}
                integrations={integrations}
                requestedSubTab={commandSubTabReq}
                onNavigateTab={(tab) => setActiveTab(tab as DashboardTab)}
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'career_ai' && (
              <CareerAiView
                authUser={authUser}
                onNavigateTab={(tab) => setActiveTab(tab as DashboardTab)}
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'problem_solver' && (
              <WebsiteProblemSolverPanel
                workspace={workspace}
                products={products}
                orders={orders}
                discounts={discounts}
                onAdminAlertChange={handleAdminAlertChange}
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'ai_studio_lab' && (
              <AiStudioLabView
                workspace={workspace}
                products={products}
                orders={orders}
                discounts={discounts}
                campaigns={campaigns}
                onAdminAlertChange={handleAdminAlertChange}
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'overview' && (
              <OverviewView
                workspace={workspace}
                products={products}
                orders={orders}
                customers={customers}
                conversations={conversations}
                campaigns={campaigns}
                onNavigateTab={(tab) => setActiveTab(tab as DashboardTab)}
              />
            )}

            {activeTab === 'assistant' && (
              featureFlags.ai_business_consultant !== false ? (
                <ConsultantView
                  workspace={workspace}
                  products={products}
                  orders={orders}
                  customers={customers}
                  campaigns={campaigns}
                  onConsumeAiCredits={(credits) =>
                    setWorkspace((w) => ({ ...w, aiMonthlyUsed: w.aiMonthlyUsed + credits }))
                  }
                />
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-3">
                  <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    AI Business Consultant Disabled
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    This module is currently turned off in Super Admin runtime feature controls.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('super_admin')}
                    className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                  >
                    Open Super Admin Controls
                  </button>
                </div>
              )
            )}

            {activeTab === 'inbox' && (
              <InboxView
                workspace={workspace}
                conversations={conversations}
                products={products}
                orders={orders}
                customers={customers}
                onUpdateWorkspace={(patch) => setWorkspace((w) => ({ ...w, ...patch }))}
                onUpdateConversation={(id, updater) =>
                  setConversations((prev) => prev.map((c) => (c.id === id ? updater(c) : c)))
                }
                onConsumeAiCredits={(credits) =>
                  setWorkspace((w) => ({ ...w, aiMonthlyUsed: w.aiMonthlyUsed + credits }))
                }
                onRecordAudit={recordAudit}
              />
            )}

            {(activeTab === 'ad_studio' || activeTab === 'campaigns') && (
              featureFlags.ai_advertising_studio !== false ? (
                <AdStudioView
                  key={activeTab}
                  initialSection={activeTab === 'campaigns' ? 'campaigns' : 'studio'}
                  workspace={workspace}
                  products={products}
                  campaigns={campaigns}
                  integrations={integrations}
                  onAddCampaign={(camp) => setCampaigns((prev) => [camp, ...prev])}
                  onUpdateCampaign={(id, updater) =>
                    setCampaigns((prev) => prev.map((c) => (c.id === id ? updater(c) : c)))
                  }
                  onConsumeAiCredits={(credits) =>
                    setWorkspace((w) => ({ ...w, aiMonthlyUsed: w.aiMonthlyUsed + credits }))
                  }
                  onRecordAudit={recordAudit}
                />
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-3">
                  <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    AI Advertising Studio Disabled
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    This module is currently turned off in Super Admin runtime feature controls.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('super_admin')}
                    className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                  >
                    Open Super Admin Controls
                  </button>
                </div>
              )
            )}

            {activeTab === 'automation' && (
              featureFlags.marketing_automation !== false ? (
                <AutomationView
                  workflows={workflows}
                  onUpdateWorkflow={(id, updater) =>
                    setWorkflows((prev) => prev.map((w) => (w.id === id ? updater(w) : w)))
                  }
                  onRecordAudit={recordAudit}
                />
              ) : (
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-3">
                  <h2 className="font-display text-lg font-bold text-slate-950 dark:text-white">
                    Marketing Automation Engine Disabled
                  </h2>
                  <p className="text-sm text-slate-600 dark:text-slate-300">
                    This module is currently turned off in Super Admin runtime feature controls.
                  </p>
                  <button
                    type="button"
                    onClick={() => setActiveTab('super_admin')}
                    className="px-4 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800"
                  >
                    Open Super Admin Controls
                  </button>
                </div>
              )
            )}

            {(activeTab === 'shopify' ||
              activeTab === 'products' ||
              activeTab === 'orders' ||
              activeTab === 'customers') && (
              <StoreView
                key={activeTab}
                initialSubTab={
                  activeTab === 'orders'
                    ? 'orders'
                    : activeTab === 'customers'
                      ? 'customers'
                      : 'products'
                }
                workspace={workspace}
                products={products}
                orders={orders}
                customers={customers}
                discounts={discounts}
                onAddProduct={(p) => setProducts((prev) => [p, ...prev])}
                onUpdateProduct={(id, patch) =>
                  setProducts((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)))
                }
                onDeleteProduct={(id) => setProducts((prev) => prev.filter((p) => p.id !== id))}
                onBulkAdjustPrices={(pct) =>
                  setProducts((prev) =>
                    prev.map((p) => ({
                      ...p,
                      price: Math.max(1, Number((p.price * (1 + pct / 100)).toFixed(2))),
                    }))
                  )
                }
                onUpdateOrder={(id, patch) =>
                  setOrders((prev) => prev.map((o) => (o.id === id ? { ...o, ...patch } : o)))
                }
                onAddDiscount={(d) => setDiscounts((prev) => [d, ...prev])}
                onToggleDiscount={(id) =>
                  setDiscounts((prev) =>
                    prev.map((d) => (d.id === id ? { ...d, active: !d.active } : d))
                  )
                }
                onSyncLiveShopify={handleSyncLiveShopify}
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'analytics' && (
              <AnalyticsView
                workspace={workspace}
                products={products}
                orders={orders}
                customers={customers}
                campaigns={campaigns}
              />
            )}

            {activeTab === 'integrations' && (
              <IntegrationsView
                workspace={workspace}
                products={products}
                integrations={integrations}
                loading={integrationsLoading}
                onRefreshStatus={refreshIntegrations}
                onUpdateWorkspace={(patch) => setWorkspace((w) => ({ ...w, ...patch }))}
                onCaptureLead={(name, email) => {
                  const newCust: Customer = {
                    id: `cust-${Date.now().toString(36)}`,
                    name,
                    email,
                    phone: '—',
                    country: 'Storefront Visitor',
                    segment: 'New',
                    ordersCount: 0,
                    lifetimeValue: 0,
                    lastOrderAt: new Date().toISOString(),
                    marketingConsent: true,
                    whatsappOptIn: false,
                    preferredLanguage: lang,
                    notes: 'Captured via Website AI Chat Widget.',
                  };
                  setCustomers((prev) => [newCust, ...prev]);
                  recordAudit('WIDGET_LEAD_CAPTURED', email, `Lead "${name}" captured from Website Chat Widget.`);
                }}
              />
            )}

            {activeTab === 'team' && (
              <TeamView
                team={team}
                onAddMember={(m) => setTeam((prev) => [...prev, m])}
                onUpdateRole={(id, role: UserRole) =>
                  setTeam((prev) => prev.map((m) => (m.id === id ? { ...m, role } : m)))
                }
                onRecordAudit={recordAudit}
              />
            )}

            {activeTab === 'billing' && (
              <BillingView
                workspace={workspace}
                plans={plans}
                userEmail={authUser?.email || undefined}
                onSelectPlanLocally={(planId) => {
                  const picked = plans.find((p) => p.id === planId);
                  if (picked) {
                    setWorkspace((w) => ({
                      ...w,
                      planTier: planId,
                      aiMonthlyLimit: picked.aiMonthlyCredits,
                    }));
                    recordAudit('PLAN_PREVIEW_CHANGED', planId, `Switched demo workspace quota to ${picked.aiMonthlyCredits} AI credits/mo.`);
                  }
                }}
              />
            )}

            {activeTab === 'settings' && (
              <SettingsView
                workspace={workspace}
                auditLogs={auditLogs}
                onUpdateWorkspace={(patch) => setWorkspace((w) => ({ ...w, ...patch }))}
                onSaveToFirestore={handleSaveWorkspaceToFirestore}
              />
            )}

            {activeTab === 'super_admin' && (
              <SuperAdminView
                tenants={tenants}
                plans={plans}
                featureFlags={featureFlags}
                integrations={integrations}
                auditLogs={auditLogs}
                onUpdatePlan={(id, patch) => {
                  setPlans((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
                  recordAudit('PLAN_PRICING_UPDATED', id, `Super Admin updated plan configuration.`);
                }}
                onToggleFeatureFlag={(key) => {
                  setFeatureFlags((prev) => ({ ...prev, [key]: !prev[key] }));
                  recordAudit('FEATURE_FLAG_TOGGLED', key, `Super Admin toggled runtime feature flag.`);
                }}
                onToggleTenantStatus={(tenantId) => {
                  setTenants((prev) =>
                    prev.map((ten) =>
                      ten.id === tenantId
                        ? { ...ten, status: ten.status === 'suspended' ? 'active' : 'suspended' }
                        : ten
                    )
                  );
                  recordAudit('TENANT_STATUS_TOGGLED', tenantId, `Super Admin updated workspace status.`);
                }}
              />
            )}
          </main>

          {/* Clean Commercial Workspace Footer */}
          <footer className="px-5 sm:px-8 py-4 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 text-xs text-slate-500 dark:text-slate-400 flex flex-wrap items-center justify-between gap-3">
            <span>YahivoWorkflow Operations Platform</span>
            <span>Human approval governance active · All actions logged</span>
            <span>© 2026 YahivoWorkflow</span>
          </footer>

          {activeTab !== 'problem_solver' && (
            <FloatingStoreRescueWidget
              products={products}
              orders={orders}
              discounts={discounts}
              openAlertCount={openSupportTicketCount}
              onOpenFullSolver={() => setActiveTab('problem_solver')}
            />
          )}
        </div>
      </div>
    </ErrorBoundary>
  );
}
