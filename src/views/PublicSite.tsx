import React, { useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Briefcase,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  FileText,
  Globe,
  Inbox,
  Lock,
  Mail,
  Megaphone,
  Menu,
  Moon,
  Play,
  ShieldCheck,
  ShoppingBag,
  Sun,
  Workflow,
  X,
} from 'lucide-react';
import { calculateMonthlyAiBusinessSavings } from '../lib/customerExperienceTrust';
import type { LanguageCode, PlanConfig, ThemeMode } from '../types/saas';
import { PlatformLogo, type PlatformLogoId } from '../components/BrandLogos';
import { SafeImage } from '../components/SafeImage';
import { WelcomeVideoSection } from '../components/WelcomeVideoSection';

export type PublicPageId = 'home' | 'privacy' | 'terms' | 'security' | 'auth';

interface PublicSiteProps {
  lang: LanguageCode;
  theme: ThemeMode;
  plans: PlanConfig[];
  onToggleLang: () => void;
  onToggleTheme: () => void;
  onEnterDemoDashboard: (initialTab?: string) => void;
  onStartOnboarding: () => void;
  onGoogleSignIn: () => Promise<void>;
  authBusy: boolean;
  authError: string | null;
}

const INTEGRATIONS_GRID: {
  logos: PlatformLogoId[];
  name: string;
  category: string;
  description: string;
}[] = [
  {
    logos: ['shopify'],
    name: 'Shopify',
    category: 'E-commerce',
    description: 'Sync products, prices, stock levels, orders, customers, and store policies automatically.',
  },
  {
    logos: ['whatsapp'],
    name: 'WhatsApp Business',
    category: 'Messaging',
    description: 'Reply promptly within service windows, send order notifications, and hand off complex threads.',
  },
  {
    logos: ['instagram'],
    name: 'Instagram Business',
    category: 'Social & DMs',
    description: 'Manage direct messages, share accurate product details, and escalate VIP questions.',
  },
  {
    logos: ['facebook_business', 'messenger'],
    name: 'Facebook & Messenger',
    category: 'Social & DMs',
    description: 'Unify page messages and catalog questions alongside your store inbox.',
  },
  {
    logos: ['meta_ads'],
    name: 'Meta Ads Manager',
    category: 'Advertising',
    description: 'Draft campaigns with daily spend caps and publish only after explicit human approval.',
  },
  {
    logos: ['snapchat'],
    name: 'Snapchat Marketing',
    category: 'Advertising',
    description: 'Prepare visual ad sets and monitor campaign spending inside one reporting view.',
  },
  {
    logos: ['webchat'],
    name: 'TikTok & Web Chat',
    category: 'Storefront & Social',
    description: 'Capture storefront leads, answer pre-purchase questions, and route inquiries cleanly.',
  },
  {
    logos: ['google_analytics'],
    name: 'Google Analytics 4',
    category: 'Reporting',
    description: 'Connect storefront sessions and conversion funnels directly to your sales dashboard.',
  },
  {
    logos: ['stripe'],
    name: 'Stripe & Email (Gmail / Outlook)',
    category: 'Billing & Career',
    description: 'Transparent subscription billing plus recruiter inbox tracking inside Career Assistant.',
  },
];

const DASHBOARD_SCREENSHOTS: {
  id: string;
  tab: string;
  label: string;
  caption: string;
  imageUrl: string;
  fallbackTabLabel: string;
}[] = [
  {
    id: 'overview',
    tab: 'overview',
    label: 'Business Overview',
    caption: 'Daily sales, net profit estimates, revenue trend chart, and items waiting for human review.',
    imageUrl: '/src/assets/images/dash_overview.jpg',
    fallbackTabLabel: 'Open Business Overview',
  },
  {
    id: 'orders',
    tab: 'orders',
    label: 'Shopify Store & Orders',
    caption: 'Track live inventory, low-stock alerts, paid orders, carrier fulfillment, and delivery updates.',
    imageUrl: '/src/assets/images/dash_orders.jpg',
    fallbackTabLabel: 'Open Orders Workspace',
  },
  {
    id: 'inbox',
    tab: 'inbox',
    label: 'Unified Customer Inbox',
    caption: 'Respond across WhatsApp, Instagram, Messenger, and web chat using verified catalog details.',
    imageUrl: '/src/assets/images/dash_inbox.jpg',
    fallbackTabLabel: 'Open Unified Inbox',
  },
  {
    id: 'analytics',
    tab: 'analytics',
    label: 'Sales & Profit Reports',
    caption: 'Monitor revenue, product costs, shipping, ad spend, and true margins in one clean ledger.',
    imageUrl: '/src/assets/images/dash_analytics.jpg',
    fallbackTabLabel: 'Open Financial Reports',
  },
  {
    id: 'career',
    tab: 'career_ai',
    label: 'Career Assistant',
    caption: 'Match relevant job openings, tailor ATS-ready CVs accurately, and monitor recruiter responses.',
    imageUrl: '/src/assets/images/dash_career.jpg',
    fallbackTabLabel: 'Open Career Assistant',
  },
];

const FAQ_ITEMS = [
  {
    q: 'Do I need coding skills or manual API keys to connect my store?',
    a: 'No. Guided setup connects Shopify, messaging channels, and advertising accounts through official authorization flows without asking you to write code or paste secret keys into your browser.',
  },
  {
    q: 'Will YahivoWorkflow ever publish ads or spend money without my permission?',
    a: 'Never. Every ad creative, campaign budget, and schedule pauses at a mandatory human approval step. Nothing goes live or spends money until you review and approve it.',
  },
  {
    q: 'How does the 7-day free trial work?',
    a: 'You receive full access to your chosen plan for 7 days before any subscription billing begins. Renewal pricing, usage limits, and one-click cancellation terms are shown clearly upfront.',
  },
  {
    q: 'How are customer messages kept accurate to my real products and stock?',
    a: 'Automated replies read your live synced product catalog, current inventory counts, verified order records, and written store policies. Refund disputes and unverified requests are escalated to your team.',
  },
  {
    q: 'Can professionals use the Career Assistant without owning a Shopify store?',
    a: 'Yes. Career Assistant is an independent module with its own subscription and 7-day free trial. You do not need a store or business account to search jobs, tailor your CV, or track applications.',
  },
  {
    q: 'Can I disconnect my accounts or cancel my subscription at any time?',
    a: 'Yes. You can pause automation, revoke individual platform permissions, disconnect accounts, or cancel your subscription directly from workspace settings with no lock-in.',
  },
];

export const PublicSite: React.FC<PublicSiteProps> = ({
  lang,
  theme,
  plans,
  onToggleLang,
  onToggleTheme,
  onEnterDemoDashboard,
  onStartOnboarding,
  onGoogleSignIn,
  authBusy,
  authError,
}) => {
  const [page, setPage] = useState<PublicPageId>('home');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [activeShotId, setActiveShotId] = useState<string>('overview');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [authTab, setAuthTab] = useState<'trial' | 'login'>('trial');
  const [trialEmail, setTrialEmail] = useState('');
  const [trialStore, setTrialStore] = useState('www.yahivo.com');
  const [trialError, setTrialError] = useState<string | null>(null);
  const [contactForm, setContactForm] = useState({ name: '', email: '', storeUrl: '', message: '' });
  const [contactStatus, setContactStatus] = useState<{ ok: boolean; text: string } | null>(null);

  // Interactive Business Savings Calculator (Default: 30 messages/day, 10 orders/day, 5 ads/week, $15/hr -> 80h, $1,200)
  const [calcMessagesPerDay, setCalcMessagesPerDay] = useState<number>(30);
  const [calcOrdersPerDay, setCalcOrdersPerDay] = useState<number>(10);
  const [calcAdsPerWeek, setCalcAdsPerWeek] = useState<number>(5);
  const [calcStaffCostPerHour, setCalcStaffCostPerHour] = useState<number>(15);

  const savingsEstimate = calculateMonthlyAiBusinessSavings({
    customerMessagesPerDay: calcMessagesPerDay,
    ordersPerDay: calcOrdersPerDay,
    advertisementsPerWeek: calcAdsPerWeek,
    staffCostPerHourUsd: calcStaffCostPerHour,
  });

  const activeShot =
    DASHBOARD_SCREENSHOTS.find((s) => s.id === activeShotId) || DASHBOARD_SCREENSHOTS[0];

  const scrollToSection = (sectionId: string) => {
    setMobileNavOpen(false);
    if (page !== 'home') {
      setPage('home');
      setTimeout(() => {
        document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 60);
      return;
    }
    document.getElementById(sectionId)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const openPage = (next: PublicPageId) => {
    setPage(next);
    setMobileNavOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.includes('@') || contactForm.message.trim().length < 10) {
      setContactStatus({
        ok: false,
        text: 'Please enter your name, a valid email address, and at least 10 characters describing how we can help.',
      });
      return;
    }
    setContactStatus({
      ok: true,
      text: `Thank you, ${contactForm.name.trim()}. Your message has been received and our support team will respond to ${contactForm.email.trim()} within one business day.`,
    });
    setContactForm({ name: '', email: '', storeUrl: '', message: '' });
  };

  const handleTrialSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!trialEmail.includes('@') || !trialStore.trim()) {
      setTrialError('Enter a valid work email address and your store domain or workspace name.');
      return;
    }
    setTrialError(null);
    onStartOnboarding();
  };

  const navLinks = [
    { label: lang === 'ar' ? 'المميزات' : 'Features', id: 'features' },
    { label: lang === 'ar' ? 'التكاملات' : 'Integrations', id: 'integrations' },
    { label: lang === 'ar' ? 'الأسعار' : 'Pricing', id: 'pricing' },
    { label: lang === 'ar' ? 'مساعد التوظيف' : 'Career Assistant', id: 'career-assistant' },
    { label: lang === 'ar' ? 'الدعم' : 'Support', id: 'support' },
  ];

  return (
    <div className="min-h-screen bg-white dark:bg-slate-950 text-slate-900 dark:text-slate-100 flex flex-col">
      {/* SECTION 1: Professional Top Navigation Bar */}
      <header className="sticky top-0 z-40 bg-white/95 dark:bg-slate-950/95 backdrop-blur border-b border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          {/* Left: Brand Identity */}
          <button
            type="button"
            onClick={() => openPage('home')}
            className="flex items-center gap-2.5 text-left shrink-0"
          >
            <img
              src="/assets/aistudio/LOGO_Final-removebg-preview_55092bfa.png"
              alt="YahivoWorkflow"
              className="w-8 h-8 object-contain shrink-0"
            />
            <span className="font-display text-lg font-bold tracking-tight text-slate-900 dark:text-white">
              YahivoWorkflow
            </span>
          </button>

          {/* Center: Clean Single-Line Navigation */}
          <nav aria-label="Primary navigation" className="hidden lg:flex items-center gap-7">
            {navLinks.map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => scrollToSection(item.id)}
                className="text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Right: Utility & Primary Actions */}
          <div className="hidden md:flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onToggleLang}
              aria-label="Toggle English or Arabic"
              className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
            >
              <Globe className="w-3.5 h-3.5" />
              {lang === 'en' ? 'العربية' : 'EN'}
            </button>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label="Toggle color theme"
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => openPage('auth')}
              className="px-3.5 py-2 text-sm font-medium text-slate-700 dark:text-slate-200 hover:text-slate-900 dark:hover:text-white transition-colors whitespace-nowrap"
            >
              {lang === 'ar' ? 'تسجيل الدخول' : 'Sign In'}
            </button>
            <button
              type="button"
              onClick={onStartOnboarding}
              className="px-4 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors whitespace-nowrap"
            >
              {lang === 'ar' ? 'ابدأ التجربة المجانية' : 'Start Free Trial'}
            </button>
          </div>

          {/* Mobile Controls */}
          <div className="flex md:hidden items-center gap-2">
            <button
              type="button"
              onClick={onStartOnboarding}
              className="px-3 py-1.5 rounded-lg bg-blue-700 text-white text-xs font-semibold whitespace-nowrap"
            >
              {lang === 'ar' ? 'ابدأ مجاناً' : 'Free Trial'}
            </button>
            <button
              type="button"
              aria-label="Toggle mobile menu"
              onClick={() => setMobileNavOpen((v) => !v)}
              className="p-2 rounded-lg border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200"
            >
              {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {/* Mobile Dropdown Navigation */}
        {mobileNavOpen && (
          <div className="md:hidden border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-950 px-4 py-4 space-y-3">
            <div className="flex flex-col space-y-1">
              {navLinks.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => scrollToSection(item.id)}
                  className="text-left px-3 py-2.5 rounded-lg text-sm font-medium text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-900"
                >
                  {item.label}
                </button>
              ))}
            </div>
            <div className="pt-3 border-t border-slate-200 dark:border-slate-800 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onToggleLang}
                  className="px-3 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-medium"
                >
                  {lang === 'en' ? 'العربية' : 'EN'}
                </button>
                <button
                  type="button"
                  onClick={onToggleTheme}
                  className="p-2 rounded-lg border border-slate-200 dark:border-slate-800"
                >
                  {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
                </button>
              </div>
              <button
                type="button"
                onClick={() => openPage('auth')}
                className="px-3.5 py-1.5 rounded-lg border border-slate-200 dark:border-slate-800 text-xs font-semibold"
              >
                Sign In
              </button>
            </div>
          </div>
        )}
      </header>

      {/* MAIN CONTENT */}
      <main className="flex-1">
        {page === 'home' && (
          <>
            {/* SECTIONS 2, 3, 4: Clear Headline, Practical Benefits & Primary CTAs */}
            <section className="pt-14 pb-12 sm:pt-20 sm:pb-16 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-4xl mx-auto text-center space-y-6">
                <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                  {lang === 'ar'
                    ? 'منصة YahivoWorkflow لإدارة التجارة الإلكترونية وسير العمل اليومي'
                    : 'YahivoWorkflow · Business Operations & Career Automation'}
                </p>

                {/* SECTION 2: Clear Headline */}
                <h1 className="font-display text-3xl sm:text-5xl lg:text-[54px] font-extrabold text-slate-900 dark:text-white tracking-tight leading-[1.1] text-balance">
                  {lang === 'ar'
                    ? 'أدر متجرك وخدمة العملاء والطلبات والإعلانات من لوحة تحكم واحدة واضحة.'
                    : 'Run your store, customer support, marketing, and daily workflows from one workspace.'}
                </h1>

                {/* SECTION 3: Short Practical Benefits Description */}
                <p className="text-base sm:text-lg text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
                  {lang === 'ar'
                    ? 'اربط شوبيفاي وواتساب وإنستغرام وفيسبوك وحسابات الإعلانات خلال دقائق دون برمجة. ردّ على العملاء بدقة، تابع الشحن وصافي الأرباح، واستفد من مساعد التوظيف المستقل—مع إبقاء التحكم والموافقة بيدك.'
                    : 'Connect Shopify, WhatsApp, Instagram, Facebook, and your advertising accounts in minutes with no coding. Reply accurately to customers around the clock, track fulfillment and net profit, or organize job applications—while keeping human approval on every important action.'}
                </p>

                {/* SECTION 4: Start Free Trial & Watch Demo Buttons */}
                <div className="pt-2 flex flex-col sm:flex-row items-center justify-center gap-3.5">
                  <button
                    type="button"
                    onClick={onStartOnboarding}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors shadow-xs"
                  >
                    <span>{lang === 'ar' ? 'ابدأ التجربة المجانية لمدة 7 أيام' : 'Start Free Trial'}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                  <button
                    type="button"
                    onClick={() => scrollToSection('intro-video')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-800 dark:text-slate-100 text-sm font-semibold transition-colors"
                  >
                    <Play className="w-4 h-4 text-blue-700 dark:text-blue-400" />
                    <span>{lang === 'ar' ? 'شاهد الفيديو التعريفي' : 'Watch Demo'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onEnterDemoDashboard('overview')}
                    className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-3 text-sm font-medium text-slate-600 dark:text-slate-300 hover:text-blue-700 dark:hover:text-blue-400 transition-colors"
                  >
                    <span>{lang === 'ar' ? 'فتح لوحة العرض التفاعلية' : 'Explore Live Workspace'}</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>

                <div className="pt-3 flex flex-wrap items-center justify-center gap-x-6 gap-y-2 text-xs text-slate-500 dark:text-slate-400">
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-teal-600" /> 7-day free trial
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-teal-600" /> No coding or manual API keys
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-teal-600" /> Human approval before ad spend
                  </span>
                  <span className="inline-flex items-center gap-1.5">
                    <Check className="w-3.5 h-3.5 text-teal-600" /> Cancel or disconnect anytime
                  </span>
                </div>
              </div>
            </section>

            {/* SECTION 5: Complete 90–120 Second Introduction Video */}
            <section
              id="intro-video"
              className="py-12 sm:py-16 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800"
            >
              <div className="max-w-6xl mx-auto">
                <WelcomeVideoSection
                  lang={lang}
                  onStartOnboarding={onStartOnboarding}
                  onEnterDemoDashboard={onEnterDemoDashboard}
                />
              </div>
            </section>

            {/* SECTION 6: Supported Integrations */}
            <section id="integrations" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-6xl mx-auto space-y-10">
                <div className="max-w-2xl space-y-3">
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                    Supported Integrations
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Connect the tools your store and team already rely on
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    Authorize your sales channels, customer messaging apps, ad accounts, and analytics in minutes through official account permissions—and disconnect any integration whenever you choose.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
                  {INTEGRATIONS_GRID.map((item) => (
                    <div
                      key={item.name}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-3"
                    >
                      <div className="flex items-center justify-between gap-3">
                        <div className="flex items-center gap-2">
                          {item.logos.map((logoId) => (
                            <PlatformLogo key={logoId} id={logoId} size="md" />
                          ))}
                        </div>
                        <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                          {item.category}
                        </span>
                      </div>
                      <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                        {item.name}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.description}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* SECTION 7: How the Platform Works in 3 Simple Steps */}
            <section className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800">
              <div className="max-w-6xl mx-auto space-y-10">
                <div className="max-w-2xl space-y-3">
                  <p className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                    Simple Onboarding
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    How YahivoWorkflow works in three straightforward steps
                  </h2>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {[
                    {
                      step: 'Step 1',
                      title: 'Create your workspace',
                      desc: 'Sign up with Google or your business email, select English or Arabic, and review clear 7-day free trial terms upfront.',
                    },
                    {
                      step: 'Step 2',
                      title: 'Connect your accounts in one click',
                      desc: 'Authorize Shopify to import products, stock, and policies automatically, then link WhatsApp, Instagram, Facebook, or ad channels.',
                    },
                    {
                      step: 'Step 3',
                      title: 'Manage daily work with full oversight',
                      desc: 'Let routine replies and order tracking run smoothly while you review ad campaigns, monitor profit, and adjust permissions anytime.',
                    },
                  ].map((item) => (
                    <div
                      key={item.step}
                      className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
                    >
                      <span className="inline-block text-xs font-semibold text-blue-700 dark:text-blue-400">
                        {item.step}
                      </span>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        {item.title}
                      </h3>
                      <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                        {item.desc}
                      </p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            {/* SECTION 8: E-Commerce & Business Automation Services */}
            <section id="features" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-6xl mx-auto space-y-10">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="max-w-2xl space-y-3">
                    <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                      E-Commerce &amp; Business Automation
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Everything required to run an online store calmly
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                      Every module shares the same live product catalog, order records, and policy rules so your store never gives conflicting answers.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterDemoDashboard('overview')}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                  >
                    Open Business Workspace <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                  {[
                    {
                      icon: ShoppingBag,
                      title: 'Shopify Store, Inventory & Delivery',
                      desc: 'Manage products, variants, low-stock alerts, paid orders, carrier fulfillment, and customer delivery notifications in one clean view.',
                    },
                    {
                      icon: Inbox,
                      title: '24/7 Unified Customer Inbox',
                      desc: 'Handle WhatsApp, Instagram, Facebook Messenger, and website chat from a single queue grounded in your real prices and return policy.',
                    },
                    {
                      icon: Megaphone,
                      title: 'Human-Approved Advertising Studio',
                      desc: 'Create ad images, video concepts, and campaign copy for Meta, Instagram, TikTok, and Snapchat—with mandatory human sign-off before spending.',
                    },
                    {
                      icon: Workflow,
                      title: 'Centralized Workflow Automation',
                      desc: 'Turn on ready-made operational rules for order confirmations, shipping updates, follow-ups, and escalation alerts without writing code.',
                    },
                    {
                      icon: BarChart3,
                      title: 'Sales, Expenses & Profit Reporting',
                      desc: 'Track revenue, cost of goods, shipping, payment fees, and ad spend clearly—and export organized reports whenever you need them.',
                    },
                    {
                      icon: ShieldCheck,
                      title: 'Human Governance & Escalation',
                      desc: 'Keep sensitive refunds, pricing changes, and budget increases under explicit team approval with a complete timestamped history.',
                    },
                  ].map((feat) => {
                    const Icon = feat.icon;
                    return (
                      <div
                        key={feat.title}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 space-y-3"
                      >
                        <div className="w-10 h-10 rounded-lg bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-400 flex items-center justify-center">
                          <Icon className="w-5 h-5" />
                        </div>
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {feat.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {feat.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* SECTION 9: Career Assistant Services */}
            <section
              id="career-assistant"
              className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800"
            >
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <p className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                    Dedicated Professional Module · Career Assistant
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Structured job search and CV customization for professionals
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    Career Assistant operates independently from e-commerce tools—available with its own subscription and 7-day free trial, with no Shopify or business account required.
                  </p>
                  <div className="pt-2 flex flex-wrap gap-3">
                    <button
                      type="button"
                      onClick={() => onEnterDemoDashboard('career_ai')}
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
                    >
                      <Briefcase className="w-4 h-4" />
                      <span>Explore Career Assistant</span>
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {[
                    {
                      icon: Globe,
                      title: 'Multi-Board Job Discovery',
                      desc: 'Search vacancies across LinkedIn, Indeed, Bayt, GulfTalent, and company career portals using your target role, location, and salary range.',
                    },
                    {
                      icon: FileText,
                      title: 'Accurate ATS CV Tailoring',
                      desc: 'Adjust formatting and relevant experience highlights for each job description without inventing skills or qualifications.',
                    },
                    {
                      icon: Mail,
                      title: 'Cover Letters & Recruiter Inbox',
                      desc: 'Generate tailored cover letters and connect Gmail or Outlook to monitor employer replies and interview invitations.',
                    },
                    {
                      icon: CheckCircle2,
                      title: 'Application Tracking & Interview Prep',
                      desc: 'Review pending approvals, track submitted applications, and practice technical and HR interview questions tailored to your background.',
                    },
                  ].map((item) => {
                    const Icon = item.icon;
                    return (
                      <div
                        key={item.title}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-2.5"
                      >
                        <Icon className="w-5 h-5 text-teal-700 dark:text-teal-400" />
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {item.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {item.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* SECTION 10: Real Dashboard Screenshots */}
            <section id="dashboard-preview" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-6xl mx-auto space-y-8">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                  <div className="max-w-2xl space-y-3">
                    <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                      Inside the Workspace
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Real dashboard screens built for everyday clarity
                    </h2>
                    <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300">
                      Inspect the actual customer workspace organized into ten clear service categories—then click to try any screen live.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterDemoDashboard(activeShot.tab)}
                    className="inline-flex items-center gap-2 px-4 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-800 dark:text-slate-100 shrink-0 transition-colors"
                  >
                    <span>{activeShot.fallbackTabLabel}</span>
                    <ArrowRight className="w-4 h-4" />
                  </button>
                </div>

                {/* Tab Selector */}
                <div className="flex flex-wrap gap-2 border-b border-slate-200 dark:border-slate-800 pb-3">
                  {DASHBOARD_SCREENSHOTS.map((shot) => {
                    const isActive = shot.id === activeShot.id;
                    return (
                      <button
                        key={shot.id}
                        type="button"
                        onClick={() => setActiveShotId(shot.id)}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                          isActive
                            ? 'bg-blue-700 text-white'
                            : 'bg-slate-100 dark:bg-slate-900 text-slate-600 dark:text-slate-300 hover:bg-slate-200/70 dark:hover:bg-slate-800'
                        }`}
                      >
                        {shot.label}
                      </button>
                    );
                  })}
                </div>

                {/* Screenshot Frame */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50 dark:bg-slate-900 overflow-hidden shadow-sm">
                  <div className="px-4 py-2.5 border-b border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-1.5">
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                      <span className="w-2.5 h-2.5 rounded-full bg-slate-300 dark:bg-slate-700" />
                    </div>
                    <span className="font-mono text-xs text-slate-500 dark:text-slate-400 truncate">
                      app.yahivoworkflow.com/{activeShot.tab}
                    </span>
                    <button
                      type="button"
                      onClick={() => onEnterDemoDashboard(activeShot.tab)}
                      className="text-xs font-semibold text-blue-700 dark:text-blue-400 hover:underline shrink-0"
                    >
                      Open Live →
                    </button>
                  </div>
                  <div className="aspect-[16/9] w-full bg-slate-100 dark:bg-slate-950 overflow-hidden">
                    <SafeImage
                      src={activeShot.imageUrl}
                      alt={`YahivoWorkflow ${activeShot.label} dashboard screenshot`}
                      className="w-full h-full object-cover object-top"
                    />
                  </div>
                  <div className="px-5 py-3.5 border-t border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 flex flex-wrap items-center justify-between gap-3">
                    <p className="text-sm text-slate-600 dark:text-slate-300">{activeShot.caption}</p>
                    <span className="text-xs text-slate-400">Captured directly from the YahivoWorkflow workspace</span>
                  </div>
                </div>
              </div>
            </section>

            {/* SECTION 11: Customer Benefits & Potential Time Savings Calculator */}
            <section
              id="savings-calculator"
              className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800"
            >
              <div className="max-w-6xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 space-y-5">
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                    Practical Outcomes &amp; Time Savings
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Estimate how much time your team can recover each month
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    Adjust your daily message volume, orders, weekly ads, and hourly staff cost to see an illustrative estimate before you subscribe.
                  </p>
                  <ul className="space-y-2.5 text-sm text-slate-700 dark:text-slate-300 pt-1">
                    {[
                      'No coding or complicated workflow setup required',
                      'One organized dashboard instead of disconnected tools',
                      'Prompt around-the-clock customer support grounded in live inventory',
                      'Human approval over ad budgets, refunds, and major changes',
                      'Transparent pricing with a 7-day free trial and cancel-anytime freedom',
                    ].map((point) => (
                      <li key={point} className="flex items-start gap-2.5">
                        <CheckCircle2 className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                        <span>{point}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 sm:p-8 space-y-6">
                  <div className="flex items-center justify-between gap-3 border-b border-slate-200 dark:border-slate-800 pb-4">
                    <div>
                      <h3 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
                        Business Savings Calculator
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        Illustrative monthly savings estimator
                      </p>
                    </div>
                    <Clock className="w-5 h-5 text-blue-700 dark:text-blue-400 shrink-0" />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                    <label className="space-y-2 block">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Customer messages per day</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {calcMessagesPerDay}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={250}
                        step={5}
                        value={calcMessagesPerDay}
                        onChange={(e) => setCalcMessagesPerDay(Number(e.target.value))}
                        className="w-full accent-blue-700"
                      />
                    </label>

                    <label className="space-y-2 block">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Orders per day</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {calcOrdersPerDay}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={150}
                        step={1}
                        value={calcOrdersPerDay}
                        onChange={(e) => setCalcOrdersPerDay(Number(e.target.value))}
                        className="w-full accent-blue-700"
                      />
                    </label>

                    <label className="space-y-2 block">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Advertisements created per week</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          {calcAdsPerWeek}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={0}
                        max={40}
                        step={1}
                        value={calcAdsPerWeek}
                        onChange={(e) => setCalcAdsPerWeek(Number(e.target.value))}
                        className="w-full accent-blue-700"
                      />
                    </label>

                    <label className="space-y-2 block">
                      <div className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-300">
                        <span>Staff cost per hour (USD)</span>
                        <span className="font-mono font-semibold text-slate-900 dark:text-white tabular-nums">
                          ${calcStaffCostPerHour}
                        </span>
                      </div>
                      <input
                        type="range"
                        min={5}
                        max={80}
                        step={1}
                        value={calcStaffCostPerHour}
                        onChange={(e) => setCalcStaffCostPerHour(Number(e.target.value))}
                        className="w-full accent-blue-700"
                      />
                    </label>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2">
                    <div className="rounded-lg bg-slate-50 dark:bg-slate-950 border border-slate-200 dark:border-slate-800 p-4 space-y-1">
                      <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                        Potential time saved monthly
                      </p>
                      <p className="font-display text-3xl font-bold text-slate-900 dark:text-white tabular-nums">
                        {savingsEstimate.potentialTimeSavedMonthlyHours} hours
                      </p>
                    </div>
                    <div className="rounded-lg bg-blue-50/70 dark:bg-blue-950/40 border border-blue-200 dark:border-blue-900/60 p-4 space-y-1">
                      <p className="text-xs font-medium text-blue-800 dark:text-blue-300">
                        Potential monthly labor value
                      </p>
                      <p className="font-display text-3xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                        ${savingsEstimate.potentialMonthlyLaborValueUsd.toLocaleString()}
                      </p>
                    </div>
                  </div>

                  <p className="text-xs text-slate-500 dark:text-slate-400 leading-relaxed">
                    Assumes 3 minutes saved per customer message, 5 minutes per order, and 30 minutes per advertisement. Illustrative estimates before subscription and operating costs, not guaranteed savings.
                  </p>
                </div>
              </div>
            </section>

            {/* SECTION 12: Security & Privacy Information */}
            <section id="security" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-6xl mx-auto space-y-10">
                <div className="max-w-2xl space-y-3">
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                    Security, Privacy &amp; Control
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Your accounts, data, and spending stay firmly under your control
                  </h2>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
                  {[
                    {
                      icon: Lock,
                      title: 'Encrypted Server Storage',
                      desc: 'Connected account tokens, CVs, and personal credentials are protected server-side using AES-256 encryption.',
                    },
                    {
                      icon: ShieldCheck,
                      title: 'Mandatory Human Approval',
                      desc: 'Campaign publishing, budget changes, and sensitive customer refunds pause for explicit owner confirmation.',
                    },
                    {
                      icon: FileText,
                      title: 'Complete Activity Log',
                      desc: 'Every automated reply, sync event, and draft action is recorded with timestamps and clear explanations.',
                    },
                    {
                      icon: CheckCircle2,
                      title: 'Instant Disconnect & Cancel',
                      desc: 'Pause automation, revoke platform access, export your data, or cancel your subscription in one click.',
                    },
                  ].map((card) => {
                    const Icon = card.icon;
                    return (
                      <div
                        key={card.title}
                        className="rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-5 space-y-3"
                      >
                        <Icon className="w-5 h-5 text-blue-700 dark:text-blue-400" />
                        <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                          {card.title}
                        </h3>
                        <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                          {card.desc}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* SECTION 13: Transparent Subscription Pricing */}
            <section
              id="pricing"
              className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800"
            >
              <div className="max-w-6xl mx-auto space-y-10">
                <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
                  <div className="max-w-2xl space-y-3">
                    <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                      Transparent Pricing
                    </p>
                    <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                      Simple plans with a 7-day free trial and zero hidden fees
                    </h2>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      Switch plans or cancel anytime from Account and Billing. Career Assistant is also available as an independent standalone plan.
                    </p>
                  </div>

                  <div className="inline-flex rounded-lg border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-1 self-start">
                    <button
                      type="button"
                      onClick={() => setBillingCycle('monthly')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        billingCycle === 'monthly'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Monthly
                    </button>
                    <button
                      type="button"
                      onClick={() => setBillingCycle('annual')}
                      className={`px-3.5 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                        billingCycle === 'annual'
                          ? 'bg-slate-900 dark:bg-white text-white dark:text-slate-900'
                          : 'text-slate-600 dark:text-slate-300'
                      }`}
                    >
                      Annual (Save 20%)
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {plans.map((plan) => {
                    const price =
                      billingCycle === 'monthly'
                        ? plan.monthlyPriceUsd
                        : Number((plan.annualPriceUsd / 12).toFixed(2));
                    const isPopular = plan.id === 'professional';
                    return (
                      <div
                        key={plan.id}
                        className={`rounded-xl bg-white dark:bg-slate-900 p-6 flex flex-col justify-between space-y-6 ${
                          isPopular
                            ? 'border-2 border-blue-700 shadow-sm'
                            : 'border border-slate-200 dark:border-slate-800'
                        }`}
                      >
                        <div className="space-y-4">
                          <div className="flex items-center justify-between gap-2">
                            <h3 className="font-display text-lg font-bold text-slate-900 dark:text-white">
                              {plan.name}
                            </h3>
                            {isPopular && (
                              <span className="text-xs font-semibold text-blue-700 dark:text-blue-400">
                                Most Popular
                              </span>
                            )}
                          </div>
                          <div className="flex items-baseline gap-1">
                            <span className="font-display text-4xl font-extrabold text-slate-900 dark:text-white tabular-nums">
                              ${price.toFixed(2)}
                            </span>
                            <span className="text-sm text-slate-500 dark:text-slate-400">/month</span>
                          </div>
                          <p className="text-xs text-slate-500 dark:text-slate-400">
                            {plan.trialDays}-day free trial included · {plan.aiMonthlyCredits.toLocaleString()} monthly automation credits
                          </p>
                          <ul className="space-y-2.5 pt-2 border-t border-slate-100 dark:border-slate-800 text-sm text-slate-700 dark:text-slate-300">
                            {plan.features.map((item) => (
                              <li key={item} className="flex items-start gap-2">
                                <Check className="w-4 h-4 text-teal-600 shrink-0 mt-0.5" />
                                <span>{item}</span>
                              </li>
                            ))}
                          </ul>
                        </div>

                        <button
                          type="button"
                          onClick={onStartOnboarding}
                          className={`w-full py-2.5 px-4 rounded-lg text-sm font-semibold transition-colors ${
                            isPopular
                              ? 'bg-blue-700 hover:bg-blue-800 text-white'
                              : 'border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-900 dark:text-white'
                          }`}
                        >
                          Start {plan.trialDays}-Day Free Trial
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Standalone Career Assistant Subscription Bar */}
                <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="space-y-1">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                      Career Assistant Standalone Plan — $14.99/month
                    </h3>
                    <p className="text-sm text-slate-600 dark:text-slate-300">
                      For individual professionals and job seekers. Includes job matching, ATS CV customization, cover letters, recruiter email tracking, and a 7-day free trial without needing a Shopify store.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEnterDemoDashboard('career_ai')}
                    className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 hover:bg-slate-50 dark:hover:bg-slate-800 shrink-0 transition-colors"
                  >
                    Try Career Assistant →
                  </button>
                </div>
              </div>
            </section>

            {/* SECTION 14: Honest Customer Testimonials & Verification Policy (No Fictional Reviews) */}
            <section id="reviews" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-5xl mx-auto rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-8 sm:p-10 text-center space-y-4">
                <p className="text-sm font-semibold text-teal-700 dark:text-teal-400">
                  Verified Customer Reviews Policy
                </p>
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                  Only genuine, verified customer feedback—never fabricated quotes
                </h2>
                <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 max-w-2xl mx-auto leading-relaxed">
                  Rather than displaying placeholder reviews or unverified claims, YahivoWorkflow publishes customer testimonials strictly after audited onboarding with real merchant and professional accounts. In the meantime, you can test the entire platform yourself in the live interactive workspace or during your 7-day free trial.
                </p>
                <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                  <button
                    type="button"
                    onClick={() => onEnterDemoDashboard('overview')}
                    className="px-5 py-2.5 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-sm font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
                  >
                    Test Live Demo Workspace
                  </button>
                  <button
                    type="button"
                    onClick={onStartOnboarding}
                    className="px-5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-slate-800 dark:text-slate-100 text-sm font-semibold hover:bg-slate-50 dark:hover:bg-slate-900 transition-colors"
                  >
                    Start 7-Day Free Trial
                  </button>
                </div>
              </div>
            </section>

            {/* SECTION 15: Frequently Asked Questions */}
            <section
              id="faq"
              className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-slate-50 dark:bg-slate-900/40 border-y border-slate-200 dark:border-slate-800"
            >
              <div className="max-w-3xl mx-auto space-y-8">
                <div className="text-center space-y-2.5">
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                    Frequently Asked Questions
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Clear answers before you get started
                  </h2>
                </div>

                <div className="divide-y divide-slate-200 dark:divide-slate-800 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900">
                  {FAQ_ITEMS.map((item, idx) => {
                    const isOpen = openFaq === idx;
                    return (
                      <div key={item.q}>
                        <button
                          type="button"
                          onClick={() => setOpenFaq(isOpen ? null : idx)}
                          aria-expanded={isOpen}
                          className="w-full px-6 py-4 text-left flex items-center justify-between gap-4 hover:bg-slate-50 dark:hover:bg-slate-800/60 transition-colors"
                        >
                          <span className="text-sm sm:text-base font-semibold text-slate-900 dark:text-white">
                            {item.q}
                          </span>
                          {isOpen ? (
                            <ChevronUp className="w-4 h-4 text-slate-500 shrink-0" />
                          ) : (
                            <ChevronDown className="w-4 h-4 text-slate-500 shrink-0" />
                          )}
                        </button>
                        {isOpen && (
                          <div className="px-6 pb-5 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
                            {item.a}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </section>

            {/* SECTION 16: Professional Contact & Support Section */}
            <section id="support" className="py-16 sm:py-20 px-4 sm:px-6 lg:px-8 bg-white dark:bg-slate-950">
              <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
                    Contact &amp; Support
                  </p>
                  <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
                    Need help setting up your store or accounts?
                  </h2>
                  <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
                    Reach our onboarding and technical support team directly. We reply to all store, integration, and Career Assistant inquiries within one business day.
                  </p>
                  <div className="space-y-2.5 pt-2 text-sm text-slate-700 dark:text-slate-300">
                    <p className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0" /> Guided Shopify &amp; channel onboarding assistance
                    </p>
                    <p className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0" /> Dedicated Help Desk inside every workspace
                    </p>
                    <p className="flex items-center gap-2">
                      <Check className="w-4 h-4 text-teal-600 shrink-0" /> English and Arabic (RTL) support coverage
                    </p>
                  </div>
                </div>

                <form
                  onSubmit={handleContactSubmit}
                  className="lg:col-span-7 rounded-xl border border-slate-200 dark:border-slate-800 bg-slate-50/70 dark:bg-slate-900 p-6 sm:p-8 space-y-4"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <label className="space-y-1.5 block">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Full Name</span>
                      <input
                        type="text"
                        value={contactForm.name}
                        onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                        placeholder="Your name"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-700"
                      />
                    </label>
                    <label className="space-y-1.5 block">
                      <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Work Email</span>
                      <input
                        type="email"
                        value={contactForm.email}
                        onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                        placeholder="name@company.com"
                        className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-700"
                      />
                    </label>
                  </div>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                      Store Domain or Topic (Optional)
                    </span>
                    <input
                      type="text"
                      value={contactForm.storeUrl}
                      onChange={(e) => setContactForm((f) => ({ ...f, storeUrl: e.target.value }))}
                      placeholder="yourstore.myshopify.com or Career Assistant"
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-700"
                    />
                  </label>

                  <label className="space-y-1.5 block">
                    <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">How can we help?</span>
                    <textarea
                      rows={4}
                      value={contactForm.message}
                      onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                      placeholder="Tell us about your store, integrations, or questions..."
                      className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm focus:outline-none focus:border-blue-700"
                    />
                  </label>

                  {contactStatus && (
                    <div
                      className={`p-3 rounded-lg text-xs border ${
                        contactStatus.ok
                          ? 'bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-900 text-emerald-800 dark:text-emerald-300'
                          : 'bg-red-50 dark:bg-red-950/40 border-red-200 dark:border-red-900 text-red-800 dark:text-red-300'
                      }`}
                    >
                      {contactStatus.text}
                    </div>
                  )}

                  <button
                    type="submit"
                    className="px-6 py-2.5 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
                  >
                    Send Message
                  </button>
                </form>
              </div>
            </section>
          </>
        )}

        {/* Dedicated Clean Auth / Trial Sign-In View */}
        {page === 'auth' && (
          <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-lg mx-auto">
            <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-8 space-y-6">
              <div className="space-y-2 text-center">
                <h1 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                  {authTab === 'trial' ? 'Start Your 7-Day Free Trial' : 'Sign In to YahivoWorkflow'}
                </h1>
                <p className="text-sm text-slate-600 dark:text-slate-300">
                  Access your e-commerce operations workspace or Career Assistant.
                </p>
              </div>

              <div className="grid grid-cols-2 rounded-lg bg-slate-100 dark:bg-slate-800 p-1">
                <button
                  type="button"
                  onClick={() => setAuthTab('trial')}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    authTab === 'trial'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Start Free Trial
                </button>
                <button
                  type="button"
                  onClick={() => setAuthTab('login')}
                  className={`py-2 rounded-md text-xs font-semibold transition-colors ${
                    authTab === 'login'
                      ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                      : 'text-slate-600 dark:text-slate-300'
                  }`}
                >
                  Sign In
                </button>
              </div>

              <button
                type="button"
                onClick={onGoogleSignIn}
                disabled={authBusy}
                className="w-full py-2.5 px-4 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 hover:bg-slate-50 dark:hover:bg-slate-800 text-sm font-semibold text-slate-900 dark:text-white transition-colors"
              >
                {authBusy ? 'Connecting Google Account…' : 'Continue with Google'}
              </button>

              {authError && (
                <div className="p-3 rounded-lg bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-900 text-xs text-amber-900 dark:text-amber-200">
                  {authError}
                </div>
              )}

              <form onSubmit={handleTrialSubmit} className="space-y-4 pt-2 border-t border-slate-200 dark:border-slate-800">
                <label className="space-y-1.5 block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">Work Email</span>
                  <input
                    type="email"
                    value={trialEmail}
                    onChange={(e) => setTrialEmail(e.target.value)}
                    placeholder="owner@yourstore.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </label>
                <label className="space-y-1.5 block">
                  <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Store Domain or Workspace Name
                  </span>
                  <input
                    type="text"
                    value={trialStore}
                    onChange={(e) => setTrialStore(e.target.value)}
                    placeholder="yourstore.myshopify.com"
                    className="w-full px-3.5 py-2.5 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 text-sm"
                  />
                </label>
                {trialError && <p className="text-xs text-red-600">{trialError}</p>}
                <button
                  type="submit"
                  className="w-full py-2.5 px-4 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-sm font-semibold transition-colors"
                >
                  {authTab === 'trial' ? 'Continue to Guided Setup' : 'Open Workspace'}
                </button>
              </form>

              <button
                type="button"
                onClick={() => openPage('home')}
                className="w-full text-center text-xs font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
              >
                ← Back to YahivoWorkflow Homepage
              </button>
            </div>
          </section>
        )}

        {/* Legal Policy Pages (Privacy, Terms, Security) */}
        {(page === 'privacy' || page === 'terms' || page === 'security') && (
          <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-3xl mx-auto space-y-6">
            <button
              type="button"
              onClick={() => openPage('home')}
              className="text-sm font-medium text-blue-700 dark:text-blue-400 hover:underline"
            >
              ← Back to Homepage
            </button>
            <h1 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
              {page === 'privacy'
                ? 'Privacy Policy'
                : page === 'terms'
                  ? 'Terms of Service'
                  : 'Security & Data Protection Policy'}
            </h1>
            <p className="text-xs text-slate-500">Effective Date: January 1, 2026 · YahivoWorkflow</p>
            <div className="space-y-4 text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
              {page === 'privacy' && (
                <>
                  <p>
                    YahivoWorkflow processes only the business, catalog, messaging, and career profile data you explicitly authorize to connect. We never sell customer lists, order records, private messages, or personal CVs to third parties.
                  </p>
                  <p>
                    Connected OAuth tokens and sensitive credentials are stored server-side using AES-256 encryption. You may export or request deletion of workspace records, or disconnect any third-party platform, directly from Workspace Settings at any time.
                  </p>
                </>
              )}
              {page === 'terms' && (
                <>
                  <p>
                    New subscriptions begin with a transparent 7-day free trial. Recurring subscription billing only occurs after the trial period unless canceled beforehand. You remain solely responsible for approving ad budgets, refund policies, and outgoing job applications.
                  </p>
                  <p>
                    YahivoWorkflow enforces mandatory human review gates prior to live advertising publication and maintains a complete audit trail of workspace activity. You may cancel your subscription at any time without penalty.
                  </p>
                </>
              )}
              {page === 'security' && (
                <>
                  <p>
                    All platform integrations authenticate through official OAuth flows and server-side proxies so secret tokens never appear in client-side browser code. Role-based permissions separate routine business operations from administrative settings.
                  </p>
                  <p>
                    Every automated message draft, order sync, and ad campaign review is logged with timestamps and actor identity. Store owners can pause automation or revoke account permissions in one click.
                  </p>
                </>
              )}
            </div>
          </section>
        )}
      </main>

      {/* SECTION 17: Complete Website Footer with Legal Policies */}
      <footer className="bg-slate-50 dark:bg-slate-950 border-t border-slate-200 dark:border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          <div className="space-y-3">
            <div className="flex items-center gap-2">
              <img
                src="/assets/aistudio/LOGO_Final-removebg-preview_55092bfa.png"
                alt="YahivoWorkflow"
                className="w-7 h-7 object-contain"
              />
              <span className="font-display text-base font-bold text-slate-900 dark:text-white">
                YahivoWorkflow
              </span>
            </div>
            <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
              Unified e-commerce operations, customer support, reviewed marketing, financial reporting, and Career Assistant—built with transparent human control.
            </p>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              Platform
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => scrollToSection('features')} className="hover:text-blue-700">
                  Business Automation
                </button>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('integrations')} className="hover:text-blue-700">
                  Supported Integrations
                </button>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('career-assistant')} className="hover:text-blue-700">
                  Career Assistant
                </button>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('pricing')} className="hover:text-blue-700">
                  Subscription Pricing
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              Resources
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => scrollToSection('intro-video')} className="hover:text-blue-700">
                  2-Minute Walkthrough Video
                </button>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('savings-calculator')} className="hover:text-blue-700">
                  Savings Calculator
                </button>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('faq')} className="hover:text-blue-700">
                  Frequently Asked Questions
                </button>
              </li>
              <li>
                <button type="button" onClick={() => scrollToSection('support')} className="hover:text-blue-700">
                  Contact Support
                </button>
              </li>
            </ul>
          </div>

          <div className="space-y-2.5">
            <h3 className="text-xs font-semibold text-slate-900 dark:text-white uppercase tracking-wider">
              Legal &amp; Security
            </h3>
            <ul className="space-y-2 text-xs text-slate-600 dark:text-slate-400">
              <li>
                <button type="button" onClick={() => openPage('privacy')} className="hover:text-blue-700">
                  Privacy Policy
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openPage('terms')} className="hover:text-blue-700">
                  Terms of Service
                </button>
              </li>
              <li>
                <button type="button" onClick={() => openPage('security')} className="hover:text-blue-700">
                  Security &amp; Data Protection
                </button>
              </li>
              <li>
                <button type="button" onClick={() => onEnterDemoDashboard('overview')} className="hover:text-blue-700">
                  Interactive Demo Store
                </button>
              </li>
            </ul>
          </div>
        </div>

        <div className="border-t border-slate-200 dark:border-slate-800 py-5 px-4 sm:px-6 lg:px-8">
          <div className="max-w-7xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
            <span>© 2026 YahivoWorkflow. All rights reserved.</span>
            <span>Transparent billing · Human approval governance · Cancel anytime</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
