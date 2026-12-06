export type WelcomeVideoLang = 'en' | 'ar';

export type WelcomeVideoActionType = 'onboarding' | 'demo';

export interface WelcomeVideoSegment {
  segmentIndex: number;
  startSec: number;
  endSec: number;
  chapterId: string;
  label: string;
  slideTitle: string;
  slideSubtitle: string;
  screenshotAsset: string;
  spokenScript: string;
}

export interface WelcomeVideoChapter {
  id: string;
  indexLabel: string;
  startSec: number;
  endSec: number;
  title: string;
  shortLabel: string;
  benefit: string;
  caption: string;
  narration: string;
  steps: string[];
  highlightMetric: string;
  ctaLabel: string;
  ctaAction: WelcomeVideoActionType;
}

export interface WelcomeVideoContent {
  language: WelcomeVideoLang;
  totalDurationSec: number;
  headline: string;
  subheadline: string;
  script: string;
  chapters: WelcomeVideoChapter[];
  segments: WelcomeVideoSegment[];
}

export const TOTAL_WELCOME_TOUR_SECONDS = 120;
export const SEGMENT_DURATION_SECONDS = 15;
export const TOTAL_WELCOME_SEGMENTS = 8;
export const PRESENTER_POSTER_URL = '/src/assets/images/welcome_presenter_studio_1796549430406.jpg';

export const WELCOME_VIDEO_CONTENT: Record<WelcomeVideoLang, WelcomeVideoContent> = {
  en: {
    language: 'en',
    totalDurationSec: TOTAL_WELCOME_TOUR_SECONDS,
    headline: 'Complete 2-Minute Product Walkthrough: How YahivoWorkflow Works',
    subheadline:
      'See real screens from YahivoWorkflow in action—covering account setup, one-click platform connections, automated customer replies, Shopify order and fulfillment management, reviewed advertising, financial reporting, Career Assistant, and full account control.',
    script:
      'Welcome to YahivoWorkflow—one clear workspace for running online stores, customer communication, reviewed advertising, financial tracking, and career tools without switching between disconnected apps. In the next two minutes, we walk through registration, one-click account connections, centralized workflows, automatic customer replies, Shopify orders and fulfillment, marketing creatives with human approval, sales and expense reporting, the Career Assistant, and how you keep complete control over permissions and your seven-day free trial.',
    chapters: [
      {
        id: 'overview',
        indexLabel: '01',
        startSec: 0,
        endSec: 15,
        title: '01. What Is YahivoWorkflow & Why Use It',
        shortLabel: 'Platform Overview',
        benefit:
          'Replace scattered store tools, messaging apps, ad managers, and spreadsheets with one organized commercial dashboard.',
        caption:
          'Welcome to YahivoWorkflow—manage your store, customer messages, orders, marketing campaigns, reports, and career workflows from one clean dashboard.',
        narration:
          'Welcome to YahivoWorkflow. Instead of jumping between five different dashboards every morning, YahivoWorkflow brings your store, customer messages, orders, marketing campaigns, financial reports, and career tools into one organized workspace.',
        steps: [
          'Unify store operations, customer messaging, marketing, and reporting in one clean interface',
          'Designed for business owners and professionals with zero coding or technical setup',
          'Includes both e-commerce operations and a dedicated Career Assistant workspace',
        ],
        highlightMetric: 'One organized workspace',
        ctaLabel: 'Explore Interactive Demo',
        ctaAction: 'demo',
      },
      {
        id: 'register',
        indexLabel: '02',
        startSec: 15,
        endSec: 30,
        title: '02. Register & Start Your 7-Day Free Trial',
        shortLabel: 'Register & Trial',
        benefit:
          'Create your account in minutes with clear pricing, a 7-day free trial, and guided onboarding that requires no technical expertise.',
        caption:
          'Click Start Free Trial, sign in with Google or your work email, choose English or Arabic, and review transparent trial terms before entering guided setup.',
        narration:
          'Getting started takes less than two minutes. Click Start Free Trial, sign in with Google or your business email, enter your brand name, select English or Arabic, and review transparent pricing with a seven-day free trial and zero hidden charges.',
        steps: [
          'Click "Start Free Trial" from the top bar or homepage hero section',
          'Sign in with Google or register using your business email address',
          'Select your workspace language (English or Arabic RTL) and business priorities',
          'Review your 7-day free trial terms upfront and begin guided account setup',
        ],
        highlightMetric: '7-day free trial · Transparent terms',
        ctaLabel: 'Start 7-Day Free Trial',
        ctaAction: 'onboarding',
      },
      {
        id: 'connect',
        indexLabel: '03',
        startSec: 30,
        endSec: 60,
        title: '03. Connect Accounts & Centralize Workflows',
        shortLabel: 'Connect & Orchestrate',
        benefit:
          'Connect Shopify, WhatsApp, Instagram, Facebook, TikTok, Meta Ads, and Snapchat via official OAuth—then coordinate every tool from one workflow hub.',
        caption:
          'Connect Shopify, WhatsApp, Instagram, Facebook, TikTok, Meta Ads, and Snapchat with official one-click OAuth—and run every channel through one centralized workflow.',
        narration:
          'Next, enter your Shopify store domain and authorize with one click to sync products, prices, inventory, and store policies—no API keys or code required. From the same screen, connect WhatsApp Business, Instagram, Facebook, TikTok, Meta Ads, and Snapchat via official OAuth. The centralized workflow hub links your connected apps together so orders, replies, and notifications stay synchronized automatically.',
        steps: [
          'Enter your Shopify domain and authorize via official OAuth to sync catalog and policies',
          'Link WhatsApp Business, Instagram, Facebook, TikTok, Meta Ads, and Snapchat in one click',
          'Coordinate triggers, approvals, and daily tasks from the centralized Workflow Orchestrator',
          'Skip any platform you do not use yet and connect or disconnect channels anytime',
        ],
        highlightMetric: 'Official OAuth · Centralized workflows',
        ctaLabel: 'Open Guided Account Connect',
        ctaAction: 'onboarding',
      },
      {
        id: 'support',
        indexLabel: '04',
        startSec: 60,
        endSec: 75,
        title: '04. Automated Customer Support & Shopify Operations',
        shortLabel: 'Inbox & Shopify',
        benefit:
          'Reply accurately to customer questions around the clock while managing Shopify products, inventory, orders, fulfillment, and delivery updates in one view.',
        caption:
          'Automatically answer WhatsApp, Instagram, Messenger, and web chat using verified catalog data while tracking Shopify inventory, orders, fulfillment, and deliveries.',
        narration:
          'When customers message you on WhatsApp, Instagram, Facebook, or your website chat, YahivoWorkflow replies promptly around the clock using your exact product prices, stock levels, and return policies. Inside E-commerce Management, you manage Shopify products, low-stock alerts, paid orders, carrier fulfillment, and delivery tracking from one place.',
        steps: [
          'Deliver catalog-accurate automatic replies across WhatsApp, Instagram, Messenger & web chat',
          'Escalate refunds, disputes, or complex shipping inquiries to a human team member immediately',
          'Track Shopify products, live stock levels, paid orders, fulfillment, and carrier delivery status',
          'Keep customers updated automatically when tracking numbers are generated',
        ],
        highlightMetric: '24/7 replies · Full order tracking',
        ctaLabel: 'Inspect Inbox & Orders',
        ctaAction: 'demo',
      },
      {
        id: 'growth',
        indexLabel: '05',
        startSec: 75,
        endSec: 105,
        title: '05. Reviewed Ads, Profit Analytics & Career Assistant',
        shortLabel: 'Ads, Reports & Career',
        benefit:
          'Create ads with human approval, monitor real sales and expenses, and access the standalone Career Assistant for job search and tailored applications.',
        caption:
          'Draft ad creatives with mandatory human approval, review real sales, expenses, and net profit, or switch to Career Assistant for job matching, CV tailoring, and recruiter tracking.',
        narration:
          'Need marketing campaigns? Ad Studio drafts images, video concepts, and copy for Meta, Instagram, TikTok, and Snapchat—and holds every campaign for your explicit human approval and daily budget cap before spending anything. In Reports and Analytics, monitor revenue, product costs, shipping, ad expenses, and net profit clearly. For professionals, the separate Career Assistant searches jobs, tailors CVs accurately for ATS without fabricating experience, drafts cover letters, and tracks recruiter replies.',
        steps: [
          'Generate ad images, video concepts, and campaign copy—published only after human approval',
          'Monitor revenue, COGS, shipping fees, ad spend, and net profit in clear financial reports',
          'Use Career Assistant to discover matching vacancies, tailor CVs, and draft cover letters',
          'Track job applications, recruiter emails, and interview preparation in one standalone module',
        ],
        highlightMetric: 'Human-approved ads · Profit & Career',
        ctaLabel: 'View Analytics & Career Hub',
        ctaAction: 'demo',
      },
      {
        id: 'security',
        indexLabel: '06',
        startSec: 105,
        endSec: 120,
        title: '06. Time Savings, Full Control & Start Your Free Trial',
        shortLabel: 'Control & Start Trial',
        benefit:
          'Save hours on routine daily tasks while retaining complete authority over credentials, permissions, automated actions, and cancellation.',
        caption:
          'Save hours every week, review every automated action in your activity log, pause or disconnect any account in one click, and start your 7-day free trial today.',
        narration:
          'By unifying repetitive messaging, order checks, ad drafting, and reporting, YahivoWorkflow helps reduce operational effort and simplify every workday. You remain in complete control with encrypted server-side connections, a full activity log, and one-click options to pause automation, revoke permissions, or cancel anytime. Explore the interactive demo or start your seven-day free trial today.',
        steps: [
          'Estimate potential monthly time and labor savings with our transparent calculator',
          'Inspect every automated action, timestamp, and reason inside Activity History',
          'Pause automation, disconnect accounts, or cancel your subscription in one click',
          'Test the live Yahivo demo workspace now or start your 7-day free trial today',
        ],
        highlightMetric: 'Full user control · Cancel anytime',
        ctaLabel: 'Start Free Trial',
        ctaAction: 'onboarding',
      },
    ],
    segments: [
      {
        segmentIndex: 0,
        startSec: 0,
        endSec: 15,
        chapterId: 'overview',
        label: 'Part 1 of 8 · What YahivoWorkflow Is',
        slideTitle: 'Welcome to YahivoWorkflow',
        slideSubtitle: 'One calm workspace for store operations, support, marketing, reporting, and career tools',
        screenshotAsset: 'dash_overview.jpg',
        spokenScript:
          'Welcome to YahivoWorkflow. Instead of juggling disconnected apps every morning, bring your online store, customer messages, orders, reviewed ads, financial reports, and career tools into one organized workspace.',
      },
      {
        segmentIndex: 1,
        startSec: 15,
        endSec: 30,
        chapterId: 'register',
        label: 'Part 2 of 8 · Registration & 7-Day Free Trial',
        slideTitle: 'Create Your Account in Under Two Minutes',
        slideSubtitle: 'Sign up with Google or work email, select English or Arabic, and start your 7-day free trial',
        screenshotAsset: 'dash_onboarding.jpg',
        spokenScript:
          'Getting started takes under two minutes. Click Start Free Trial, sign in with Google or your work email, enter your store name, choose English or Arabic, and review transparent trial terms.',
      },
      {
        segmentIndex: 2,
        startSec: 30,
        endSec: 45,
        chapterId: 'connect',
        label: 'Part 3 of 8 · Connect Shopify, WhatsApp, Instagram & More',
        slideTitle: 'One-Click Official OAuth Connections',
        slideSubtitle: 'Link Shopify, WhatsApp, Instagram, Facebook, TikTok, Meta Ads, and Snapchat with zero API keys',
        screenshotAsset: 'dash_integrations.jpg',
        spokenScript:
          'Connect your channels with zero coding or manual API keys. Authorize Shopify to sync products, prices, and inventory, then link WhatsApp, Instagram, Facebook, TikTok, Meta Ads, and Snapchat via official OAuth.',
      },
      {
        segmentIndex: 3,
        startSec: 45,
        endSec: 60,
        chapterId: 'connect',
        label: 'Part 4 of 8 · Centralized Workflow Automation',
        slideTitle: 'Centralized Multi-Tool Workflow Hub',
        slideSubtitle: 'Coordinate orders, customer alerts, approvals, and daily schedules from one dashboard',
        screenshotAsset: 'dash_automation.jpg',
        spokenScript:
          'Once connected, the centralized workflow hub keeps your store, messages, and alerts synchronized. Activate ready-made automation for order confirmations, low-stock notifications, and daily follow-ups in just one click.',
      },
      {
        segmentIndex: 4,
        startSec: 60,
        endSec: 75,
        chapterId: 'support',
        label: 'Part 5 of 8 · Automatic Customer Support & Shopify Management',
        slideTitle: '24/7 Unified Inbox & Shopify Order Management',
        slideSubtitle: 'Catalog-verified replies across channels plus live inventory, fulfillment, and delivery tracking',
        screenshotAsset: 'dash_inbox.jpg',
        spokenScript:
          'Customer messages on WhatsApp, Instagram, Facebook, and web chat receive accurate 24/7 replies from your live catalog, while refunds escalate to your team. Track Shopify orders, fulfillment, and deliveries in one view.',
      },
      {
        segmentIndex: 5,
        startSec: 75,
        endSec: 90,
        chapterId: 'growth',
        label: 'Part 6 of 8 · Human-Approved Ads & Financial Performance',
        slideTitle: 'Reviewed Marketing Campaigns & Profit Analytics',
        slideSubtitle: 'Generate ad images, videos, and campaigns with mandatory approval and clear profit reporting',
        screenshotAsset: 'dash_analytics.jpg',
        spokenScript:
          'In Ad Studio, create images, video concepts, and campaigns with mandatory human review and daily spend caps before publishing. Then monitor sales, product costs, shipping, ad spend, and net profit clearly.',
      },
      {
        segmentIndex: 6,
        startSec: 90,
        endSec: 105,
        chapterId: 'growth',
        label: 'Part 7 of 8 · Dedicated Career Assistant Module',
        slideTitle: 'Career Assistant for Professionals & Job Seekers',
        slideSubtitle: 'Automated job discovery, ATS CV customization, cover letters, and employer reply tracking',
        screenshotAsset: 'dash_career.jpg',
        spokenScript:
          'YahivoWorkflow also includes a standalone Career Assistant for professionals. It discovers matching roles, tailors your CV accurately for ATS without inventing experience, drafts cover letters, and tracks employer replies and interviews.',
      },
      {
        segmentIndex: 7,
        startSec: 105,
        endSec: 120,
        chapterId: 'security',
        label: 'Part 8 of 8 · Time Savings, Full Control & Free Trial',
        slideTitle: 'Save Time While Staying Fully in Control',
        slideSubtitle: 'Encrypted credentials, full activity history, instant disconnect, and 7-day free trial',
        screenshotAsset: 'dash_orders.jpg',
        spokenScript:
          'Save hours every week while staying fully in control with encrypted accounts, full activity history, and one-click pause or disconnect anytime. Explore the interactive demo or start your seven-day free trial today.',
      },
    ],
  },
  ar: {
    language: 'ar',
    totalDurationSec: TOTAL_WELCOME_TOUR_SECONDS,
    headline: 'جولة تعريفية كاملة لمدة دقيقتين: كيف تعمل منصة YahivoWorkflow',
    subheadline:
      'شاهد لقطات حقيقية من لوحة التحكم تشرح خطوات التسجيل وربط الحسابات، والرد التلقائي على العملاء، وإدارة شوبيفاي والشحن، والإعلانات المعتمدة، وتقارير الأرباح، ومساعد التوظيف.',
    script:
      'أهلاً بكم في YahivoWorkflow — مساحة عمل منظمة لإدارة المتاجر الإلكترونية وخدمة العملاء والطلبات والإعلانات المعتمدة وتقارير الأرباح وأدوات التوظيف من لوحة تحكم واحدة واضحة مع تحكم بشري كامل وتجربة مجانية لمدة 7 أيام.',
    chapters: [
      {
        id: 'overview',
        indexLabel: '01',
        startSec: 0,
        endSec: 15,
        title: '01. ما هي منصة YahivoWorkflow ولماذا تستخدمها',
        shortLabel: 'نظرة شاملة',
        benefit:
          'استبدل الأدوات المتفرقة وجداول البيانات بلوحة عمل تجارية واحدة واضحة وسهلة الاستخدام.',
        caption:
          'مرحباً بك في YahivoWorkflow — أدر متجرك ورسائل عملائك والطلبات والإعلانات والتقارير وأدوات التوظيف من لوحة واحدة.',
        narration:
          'أهلاً بكم في YahivoWorkflow. بدلاً من التنقل اليومي بين عدة تطبيقات متفرقة، تجمع المنصة متجرك الإلكتروني ورسائل العملاء والطلبات والحملات الإعلانية والتقارير المالية وأدوات التوظيف في مساحة عمل واحدة منظمة.',
        steps: [
          'توحيد إدارة المتجر ورسائل العملاء والتسويق والتقارير في واجهة نظيفة واحدة',
          'مصممة لأصحاب الأعمال والمهنيين دون الحاجة للبرمجة أو الإعداد المعقد',
          'تضم نظام إدارة التجارة الإلكترونية ووحدة مستقلة لمساعد التوظيف المهني',
        ],
        highlightMetric: 'مساحة عمل واحدة منظمة',
        ctaLabel: 'استعرض العرض التفاعلي',
        ctaAction: 'demo',
      },
      {
        id: 'register',
        indexLabel: '02',
        startSec: 15,
        endSec: 30,
        title: '02. التسجيل وبدء التجربة المجانية لمدة 7 أيام',
        shortLabel: 'التسجيل والتجربة',
        benefit:
          'أنشئ حسابك خلال دقيقتين مع تسعير شفاف وتجربة مجانية 7 أيام وإعداد موجه خطوة بخطوة.',
        caption:
          'اضغط ابدأ التجربة المجانية، سجّل عبر Google أو بريدك التجاري، اختر العربية أو الإنجليزية وابدأ الإعداد الموجه.',
        narration:
          'يستغرق التسجيل أقل من دقيقتين. اضغط على ابدأ التجربة المجانية، سجّل الدخول عبر Google أو بريدك الإلكتروني، أدخل اسم مشروعك واختر العربية أو الإنجليزية مع شروط تجربة مجانية شفافة لمدة 7 أيام.',
        steps: [
          'اضغط على "ابدأ التجربة المجانية" من الشريط العلوي أو الصفحة الرئيسية',
          'سجّل الدخول عبر Google أو أنشئ حساباً ببريدك التجاري',
          'اختر لغة الواجهة (العربية RTL أو الإنجليزية) وأهداف عملك الأساسية',
          'راجع تفاصيل التجربة المجانية لمدة 7 أيام بدون رسوم مخفية وانتقل للإعداد',
        ],
        highlightMetric: 'تجربة مجانية 7 أيام · تسعير شفاف',
        ctaLabel: 'ابدأ التجربة المجانية',
        ctaAction: 'onboarding',
      },
      {
        id: 'connect',
        indexLabel: '03',
        startSec: 30,
        endSec: 60,
        title: '03. ربط الحسابات وتوحيد سير العمل المركزي',
        shortLabel: 'الربط وسير العمل',
        benefit:
          'اربط شوبيفاي وواتساب وإنستغرام وفيسبوك وتيك توك وميتا وسناب شات عبر OAuth الرسمي بضغطة زر.',
        caption:
          'اربط شوبيفاي وواتساب وإنستغرام وفيسبوك وتيك توك وإعلانات ميتا وسناب شات بضغطة زر دون مفاتيح API مع منسق سير عمل مركزي.',
        narration:
          'لربط متجرك لا تحتاج لمفاتيح API أو برمجة. أدخل نطاق متجر شوبيفاي ووافق بضغطة زر لمزامنة المنتجات والمخزون والسياسات، ثم اربط واتساب وإنستغرام وفيسبوك وتيك توك وإعلانات ميتا وسناب شات عبر تفويض OAuth الرسمي، لتعمل جميعها ضمن سير عمل مركزي واحد.',
        steps: [
          'أدخل نطاق شوبيفاي ووافق بضغطة زر لمزامنة المنتجات والمخزون والسياسات',
          'اربط واتساب للأعمال وإنستغرام وفيسبوك وتيك توك وميتا وسناب شات عبر OAuth',
          'نسّق قواعد العمل والتنبيهات والموافقات من لوحة أتمتة سير العمل المركزية',
          'يمكنك تخطي أي منصة الآن وإضافتها أو فصلها في أي وقت',
        ],
        highlightMetric: 'تفويض OAuth رسمي · بدون كود',
        ctaLabel: 'افتح معالج ربط الحسابات',
        ctaAction: 'onboarding',
      },
      {
        id: 'support',
        indexLabel: '04',
        startSec: 60,
        endSec: 75,
        title: '04. الرد التلقائي على العملاء وإدارة طلبات شوبيفاي',
        shortLabel: 'الدعم وشوبيفاي',
        benefit:
          'ردود دقيقة على مدار الساعة من بيانات المتجر الفعلية مع متابعة كاملة للمنتجات والطلبات والشحن والتوصيل.',
        caption:
          'ردود فورية دقيقة على رسائل واتساب وإنستغرام والموقع، مع إدارة شاملة لمنتجات شوبيفاي والمخزون والطلبات والتوصيل.',
        narration:
          'عند وصول رسائل العملاء عبر واتساب أو إنستغرام أو فيسبوك أو دردشة الموقع، ترد المنصة بدقة على مدار الساعة اعتماداً على الأسعار والمخزون الفعلي وتصعّد الحالات الحساسة لفريقك. ومن إدارة التجارة تتابع المنتجات والطلبات والشحن والتوصيل بوضوح.',
        steps: [
          'ردود فورية دقيقة على واتساب وإنستغرام وماسنجر ودردشة الموقع بالعربية والإنجليزية',
          'تصعيد تلقائي لطلبات الاسترداد والحالات الحساسة إلى فريق الدعم البشري',
          'إدارة منتجات شوبيفاي وتنبيهات نقص المخزون والطلبات المدفوعة وحالة التوصيل',
          'إشعار العملاء تلقائياً عند تحديث أرقام التتبع وحالة الشحن',
        ],
        highlightMetric: 'دعم 24/7 · متابعة الشحن والتوصيل',
        ctaLabel: 'استعرض الصندوق والطلبات',
        ctaAction: 'demo',
      },
      {
        id: 'growth',
        indexLabel: '05',
        startSec: 75,
        endSec: 105,
        title: '05. الإعلانات المعتمدة وتقارير الأرباح ومساعد التوظيف',
        shortLabel: 'الإعلانات والأرباح والتوظيف',
        benefit:
          'إنشاء حملات إعلانية بموافقة بشرية، ومراقبة المبيعات والمصروفات، والاستفادة من مساعد التوظيف المستقل.',
        caption:
          'أنشئ الإعلانات بموافقة بشرية وسقف ميزانية، راقب المبيعات والمصروفات وصافي الربح، أو استخدم مساعد التوظيف للبحث وتخصيص السيرة الذاتية.',
        narration:
          'داخل استوديو الإعلانات يمكنك إعداد الصور ومفاهيم الفيديو والنصوص لحملات ميتا وإنستغرام وتيك توك وسناب شات، ولا يُنشر أي إعلان إلا بعد موافقتك البشرية وتحديد سقف الإنفاق. وتوضح التقارير المبيعات والمصروفات وصافي الربح بدقة. كما يتيح مساعد التوظيف البحث عن الوظائف وتخصيص السيرة الذاتية ومتابعة ردود مسؤولي التوظيف.',
        steps: [
          'توليد إعلانات ميتا وإنستغرام وتيك توك وسناب شات بموافقة بشرية إلزامية',
          'مراقبة الإيرادات وتكلفة المنتجات والشحن والمصروفات الإعلانية وصافي الربح',
          'استخدام مساعد التوظيف للبحث عن الوظائف وتخصيص السيرة الذاتية بدقة لـ ATS',
          'تتبع الطلبات ورسائل التوظيف والتحضير للمقابلات من وحدة مستقلة',
        ],
        highlightMetric: 'إعلانات بموافقتك · تقارير ومساعد توظيف',
        ctaLabel: 'عرض التقارير ومساعد التوظيف',
        ctaAction: 'demo',
      },
      {
        id: 'security',
        indexLabel: '06',
        startSec: 105,
        endSec: 120,
        title: '06. توفير الوقت والتحكم الكامل وبدء التجربة المجانية',
        shortLabel: 'التحكم والانطلاق',
        benefit:
          'وفّر ساعات العمل الأسبوعية مع تحكم كامل في الصلاحيات والحسابات وسجل النشاط وحرية الإلغاء.',
        caption:
          'وفّر وقتك اليومي مع تشفير الحسابات وسجل نشاط شفاف وإيقاف فوري للأتمتة، وابدأ تجربتك المجانية لمدة 7 أيام اليوم.',
        narration:
          'بتنظيم الردود ومتابعة الطلبات وإعداد الإعلانات والتقارير، تساعدك YahivoWorkflow على توفير الوقت وتبسيط عملك اليومي مع بقاء التحكم الكامل بيدك عبر تشفير البيانات وسجل النشاط وإمكانية إيقاف الأتمتة أو فصل الحسابات في أي لحظة. ابدأ تجربتك المجانية اليوم.',
        steps: [
          'قدّر الوقت والتكلفة الممكن توفيرها شهرياً عبر الحاسبة التفاعلية',
          'راجع كل إجراء آلي ووقته وسببه داخل سجل النشاط الكامل',
          'أوقف التشغيل التلقائي أو افصل أي حساب أو ألغِ الاشتراك بضغطة زر',
          'جرّب العرض التفاعلي الآن أو ابدأ تجربتك المجانية لمدة 7 أيام اليوم',
        ],
        highlightMetric: 'تحكم كامل · إلغاء في أي وقت',
        ctaLabel: 'ابدأ التجربة المجانية',
        ctaAction: 'onboarding',
      },
    ],
    segments: [
      {
        segmentIndex: 0,
        startSec: 0,
        endSec: 15,
        chapterId: 'overview',
        label: 'الجزء 1 من 8 · نظرة عامة على YahivoWorkflow',
        slideTitle: 'أهلاً بك في YahivoWorkflow',
        slideSubtitle: 'مساحة عمل موحدة لإدارة المتجر وخدمة العملاء والتسويق والتقارير والوظائف',
        screenshotAsset: 'dash_overview.jpg',
        spokenScript:
          'أهلاً بكم في YahivoWorkflow. بدلاً من التنقل بين أدوات متفرقة كل صباح، تجمع المنصة متجرك الإلكتروني ورسائل العملاء والطلبات والحملات الإعلانية والتقارير المالية وأدوات التوظيف في لوحة تحكم تجارية واحدة منظمة.',
      },
      {
        segmentIndex: 1,
        startSec: 15,
        endSec: 30,
        chapterId: 'register',
        label: 'الجزء 2 من 8 · التسجيل والتجربة المجانية 7 أيام',
        slideTitle: 'إنشاء حسابك خلال أقل من دقيقتين',
        slideSubtitle: 'سجّل عبر Google أو بريدك التجاري وابدأ تجربتك المجانية لمدة 7 أيام',
        screenshotAsset: 'dash_onboarding.jpg',
        spokenScript:
          'التسجيل يستغرق أقل من دقيقتين. اضغط على ابدأ التجربة المجانية، سجّل بحساب Google أو بريدك التجاري، أدخل اسم متجرك واختر العربية أو الإنجليزية مع شروط اشتراك شفافة تماماً.',
      },
      {
        segmentIndex: 2,
        startSec: 30,
        endSec: 45,
        chapterId: 'connect',
        label: 'الجزء 3 من 8 · ربط شوبيفاي وواتساب وإنستغرام وتيك توك',
        slideTitle: 'ربط رسمي بضغطة زر عبر OAuth',
        slideSubtitle: 'اربط شوبيفاي وواتساب وإنستغرام وفيسبوك وتيك توك وميتا وسناب شات بدون مفاتيح API',
        screenshotAsset: 'dash_integrations.jpg',
        spokenScript:
          'ربط متجرك لا يحتاج برمجة أو مفاتيح API. فوّض شوبيفاي لمزامنة المنتجات والمخزون والسياسات تلقائياً، ثم اربط واتساب وإنستغرام وفيسبوك وتيك توك وإعلانات ميتا وسناب شات بضغطة زر.',
      },
      {
        segmentIndex: 3,
        startSec: 45,
        endSec: 60,
        chapterId: 'connect',
        label: 'الجزء 4 من 8 · منسق سير العمل المركزي',
        slideTitle: 'أتمتة سير العمل عبر جميع أدواتك',
        slideSubtitle: 'إدارة القواعد والتنبيهات والموافقات من لوحة تحكم مركزية واحدة',
        screenshotAsset: 'dash_automation.jpg',
        spokenScript:
          'بعد ربط حساباتك، يربط منسق سير العمل المركزي متجرك وقنوات الرسائل والتقارير معاً لتشغيل قواعد تأكيد الطلبات وتنبيهات المخزون والمتابعة اليومية بسهولة دون كتابة كود.',
      },
      {
        segmentIndex: 4,
        startSec: 60,
        endSec: 75,
        chapterId: 'support',
        label: 'الجزء 5 من 8 · الرد التلقائي وإدارة طلبات شوبيفاي',
        slideTitle: 'صندوق الرسائل الموحد وإدارة طلبات شوبيفاي',
        slideSubtitle: 'ردود دقيقة على مدار الساعة مع متابعة المخزون والطلبات والتوصيل',
        screenshotAsset: 'dash_inbox.jpg',
        spokenScript:
          'تتلقى استفسارات واتساب وإنستغرام وفيسبوك والموقع ردوداً دقيقة على مدار الساعة من بيانات متجرك الفعلية، بينما تتابع من لوحة التجارة منتجات شوبيفاي والمخزون والطلبات وحالة الشحن والتوصيل.',
      },
      {
        segmentIndex: 5,
        startSec: 75,
        endSec: 90,
        chapterId: 'growth',
        label: 'الجزء 6 من 8 · استوديو الإعلانات وتقارير الأرباح',
        slideTitle: 'إعلانات بموافقتك وتقارير مالية واضحة',
        slideSubtitle: 'إنشاء حملات إعلانية بسقف ميزانية ومراقبة المبيعات والمصروفات وصافي الربح',
        screenshotAsset: 'dash_analytics.jpg',
        spokenScript:
          'في استوديو الإعلانات يمكنك إعداد الصور ومفاهيم الفيديو والنصوص لحملاتك مع موافقة بشرية إلزامية وسقف ميزانية، كما توضح التقارير المبيعات وتكلفة المنتجات والمصروفات وصافي الربح.',
      },
      {
        segmentIndex: 6,
        startSec: 90,
        endSec: 105,
        chapterId: 'growth',
        label: 'الجزء 7 من 8 · وحدة مساعد التوظيف المهني',
        slideTitle: 'مساعد التوظيف للباحثين عن عمل والمهنيين',
        slideSubtitle: 'البحث عن الوظائف وتخصيص السيرة الذاتية ومتابعة ردود مسؤولي التوظيف',
        screenshotAsset: 'dash_career.jpg',
        spokenScript:
          'تضم المنصة أيضاً وحدة مستقلة لمساعد التوظيف تبحث عن الوظائف المناسبة، وتخصص سيرتك الذاتية لأنظمة ATS بدقة دون اختلاق خبرات، وتجهز خطابات التقديم وتتابع ردود الشركات والمقابلات.',
      },
      {
        segmentIndex: 7,
        startSec: 105,
        endSec: 120,
        chapterId: 'security',
        label: 'الجزء 8 من 8 · توفير الوقت والتحكم الكامل وبدء التجربة',
        slideTitle: 'وفّر وقتك وابقَ متحكماً بالكامل',
        slideSubtitle: 'تشفير الحسابات وسجل نشاط كامل وإلغاء بأي وقت مع تجربة مجانية 7 أيام',
        screenshotAsset: 'dash_orders.jpg',
        spokenScript:
          'بسّط مهامك اليومية ووفّر ساعات أسبوعياً مع بقاء التحكم الكامل بيدك عبر التشفير وسجل النشاط وإمكانية الإيقاف أو فصل الحسابات بأي وقت. ابدأ تجربتك المجانية لمدة 7 أيام اليوم.',
      },
    ],
  },
};

export function formatTimecode(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds > 0 ? Math.floor(seconds) : 0;
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins}:${String(secs).padStart(2, '0')}`;
}

export function formatVttTimestamp(seconds: number): string {
  const safe = Number.isFinite(seconds) && seconds >= 0 ? seconds : 0;
  const hours = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = Math.floor(safe % 60);
  const ms = Math.round((safe - Math.floor(safe)) * 1000);
  return `${String(hours).padStart(2, '0')}:${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

/**
 * Generates a standard WebVTT subtitle track split cleanly into readable
 * 2-line captions synchronized across all 8 walkthrough segments (120s).
 */
export function buildWebVttSubtitles(lang: WelcomeVideoLang): string {
  const content = WELCOME_VIDEO_CONTENT[lang];
  const lines: string[] = ['WEBVTT', ''];

  for (const seg of content.segments) {
    // Split each 15s spoken segment into two crisp ~7.5s cues for effortless reading
    const sentences = seg.spokenScript
      .split(/(?<=[.!؟?])\s+/)
      .map((s) => s.trim())
      .filter(Boolean);

    if (sentences.length <= 1) {
      lines.push(`${formatVttTimestamp(seg.startSec)} --> ${formatVttTimestamp(seg.endSec)}`);
      lines.push(seg.spokenScript.trim());
      lines.push('');
      continue;
    }

    const mid = Math.ceil(sentences.length / 2);
    const firstHalf = sentences.slice(0, mid).join(' ');
    const secondHalf = sentences.slice(mid).join(' ');
    const span = seg.endSec - seg.startSec;
    const splitAt = seg.startSec + Math.round((span * firstHalf.length) / Math.max(1, firstHalf.length + secondHalf.length));

    lines.push(`${formatVttTimestamp(seg.startSec)} --> ${formatVttTimestamp(splitAt)}`);
    lines.push(firstHalf);
    lines.push('');

    lines.push(`${formatVttTimestamp(splitAt)} --> ${formatVttTimestamp(seg.endSec)}`);
    lines.push(secondHalf);
    lines.push('');
  }

  return lines.join('\n');
}

export function clampTimelineTime(seconds: number, totalDuration: number): number {
  const max = Number.isFinite(totalDuration) && totalDuration > 0 ? totalDuration : TOTAL_WELCOME_TOUR_SECONDS;
  if (!Number.isFinite(seconds) || seconds <= 0) return 0;
  return Math.min(max, seconds);
}

export function getActiveChapter(
  chapters: WelcomeVideoChapter[],
  currentTime: number
): WelcomeVideoChapter | null {
  if (!chapters || chapters.length === 0) return null;
  const clamped = Math.max(0, Number.isFinite(currentTime) ? currentTime : 0);
  const matched = chapters.find((ch) => clamped >= ch.startSec && clamped < ch.endSec);
  return matched || chapters[chapters.length - 1];
}

export function getActiveSegment(
  segments: WelcomeVideoSegment[],
  currentTime: number
): WelcomeVideoSegment | null {
  if (!segments || segments.length === 0) return null;
  const clamped = Math.max(0, Number.isFinite(currentTime) ? currentTime : 0);
  const matched = segments.find((seg) => clamped >= seg.startSec && clamped < seg.endSec);
  return matched || segments[segments.length - 1];
}

export function getChapterProgress(chapter: WelcomeVideoChapter, currentTime: number): number {
  const span = chapter.endSec - chapter.startSec;
  if (span <= 0) return 0;
  const ratio = (currentTime - chapter.startSec) / span;
  return Math.max(0, Math.min(1, ratio));
}

export function getActiveStepIndex(chapter: WelcomeVideoChapter, currentTime: number): number {
  const count = chapter.steps.length;
  if (count <= 0) return 0;
  const progress = getChapterProgress(chapter, currentTime);
  return Math.min(count - 1, Math.floor(progress * count));
}

export function getFullWalkthroughTranscript(content: WelcomeVideoContent): string {
  return content.segments.map((seg) => `${seg.label} — ${seg.spokenScript}`).join(' ');
}
