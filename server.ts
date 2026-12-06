import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  AgentId,
  AIModelTier,
  AIProviderName,
  AutopilotMode,
  OrchestratorWorkflow,
} from './src/types/orchestrator.ts';
import {
  generateAdCampaignPack,
  generateConsultantBrief,
  generateCustomerServiceReply,
  generateSeoDescription,
  type AIProviderChoice,
} from './server/aiProviders.ts';
import {
  isDuplicateWebhookEvent,
  sanitizePromptInput,
  verifyHmacSha256,
} from './server/crypto.ts';
import {
  generateCoverLetterWithAi,
  generateCustomizedCvWithAi,
  generateInterviewPrepWithAi,
} from './server/careerAiService.ts';
import {
  approveAndDispatchCareerApplication,
  getCareerState,
  prepareOrUpdateApplication,
  runCareerAutopilotPipeline,
  toggleCareerDailySchedule,
  updateCareerApplicationStatus,
  updateCareerProfile,
  updateCareerSubscription,
} from './server/careerStore.ts';
import { CAREER_SUBSCRIPTION_PLANS, filterCareerJobs } from './src/lib/careerEngine.ts';
import {
  continueDeepResearchTask,
  createGenieWorldSession,
  createSupportTicketAndAlertAdmin,
  diagnoseAndResolveWebsiteProblem,
  evaluateCommerceDecision,
  listSupportTickets,
  pollDeepResearchTask,
  resolveSupportTicket,
  runSmartSemanticSearch,
  startDeepResearchTask,
} from './server/geminiAdvanced.ts';
import {
  generateAdVideo,
  generateOrEditAdImage,
  generateWorkflowFromNaturalLanguage,
  resolveGeneratedVideoPath,
  runOrchestratorChat,
  runSpecializedAgentTask,
} from './server/geminiMediaAndChat.ts';
import { getIntegrationsStatus, syncLiveShopifyStore } from './server/integrations.ts';
import { createLiveVoiceBridge } from './server/liveVoiceBridge.ts';
import {
  decideApprovalItem,
  executeWorkflowRun,
  setAutopilotControl,
  startOrchestratorScheduler,
} from './server/orchestratorEngine.ts';
import {
  appendAudit,
  getWorkspaceState,
  updateWorkspaceState,
} from './server/orchestratorStore.ts';
import { createWorkflowTemplate, WORKFLOW_NODE_PALETTE } from './server/orchestratorTemplates.ts';
import { createRateLimiter } from './server/rateLimit.ts';
import {
  calculateCartShippingRates,
  createShopifyCartCheckout,
  fetchAdminOrdersWithFulfillments,
  fetchStorefrontProducts,
  selectCartDeliveryOption,
} from './server/shopifyClient.ts';
import {
  buildSnapchatAuthUrl,
  disconnectSnapchatOAuth,
  exchangeSnapchatCode,
} from './server/snapchatOAuth.ts';
import {
  createBillingPortalSession,
  createCheckoutSession,
  verifyStripeWebhook,
} from './server/stripeService.ts';
import {
  buildWebVttSubtitles,
  generateStudioVoiceoverNarration,
  generateWelcomeVideo,
  getWelcomeVideoFilePath,
  getWelcomeVideoStatus,
  verifyWelcomeVideoTranscript,
  type WelcomeVideoLang,
} from './server/welcomeVideo.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.set('trust proxy', 1);

// Capture raw body on webhook routes for cryptographic HMAC signature verification
app.use(
  express.json({
    limit: '15mb',
    verify: (req, _res, buf) => {
      if (req.url && req.url.startsWith('/api/webhooks/')) {
        (req as express.Request & { rawBody?: Buffer }).rawBody = buf;
      }
    },
  })
);

const apiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 60 });
const aiLimiter = createRateLimiter({ windowMs: 60_000, maxRequests: 25 });

app.use('/api/', apiLimiter);

// Health check
app.get('/api/health', (_req, res) => {
  res.json({
    ok: true,
    timestamp: new Date().toISOString(),
    environment: process.env.NODE_ENV || 'development',
  });
});

function resolveAppUrl(req: express.Request): string {
  if (process.env.APP_URL && process.env.APP_URL.trim() && process.env.APP_URL.trim() !== 'MY_APP_URL') {
    return process.env.APP_URL.trim().replace(/\/+$/, '');
  }
  return `${req.protocol}://${req.get('host')}`.replace(/\/+$/, '');
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function serializeForScript(payload: unknown): string {
  return JSON.stringify(payload)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/\//g, '\\u002f')
    .replace(/\u2028/g, '\\u2028')
    .replace(/\u2029/g, '\\u2029');
}

function renderOAuthCallbackPage(payload: {
  type: 'OAUTH_AUTH_SUCCESS' | 'OAUTH_AUTH_ERROR';
  provider: string;
  organizationName?: string | null;
  error?: string;
}): string {
  const isSuccess = payload.type === 'OAUTH_AUTH_SUCCESS';
  const heading = isSuccess ? 'Snapchat Connected' : 'Snapchat Authorization Failed';
  const message = isSuccess
    ? 'Authentication successful. This window will close automatically.'
    : payload.error || 'Could not complete Snapchat authorization.';
  const serialized = serializeForScript(payload);

  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escapeHtml(heading)}</title>
    <style>
      body { font-family: system-ui, -apple-system, sans-serif; background: #f8fafc; color: #0f172a; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; padding: 24px; }
      .card { max-width: 420px; background: #fff; border: 1px solid #e2e8f0; border-radius: 12px; padding: 24px; box-shadow: 0 8px 24px rgba(15, 23, 42, 0.08); }
      h1 { font-size: 18px; margin: 0 0 8px; }
      p { font-size: 14px; line-height: 1.5; color: #475569; margin: 0; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${escapeHtml(heading)}</h1>
      <p>${escapeHtml(message)}</p>
    </div>
    <script>
      (function () {
        var payload = ${serialized};
        if (window.opener && typeof window.opener.postMessage === 'function') {
          window.opener.postMessage(payload, '*');
          setTimeout(function () { window.close(); }, 350);
        }
      })();
    </script>
  </body>
</html>`;
}

// Live Integrations Status (never fabricates connected state)
app.get('/api/integrations/status', (req, res) => {
  const inferredUrl = resolveAppUrl(req);
  res.json({
    appUrl: inferredUrl,
    integrations: getIntegrationsStatus(inferredUrl),
  });
});

// Snapchat OAuth 2.0 Authorization URL (opens directly in popup from client)
app.get('/api/oauth/snapchat/url', (req, res) => {
  const result = buildSnapchatAuthUrl(resolveAppUrl(req));
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

// Snapchat OAuth 2.0 Callback (supports both with and without trailing slash)
app.get(['/api/oauth/snapchat/callback', '/api/oauth/snapchat/callback/'], async (req, res) => {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');

  const oauthError = typeof req.query.error === 'string' ? req.query.error : '';
  if (oauthError) {
    const safeError =
      oauthError === 'access_denied'
        ? 'Snapchat authorization was cancelled or denied.'
        : 'Snapchat returned an authorization error. Please verify your app settings and try again.';
    return res.status(400).send(
      renderOAuthCallbackPage({
        type: 'OAUTH_AUTH_ERROR',
        provider: 'snapchat',
        error: safeError,
      })
    );
  }

  try {
    const code = typeof req.query.code === 'string' ? req.query.code : undefined;
    const state = typeof req.query.state === 'string' ? req.query.state : undefined;
    const exchange = await exchangeSnapchatCode({ code, state });

    if (!exchange.ok) {
      return res.status(400).send(
        renderOAuthCallbackPage({
          type: 'OAUTH_AUTH_ERROR',
          provider: 'snapchat',
          error: exchange.error || 'Snapchat OAuth exchange failed.',
        })
      );
    }

    return res.status(200).send(
      renderOAuthCallbackPage({
        type: 'OAUTH_AUTH_SUCCESS',
        provider: 'snapchat',
        organizationName: exchange.organizationName ?? null,
      })
    );
  } catch {
    return res.status(502).send(
      renderOAuthCallbackPage({
        type: 'OAUTH_AUTH_ERROR',
        provider: 'snapchat',
        error: 'Unable to complete token exchange with Snapchat servers.',
      })
    );
  }
});

// Disconnect runtime Snapchat OAuth session
app.post('/api/oauth/snapchat/disconnect', (_req, res) => {
  disconnectSnapchatOAuth();
  return res.json({ ok: true });
});

// Shopify Storefront GraphQL + Admin GraphQL full store sync (SSRF-hardened *.myshopify.com only)
app.post('/api/shopify/sync', async (req, res) => {
  try {
    const shopDomain = typeof req.body?.shopDomain === 'string' ? req.body.shopDomain : undefined;
    const result = await syncLiveShopifyStore(shopDomain);
    if (!result.connected) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      connected: false,
      error: err instanceof Error ? err.message : 'Failed to reach Shopify GraphQL API.',
    });
  }
});

// 1. Fetch products & variants via Shopify Storefront GraphQL API
app.get('/api/shopify/storefront/products', async (req, res) => {
  try {
    const shopDomain = typeof req.query.shopDomain === 'string' ? req.query.shopDomain : undefined;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const first = req.query.first ? Number(req.query.first) : 50;
    const result = await fetchStorefrontProducts({ domain: shopDomain, first, query });
    if (!result.connected) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      connected: false,
      error: err instanceof Error ? err.message : 'Failed to fetch Shopify Storefront products.',
      products: [],
    });
  }
});

// 2a. Create Shopify Cart / Checkout & optionally calculate Shopify + Tapstitch shipping rates
app.post('/api/shopify/storefront/checkout', async (req, res) => {
  try {
    const body = req.body || {};
    const result = await createShopifyCartCheckout({
      domain: typeof body.shopDomain === 'string' ? body.shopDomain : undefined,
      lines: Array.isArray(body.lines) ? body.lines : [],
      deliveryAddress:
        body.deliveryAddress && typeof body.deliveryAddress === 'object'
          ? body.deliveryAddress
          : undefined,
      buyerEmail: typeof body.buyerEmail === 'string' ? body.buyerEmail : undefined,
      note: typeof body.note === 'string' ? body.note : undefined,
    });
    if (!result.ok) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to create Shopify Storefront cart checkout.',
    });
  }
});

// 2b. Calculate live Shopify & Tapstitch-synced shipping rates for a delivery address
app.post('/api/shopify/storefront/shipping-rates', async (req, res) => {
  try {
    const body = req.body || {};
    const result = await calculateCartShippingRates({
      domain: typeof body.shopDomain === 'string' ? body.shopDomain : undefined,
      cartId: typeof body.cartId === 'string' ? body.cartId : '',
      deliveryAddress:
        body.deliveryAddress && typeof body.deliveryAddress === 'object'
          ? body.deliveryAddress
          : { country: '' },
    });
    if (!result.ok) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to calculate Shopify cart shipping rates.',
    });
  }
});

// 2c. Select a shipping rate / delivery option on an existing Shopify cart
app.post('/api/shopify/storefront/select-shipping', async (req, res) => {
  try {
    const body = req.body || {};
    const result = await selectCartDeliveryOption({
      domain: typeof body.shopDomain === 'string' ? body.shopDomain : undefined,
      cartId: typeof body.cartId === 'string' ? body.cartId : '',
      deliveryGroupId: typeof body.deliveryGroupId === 'string' ? body.deliveryGroupId : '',
      deliveryOptionHandle:
        typeof body.deliveryOptionHandle === 'string' ? body.deliveryOptionHandle : '',
    });
    if (!result.ok) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      ok: false,
      error: err instanceof Error ? err.message : 'Failed to update Shopify delivery option.',
    });
  }
});

// 3. Retrieve Shopify Admin Order status, shipping lines & Tapstitch fulfillment tracking numbers
app.get('/api/shopify/orders', async (req, res) => {
  try {
    const shopDomain = typeof req.query.shopDomain === 'string' ? req.query.shopDomain : undefined;
    const query = typeof req.query.q === 'string' ? req.query.q : undefined;
    const first = req.query.first ? Number(req.query.first) : 50;
    const result = await fetchAdminOrdersWithFulfillments({ domain: shopDomain, first, query });
    if (!result.connected) {
      return res.status(400).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(502).json({
      connected: false,
      error: err instanceof Error ? err.message : 'Failed to fetch Shopify Admin orders & fulfillments.',
      orders: [],
    });
  }
});

// AI Customer Service Agent (grounded strictly in store catalog & policies)
app.post('/api/ai/customer-service', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.customerMessage || typeof body.customerMessage !== 'string') {
      return res.status(400).json({ error: 'customerMessage is required.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : 'auto';

    const result = await generateCustomerServiceReply({
      provider,
      storeName: sanitizePromptInput(body.storeName || 'Yahivo', 120),
      storeDomain: sanitizePromptInput(body.storeDomain || 'www.yahivo.com', 160),
      customerMessage: body.customerMessage,
      conversationHistory: Array.isArray(body.conversationHistory) ? body.conversationHistory : [],
      catalog: Array.isArray(body.catalog) ? body.catalog : [],
      customerOrder: body.customerOrder || null,
      shippingPolicy: sanitizePromptInput(body.shippingPolicy || '', 1500),
      returnPolicy: sanitizePromptInput(body.returnPolicy || '', 1500),
      brandVoice: sanitizePromptInput(body.brandVoice || 'Polite, concise, helpful', 500),
    });

    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI customer service generation failed.';
    return res.status(400).json({ error: message });
  }
});

// AI Advertising Studio generator (multi-platform + A/B variations)
app.post('/api/ai/ad-studio', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.product || typeof body.product.title !== 'string') {
      return res.status(400).json({ error: 'Valid product selection is required.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : 'auto';

    const result = await generateAdCampaignPack({
      provider,
      storeName: sanitizePromptInput(body.storeName || 'Yahivo', 120),
      product: body.product,
      country: String(body.country || 'United Arab Emirates'),
      audience: String(body.audience || 'Design-conscious online shoppers'),
      ageRange: String(body.ageRange || '24-44'),
      language: String(body.language || 'English'),
      objective: String(body.objective || 'Conversions & Sales'),
      budgetUsd: Math.max(10, Number(body.budgetUsd || 500)),
      durationDays: Math.max(1, Number(body.durationDays || 14)),
      creativeStyle: String(body.creativeStyle || 'Editorial Minimalist'),
      campaignType: String(body.campaignType || 'Product Launch'),
    });

    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI advertising generation failed.';
    return res.status(400).json({ error: message });
  }
});

// AI Business Consultant (separates verified findings, estimates, assumptions, missing info)
app.post('/api/ai/consultant', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.question || typeof body.question !== 'string') {
      return res.status(400).json({ error: 'Question is required.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : 'auto';

    const result = await generateConsultantBrief({
      provider,
      storeName: sanitizePromptInput(body.storeName || 'Yahivo', 120),
      question: body.question,
      metricsSnapshot: body.metricsSnapshot && typeof body.metricsSnapshot === 'object' ? body.metricsSnapshot : {},
      isDemoData: Boolean(body.isDemoData),
    });

    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'AI consultant query failed.';
    return res.status(400).json({ error: message });
  }
});

// AI SEO Product Description generator
app.post('/api/ai/seo-description', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    if (!body.title || typeof body.title !== 'string') {
      return res.status(400).json({ error: 'Product title is required.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : 'auto';

    const result = await generateSeoDescription({
      provider,
      title: body.title,
      category: String(body.category || 'Accessories'),
      price: Number(body.price || 0),
      currentDescription: String(body.currentDescription || ''),
      language: String(body.language || 'English'),
    });
    return res.json(result);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'SEO generation failed.';
    return res.status(400).json({ error: message });
  }
});

// Welcome Presenter Video status, full 2-minute (8x15s) speaking-face generation (gemini-omni-1.2-flash), and MP4 Range streaming
app.get('/api/welcome-video/status', async (req, res) => {
  const lang: WelcomeVideoLang = req.query.lang === 'ar' ? 'ar' : 'en';
  return res.json(await getWelcomeVideoStatus(lang));
});

app.post('/api/welcome-video/generate', aiLimiter, async (req, res) => {
  try {
    const lang: WelcomeVideoLang = req.body?.language === 'ar' ? 'ar' : 'en';
    const status = await generateWelcomeVideo(lang);
    return res.json({ ok: true, ...status });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Welcome video generation failed.';
    return res.status(502).json({ ok: false, error: message });
  }
});

app.post('/api/welcome-video/narration', aiLimiter, async (req, res) => {
  try {
    const lang: WelcomeVideoLang = req.body?.language === 'ar' ? 'ar' : 'en';
    const status = await generateStudioVoiceoverNarration(lang);
    return res.json({ ok: true, ...status });
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Studio voiceover synthesis failed.';
    return res.status(502).json({ ok: false, error: message });
  }
});

app.get('/api/welcome-video/verify-transcript', aiLimiter, async (req, res) => {
  try {
    const lang: WelcomeVideoLang = req.query.lang === 'ar' ? 'ar' : 'en';
    const result = await verifyWelcomeVideoTranscript(lang);
    return res.json(result);
  } catch (err) {
    const message =
      err instanceof Error ? err.message : 'Transcript verification failed.';
    return res.status(502).json({ ok: false, error: message });
  }
});

app.get('/api/welcome-video/subtitles/:lang.vtt', (req, res) => {
  const lang: WelcomeVideoLang = req.params.lang === 'ar' ? 'ar' : 'en';
  res.setHeader('Content-Type', 'text/vtt; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=300');
  return res.send(buildWebVttSubtitles(lang));
});

app.get('/api/welcome-video/stream/:lang', (req, res) => {
  const lang: WelcomeVideoLang = req.params.lang === 'ar' ? 'ar' : 'en';
  const filePath = getWelcomeVideoFilePath(lang);
  if (!filePath || !fs.existsSync(filePath)) {
    return res.status(404).json({ error: 'Welcome video has not been generated yet.' });
  }

  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=300');

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (!match) {
      return res.status(416).end();
    }
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;
    if (start >= fileSize || end < start) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }

  res.setHeader('Content-Length', String(fileSize));
  return fs.createReadStream(filePath).pipe(res);
});

// Embeddable Website AI Chat Widget endpoint (CORS-enabled for external Shopify storefronts)
app.options('/api/widget/chat', (_req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  return res.status(204).end();
});

app.post('/api/widget/chat', aiLimiter, async (req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
  try {
    const body = req.body || {};
    if (!body.message || typeof body.message !== 'string') {
      return res.status(400).json({ error: 'message is required.' });
    }
    const result = await generateCustomerServiceReply({
      provider: 'auto',
      storeName: sanitizePromptInput(body.storeName || 'Yahivo', 120),
      storeDomain: sanitizePromptInput(body.storeDomain || 'www.yahivo.com', 160),
      customerMessage: body.message,
      conversationHistory: Array.isArray(body.history) ? body.history : [],
      catalog: Array.isArray(body.catalog) ? body.catalog : [],
      customerOrder: body.customerOrder || null,
      shippingPolicy: sanitizePromptInput(body.shippingPolicy || 'Standard shipping 2-4 business days; express available.', 1500),
      returnPolicy: sanitizePromptInput(body.returnPolicy || '14-day unused returns with original packaging.', 1500),
      brandVoice: 'Warm, accurate, concise storefront concierge',
    });
    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Chat widget AI request failed.',
    });
  }
});

// Self-contained embeddable storefront chat widget script for Shopify & external websites
app.get('/widget-loader.js', (_req, res) => {
  res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.send(`(function(){
  if (window.__qantaraWidgetLoaded) return;
  window.__qantaraWidgetLoaded = true;
  var cfg = window.QantaraWidgetConfig || {};
  var color = typeof cfg.brandColor === 'string' && /^#[0-9a-fA-F]{3,8}$/.test(cfg.brandColor) ? cfg.brandColor : '#1D4ED8';
  var endpoint = cfg.apiEndpoint || (window.location.origin + '/api/widget/chat');
  var waDigits = String(cfg.whatsappFallback || '').replace(/[^0-9]/g, '');
  var history = [];
  var isOpen = false;

  var btn = document.createElement('button');
  btn.type = 'button';
  btn.setAttribute('aria-label', 'Open store chat assistant');
  btn.textContent = 'Chat';
  btn.style.cssText = 'position:fixed;bottom:20px;right:20px;z-index:2147483000;background:'+color+';color:#fff;border:none;border-radius:9999px;padding:12px 18px;font:600 14px/1 system-ui,sans-serif;cursor:pointer;box-shadow:0 8px 24px rgba(15,23,42,.22);';

  var panel = document.createElement('div');
  panel.style.cssText = 'position:fixed;bottom:76px;right:20px;z-index:2147483000;width:360px;max-width:calc(100vw - 32px);height:480px;max-height:calc(100vh - 110px);background:#fff;border:1px solid #e2e8f0;border-radius:14px;box-shadow:0 16px 40px rgba(15,23,42,.2);display:none;flex-direction:column;overflow:hidden;font-family:system-ui,-apple-system,sans-serif;';

  var header = document.createElement('div');
  header.style.cssText = 'background:'+color+';color:#fff;padding:14px 16px;display:flex;align-items:center;justify-content:space-between;font-size:14px;font-weight:600;';
  var title = document.createElement('span');
  title.textContent = (cfg.storeDomain || 'Store') + ' Concierge';
  header.appendChild(title);
  if (waDigits) {
    var waLink = document.createElement('a');
    waLink.href = 'https://wa.me/' + waDigits;
    waLink.target = '_blank';
    waLink.rel = 'noopener noreferrer';
    waLink.textContent = 'WhatsApp';
    waLink.style.cssText = 'color:#fff;font-size:12px;text-decoration:underline;';
    header.appendChild(waLink);
  }

  var feed = document.createElement('div');
  feed.style.cssText = 'flex:1;overflow-y:auto;padding:14px;background:#f8fafc;display:flex;flex-direction:column;gap:10px;font-size:13px;';

  function appendMsg(role, text) {
    var row = document.createElement('div');
    row.style.cssText = 'display:flex;justify-content:' + (role === 'customer' ? 'flex-end' : 'flex-start') + ';';
    var bubble = document.createElement('div');
    bubble.textContent = text;
    bubble.dir = 'auto';
    bubble.style.cssText = 'max-width:85%;padding:9px 12px;border-radius:10px;line-height:1.45;' + (role === 'customer' ? 'background:'+color+';color:#fff;' : 'background:#fff;color:#0f172a;border:1px solid #e2e8f0;');
    row.appendChild(bubble);
    feed.appendChild(row);
    feed.scrollTop = feed.scrollHeight;
  }
  appendMsg('ai', 'Hello! Ask about products, availability, shipping, or your order in English or Arabic.');

  var form = document.createElement('form');
  form.style.cssText = 'display:flex;gap:8px;padding:10px;border-top:1px solid #e2e8f0;background:#fff;';
  var input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Ask a question…';
  input.style.cssText = 'flex:1;border:1px solid #cbd5e1;border-radius:8px;padding:8px 10px;font-size:13px;';
  var send = document.createElement('button');
  send.type = 'submit';
  send.textContent = 'Send';
  send.style.cssText = 'background:'+color+';color:#fff;border:none;border-radius:8px;padding:8px 14px;font-size:13px;font-weight:600;cursor:pointer;';
  form.appendChild(input);
  form.appendChild(send);

  form.addEventListener('submit', function(e){
    e.preventDefault();
    var text = input.value.trim();
    if (!text) return;
    input.value = '';
    appendMsg('customer', text);
    history.push({ sender: 'customer', text: text });
    send.disabled = true;
    fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ message: text, storeDomain: cfg.storeDomain || window.location.hostname, history: history })
    })
      .then(function(r){ return r.json(); })
      .then(function(json){
        var reply = (json && json.data && json.data.reply) || (json && json.error) || 'Please try again shortly.';
        appendMsg('ai', reply);
        history.push({ sender: 'ai', text: reply });
      })
      .catch(function(){ appendMsg('ai', 'Unable to reach storefront concierge right now.'); })
      .finally(function(){ send.disabled = false; });
  });

  btn.addEventListener('click', function(){
    isOpen = !isOpen;
    panel.style.display = isOpen ? 'flex' : 'none';
    btn.textContent = isOpen ? 'Close' : 'Chat';
  });

  panel.appendChild(header);
  panel.appendChild(feed);
  panel.appendChild(form);
  document.body.appendChild(panel);
  document.body.appendChild(btn);
})();`);
});

// Stripe Billing Checkout & Customer Portal
app.post('/api/stripe/checkout', async (req, res) => {
  try {
    const planId = req.body?.planId;
    const billingCycle = req.body?.billingCycle === 'annual' ? 'annual' : 'monthly';
    if (!['starter', 'professional', 'business'].includes(planId)) {
      return res.status(400).json({ error: 'Invalid planId.' });
    }
    const appUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${req.get('host')}`;
    const result = await createCheckoutSession({
      planId,
      billingCycle,
      customerEmail: typeof req.body?.customerEmail === 'string' ? req.body.customerEmail : undefined,
      couponCode: typeof req.body?.couponCode === 'string' ? req.body.couponCode : undefined,
      appUrl,
    });
    if (!result.configured) {
      return res.status(503).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Stripe checkout creation failed.',
    });
  }
});

app.post('/api/stripe/portal', async (req, res) => {
  try {
    const appUrl =
      process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
        ? process.env.APP_URL
        : `${req.protocol}://${req.get('host')}`;
    const result = await createBillingPortalSession({
      stripeCustomerId:
        typeof req.body?.stripeCustomerId === 'string' ? req.body.stripeCustomerId : undefined,
      appUrl,
    });
    if (!result.configured) {
      return res.status(503).json(result);
    }
    return res.json(result);
  } catch (err) {
    return res.status(500).json({
      error: err instanceof Error ? err.message : 'Stripe portal session failed.',
    });
  }
});

// Verified Webhooks (Shopify, Meta/WhatsApp/IG/Messenger, Stripe) with replay prevention
app.post('/api/webhooks/shopify', (req, res) => {
  const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody || Buffer.from('');
  const hmac = req.header('X-Shopify-Hmac-Sha256');
  const webhookId = req.header('X-Shopify-Webhook-Id') || `shp-${Date.now()}`;

  if (!verifyHmacSha256(rawBody, hmac, process.env.SHOPIFY_WEBHOOK_SECRET, 'base64')) {
    return res.status(401).json({ error: 'Invalid or unconfigured Shopify webhook signature.' });
  }
  if (isDuplicateWebhookEvent(webhookId)) {
    return res.status(200).json({ received: true, duplicate: true });
  }
  return res.status(200).json({ received: true, topic: req.header('X-Shopify-Topic') || 'unknown' });
});

app.get('/api/webhooks/meta', (req, res) => {
  const mode = req.query['hub.mode'];
  const token = req.query['hub.verify_token'];
  const challenge = req.query['hub.challenge'];
  if (mode === 'subscribe' && token && process.env.META_WEBHOOK_VERIFY_TOKEN && token === process.env.META_WEBHOOK_VERIFY_TOKEN) {
    return res.status(200).send(String(challenge || ''));
  }
  return res.status(403).json({ error: 'Meta webhook verification failed.' });
});

app.post('/api/webhooks/meta', (req, res) => {
  const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody || Buffer.from('');
  const sig = req.header('X-Hub-Signature-256');
  if (!verifyHmacSha256(rawBody, sig, process.env.META_APP_SECRET, 'hex', 'sha256=')) {
    return res.status(401).json({ error: 'Invalid or unconfigured Meta webhook signature.' });
  }
  const eventId = `meta-${req.body?.entry?.[0]?.id || 'evt'}-${req.body?.entry?.[0]?.time || Date.now()}`;
  if (isDuplicateWebhookEvent(eventId)) {
    return res.status(200).json({ received: true, duplicate: true });
  }
  return res.status(200).json({ received: true });
});

app.post('/api/webhooks/stripe', (req, res) => {
  const rawBody = (req as express.Request & { rawBody?: Buffer }).rawBody || Buffer.from('');
  const sig = req.header('stripe-signature');
  const { verified, event } = verifyStripeWebhook(rawBody, sig);
  if (!verified || !event) {
    return res.status(401).json({ error: 'Invalid or unconfigured Stripe webhook signature.' });
  }
  if (isDuplicateWebhookEvent(event.id)) {
    return res.status(200).json({ received: true, duplicate: true });
  }
  return res.status(200).json({ received: true, type: event.type });
});

// ============================================================================
// Central AI Workflow Orchestrator, Multi-Agent, Media Studio & Live Voice API
// ============================================================================

app.get('/api/orchestrator/state', (req, res) => {
  const workspaceId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
  const state = getWorkspaceState(workspaceId);
  return res.json({
    ok: true,
    state,
    palette: WORKFLOW_NODE_PALETTE,
  });
});

app.post('/api/orchestrator/autopilot', (req, res) => {
  const body = req.body || {};
  const mode: AutopilotMode | undefined = ['manual', 'smart_autopilot', 'advanced_autopilot'].includes(
    body.autopilotMode
  )
    ? body.autopilotMode
    : undefined;
  const updated = setAutopilotControl({
    workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    autopilotActive: typeof body.autopilotActive === 'boolean' ? body.autopilotActive : undefined,
    autopilotMode: mode,
    emergencyStop: typeof body.emergencyStop === 'boolean' ? body.emergencyStop : undefined,
    actor: sanitizePromptInput(body.actor || 'Workspace Owner', 80),
  });
  return res.json({ ok: true, state: updated });
});

app.post('/api/orchestrator/workflows', (req, res) => {
  const body = req.body || {};
  const wf = body.workflow as OrchestratorWorkflow | undefined;
  if (!wf || typeof wf.name !== 'string' || !Array.isArray(wf.nodes)) {
    return res.status(400).json({ error: 'Valid workflow payload with name and nodes is required.' });
  }
  const now = new Date().toISOString();
  const state = updateWorkspaceState(body.workspaceId, (s) => {
    const id = wf.id || `wf-${Date.now().toString(36)}`;
    const existingIdx = s.workflows.findIndex((item) => item.id === id);
    if (existingIdx >= 0) {
      const prev = s.workflows[existingIdx];
      const nextVersion = prev.version + 1;
      const updatedWf: OrchestratorWorkflow = {
        ...prev,
        ...wf,
        id,
        version: nextVersion,
        updatedAt: now,
        versions: [
          {
            version: nextVersion,
            savedAt: now,
            note: sanitizePromptInput(body.versionNote || 'Updated workflow canvas', 120),
            nodeCount: wf.nodes.length,
            edgeCount: Array.isArray(wf.edges) ? wf.edges.length : 0,
            nodes: wf.nodes,
            edges: Array.isArray(wf.edges) ? wf.edges : [],
          },
          ...prev.versions,
        ].slice(0, 12),
      };
      s.workflows[existingIdx] = updatedWf;
      appendAudit(s, body.actor || 'Workspace Owner', 'WORKFLOW_UPDATED', updatedWf.name, `Saved v${nextVersion}.`);
    } else {
      const createdWf: OrchestratorWorkflow = {
        ...wf,
        id,
        version: 1,
        createdAt: now,
        updatedAt: now,
        lastRunAt: null,
        runsCount: 0,
        successCount: 0,
        failureCount: 0,
        edges: Array.isArray(wf.edges) ? wf.edges : [],
        versions: [
          {
            version: 1,
            savedAt: now,
            note: sanitizePromptInput(body.versionNote || 'Initial workflow creation', 120),
            nodeCount: wf.nodes.length,
            edgeCount: Array.isArray(wf.edges) ? wf.edges.length : 0,
            nodes: wf.nodes,
            edges: Array.isArray(wf.edges) ? wf.edges : [],
          },
        ],
      };
      s.workflows.unshift(createdWf);
      appendAudit(s, body.actor || 'Workspace Owner', 'WORKFLOW_CREATED', createdWf.name, `${wf.nodes.length} nodes added.`);
    }
  });
  return res.json({ ok: true, state });
});

app.post('/api/orchestrator/workflows/template/:key', (req, res) => {
  const key = String(req.params.key || '').toUpperCase();
  if (!['A', 'B', 'C', 'D', 'E', 'F', 'G'].includes(key)) {
    return res.status(400).json({ error: 'Template key must be A, B, C, D, E, F, or G.' });
  }
  const tpl = createWorkflowTemplate(key as 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G');
  tpl.id = `wf-tpl-${key.toLowerCase()}-${Date.now().toString(36)}`;
  const state = updateWorkspaceState(req.body?.workspaceId, (s) => {
    s.workflows.unshift(tpl);
    appendAudit(s, 'Workspace Owner', 'WORKFLOW_TEMPLATE_INSTALLED', tpl.name, `Installed template ${key}.`);
  });
  return res.json({ ok: true, workflow: tpl, state });
});

app.post('/api/orchestrator/workflows/:id/duplicate', (req, res) => {
  const wfId = req.params.id;
  let duplicated: OrchestratorWorkflow | null = null;
  const state = updateWorkspaceState(req.body?.workspaceId, (s) => {
    const found = s.workflows.find((w) => w.id === wfId);
    if (!found) return;
    const now = new Date().toISOString();
    duplicated = {
      ...JSON.parse(JSON.stringify(found)),
      id: `wf-copy-${Date.now().toString(36)}`,
      name: `${found.name} (Copy)`,
      enabled: false,
      version: 1,
      createdAt: now,
      updatedAt: now,
      lastRunAt: null,
      runsCount: 0,
      successCount: 0,
      failureCount: 0,
    };
    s.workflows.unshift(duplicated!);
    appendAudit(s, 'Workspace Owner', 'WORKFLOW_DUPLICATED', duplicated!.name, `Cloned from ${found.name}.`);
  });
  if (!duplicated) {
    return res.status(404).json({ error: 'Workflow not found.' });
  }
  return res.json({ ok: true, workflow: duplicated, state });
});

app.post('/api/orchestrator/workflows/:id/run', (req, res) => {
  const result = executeWorkflowRun({
    workspaceId: typeof req.body?.workspaceId === 'string' ? req.body.workspaceId : undefined,
    workflowId: req.params.id,
    triggeredBy: 'manual',
    eventDedupeKey: typeof req.body?.eventDedupeKey === 'string' ? req.body.eventDedupeKey : undefined,
    actor: sanitizePromptInput(req.body?.actor || 'Workspace Owner', 80),
    inputContext: req.body?.inputContext && typeof req.body.inputContext === 'object' ? req.body.inputContext : undefined,
  });
  if (!result.ok) {
    return res.status(400).json(result);
  }
  const state = getWorkspaceState(req.body?.workspaceId);
  return res.json({ ok: true, run: result.run, duplicate: Boolean(result.duplicate), state });
});

app.post('/api/orchestrator/generate-workflow', aiLimiter, async (req, res) => {
  try {
    const command = typeof req.body?.command === 'string' ? req.body.command : '';
    const proposal = await generateWorkflowFromNaturalLanguage({
      workspaceId: typeof req.body?.workspaceId === 'string' ? req.body.workspaceId : undefined,
      command,
    });
    return res.json({ ok: true, proposal });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to generate workflow from natural language.',
    });
  }
});

app.post('/api/orchestrator/approvals/:id/decision', (req, res) => {
  const decision = req.body?.decision;
  if (!['approved', 'rejected', 'edited', 'regeneration_requested'].includes(decision)) {
    return res.status(400).json({ error: 'Invalid approval decision.' });
  }
  const result = decideApprovalItem({
    workspaceId: typeof req.body?.workspaceId === 'string' ? req.body.workspaceId : undefined,
    approvalId: req.params.id,
    decision,
    actor: sanitizePromptInput(req.body?.actor || 'Workspace Owner', 80),
    note: typeof req.body?.note === 'string' ? sanitizePromptInput(req.body.note, 300) : undefined,
    editedPayload:
      req.body?.editedPayload && typeof req.body.editedPayload === 'object'
        ? req.body.editedPayload
        : undefined,
  });
  if (!result.ok) {
    return res.status(404).json(result);
  }
  const state = getWorkspaceState(req.body?.workspaceId);
  return res.json({ ok: true, item: result.item, resumedRun: result.resumedRun, state });
});

app.put('/api/orchestrator/models', (req, res) => {
  const body = req.body || {};
  const state = updateWorkspaceState(body.workspaceId, (s) => {
    if (['gemini', 'openai', 'anthropic'].includes(body.defaultProvider)) {
      s.modelManagement.defaultProvider = body.defaultProvider as AIProviderName;
    }
    if (typeof body.complexityAutoRouting === 'boolean') {
      s.modelManagement.complexityAutoRouting = body.complexityAutoRouting;
    }
    if (typeof body.dailySpendLimitUsd === 'number' && body.dailySpendLimitUsd >= 1) {
      s.modelManagement.dailySpendLimitUsd = Math.min(10000, body.dailySpendLimitUsd);
    }
    if (typeof body.monthlySpendLimitUsd === 'number' && body.monthlySpendLimitUsd >= 5) {
      s.modelManagement.monthlySpendLimitUsd = Math.min(100000, body.monthlySpendLimitUsd);
    }
    if (typeof body.planTier === 'string' && ['starter', 'professional', 'business'].includes(body.planTier)) {
      s.planTier = body.planTier as 'starter' | 'professional' | 'business';
    }
    if (body.agentPatch && typeof body.agentPatch === 'object' && typeof body.agentPatch.id === 'string') {
      const target = s.agents.find((a) => a.id === body.agentPatch.id);
      if (target) {
        if (typeof body.agentPatch.enabled === 'boolean') {
          target.enabled = body.agentPatch.enabled;
          target.status = target.enabled ? 'active' : 'paused';
        }
        if (['gemini', 'openai', 'anthropic'].includes(body.agentPatch.provider)) {
          target.provider = body.agentPatch.provider as AIProviderName;
        }
        if (typeof body.agentPatch.model === 'string') {
          target.model = body.agentPatch.model as AIModelTier;
        }
        if (typeof body.agentPatch.fallbackModel === 'string') {
          target.fallbackModel = body.agentPatch.fallbackModel as AIModelTier;
        }
        if (typeof body.agentPatch.autoSelectByComplexity === 'boolean') {
          target.autoSelectByComplexity = body.agentPatch.autoSelectByComplexity;
        }
      }
    }
    appendAudit(s, body.actor || 'Workspace Owner', 'AI_MODEL_CONFIG_UPDATED', 'Model Management', 'Updated agent routing or AI spending limits.');
  });
  return res.json({ ok: true, state });
});

app.post('/api/orchestrator/agents/run', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const validAgents: AgentId[] = [
      'supervisor',
      'customer_service',
      'sales',
      'order_management',
      'delivery',
      'marketing',
      'advertising',
      'finance_analytics',
      'career_ai',
    ];
    if (!validAgents.includes(body.agentId)) {
      return res.status(400).json({ error: 'Valid agentId is required.' });
    }
    const result = await runSpecializedAgentTask({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      agentId: body.agentId,
      objective: typeof body.objective === 'string' ? body.objective : undefined,
      useGoogleSearch: Boolean(body.useGoogleSearch),
    });
    const state = getWorkspaceState(body.workspaceId);
    return res.json({ ok: true, result, state });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Agent execution failed.',
    });
  }
});

app.post('/api/orchestrator/chat', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await runOrchestratorChat({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      messages: Array.isArray(body.messages) ? body.messages : [],
      model: typeof body.model === 'string' ? (body.model as AIModelTier) : undefined,
      agentRole: typeof body.agentRole === 'string' ? (body.agentRole as AgentId) : undefined,
      useGoogleSearch: Boolean(body.useGoogleSearch),
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Gemini chat request failed.',
    });
  }
});

// Create & Edit Images with gemini-nano-banana-2.1
app.post('/api/media/image', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await generateOrEditAdImage({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      prompt: typeof body.prompt === 'string' ? body.prompt : '',
      aspectRatio: body.aspectRatio,
      imageSize: body.imageSize,
      useImageSearch: Boolean(body.useImageSearch),
      sourceImageBase64: typeof body.sourceImageBase64 === 'string' ? body.sourceImageBase64 : undefined,
      sourceMimeType: typeof body.sourceMimeType === 'string' ? body.sourceMimeType : undefined,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Image generation failed.',
    });
  }
});

// Sort, score & decide with gemini-decision-1 (Decisions API)
app.post('/api/ai/decisions', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await evaluateCommerceDecision({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      scenarioTitle: typeof body.scenarioTitle === 'string' ? body.scenarioTitle : undefined,
      text: typeof body.text === 'string' ? body.text : '',
      imageBase64: typeof body.imageBase64 === 'string' ? body.imageBase64 : undefined,
      imageMimeType: typeof body.imageMimeType === 'string' ? body.imageMimeType : undefined,
      questions: Array.isArray(body.questions) ? body.questions : [],
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Decision evaluation failed.',
    });
  }
});

// Smart semantic search & multimodal matching with gemini-embedding-2
app.post('/api/ai/smart-search', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await runSmartSemanticSearch({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      queryText: typeof body.queryText === 'string' ? body.queryText : undefined,
      queryImageBase64: typeof body.queryImageBase64 === 'string' ? body.queryImageBase64 : undefined,
      queryImageMimeType: typeof body.queryImageMimeType === 'string' ? body.queryImageMimeType : undefined,
      items: Array.isArray(body.items) ? body.items : [],
      topK: typeof body.topK === 'number' ? body.topK : 10,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Smart semantic search failed.',
    });
  }
});

// Playable worlds ephemeral session broker for models/genie-4 (never leaks GEMINI_API_KEY)
app.post('/api/genie/session', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await createGenieWorldSession({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to initialize Genie 4 world session.',
    });
  }
});

// AI Website Problem Detector, Step-by-Step Guide & Calibrated Triage
app.post('/api/support/diagnose', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await diagnoseAndResolveWebsiteProblem({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      customerMessage: typeof body.customerMessage === 'string' ? body.customerMessage : '',
      enteredDiscountCode: typeof body.enteredDiscountCode === 'string' ? body.enteredDiscountCode : undefined,
      cartSubtotalUsd: typeof body.cartSubtotalUsd === 'number' ? body.cartSubtotalUsd : undefined,
      enteredOrderNumber: typeof body.enteredOrderNumber === 'string' ? body.enteredOrderNumber : undefined,
      customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail : undefined,
      discounts: Array.isArray(body.discounts) ? body.discounts : undefined,
      orders: Array.isArray(body.orders) ? body.orders : undefined,
      products: Array.isArray(body.products) ? body.products : undefined,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Website problem diagnosis failed.',
    });
  }
});

// Support Tickets & Immediate Admin Alerts
app.get('/api/support/tickets', (req, res) => {
  const workspaceId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
  return res.json({ ok: true, ...listSupportTickets(workspaceId) });
});

app.post('/api/support/tickets', (req, res) => {
  try {
    const body = req.body || {};
    const result = createSupportTicketAndAlertAdmin({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      customerName: typeof body.customerName === 'string' ? body.customerName : '',
      customerEmail: typeof body.customerEmail === 'string' ? body.customerEmail : '',
      customerPhone: typeof body.customerPhone === 'string' ? body.customerPhone : undefined,
      orderNumber: typeof body.orderNumber === 'string' ? body.orderNumber : undefined,
      category: body.category || 'general_complaint',
      priority: body.priority,
      problemSummary: typeof body.problemSummary === 'string' ? body.problemSummary : '',
      detectedRootCause: typeof body.detectedRootCause === 'string' ? body.detectedRootCause : '',
      stepsAttempted: Array.isArray(body.stepsAttempted) ? body.stepsAttempted : undefined,
    });
    return res.json({ ok: true, ...result, ...listSupportTickets(body.workspaceId) });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Could not create support ticket.',
    });
  }
});

app.patch('/api/support/tickets/:id/resolve', (req, res) => {
  try {
    const body = req.body || {};
    const ticket = resolveSupportTicket({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      ticketId: req.params.id,
      resolutionNote: typeof body.resolutionNote === 'string' ? body.resolutionNote : undefined,
    });
    return res.json({ ok: true, ticket, ...listSupportTickets(body.workspaceId) });
  } catch (err) {
    return res.status(404).json({
      error: err instanceof Error ? err.message : 'Ticket not found.',
    });
  }
});

// Autonomous Deep Research Agent (deep-research-preview-04-2026)
app.post('/api/ai/deep-research/start', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const snapshot = await startDeepResearchTask({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      prompt: typeof body.prompt === 'string' ? body.prompt : '',
      collaborativePlanning: Boolean(body.collaborativePlanning),
    });
    return res.json({ ok: true, ...snapshot });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to start Deep Research task.',
    });
  }
});

app.get('/api/ai/deep-research/:interactionId', async (req, res) => {
  try {
    const snapshot = await pollDeepResearchTask(req.params.interactionId);
    return res.json({ ok: true, ...snapshot });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to poll Deep Research interaction.',
    });
  }
});

app.post('/api/ai/deep-research/continue', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const snapshot = await continueDeepResearchTask({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      previousInteractionId: typeof body.previousInteractionId === 'string' ? body.previousInteractionId : '',
      input: typeof body.input === 'string' ? body.input : '',
      approvePlan: Boolean(body.approvePlan),
    });
    return res.json({ ok: true, ...snapshot });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Failed to continue Deep Research thread.',
    });
  }
});

// Generate Video from Text & Animate Photo into Video with gemini-omni-1.2-flash
app.post('/api/media/video', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const result = await generateAdVideo({
      workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
      prompt: typeof body.prompt === 'string' ? body.prompt : '',
      aspectRatio: body.aspectRatio,
      durationSeconds: body.durationSeconds,
      sourceImageBase64: typeof body.sourceImageBase64 === 'string' ? body.sourceImageBase64 : undefined,
      sourceMimeType: typeof body.sourceMimeType === 'string' ? body.sourceMimeType : undefined,
    });
    return res.json({ ok: true, ...result });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Video generation failed.',
    });
  }
});

app.get('/api/media/video/:videoId', (req, res) => {
  const filePath = resolveGeneratedVideoPath(req.params.videoId);
  if (!filePath) {
    return res.status(404).json({ error: 'Generated video not found.' });
  }
  const stat = fs.statSync(filePath);
  const fileSize = stat.size;
  const range = req.headers.range;

  res.setHeader('Content-Type', 'video/mp4');
  res.setHeader('Accept-Ranges', 'bytes');
  res.setHeader('Cache-Control', 'public, max-age=3600');

  if (range) {
    const match = range.match(/bytes=(\d+)-(\d*)/);
    if (!match) return res.status(416).end();
    const start = Number(match[1]);
    const end = match[2] ? Math.min(Number(match[2]), fileSize - 1) : fileSize - 1;
    if (start >= fileSize || end < start) {
      res.setHeader('Content-Range', `bytes */${fileSize}`);
      return res.status(416).end();
    }
    res.status(206);
    res.setHeader('Content-Range', `bytes ${start}-${end}/${fileSize}`);
    res.setHeader('Content-Length', String(end - start + 1));
    return fs.createReadStream(filePath, { start, end }).pipe(res);
  }
  res.setHeader('Content-Length', String(fileSize));
  return fs.createReadStream(filePath).pipe(res);
});

// ============================================================================
// Qantara Career AI — Job Search, ATS CV Tailoring, Autopilot & Orchestrator API
// ============================================================================

app.get('/api/career/state', (req, res) => {
  const workspaceId = typeof req.query.workspaceId === 'string' ? req.query.workspaceId : undefined;
  const state = getCareerState(workspaceId);
  return res.json({
    ok: true,
    state,
    plans: CAREER_SUBSCRIPTION_PLANS,
  });
});

app.put('/api/career/profile', (req, res) => {
  const body = req.body || {};
  const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : undefined;
  const state = updateCareerProfile(workspaceId, body.profile || body, sanitizePromptInput(body.actor || 'Career User', 80));
  return res.json({ ok: true, state });
});

app.post('/api/career/search', (req, res) => {
  const body = req.body || {};
  const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : undefined;
  const state = getCareerState(workspaceId);
  const filtered = filterCareerJobs(state.jobs, {
    query: typeof body.query === 'string' ? body.query : '',
    location: typeof body.location === 'string' ? body.location : '',
    platform: typeof body.platform === 'string' ? body.platform : 'all',
    minScore: typeof body.minScore === 'number' ? body.minScore : 0,
  });
  return res.json({ ok: true, jobs: filtered, totalMatched: filtered.length });
});

app.post('/api/career/customize-cv', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : undefined;
    const state = getCareerState(workspaceId);
    const job = state.jobs.find((j) => j.id === body.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Selected job vacancy was not found.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : state.profile.preferredAiProvider;
    const customizedCv = await generateCustomizedCvWithAi({
      profile: state.profile,
      job,
      provider,
    });
    const prepared = prepareOrUpdateApplication({
      workspaceId,
      jobId: job.id,
      customizedCv,
      allowExistingUpdate: true,
    });
    return res.json({ ok: true, customizedCv, application: prepared.application, state: prepared.state });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'AI CV customization failed.',
    });
  }
});

app.post('/api/career/cover-letter', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : undefined;
    const state = getCareerState(workspaceId);
    const job = state.jobs.find((j) => j.id === body.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Selected job vacancy was not found.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : state.profile.preferredAiProvider;
    const coverLetter = await generateCoverLetterWithAi({
      profile: state.profile,
      job,
      provider,
    });
    const prepared = prepareOrUpdateApplication({
      workspaceId,
      jobId: job.id,
      coverLetter,
      allowExistingUpdate: true,
    });
    return res.json({ ok: true, coverLetter, application: prepared.application, state: prepared.state });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Cover letter generation failed.',
    });
  }
});

app.post('/api/career/interview-prep', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : undefined;
    const state = getCareerState(workspaceId);
    const job = state.jobs.find((j) => j.id === body.jobId);
    if (!job) {
      return res.status(404).json({ error: 'Selected job vacancy was not found.' });
    }
    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : state.profile.preferredAiProvider;
    const interviewPrep = await generateInterviewPrepWithAi({
      profile: state.profile,
      job,
      provider,
    });
    const prepared = prepareOrUpdateApplication({
      workspaceId,
      jobId: job.id,
      interviewPrep,
      allowExistingUpdate: true,
    });
    return res.json({ ok: true, interviewPrep, application: prepared.application, state: prepared.state });
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Interview preparation generation failed.',
    });
  }
});

app.post('/api/career/autopilot', aiLimiter, async (req, res) => {
  try {
    const body = req.body || {};
    const workspaceId = typeof body.workspaceId === 'string' ? body.workspaceId : undefined;
    const current = getCareerState(workspaceId);
    const requestedJobId = typeof body.jobId === 'string' ? body.jobId : undefined;
    const targetJob = requestedJobId
      ? current.jobs.find((j) => j.id === requestedJobId)
      : current.jobs.find((j) => !current.applications.some((a) => a.jobId === j.id)) || current.jobs[0];

    if (!targetJob) {
      return res.status(404).json({ error: 'No matching job vacancy available for Career Autopilot.' });
    }

    const provider: AIProviderChoice = ['auto', 'gemini', 'openai', 'anthropic'].includes(body.provider)
      ? body.provider
      : current.profile.preferredAiProvider;

    let customizedCv;
    let coverLetter;
    let interviewPrep;
    if (body.useAi !== false) {
      try {
        [customizedCv, coverLetter, interviewPrep] = await Promise.all([
          generateCustomizedCvWithAi({ profile: current.profile, job: targetJob, provider }),
          generateCoverLetterWithAi({ profile: current.profile, job: targetJob, provider }),
          generateInterviewPrepWithAi({ profile: current.profile, job: targetJob, provider }),
        ]);
      } catch (aiErr) {
        if (provider === 'openai' || provider === 'anthropic') {
          return res.status(400).json({
            error: aiErr instanceof Error ? aiErr.message : 'Selected AI provider is not configured on the server.',
          });
        }
        // If default server Gemini key is absent in local sandbox, run deterministic truth-guarded artifacts and report provider honestly
      }
    }

    const result = runCareerAutopilotPipeline({
      workspaceId,
      jobId: targetJob.id,
      customizedCv,
      coverLetter,
      interviewPrep,
      actor: sanitizePromptInput(body.actor || current.profile.fullName, 80),
    });

    if (!result.ok) {
      return res.status(result.duplicate ? 409 : 400).json(result);
    }

    return res.json(result);
  } catch (err) {
    return res.status(400).json({
      error: err instanceof Error ? err.message : 'Career Autopilot execution failed.',
    });
  }
});

app.post('/api/career/applications/:id/approve', (req, res) => {
  const body = req.body || {};
  const result = approveAndDispatchCareerApplication({
    workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    applicationId: req.params.id,
    actor: sanitizePromptInput(body.actor || 'Career User', 80),
  });
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.patch('/api/career/applications/:id/status', (req, res) => {
  const body = req.body || {};
  const result = updateCareerApplicationStatus({
    workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    applicationId: req.params.id,
    status: body.status,
    note: typeof body.note === 'string' ? body.note : undefined,
    actor: sanitizePromptInput(body.actor || 'Career User', 80),
  });
  if (!result.ok) {
    return res.status(400).json(result);
  }
  return res.json(result);
});

app.post('/api/career/schedules/:id/toggle', (req, res) => {
  const body = req.body || {};
  const state = toggleCareerDailySchedule(
    typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    req.params.id,
    sanitizePromptInput(body.actor || 'Career User', 80)
  );
  return res.json({ ok: true, state });
});

app.post('/api/career/subscription', (req, res) => {
  const body = req.body || {};
  const state = updateCareerSubscription({
    workspaceId: typeof body.workspaceId === 'string' ? body.workspaceId : undefined,
    planId: body.planId,
    billingCycle: body.billingCycle,
    action: body.action,
    actor: sanitizePromptInput(body.actor || 'Career User', 80),
  });
  return res.json({ ok: true, state, plans: CAREER_SUBSCRIPTION_PLANS });
});

async function startServer() {
  const isProd = process.env.NODE_ENV === 'production';
  const httpServer = http.createServer(app);

  if (!isProd) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: { server: httpServer },
        watch: null,
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const liveVoice = createLiveVoiceBridge();

  httpServer.on('upgrade', (req, socket, head) => {
    const handled = liveVoice.handleUpgrade(req, socket, head);
    if (!handled) {
      // Allow Vite HMR upgrade handler to process non-live-voice upgrades in dev
      if (isProd) {
        socket.destroy();
      }
    }
  });

  startOrchestratorScheduler();

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Qantara Commerce OS server running on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Server boot failed:', err);
  process.exit(1);
});
