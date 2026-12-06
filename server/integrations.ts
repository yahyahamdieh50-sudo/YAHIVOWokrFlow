import {
  REQUIRED_SHOPIFY_ADMIN_SCOPES,
  REQUIRED_SHOPIFY_STOREFRONT_SCOPES,
  fetchAdminOrdersWithFulfillments,
  fetchStorefrontProducts,
  getShopifyConfigStatus,
} from './shopifyClient.ts';
import { getSnapchatOAuthConnection, getSnapchatRedirectUri } from './snapchatOAuth.ts';

export type IntegrationStatus = 'connected' | 'not_configured' | 'ready' | 'error';

export interface IntegrationDescriptor {
  id: string;
  name: string;
  category: 'commerce' | 'messaging' | 'advertising' | 'analytics' | 'ai' | 'payments' | 'fulfillment';
  status: IntegrationStatus;
  summary: string;
  lastSyncedAt: string | null;
  errorNotification: string | null;
  oauthConnected?: boolean;
  oauthRedirectUri?: string;
  requiredCredentials: string[];
  developerAccount: string;
  requiredPermissions: string[];
  oauthConfiguration: string;
  webhookConfiguration: string;
  envVars: string[];
  setupInstructions: string[];
  testingProcedures: string[];
  knownRestrictions: string[];
}

function hasEnv(name: string, placeholder?: string): boolean {
  const value = process.env[name];
  if (!value || !value.trim()) return false;
  if (placeholder && value.trim() === placeholder) return false;
  return true;
}

export function getIntegrationsStatus(appUrl: string): IntegrationDescriptor[] {
  const baseUrl = (appUrl || 'https://your-app-domain.com').replace(/\/$/, '');

  const shopifyStatus = getShopifyConfigStatus();
  const whatsappConfigured = hasEnv('WHATSAPP_PHONE_NUMBER_ID') && hasEnv('WHATSAPP_ACCESS_TOKEN');
  const metaConfigured = hasEnv('META_APP_ID') && hasEnv('META_ACCESS_TOKEN');
  const metaAdsConfigured = metaConfigured && hasEnv('META_AD_ACCOUNT_ID');
  const snapOAuth = getSnapchatOAuthConnection();
  const snapchatRedirectUri = getSnapchatRedirectUri(baseUrl);
  const snapchatOAuthCredsReady = hasEnv('SNAPCHAT_CLIENT_ID') && hasEnv('SNAPCHAT_CLIENT_SECRET');
  const snapchatEnvTokenReady = hasEnv('SNAPCHAT_CLIENT_ID') && hasEnv('SNAPCHAT_ACCESS_TOKEN');
  const snapchatConfigured = snapOAuth.connected || snapchatEnvTokenReady;
  const ga4Configured = hasEnv('GA4_PROPERTY_ID') && hasEnv('GA4_MEASUREMENT_ID');
  const openaiConfigured = hasEnv('OPENAI_API_KEY');
  const anthropicConfigured = hasEnv('ANTHROPIC_API_KEY');
  const geminiConfigured = hasEnv('GEMINI_API_KEY', 'MY_GEMINI_API_KEY');
  const stripeConfigured = hasEnv('STRIPE_SECRET_KEY');

  return [
    {
      id: 'shopify',
      name: 'Shopify Storefront & Admin (Native Tapstitch POD)',
      category: 'commerce',
      status: shopifyStatus.configured ? 'connected' : shopifyStatus.invalidDomain ? 'error' : 'not_configured',
      summary: shopifyStatus.storefrontConfigured && shopifyStatus.adminConfigured
        ? `Connected Storefront & Admin APIs to ${shopifyStatus.normalizedDomain} — Tapstitch shipping rates & POD fulfillment active via Shopify.`
        : shopifyStatus.configured
          ? `Partially connected to ${shopifyStatus.normalizedDomain} (${shopifyStatus.storefrontConfigured ? 'Storefront API OK; add SHOPIFY_ADMIN_ACCESS_TOKEN for order tracking' : 'Admin API OK; add SHOPIFY_STOREFRONT_ACCESS_TOKEN for storefront checkout & shipping rates'}).`
          : shopifyStatus.invalidDomain
            ? 'Configuration error — Shopify requires an official *.myshopify.com domain (or admin.shopify.com/store/<handle> URL); using labeled Yahivo demo catalog.'
            : 'Not connected — using labeled Yahivo demo catalog until SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_ACCESS_TOKEN, and SHOPIFY_ADMIN_ACCESS_TOKEN are configured.',
      lastSyncedAt: shopifyStatus.configured ? new Date().toISOString() : null,
      errorNotification: shopifyStatus.storefrontConfigured && shopifyStatus.adminConfigured
        ? null
        : shopifyStatus.invalidDomain
          ? `SHOPIFY_STORE_DOMAIN ("${shopifyStatus.rawDomain}") is not a *.myshopify.com domain or admin.shopify.com/store/<handle> URL.`
          : `Missing ${shopifyStatus.missingEnvVars.join(', ')} in server environment.`,
      requiredCredentials: [
        'SHOPIFY_STORE_DOMAIN (*.myshopify.com)',
        'SHOPIFY_STOREFRONT_ACCESS_TOKEN (Storefront GraphQL)',
        'SHOPIFY_ADMIN_ACCESS_TOKEN (Admin GraphQL orders & Tapstitch tracking)',
      ],
      developerAccount: 'Shopify Admin > Settings > Apps and sales channels > Develop apps (plus native Tapstitch Shopify app)',
      requiredPermissions: [
        ...REQUIRED_SHOPIFY_STOREFRONT_SCOPES,
        ...REQUIRED_SHOPIFY_ADMIN_SCOPES,
      ],
      oauthConfiguration: `Custom App tokens configured server-side · Storefront GraphQL + Admin GraphQL API (2025-01).`,
      webhookConfiguration: `Endpoint: ${baseUrl}/api/webhooks/shopify · Topics: orders/create, orders/updated, fulfillments/create, products/update · Header: X-Shopify-Hmac-Sha256`,
      envVars: [
        'SHOPIFY_STORE_DOMAIN',
        'SHOPIFY_STOREFRONT_ACCESS_TOKEN',
        'SHOPIFY_ADMIN_ACCESS_TOKEN',
        'SHOPIFY_WEBHOOK_SECRET',
      ],
      setupInstructions: [
        'Open Shopify Admin > Settings > Apps and sales channels > Develop apps and create a custom app.',
        'Enable Storefront API scopes: unauthenticated_read_product_listings, unauthenticated_read_product_inventory, unauthenticated_write_checkouts, unauthenticated_read_checkouts, unauthenticated_read_customer_tags.',
        'Enable Admin API scopes: read_orders, read_fulfillments, read_shipping.',
        'Install the app, copy your tokens, and set SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_ACCESS_TOKEN, and SHOPIFY_ADMIN_ACCESS_TOKEN in server environment secrets.',
        'Install the official Tapstitch Shopify app in your store so Shopify checkout automatically displays synced Tapstitch shipping rates and fulfills POD orders.',
      ],
      testingProcedures: [
        'GET /api/shopify/storefront/products to verify Storefront GraphQL product & variant retrieval.',
        'POST /api/shopify/storefront/checkout with a deliveryAddress to verify live Shopify & Tapstitch shipping rates.',
        'GET /api/shopify/orders to verify Admin GraphQL order status and Tapstitch fulfillment tracking numbers.',
      ],
      knownRestrictions: [
        'Tapstitch does not provide a standalone public API; all POD products, shipping rates, and tracking numbers flow automatically through your connected Shopify store.',
        'GraphQL Storefront & Admin APIs enforce Shopify store rate limits.',
      ],
    },
    {
      id: 'whatsapp',
      name: 'WhatsApp Business Cloud API',
      category: 'messaging',
      status: whatsappConfigured ? 'connected' : 'not_configured',
      summary: whatsappConfigured
        ? `Connected Phone Number ID ${process.env.WHATSAPP_PHONE_NUMBER_ID}`
        : 'Not connected — configure Meta WhatsApp Cloud API credentials to send and receive real WhatsApp messages.',
      lastSyncedAt: whatsappConfigured ? new Date().toISOString() : null,
      errorNotification: whatsappConfigured ? null : 'Missing WHATSAPP_PHONE_NUMBER_ID or WHATSAPP_ACCESS_TOKEN.',
      requiredCredentials: ['Permanent System User Access Token', 'Phone Number ID', 'WhatsApp Business Account ID', 'Webhook Verify Token'],
      developerAccount: 'Meta for Developers (developers.facebook.com) + Verified Meta Business Portfolio',
      requiredPermissions: ['whatsapp_business_messaging', 'whatsapp_business_management'],
      oauthConfiguration: 'Meta Embedded Signup (OAuth 2.0) or System User permanent token stored server-side.',
      webhookConfiguration: `Callback URL: ${baseUrl}/api/webhooks/meta · Verify Token: META_WEBHOOK_VERIFY_TOKEN · Signature Header: X-Hub-Signature-256`,
      envVars: ['WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_BUSINESS_ACCOUNT_ID', 'WHATSAPP_ACCESS_TOKEN', 'META_APP_SECRET', 'META_WEBHOOK_VERIFY_TOKEN'],
      setupInstructions: [
        'Create a Business App in Meta for Developers and add the WhatsApp product.',
        'Generate a permanent System User token in Meta Business Settings with whatsapp_business_messaging permission.',
        'Configure webhook callback URL and subscribe to the messages field.',
      ],
      testingProcedures: [
        'Verify GET /api/webhooks/meta challenge handshake returns hub.challenge.',
        'Send a sandbox message to an allowlisted test phone number and confirm delivery in Unified Inbox.',
      ],
      knownRestrictions: [
        'Strict 24-hour customer service window: outside 24 hours, only Meta-approved message templates may be sent.',
        'Explicit customer opt-in and instant opt-out handling are mandatory under WhatsApp Business Policy.',
      ],
    },
    {
      id: 'instagram',
      name: 'Instagram Business',
      category: 'messaging',
      status: metaConfigured ? 'connected' : 'not_configured',
      summary: metaConfigured
        ? 'Connected via Meta Graph API'
        : 'Not connected — requires Instagram Professional account linked to a Facebook Page and Meta App review.',
      lastSyncedAt: metaConfigured ? new Date().toISOString() : null,
      errorNotification: metaConfigured ? null : 'Missing META_APP_ID and META_ACCESS_TOKEN.',
      requiredCredentials: ['Meta App ID', 'Meta App Secret', 'Page/Instagram Long-Lived Access Token'],
      developerAccount: 'Meta for Developers + Instagram Professional Account linked to Facebook Page',
      requiredPermissions: ['instagram_basic', 'instagram_manage_messages', 'pages_manage_metadata', 'pages_show_list'],
      oauthConfiguration: `Facebook Login for Business OAuth 2.0 · Redirect URI: ${baseUrl}/api/oauth/meta/callback`,
      webhookConfiguration: `Endpoint: ${baseUrl}/api/webhooks/meta · Subscribe to instagram object: messages, messaging_postbacks`,
      envVars: ['META_APP_ID', 'META_APP_SECRET', 'META_ACCESS_TOKEN', 'META_WEBHOOK_VERIFY_TOKEN'],
      setupInstructions: [
        'Convert the store Instagram profile to a Business/Creator account and connect it to a Facebook Page.',
        'Enable Connected Tools > Allow Access to Messages in Instagram Settings.',
        'Complete Meta App Review for instagram_manage_messages before onboarding external merchants.',
      ],
      testingProcedures: [
        'Send a DM from a Tester role account and verify webhook signature validation and inbox ingestion.',
      ],
      knownRestrictions: [
        '24-hour standard messaging window applies after last user interaction.',
        'Live merchant access requires Meta Advanced Access approval.',
      ],
    },
    {
      id: 'facebook_business',
      name: 'Facebook Business',
      category: 'commerce',
      status: metaConfigured ? 'connected' : 'not_configured',
      summary: metaConfigured
        ? 'Connected via Meta Business Portfolio'
        : 'Not connected — configure Meta Business credentials to manage pages, catalogs, and business assets.',
      lastSyncedAt: metaConfigured ? new Date().toISOString() : null,
      errorNotification: metaConfigured ? null : 'Missing META_APP_ID and META_ACCESS_TOKEN.',
      requiredCredentials: ['Meta App ID', 'Meta App Secret', 'Business System User Token'],
      developerAccount: 'Meta Business Suite & Meta for Developers',
      requiredPermissions: ['business_management', 'catalog_management', 'pages_read_engagement'],
      oauthConfiguration: `Facebook Login for Business · Redirect URI: ${baseUrl}/api/oauth/meta/callback`,
      webhookConfiguration: `Endpoint: ${baseUrl}/api/webhooks/meta · Page feed and catalog change topics.`,
      envVars: ['META_APP_ID', 'META_APP_SECRET', 'META_ACCESS_TOKEN'],
      setupInstructions: [
        'Verify your Meta Business Portfolio in Business Settings.',
        'Attach your Facebook Page and Commerce Catalog to the System User.',
        'Store credentials in server environment secrets.',
      ],
      testingProcedures: [
        'Query Graph API /me/businesses on the server and verify HTTP 200 asset list.',
      ],
      knownRestrictions: [
        'Business verification is mandatory for production multi-tenant access.',
      ],
    },
    {
      id: 'messenger',
      name: 'Facebook Messenger',
      category: 'messaging',
      status: metaConfigured ? 'connected' : 'not_configured',
      summary: metaConfigured
        ? 'Connected to Facebook Page Messenger'
        : 'Not connected — link a Facebook Page token and subscribe to Messenger webhooks.',
      lastSyncedAt: metaConfigured ? new Date().toISOString() : null,
      errorNotification: metaConfigured ? null : 'Missing META_APP_ID and META_ACCESS_TOKEN.',
      requiredCredentials: ['Page Access Token', 'Meta App Secret', 'Webhook Verify Token'],
      developerAccount: 'Meta for Developers (Messenger Platform)',
      requiredPermissions: ['pages_messaging', 'pages_read_engagement', 'pages_manage_metadata'],
      oauthConfiguration: `Meta OAuth 2.0 · Redirect URI: ${baseUrl}/api/oauth/meta/callback`,
      webhookConfiguration: `Endpoint: ${baseUrl}/api/webhooks/meta · Fields: messages, messaging_postbacks, message_reads`,
      envVars: ['META_APP_ID', 'META_APP_SECRET', 'META_ACCESS_TOKEN', 'META_WEBHOOK_VERIFY_TOKEN'],
      setupInstructions: [
        'Add Messenger product in Meta App Dashboard.',
        'Generate a Page Access Token and subscribe the Page to the webhook.',
      ],
      testingProcedures: [
        'Send a test message to the linked Page and confirm real-time delivery and reply routing.',
      ],
      knownRestrictions: [
        '24-hour messaging window enforced; promotional broadcasts require approved message tags or Sponsored Messages.',
      ],
    },
    {
      id: 'meta_ads',
      name: 'Meta Ads Manager',
      category: 'advertising',
      status: metaAdsConfigured ? 'connected' : 'not_configured',
      summary: metaAdsConfigured
        ? `Connected Ad Account ${process.env.META_AD_ACCOUNT_ID}`
        : 'Not connected — campaigns remain in human-reviewed Draft/Approved state until Meta Marketing API credentials are configured.',
      lastSyncedAt: metaAdsConfigured ? new Date().toISOString() : null,
      errorNotification: metaAdsConfigured ? null : 'Missing META_AD_ACCOUNT_ID or META_ACCESS_TOKEN.',
      requiredCredentials: ['Meta App ID', 'App Secret', 'Marketing API Access Token', 'Ad Account ID (act_...)'],
      developerAccount: 'Meta for Developers (Marketing API) + Meta Ads Manager Account',
      requiredPermissions: ['ads_management', 'ads_read', 'business_management'],
      oauthConfiguration: `Meta OAuth 2.0 with ads_management scope · Redirect URI: ${baseUrl}/api/oauth/meta/callback`,
      webhookConfiguration: 'Ad account insights polled via scheduled server sync; spend cap alerts via Ad Account webhooks.',
      envVars: ['META_APP_ID', 'META_APP_SECRET', 'META_ACCESS_TOKEN', 'META_AD_ACCOUNT_ID'],
      setupInstructions: [
        'Enable the Marketing API product in Meta for Developers.',
        'Set explicit ad account spend caps in Meta Ads Manager.',
        'Approve campaigns inside YAHIVO Human Review before invoking publish.',
      ],
      testingProcedures: [
        'Create a PAUSED campaign via Marketing API sandbox ad account and verify spend = $0.',
      ],
      knownRestrictions: [
        'YAHIVO blocks publishing or budget changes without recorded human approval.',
        'Standard Access requires Meta App Review and active ad account billing compliance.',
      ],
    },
    {
      id: 'snapchat',
      name: 'Snapchat Business & Marketing API',
      category: 'advertising',
      status: snapchatConfigured ? 'connected' : 'not_configured',
      summary: snapOAuth.connected
        ? `Connected via Snapchat OAuth${snapOAuth.organizationName ? ` (${snapOAuth.organizationName})` : ''} · Marketing API active (1:1 customer messaging remains disabled unless official partner permissions are granted).`
        : snapchatEnvTokenReady
          ? `Connected Snapchat Ad Account ${process.env.SNAPCHAT_AD_ACCOUNT_ID || 'Configured'}`
          : snapchatOAuthCredsReady
            ? 'OAuth credentials detected — click Connect Snapchat to authorize your Snapchat Business account.'
            : 'Not connected — Snapchat Ads supported via Marketing API; Snapchat 1:1 customer messaging is disabled unless official partner messaging permissions are granted.',
      lastSyncedAt: snapOAuth.connected
        ? snapOAuth.connectedAt
        : snapchatEnvTokenReady
          ? new Date().toISOString()
          : null,
      errorNotification: snapchatConfigured
        ? null
        : snapchatOAuthCredsReady
          ? 'Ready to authorize — complete the Snapchat OAuth popup to establish a live token.'
          : 'Missing SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET in server environment secrets.',
      oauthConnected: snapOAuth.connected,
      oauthRedirectUri: snapchatRedirectUri,
      requiredCredentials: ['Snapchat OAuth Client ID', 'Client Secret', 'Ad Account ID (optional)'],
      developerAccount: 'Snapchat Business Manager (business.snapchat.com) + Marketing API App',
      requiredPermissions: ['snapchat-marketing-api'],
      oauthConfiguration: `OAuth 2.0 Auth URL: https://accounts.snapchat.com/login/oauth2/authorize · Redirect URI: ${snapchatRedirectUri}`,
      webhookConfiguration: 'Campaign stats and conversions synced via Snapchat Marketing API v1 & Conversions API (CAPI).',
      envVars: ['SNAPCHAT_CLIENT_ID', 'SNAPCHAT_CLIENT_SECRET', 'SNAPCHAT_ACCESS_TOKEN', 'SNAPCHAT_AD_ACCOUNT_ID'],
      setupInstructions: [
        'Open Snapchat Business Manager > Business Details > OAuth Apps and create an OAuth app.',
        `Add this exact Redirect URI: ${snapchatRedirectUri}`,
        'Store SNAPCHAT_CLIENT_ID and SNAPCHAT_CLIENT_SECRET in AI Studio Settings > Secrets.',
        'Click Connect Snapchat in YAHIVO Integration Center to complete OAuth authorization.',
      ],
      testingProcedures: [
        'Click Connect Snapchat, approve Marketing API access in the popup, and verify Connected status updates automatically.',
        'Verify organization access via GET /v1/me/organizations on the server.',
      ],
      knownRestrictions: [
        'IMPORTANT: Snapchat does NOT offer a general public 1:1 customer inbox messaging API for standard merchants. Messaging remains disabled unless official partner API permissions are explicitly approved.',
      ],
    },
    {
      id: 'webchat',
      name: 'Website Live Chat Widget',
      category: 'messaging',
      status: 'ready',
      summary: 'Active & embeddable — hosted directly by YAHIVO backend (/api/widget/chat) for Shopify and external storefronts.',
      lastSyncedAt: new Date().toISOString(),
      errorNotification: null,
      requiredCredentials: ['Workspace Public Widget ID (no secret key exposed in browser)'],
      developerAccount: 'Built-in YAHIVO service — no external developer account required',
      requiredPermissions: ['Public storefront embed scope (domain allowlist configurable per workspace)'],
      oauthConfiguration: 'Not required — uses scoped workspace ID and server-side rate limiting.',
      webhookConfiguration: `Chat messages POST to ${baseUrl}/api/widget/chat and sync directly to Unified Inbox.`,
      envVars: ['APP_URL', 'GEMINI_API_KEY'],
      setupInstructions: [
        'Customize brand color, welcome copy, WhatsApp handoff number, and language in the Chat Widget configurator.',
        'Paste the generated <script> snippet before </body> in Shopify theme.liquid or any external site.',
      ],
      testingProcedures: [
        'Test live responses inside the Chat Widget Simulator in Integrations > Website Chat Widget.',
      ],
      knownRestrictions: [
        'AI replies require at least one configured server AI provider (Gemini, OpenAI, or Claude).',
      ],
    },
    {
      id: 'google_analytics',
      name: 'Google Analytics 4',
      category: 'analytics',
      status: ga4Configured ? 'connected' : 'not_configured',
      summary: ga4Configured
        ? `Connected GA4 Property ${process.env.GA4_PROPERTY_ID}`
        : 'Not connected — configure GA4 Property ID and Measurement Protocol secret for storefront traffic attribution.',
      lastSyncedAt: ga4Configured ? new Date().toISOString() : null,
      errorNotification: ga4Configured ? null : 'Missing GA4_PROPERTY_ID and GA4_MEASUREMENT_ID.',
      requiredCredentials: ['GA4 Property ID', 'Measurement ID (G-...)', 'Measurement Protocol API Secret', 'Google Analytics Data API OAuth/Service Account'],
      developerAccount: 'Google Cloud Console + Google Analytics 4 Admin',
      requiredPermissions: ['https://www.googleapis.com/auth/analytics.readonly'],
      oauthConfiguration: `Google OAuth 2.0 · Redirect URI: ${baseUrl}/api/oauth/google/callback`,
      webhookConfiguration: 'Pull-based Data API reporting + server-side Measurement Protocol purchase events.',
      envVars: ['GA4_PROPERTY_ID', 'GA4_MEASUREMENT_ID', 'GA4_API_SECRET'],
      setupInstructions: [
        'Enable Google Analytics Data API in Google Cloud Console.',
        'Copy your GA4 Property ID and Measurement ID into server secrets.',
      ],
      testingProcedures: [
        'Send a debug event to GA4 Measurement Protocol validation endpoint and verify Realtime report.',
      ],
      knownRestrictions: [
        'GA4 Data API enforces concurrent token quotas per property.',
      ],
    },
    {
      id: 'gemini',
      name: 'Google Gemini API',
      category: 'ai',
      status: geminiConfigured ? 'connected' : 'not_configured',
      summary: geminiConfigured
        ? 'Connected (server-side @google/genai · gemini-4-hydrogen active)'
        : 'Not configured — add GEMINI_API_KEY in Settings > Secrets.',
      lastSyncedAt: geminiConfigured ? new Date().toISOString() : null,
      errorNotification: geminiConfigured ? null : 'GEMINI_API_KEY is not configured in server environment.',
      requiredCredentials: ['Server-side GEMINI_API_KEY (automatically injected via AI Studio Secrets)'],
      developerAccount: 'Google AI Studio / Google Cloud',
      requiredPermissions: ['Generative Language API access'],
      oauthConfiguration: 'Server-side API key authentication only (never exposed to browser).',
      webhookConfiguration: 'Synchronous REST / SSE streaming through /api/ai/* endpoints.',
      envVars: ['GEMINI_API_KEY'],
      setupInstructions: [
        'Ensure GEMINI_API_KEY is attached in AI Studio Settings > Secrets.',
        'Select Gemini or Automatic in Workspace AI settings.',
      ],
      testingProcedures: [
        'Generate an AI reply in Unified Inbox or ask the AI Business Consultant a question.',
      ],
      knownRestrictions: [
        'Subject to workspace monthly AI credit caps and upstream rate limits.',
      ],
    },
    {
      id: 'openai',
      name: 'OpenAI API (ChatGPT)',
      category: 'ai',
      status: openaiConfigured ? 'connected' : 'not_configured',
      summary: openaiConfigured
        ? 'Connected (server-side OpenAI API active)'
        : 'Not connected — set server-side OPENAI_API_KEY to route workloads to ChatGPT models.',
      lastSyncedAt: openaiConfigured ? new Date().toISOString() : null,
      errorNotification: openaiConfigured ? null : 'OPENAI_API_KEY is not configured in server environment.',
      requiredCredentials: ['OpenAI Secret API Key (sk-...)'],
      developerAccount: 'OpenAI Platform (platform.openai.com) with active billing',
      requiredPermissions: ['Model inference scope (chat.completions)'],
      oauthConfiguration: 'Server-side Bearer token authentication only.',
      webhookConfiguration: 'Direct server-side HTTPS calls from /api/ai/* router.',
      envVars: ['OPENAI_API_KEY'],
      setupInstructions: [
        'Create a scoped project API key in OpenAI Platform.',
        'Add OPENAI_API_KEY to server environment secrets and restart server.',
      ],
      testingProcedures: [
        'Switch provider to OpenAI in Advertising Studio and run a generation test.',
      ],
      knownRestrictions: [
        'Requires funded OpenAI API balance; never exposed to client code.',
      ],
    },
    {
      id: 'anthropic',
      name: 'Anthropic API (Claude)',
      category: 'ai',
      status: anthropicConfigured ? 'connected' : 'not_configured',
      summary: anthropicConfigured
        ? 'Connected (server-side Anthropic Messages API active)'
        : 'Not connected — set server-side ANTHROPIC_API_KEY to route workloads to Claude models.',
      lastSyncedAt: anthropicConfigured ? new Date().toISOString() : null,
      errorNotification: anthropicConfigured ? null : 'ANTHROPIC_API_KEY is not configured in server environment.',
      requiredCredentials: ['Anthropic API Key (sk-ant-...)'],
      developerAccount: 'Anthropic Console (console.anthropic.com)',
      requiredPermissions: ['Messages API access'],
      oauthConfiguration: 'Server-side x-api-key header authentication only.',
      webhookConfiguration: 'Direct server-side HTTPS calls from /api/ai/* router.',
      envVars: ['ANTHROPIC_API_KEY'],
      setupInstructions: [
        'Generate a key in Anthropic Console > API Keys.',
        'Store ANTHROPIC_API_KEY in server environment secrets.',
      ],
      testingProcedures: [
        'Select Claude in AI Business Consultant and run a diagnostic query.',
      ],
      knownRestrictions: [
        'Requires active Anthropic API credits and respects organization RPM/TPM limits.',
      ],
    },
    {
      id: 'stripe',
      name: 'Stripe Payment Gateway',
      category: 'payments',
      status: stripeConfigured ? 'connected' : 'not_configured',
      summary: stripeConfigured
        ? 'Connected — Stripe Billing Checkout, 7-day trials, and Billing Portal enabled'
        : 'Not connected — set STRIPE_SECRET_KEY and Price IDs to process real subscriptions and invoices.',
      lastSyncedAt: stripeConfigured ? new Date().toISOString() : null,
      errorNotification: stripeConfigured ? null : 'Missing STRIPE_SECRET_KEY in server environment.',
      requiredCredentials: ['Stripe Secret Key (sk_live_... or sk_test_...)', 'Webhook Signing Secret (whsec_...)', 'Stripe Price IDs for Starter/Pro/Business'],
      developerAccount: 'Stripe Dashboard (dashboard.stripe.com)',
      requiredPermissions: ['Checkout Sessions', 'Customer Billing Portal', 'Subscriptions & Invoices', 'Coupons/Promotion Codes'],
      oauthConfiguration: 'Server-side Stripe SDK with restricted or secret key.',
      webhookConfiguration: `Endpoint: ${baseUrl}/api/webhooks/stripe · Events: checkout.session.completed, customer.subscription.updated, customer.subscription.deleted, invoice.payment_failed, customer.subscription.trial_will_end`,
      envVars: [
        'STRIPE_SECRET_KEY',
        'STRIPE_WEBHOOK_SECRET',
        'STRIPE_PRICE_STARTER_MONTHLY',
        'STRIPE_PRICE_STARTER_ANNUAL',
        'STRIPE_PRICE_PRO_MONTHLY',
        'STRIPE_PRICE_PRO_ANNUAL',
        'STRIPE_PRICE_BUSINESS_MONTHLY',
        'STRIPE_PRICE_BUSINESS_ANNUAL',
      ],
      setupInstructions: [
        'Create Starter ($19.99), Professional ($49.99), and Business ($99.99) recurring Products & Prices in Stripe.',
        'Enable the Stripe Customer Portal and configure trial_will_end webhook notifications.',
        'Add STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET, and Price IDs to server secrets.',
      ],
      testingProcedures: [
        'Use Stripe CLI (`stripe listen --forward-to localhost:3000/api/webhooks/stripe`) and test a 7-day trial checkout with test card 4242.',
      ],
      knownRestrictions: [
        'Never simulates a successful payment when STRIPE_SECRET_KEY is absent.',
      ],
    },
  ];
}

export async function syncLiveShopifyStore(domainInput?: string) {
  const status = getShopifyConfigStatus(domainInput);

  if (!status.normalizedDomain) {
    return {
      connected: false,
      error: status.invalidDomain
        ? `SHOPIFY_STORE_DOMAIN ("${status.rawDomain}") is invalid. Only official *.myshopify.com domains or admin.shopify.com/store/<handle> URLs are permitted.`
        : 'Shopify Storefront API credentials are not configured. Set SHOPIFY_STORE_DOMAIN, SHOPIFY_STOREFRONT_ACCESS_TOKEN, and SHOPIFY_ADMIN_ACCESS_TOKEN in server environment secrets.',
      products: [],
      orders: [],
    };
  }

  if (!status.hasStorefrontToken && !status.hasAdminToken) {
    return {
      connected: false,
      error:
        'Missing SHOPIFY_STOREFRONT_ACCESS_TOKEN and SHOPIFY_ADMIN_ACCESS_TOKEN in server environment secrets.',
      products: [],
      orders: [],
    };
  }

  const [storefrontRes, adminOrdersRes] = await Promise.all([
    status.hasStorefrontToken
      ? fetchStorefrontProducts({ domain: status.normalizedDomain, first: 50 })
      : Promise.resolve({
          connected: false,
          products: [],
          error: 'SHOPIFY_STOREFRONT_ACCESS_TOKEN not configured; products cannot be fetched from Storefront GraphQL.',
        }),
    status.hasAdminToken
      ? fetchAdminOrdersWithFulfillments({ domain: status.normalizedDomain, first: 50 })
      : Promise.resolve({
          connected: false,
          orders: [],
          error: 'SHOPIFY_ADMIN_ACCESS_TOKEN not configured; order history and Tapstitch tracking numbers skipped.',
        }),
  ]);

  if (!storefrontRes.connected && !adminOrdersRes.connected) {
    return {
      connected: false,
      error: storefrontRes.error || adminOrdersRes.error || 'Failed to sync with Shopify GraphQL API.',
      products: [],
      orders: [],
    };
  }

  return {
    connected: true,
    shopDomain: status.normalizedDomain,
    syncedAt: new Date().toISOString(),
    products: storefrontRes.products,
    orders: adminOrdersRes.orders,
    warnings: [
      !storefrontRes.connected ? storefrontRes.error : null,
      !adminOrdersRes.connected ? adminOrdersRes.error : null,
    ].filter((w): w is string => Boolean(w)),
  };
}
