import { GoogleGenAI } from '@google/genai';
import { sanitizePromptInput } from './crypto.ts';
import { withExponentialBackoff } from './rateLimit.ts';

export type AIProviderChoice = 'auto' | 'gemini' | 'openai' | 'anthropic';

export interface AIUsageSummary {
  providerUsed: 'gemini' | 'openai' | 'anthropic';
  modelUsed: string;
  estimatedTokens: number;
  estimatedCostUsd: number;
}

export interface AIExecutionResult<T> {
  data: T;
  usage: AIUsageSummary;
}

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Google Gemini API is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable Gemini responses.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

export function resolveProvider(requested: AIProviderChoice): 'gemini' | 'openai' | 'anthropic' {
  const hasGemini = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY !== 'MY_GEMINI_API_KEY');
  const hasOpenAI = Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim().length > 10);
  const hasAnthropic = Boolean(process.env.ANTHROPIC_API_KEY && process.env.ANTHROPIC_API_KEY.trim().length > 10);

  if (requested === 'openai') {
    if (!hasOpenAI) {
      throw new Error(
        'OpenAI API is not configured on the server. Set OPENAI_API_KEY in environment secrets or switch provider to Auto / Gemini.'
      );
    }
    return 'openai';
  }
  if (requested === 'anthropic') {
    if (!hasAnthropic) {
      throw new Error(
        'Anthropic Claude API is not configured on the server. Set ANTHROPIC_API_KEY in environment secrets or switch provider to Auto / Gemini.'
      );
    }
    return 'anthropic';
  }
  if (requested === 'gemini') {
    if (!hasGemini) {
      throw new Error(
        'Google Gemini API is not configured. Check GEMINI_API_KEY in Settings > Secrets.'
      );
    }
    return 'gemini';
  }

  if (hasGemini) return 'gemini';
  if (hasOpenAI) return 'openai';
  if (hasAnthropic) return 'anthropic';
  throw new Error(
    'No AI provider is configured on the server. Configure GEMINI_API_KEY, OPENAI_API_KEY, or ANTHROPIC_API_KEY.'
  );
}

async function runProviderJson(
  provider: 'gemini' | 'openai' | 'anthropic',
  systemInstruction: string,
  userPrompt: string
): Promise<{ text: string; modelUsed: string; estimatedTokens: number; estimatedCostUsd: number }> {
  if (provider === 'gemini') {
    const ai = getGeminiClient();
    const model = 'gemini-4-hydrogen';
    const response = await withExponentialBackoff(() =>
      ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      })
    );
    const text = (response.text ?? '').trim();
    const estimatedTokens = Math.ceil((systemInstruction.length + userPrompt.length + text.length) / 4);
    return {
      text,
      modelUsed: model,
      estimatedTokens,
      estimatedCostUsd: Number(((estimatedTokens / 1_000_000) * 0.45).toFixed(5)),
    };
  }

  if (provider === 'openai') {
    const model = 'gpt-4o-mini';
    const res = await withExponentialBackoff(async () => {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!r.ok) {
        const body = await r.text();
        throw new Error(`OpenAI API error (${r.status}): ${body.slice(0, 200)}`);
      }
      return r.json();
    });
    const text = String(res?.choices?.[0]?.message?.content ?? '').trim();
    const estimatedTokens = Number(res?.usage?.total_tokens ?? Math.ceil((userPrompt.length + text.length) / 4));
    return {
      text,
      modelUsed: model,
      estimatedTokens,
      estimatedCostUsd: Number(((estimatedTokens / 1_000_000) * 0.6).toFixed(5)),
    };
  }

  // Anthropic Messages API
  const model = 'claude-3-5-sonnet-latest';
  const res = await withExponentialBackoff(async () => {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1400,
        system: systemInstruction + '\nReturn strictly valid JSON only with no markdown fences.',
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!r.ok) {
      const body = await r.text();
      throw new Error(`Anthropic API error (${r.status}): ${body.slice(0, 200)}`);
    }
    return r.json();
  });
  const text = String(res?.content?.[0]?.text ?? '').trim();
  const estimatedTokens = Number(
    (res?.usage?.input_tokens ?? 0) + (res?.usage?.output_tokens ?? 0) ||
      Math.ceil((userPrompt.length + text.length) / 4)
  );
  return {
    text,
    modelUsed: model,
    estimatedTokens,
    estimatedCostUsd: Number(((estimatedTokens / 1_000_000) * 3.0).toFixed(5)),
  };
}

function parseJsonSafely<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function generateCustomerServiceReply(params: {
  provider: AIProviderChoice;
  storeName: string;
  storeDomain: string;
  customerMessage: string;
  conversationHistory: { sender: string; text: string }[];
  catalog: { sku: string; title: string; price: number; inventory: number; variants?: string[]; url?: string }[];
  customerOrder?: { orderNumber: string; status: string; trackingCode?: string; total: number; verified: boolean } | null;
  shippingPolicy: string;
  returnPolicy: string;
  brandVoice: string;
}): Promise<
  AIExecutionResult<{
    reply: string;
    detectedLanguage: string;
    sentiment: 'positive' | 'neutral' | 'negative' | 'urgent';
    intent: string;
    shouldEscalate: boolean;
    escalationReason: string;
    recommendedSkus: string[];
    salesOpportunity: string;
  }>
> {
  const providerUsed = resolveProvider(params.provider);
  const safeMessage = sanitizePromptInput(params.customerMessage, 1500);
  const safeHistory = (params.conversationHistory || []).slice(-8).map((m) => ({
    sender: sanitizePromptInput(m.sender, 40),
    text: sanitizePromptInput(m.text, 600),
  }));

  const systemInstruction = `You are the AI Customer Service & Sales Specialist for ${params.storeName} (${params.storeDomain}).
STRICT GROUNDING RULES:
1. NEVER invent prices, stock counts, delivery dates, discount codes, or order statuses.
2. Only quote prices, inventory, and links explicitly present in the provided Store Catalog JSON.
3. For order status or tracking inquiries, ONLY share details if customerOrder.verified is true; otherwise politely ask the customer to verify their order number and email/phone first.
4. Reply in the exact language of the customer's latest message (supports Arabic and English fluently).
5. Recommend complementary in-stock products naturally when appropriate, and set shouldEscalate=true for refund disputes, damaged items, legal complaints, or missing verified data.
6. Brand voice: ${params.brandVoice}.
7. Output STRICT JSON with keys: reply (string), detectedLanguage ("ar"|"en"|string), sentiment ("positive"|"neutral"|"negative"|"urgent"), intent (string), shouldEscalate (boolean), escalationReason (string), recommendedSkus (string[]), salesOpportunity (string).`;

  const userPrompt = JSON.stringify({
    storeCatalog: params.catalog.slice(0, 25),
    customerOrder: params.customerOrder || null,
    shippingPolicy: params.shippingPolicy,
    returnPolicy: params.returnPolicy,
    conversationHistory: safeHistory,
    latestCustomerMessage: safeMessage,
  });

  const out = await runProviderJson(providerUsed, systemInstruction, userPrompt);
  const parsed = parseJsonSafely<{
    reply: string;
    detectedLanguage: string;
    sentiment: 'positive' | 'neutral' | 'negative' | 'urgent';
    intent: string;
    shouldEscalate: boolean;
    escalationReason: string;
    recommendedSkus: string[];
    salesOpportunity: string;
  }>(out.text);

  return {
    data: parsed,
    usage: {
      providerUsed,
      modelUsed: out.modelUsed,
      estimatedTokens: out.estimatedTokens,
      estimatedCostUsd: out.estimatedCostUsd,
    },
  };
}

export async function generateAdCampaignPack(params: {
  provider: AIProviderChoice;
  storeName: string;
  product: { title: string; sku: string; price: number; description: string; variants?: string[] };
  country: string;
  audience: string;
  ageRange: string;
  language: string;
  objective: string;
  budgetUsd: number;
  durationDays: number;
  creativeStyle: string;
  campaignType: string;
}): Promise<
  AIExecutionResult<{
    campaignTitle: string;
    strategySummary: string;
    primaryHeadline: string;
    primaryCaption: string;
    callToAction: string;
    reelsScript: string[];
    facebookAdCopy: string;
    snapchatAdCopy: string;
    retargetingAngle: string;
    abVariations: {
      variantLabel: string;
      hook: string;
      headline: string;
      caption: string;
      cta: string;
      visualDirection: string;
    }[];
  }>
> {
  const providerUsed = resolveProvider(params.provider);
  const systemInstruction = `You are a senior performance marketing strategist for ${params.storeName}.
Generate a complete, realistic multi-platform advertising package grounded strictly in the provided Shopify product price, variants, and description.
Never fabricate unverified discounts, fake testimonials, or fake medical/performance claims.
Write ad copy in the requested language (${sanitizePromptInput(params.language, 40)}).
Return STRICT JSON with keys: campaignTitle, strategySummary, primaryHeadline, primaryCaption, callToAction, reelsScript (string[] of 4 timed beats), facebookAdCopy, snapchatAdCopy, retargetingAngle, abVariations (array of 2 objects with keys: variantLabel, hook, headline, caption, cta, visualDirection).`;

  const userPrompt = JSON.stringify({
    product: {
      title: sanitizePromptInput(params.product.title, 180),
      sku: sanitizePromptInput(params.product.sku, 64),
      priceUsd: params.product.price,
      description: sanitizePromptInput(params.product.description, 1000),
      variants: params.product.variants || [],
    },
    targeting: {
      country: sanitizePromptInput(params.country, 80),
      audience: sanitizePromptInput(params.audience, 240),
      ageRange: sanitizePromptInput(params.ageRange, 40),
      language: sanitizePromptInput(params.language, 40),
      objective: sanitizePromptInput(params.objective, 80),
      budgetUsd: params.budgetUsd,
      durationDays: params.durationDays,
      creativeStyle: sanitizePromptInput(params.creativeStyle, 100),
      campaignType: sanitizePromptInput(params.campaignType, 100),
    },
  });

  const out = await runProviderJson(providerUsed, systemInstruction, userPrompt);
  const parsed = parseJsonSafely<{
    campaignTitle: string;
    strategySummary: string;
    primaryHeadline: string;
    primaryCaption: string;
    callToAction: string;
    reelsScript: string[];
    facebookAdCopy: string;
    snapchatAdCopy: string;
    retargetingAngle: string;
    abVariations: {
      variantLabel: string;
      hook: string;
      headline: string;
      caption: string;
      cta: string;
      visualDirection: string;
    }[];
  }>(out.text);

  return {
    data: parsed,
    usage: {
      providerUsed,
      modelUsed: out.modelUsed,
      estimatedTokens: out.estimatedTokens,
      estimatedCostUsd: out.estimatedCostUsd,
    },
  };
}

export async function generateConsultantBrief(params: {
  provider: AIProviderChoice;
  storeName: string;
  question: string;
  metricsSnapshot: Record<string, unknown>;
  isDemoData: boolean;
}): Promise<
  AIExecutionResult<{
    executiveAnswer: string;
    verifiedFindings: string[];
    estimates: string[];
    assumptions: string[];
    missingInformation: string[];
    prioritizedActions: { title: string; impact: 'high' | 'medium' | 'low'; effort: string; detail: string }[];
  }>
> {
  const providerUsed = resolveProvider(params.provider);
  const systemInstruction = `You are an executive e-commerce business consultant advising ${params.storeName}.
ANALYTICAL RIGOR RULES:
1. Base all calculations strictly on the provided metricsSnapshot.
2. Explicitly note if isDemoData is true so the user knows whether findings come from the demonstration dataset or a live store.
3. Strictly separate verifiedFindings (directly observed in snapshot), estimates (derived ratios/projections), assumptions, and missingInformation (costs/data not yet synced, such as missing COGS or shipping fees).
4. Never present missing financial inputs as confirmed profit.
5. Respond in the same language as the user's question (Arabic or English).
6. Output STRICT JSON with keys: executiveAnswer, verifiedFindings (string[]), estimates (string[]), assumptions (string[]), missingInformation (string[]), prioritizedActions (array of {title, impact: "high"|"medium"|"low", effort, detail}).`;

  const userPrompt = JSON.stringify({
    isDemoData: params.isDemoData,
    question: sanitizePromptInput(params.question, 1000),
    metricsSnapshot: params.metricsSnapshot,
  });

  const out = await runProviderJson(providerUsed, systemInstruction, userPrompt);
  const parsed = parseJsonSafely<{
    executiveAnswer: string;
    verifiedFindings: string[];
    estimates: string[];
    assumptions: string[];
    missingInformation: string[];
    prioritizedActions: { title: string; impact: 'high' | 'medium' | 'low'; effort: string; detail: string }[];
  }>(out.text);

  return {
    data: parsed,
    usage: {
      providerUsed,
      modelUsed: out.modelUsed,
      estimatedTokens: out.estimatedTokens,
      estimatedCostUsd: out.estimatedCostUsd,
    },
  };
}

export async function generateSeoDescription(params: {
  provider: AIProviderChoice;
  title: string;
  category: string;
  price: number;
  currentDescription: string;
  language: string;
}): Promise<
  AIExecutionResult<{
    seoTitle: string;
    metaDescription: string;
    productDescription: string;
    suggestedKeywords: string[];
  }>
> {
  const providerUsed = resolveProvider(params.provider);
  const systemInstruction = `You are an e-commerce SEO copywriter. Write accurate, non-fabricated product descriptions based strictly on the given product attributes. Output STRICT JSON with keys: seoTitle, metaDescription, productDescription, suggestedKeywords (string[]).`;
  const userPrompt = JSON.stringify({
    title: sanitizePromptInput(params.title, 180),
    category: sanitizePromptInput(params.category, 80),
    priceUsd: params.price,
    currentDescription: sanitizePromptInput(params.currentDescription, 1200),
    language: sanitizePromptInput(params.language, 40),
  });

  const out = await runProviderJson(providerUsed, systemInstruction, userPrompt);
  const parsed = parseJsonSafely<{
    seoTitle: string;
    metaDescription: string;
    productDescription: string;
    suggestedKeywords: string[];
  }>(out.text);

  return {
    data: parsed,
    usage: {
      providerUsed,
      modelUsed: out.modelUsed,
      estimatedTokens: out.estimatedTokens,
      estimatedCostUsd: out.estimatedCostUsd,
    },
  };
}
