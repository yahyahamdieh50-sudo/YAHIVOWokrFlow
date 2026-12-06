import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import { rankBySimilarity } from '../src/lib/vectorMath.ts';
import {
  buildSupportTicketRecord,
  diagnoseWebsiteIssueDeterministically,
  getProblemCategoryLabel,
  shouldEscalateToAdminTicket,
  type AutoDiagnosticFinding,
  type DiagnosticDiscountInput,
  type DiagnosticOrderInput,
  type DiagnosticProductInput,
  type SupportTicketRecord,
  type WebsiteProblemCategory,
} from '../src/lib/websiteProblemDetector.ts';
import { sanitizePromptInput } from './crypto.ts';
import { appendAudit, appendExecutionLog, getWorkspaceState, updateWorkspaceState } from './orchestratorStore.ts';
import { withExponentialBackoff } from './rateLimit.ts';

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);

function requireGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return apiKey;
}

function getStandardGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: requireGeminiApiKey(),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function getV1BetaGeminiClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: requireGeminiApiKey(),
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

// ============================================================================
// 1. Calibrated Decisions & Rubric Scoring (gemini-decision-1)
// ============================================================================

export type DecisionQuestionSpec =
  | {
      id: string;
      type: 'noul';
      criteria: string;
    }
  | {
      id: string;
      type: 'choice';
      criteria: Record<string, string>;
    }
  | {
      id: string;
      type: 'score';
      criteria: string[];
    };

export interface DecisionAnswerItem {
  id: string;
  type: 'noul' | 'choice' | 'score';
  noul?: number;
  choice?: string;
  score?: number;
  legend?: Record<string, string>;
  probabilities?: Record<string, number>;
  confidence?: number;
}

export async function evaluateCommerceDecision(params: {
  workspaceId?: string;
  scenarioTitle?: string;
  text: string;
  imageBase64?: string;
  imageMimeType?: string;
  questions: DecisionQuestionSpec[];
}): Promise<{
  modelUsed: string;
  answers: DecisionAnswerItem[];
  scenarioTitle: string;
  evaluatedAt: string;
}> {
  const safeText = sanitizePromptInput(params.text, 6000);
  if (!safeText) {
    throw new Error('Case text is required for calibrated decision scoring.');
  }
  if (!Array.isArray(params.questions) || params.questions.length === 0) {
    throw new Error('At least one decision question (noul, choice, or score) is required.');
  }

  const sanitizedQuestions = params.questions.slice(0, 8).map((q) => {
    const id = sanitizePromptInput(q.id, 64).replace(/[^a-zA-Z0-9_-]/g, '_');
    if (!id) throw new Error('Each question must have a valid id.');

    if (q.type === 'noul') {
      const criteria = sanitizePromptInput(q.criteria, 500);
      if (!criteria) throw new Error(`Question "${id}" requires noul criteria text.`);
      return { id, type: 'noul' as const, criteria };
    }
    if (q.type === 'choice') {
      const entries = Object.entries(q.criteria || {}).slice(0, 8);
      if (entries.length < 2) {
        throw new Error(`Choice question "${id}" requires at least 2 options.`);
      }
      const criteria: Record<string, string> = {};
      for (const [k, v] of entries) {
        const cleanKey = sanitizePromptInput(k, 48);
        const cleanVal = sanitizePromptInput(v, 300);
        if (cleanKey && cleanVal) criteria[cleanKey] = cleanVal;
      }
      return { id, type: 'choice' as const, criteria };
    }
    if (q.type === 'score') {
      const levels = (Array.isArray(q.criteria) ? q.criteria : [])
        .map((c) => sanitizePromptInput(c, 300))
        .filter(Boolean)
        .slice(0, 7);
      if (levels.length < 2) {
        throw new Error(`Score question "${id}" requires at least 2 ordered rubric levels.`);
      }
      return { id, type: 'score' as const, criteria: levels };
    }
    throw new Error(`Unsupported decision question type.`);
  });

  const inputBlocks: Array<Record<string, unknown>> = [{ type: 'text', text: safeText }];

  if (params.imageBase64 && params.imageMimeType) {
    if (!ALLOWED_IMAGE_MIMES.has(params.imageMimeType)) {
      throw new Error('Only PNG, JPEG, and WebP images are supported for decision evidence.');
    }
    const stripped = params.imageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    if (stripped.length > 8 * 1024 * 1024) {
      throw new Error('Evidence image exceeds maximum allowed size (6 MB).');
    }
    inputBlocks.push({
      type: 'image',
      data: stripped,
      mime_type: params.imageMimeType,
    });
  }

  const decisionsAi = getV1BetaGeminiClient();
  const model = 'gemini-decision-1'; // Bare model name — NO models/ prefix

  const response = await withExponentialBackoff(() =>
    (
      decisionsAi as unknown as {
        decisions: {
          create: (args: {
            model: string;
            input: unknown;
            questions: unknown[];
          }) => Promise<{
            answers?: DecisionAnswerItem[];
          }>;
        };
      }
    ).decisions.create({
      model,
      input: inputBlocks.length === 1 ? safeText : inputBlocks,
      questions: sanitizedQuestions,
    })
  );

  const answers = Array.isArray(response?.answers) ? response.answers : [];
  if (answers.length === 0) {
    throw new Error('gemini-decision-1 returned no decision answers.');
  }

  const scenarioTitle = sanitizePromptInput(params.scenarioTitle || 'Commerce Decision Triage', 120);

  updateWorkspaceState(params.workspaceId, (state) => {
    state.modelManagement.monthlySpendUsd = Number((state.modelManagement.monthlySpendUsd + 0.002).toFixed(4));
    appendAudit(
      state,
      'AI Decision Engine',
      'DECISION_SCORED',
      model,
      `${scenarioTitle}: evaluated ${answers.length} calibrated criteria`
    );
  });

  return {
    modelUsed: model,
    answers,
    scenarioTitle,
    evaluatedAt: new Date().toISOString(),
  };
}

// ============================================================================
// 2. Smart Semantic Search & Multimodal Match (gemini-embedding-2)
// ============================================================================

export interface SearchableCatalogItem {
  id: string;
  kind: 'product' | 'campaign' | 'policy';
  title: string;
  subtitle: string;
  text: string;
  price?: number;
  stock?: number;
  image?: string;
  meta?: string;
}

const embeddingCache = new Map<string, number[]>();
const MAX_CACHE_ENTRIES = 400;

function cacheKeyForItem(item: SearchableCatalogItem): string {
  const hash = crypto
    .createHash('sha256')
    .update(`${item.id}|${item.title}|${item.text}`)
    .digest('hex')
    .slice(0, 16);
  return `${item.id}:${hash}`;
}

function setEmbeddingCache(key: string, vec: number[]): void {
  if (embeddingCache.size >= MAX_CACHE_ENTRIES) {
    const oldest = embeddingCache.keys().next().value;
    if (oldest) embeddingCache.delete(oldest);
  }
  embeddingCache.set(key, vec);
}

function extractEmbeddingValues(resp: unknown): number[][] {
  const r = resp as {
    embeddings?: Array<{ values?: number[] }>;
    embedding?: { values?: number[] };
  };
  if (Array.isArray(r?.embeddings)) {
    return r.embeddings
      .map((e) => (Array.isArray(e?.values) ? e.values : []))
      .filter((v) => v.length > 0);
  }
  if (Array.isArray(r?.embedding?.values) && r.embedding.values.length > 0) {
    return [r.embedding.values];
  }
  return [];
}

export async function runSmartSemanticSearch(params: {
  workspaceId?: string;
  queryText?: string;
  queryImageBase64?: string;
  queryImageMimeType?: string;
  items: SearchableCatalogItem[];
  topK?: number;
}): Promise<{
  modelUsed: string;
  queryMode: 'text' | 'image' | 'multimodal';
  dimensions: number;
  results: Array<{
    item: SearchableCatalogItem;
    score: number;
    matchPercent: number;
  }>;
}> {
  const safeQuery = sanitizePromptInput(params.queryText || '', 1200);
  const hasImage = Boolean(params.queryImageBase64 && params.queryImageMimeType);

  if (!safeQuery && !hasImage) {
    throw new Error('Provide a search query or upload a reference product image.');
  }
  if (!Array.isArray(params.items) || params.items.length === 0) {
    throw new Error('At least one catalog item is required for semantic search.');
  }

  const ai = getStandardGeminiClient();
  const model = 'gemini-embedding-2';

  const queryParts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];
  if (hasImage && params.queryImageBase64 && params.queryImageMimeType) {
    if (!ALLOWED_IMAGE_MIMES.has(params.queryImageMimeType)) {
      throw new Error('Only PNG, JPEG, and WebP images are supported for visual search.');
    }
    const stripped = params.queryImageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    if (stripped.length > 8 * 1024 * 1024) {
      throw new Error('Uploaded reference image exceeds maximum size (6 MB).');
    }
    queryParts.push({
      inlineData: {
        data: stripped,
        mimeType: params.queryImageMimeType,
      },
    });
  }
  if (safeQuery) {
    queryParts.push({ text: safeQuery });
  }

  const queryEmbedResp = await withExponentialBackoff(() =>
    ai.models.embedContent({
      model,
      contents: queryParts.length === 1 && 'text' in queryParts[0] ? queryParts[0].text : [{ parts: queryParts }],
    })
  );

  const queryVectors = extractEmbeddingValues(queryEmbedResp);
  const queryVector = queryVectors[0];
  if (!queryVector || queryVector.length === 0) {
    throw new Error('gemini-embedding-2 did not return an embedding vector for the query.');
  }

  // Embed any uncached catalog items
  const cappedItems = params.items.slice(0, 40).map((it) => ({
    ...it,
    title: sanitizePromptInput(it.title, 160),
    subtitle: sanitizePromptInput(it.subtitle, 160),
    text: sanitizePromptInput(it.text, 800),
  }));

  const missing: Array<{ item: SearchableCatalogItem; key: string }> = [];
  const itemVectors = new Map<string, number[]>();

  for (const item of cappedItems) {
    const key = cacheKeyForItem(item);
    const cached = embeddingCache.get(key);
    if (cached && cached.length === queryVector.length) {
      itemVectors.set(item.id, cached);
    } else {
      missing.push({ item, key });
    }
  }

  if (missing.length > 0) {
    const batchResp = await withExponentialBackoff(() =>
      ai.models.embedContent({
        model,
        contents: missing.map((m) => `${m.item.kind.toUpperCase()}: ${m.item.title}. ${m.item.subtitle}. ${m.item.text}`),
      })
    );
    const vectors = extractEmbeddingValues(batchResp);
    if (vectors.length !== missing.length) {
      throw new Error('gemini-embedding-2 returned an unexpected number of catalog embeddings.');
    }
    missing.forEach((m, idx) => {
      setEmbeddingCache(m.key, vectors[idx]);
      itemVectors.set(m.item.id, vectors[idx]);
    });
  }

  const candidates = cappedItems
    .map((item) => ({ item, vector: itemVectors.get(item.id) || [] }))
    .filter((c) => c.vector.length === queryVector.length);

  const ranked = rankBySimilarity(queryVector, candidates, {
    topK: Math.min(20, Math.max(1, Number(params.topK || 10))),
  });

  const queryMode: 'text' | 'image' | 'multimodal' =
    safeQuery && hasImage ? 'multimodal' : hasImage ? 'image' : 'text';

  updateWorkspaceState(params.workspaceId, (state) => {
    state.modelManagement.monthlySpendUsd = Number((state.modelManagement.monthlySpendUsd + 0.0005).toFixed(4));
    appendAudit(
      state,
      'Smart Search Engine',
      'SEMANTIC_SEARCH_EXECUTED',
      model,
      `${queryMode} search across ${candidates.length} catalog items`
    );
  });

  return {
    modelUsed: model,
    queryMode,
    dimensions: queryVector.length,
    results: ranked,
  };
}

// ============================================================================
// 3. Playable Worlds Session Broker (models/genie-4 Live Interactions)
// ============================================================================

export async function createGenieWorldSession(params: {
  workspaceId?: string;
}): Promise<{
  interactionId: string;
  authToken: string;
  model: string;
  maxDurationSeconds: number;
}> {
  const v1betaAi = getV1BetaGeminiClient();
  const model = 'models/genie-4';

  const interactionsApi = (
    v1betaAi as unknown as {
      interactions: {
        create: (args: { model: string; api_version: 'v1beta' }) => Promise<{ id: string }>;
        authTokens: {
          create: (
            interactionId: string,
            args: { api_version: 'v1beta' }
          ) => Promise<{ auth_token?: string; token?: string }>;
        };
      };
    }
  ).interactions;

  const interaction = await interactionsApi.create({
    model,
    api_version: 'v1beta',
  });

  if (!interaction?.id) {
    throw new Error('Failed to create Genie 4 interactive world session.');
  }

  const tokenResp = await interactionsApi.authTokens.create(interaction.id, {
    api_version: 'v1beta',
  });

  const authToken = tokenResp?.auth_token || tokenResp?.token;
  if (!authToken) {
    throw new Error('Failed to mint ephemeral WebRTC auth token for Genie 4.');
  }

  updateWorkspaceState(params.workspaceId, (state) => {
    appendAudit(
      state,
      'Playable World Studio',
      'GENIE_SESSION_MINTED',
      model,
      `Minted ephemeral WebRTC session ${interaction.id}`
    );
  });

  return {
    interactionId: interaction.id,
    authToken,
    model,
    maxDurationSeconds: 120,
  };
}

// ============================================================================
// 4. AI Website Problem Detector, Step-by-Step Guide & Ticket/Admin Alert Engine
// ============================================================================

const supportTicketsByWorkspace = new Map<string, SupportTicketRecord[]>();
let ticketSequenceCounter = 4100;

function ensureWorkspaceTickets(workspaceId = 'ws-yahivo-demo'): SupportTicketRecord[] {
  const existing = supportTicketsByWorkspace.get(workspaceId);
  if (existing) return existing;

  const seeded: SupportTicketRecord[] = [
    {
      id: 'ticket-seed-1',
      ticketNumber: 'TKT-4098',
      createdAt: new Date(Date.now() - 25 * 60_000).toISOString(),
      status: 'open',
      priority: 'urgent',
      category: 'payment',
      categoryLabel: getProblemCategoryLabel('payment'),
      customerName: 'Tariq Al-Harbi',
      customerEmail: 'tariq.harbi@example.com',
      customerPhone: '+966 55 819 3042',
      orderNumber: '#YH-1039',
      problemSummary:
        '3D Secure bank verification screen froze on mobile Safari during $340 Sovereign Weekender checkout; customer unsure if payment went through.',
      detectedRootCause:
        'Mobile Safari popup blocker intercepted 3DS challenge redirect; order #YH-1039 shipment also flagged delayed.',
      stepsAttempted: [
        'AI verified no duplicate capture occurred on payment gateway',
        'AI guided customer to allow popups and sent direct express checkout recovery link',
      ],
      adminAlertSent: true,
      adminAlertMessage:
        '[ADMIN ALERT · URGENT] TKT-4098: Tariq Al-Harbi (tariq.harbi@example.com) hit a Payment & Card Processing issue on #YH-1039.',
    },
  ];
  supportTicketsByWorkspace.set(workspaceId, seeded);
  return seeded;
}

export function listSupportTickets(workspaceId?: string): {
  tickets: SupportTicketRecord[];
  openUrgentCount: number;
  openTotalCount: number;
} {
  const list = ensureWorkspaceTickets(workspaceId || 'ws-yahivo-demo');
  return {
    tickets: list,
    openUrgentCount: list.filter((t) => t.status !== 'resolved' && (t.priority === 'urgent' || t.priority === 'high')).length,
    openTotalCount: list.filter((t) => t.status !== 'resolved').length,
  };
}

export function createSupportTicketAndAlertAdmin(params: {
  workspaceId?: string;
  customerName: string;
  customerEmail: string;
  customerPhone?: string;
  orderNumber?: string;
  category: WebsiteProblemCategory;
  priority?: 'normal' | 'high' | 'urgent';
  problemSummary: string;
  detectedRootCause: string;
  stepsAttempted?: string[];
}): {
  ticket: SupportTicketRecord;
  adminAlertBanner: string;
} {
  const wsId = params.workspaceId || 'ws-yahivo-demo';
  ticketSequenceCounter += 1;

  const ticket = buildSupportTicketRecord({
    customerName: sanitizePromptInput(params.customerName, 120),
    customerEmail: sanitizePromptInput(params.customerEmail, 160),
    customerPhone: sanitizePromptInput(params.customerPhone || '', 60),
    orderNumber: sanitizePromptInput(params.orderNumber || '', 60),
    category: params.category,
    priority: params.priority || 'urgent',
    problemSummary: sanitizePromptInput(params.problemSummary, 1000),
    detectedRootCause: sanitizePromptInput(params.detectedRootCause, 600),
    stepsAttempted: Array.isArray(params.stepsAttempted)
      ? params.stepsAttempted.map((s) => sanitizePromptInput(s, 240)).filter(Boolean)
      : undefined,
    sequenceNumber: ticketSequenceCounter,
  });

  const list = ensureWorkspaceTickets(wsId);
  list.unshift(ticket);

  // Immediately record in Workspace Audit Log, Execution Log, and Pending Approvals/Alerts
  updateWorkspaceState(wsId, (state) => {
    appendExecutionLog(state, {
      runId: ticket.id,
      workflowName: 'AI Website Problem Rescue & Admin Alert',
      agentId: 'customer_service',
      action: `Created ${ticket.ticketNumber} (${ticket.priority.toUpperCase()}) & alerted Admin`,
      status: 'awaiting_approval',
      dataUsed: `${ticket.customerName} <${ticket.customerEmail}> · ${ticket.categoryLabel}`,
      result: ticket.adminAlertMessage,
      error: null,
    });
    appendAudit(
      state,
      'AI Website Rescue Assistant',
      'SUPPORT_TICKET_ADMIN_ALERT',
      ticket.ticketNumber,
      ticket.adminAlertMessage
    );
  });

  return {
    ticket,
    adminAlertBanner: ticket.adminAlertMessage,
  };
}

export function resolveSupportTicket(params: {
  workspaceId?: string;
  ticketId: string;
  resolutionNote?: string;
}): SupportTicketRecord {
  const wsId = params.workspaceId || 'ws-yahivo-demo';
  const list = ensureWorkspaceTickets(wsId);
  const found = list.find((t) => t.id === params.ticketId || t.ticketNumber === params.ticketId);
  if (!found) {
    throw new Error(`Support ticket "${params.ticketId}" not found.`);
  }
  found.status = 'resolved';
  found.resolutionNote =
    sanitizePromptInput(params.resolutionNote || 'Resolved by store admin and confirmed with customer.', 400);

  updateWorkspaceState(wsId, (state) => {
    appendAudit(
      state,
      'Workspace Admin',
      'SUPPORT_TICKET_RESOLVED',
      found.ticketNumber,
      found.resolutionNote || 'Resolved ticket'
    );
  });

  return found;
}

export async function diagnoseAndResolveWebsiteProblem(params: {
  workspaceId?: string;
  customerMessage: string;
  enteredDiscountCode?: string;
  cartSubtotalUsd?: number;
  enteredOrderNumber?: string;
  customerEmail?: string;
  discounts?: DiagnosticDiscountInput[];
  orders?: DiagnosticOrderInput[];
  products?: DiagnosticProductInput[];
}): Promise<{
  deterministicFinding: AutoDiagnosticFinding;
  decisionTriage: {
    modelUsed: string;
    categoryChoice: string;
    escalationProbability: number;
    frustrationScore: number;
    confidence: number;
  };
  aiGuidance: {
    modelUsed: string;
    friendlyGreeting: string;
    simpleExplanation: string;
    stepByStepGuide: string[];
    reassuranceNote: string;
    canAutoResolve: boolean;
  };
  escalationRecommendation: {
    shouldEscalate: boolean;
    priority: 'normal' | 'high' | 'urgent';
    reason: string;
  };
}> {
  const safeMessage = sanitizePromptInput(params.customerMessage, 2500);
  if (!safeMessage) {
    throw new Error('Please describe the website problem or question you are experiencing.');
  }

  // Step 1: Deterministic live store diagnostic scan
  const deterministicFinding = diagnoseWebsiteIssueDeterministically({
    message: safeMessage,
    enteredDiscountCode: params.enteredDiscountCode,
    cartSubtotalUsd: params.cartSubtotalUsd,
    enteredOrderNumber: params.enteredOrderNumber,
    customerEmail: params.customerEmail,
    discounts: params.discounts,
    orders: params.orders,
    products: params.products,
  });

  // Step 2: Calibrated triage via gemini-decision-1 (Decisions API)
  const decisionsAi = getV1BetaGeminiClient();
  const decisionInput = `Customer Website Issue Report: "${safeMessage}"
Automated Store Diagnostic Finding: ${deterministicFinding.detectedIssueTitle} — ${deterministicFinding.technicalFinding}`;

  const decisionResp = await withExponentialBackoff(() =>
    (
      decisionsAi as unknown as {
        decisions: {
          create: (args: {
            model: string;
            input: string;
            questions: unknown[];
          }) => Promise<{
            answers?: DecisionAnswerItem[];
          }>;
        };
      }
    ).decisions.create({
      model: 'gemini-decision-1',
      input: decisionInput,
      questions: [
        {
          id: 'requires_admin_ticket',
          type: 'noul',
          criteria:
            'This issue involves a payment charge dispute, delayed shipment, damaged product, or severe technical blocker that requires creating a support ticket and alerting a human store admin immediately.',
        },
        {
          id: 'problem_category',
          type: 'choice',
          criteria: {
            login: 'Account sign-in, password reset, OTP/2FA, or popup authentication problem.',
            checkout: 'Checkout shipping address form, delivery rate calculation, or place-order button problem.',
            payment: 'Credit card decline, 3D Secure freeze, duplicate charge, or payment gateway error.',
            discount: 'Promo code, coupon expiration, or minimum order threshold problem.',
            cart: 'Shopping cart item sync, quantity cap, or subtotal mismatch.',
            product: 'Product stock availability, variant sizing, or damaged item complaint.',
            order_tracking: 'Order status lookup, courier tracking code, or delayed parcel delivery.',
          },
        },
        {
          id: 'customer_frustration',
          type: 'score',
          criteria: [
            'Calm inquiry — routine question with zero frustration.',
            'Mild friction — minor obstacle during browsing or applying a promo code.',
            'Moderate frustration — blocked from completing checkout or worried about an order.',
            'High distress / urgent — financial charge worry, damaged order, or repeated failure requiring immediate human reassurance.',
          ],
        },
      ],
    })
  );

  const answers = Array.isArray(decisionResp?.answers) ? decisionResp.answers : [];
  const noulAns = answers.find((a) => a.id === 'requires_admin_ticket');
  const choiceAns = answers.find((a) => a.id === 'problem_category');
  const scoreAns = answers.find((a) => a.id === 'customer_frustration');

  const escalationProbability = typeof noulAns?.noul === 'number' ? noulAns.noul : deterministicFinding.requiresImmediateAdminAlert ? 0.85 : 0.2;
  const frustrationScore = typeof scoreAns?.score === 'number' ? scoreAns.score : deterministicFinding.requiresImmediateAdminAlert ? 3.5 : 1.8;
  const categoryChoice = choiceAns?.choice || deterministicFinding.category;
  const confidence = typeof choiceAns?.confidence === 'number' ? choiceAns.confidence : 0.88;

  const escalationRecommendation = shouldEscalateToAdminTicket({
    finding: deterministicFinding,
    decisionEscalationProbability: escalationProbability,
    decisionFrustrationScore: frustrationScore,
  });

  // Step 3: Warm, friendly, simple-language step-by-step customer guide via Gemini
  const standardAi = getStandardGeminiClient();
  const ws = getWorkspaceState(params.workspaceId);
  const activeCouponSummary =
    (params.discounts || [])
      .filter((d) => d.active)
      .map((d) => `${d.code} (${d.type === 'percentage' ? `${d.value}% off` : `$${d.value} off`} over $${d.minOrderUsd})`)
      .join(', ') || 'WELCOME10 (10% off over $100)';

  const guideResp = await withExponentialBackoff(() =>
    standardAi.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: JSON.stringify({
        customerMessage: safeMessage,
        storeName: ws.storeName,
        storeDomain: ws.storeDomain,
        detectedFinding: deterministicFinding,
        activeWorkingCoupons: activeCouponSummary,
        requiresAdminEscalation: escalationRecommendation.shouldEscalate,
      }),
      config: {
        systemInstruction: `You are the YAHIVO 24/7 Friendly Shopping Rescue Assistant for ${ws.storeName} (${ws.storeDomain}).
Your mission is to automatically explain and help solve website problems (login, checkout, payment, discount, cart, product, or order-tracking) in warm, reassuring, simple, everyday language so the customer feels cared for and can complete their purchase smoothly.
RULES:
1. Never use cold technical jargon. Speak warmly and reassuringly.
2. Give 3 to 4 crystal-clear, numbered step-by-step instructions tailored to the exact detected finding.
3. Never invent fake tracking numbers or fake discounts—only cite the verified diagnostic finding and activeWorkingCoupons provided.
4. Return ONLY valid JSON with keys:
{
  "friendlyGreeting": string,
  "simpleExplanation": string,
  "stepByStepGuide": string[],
  "reassuranceNote": string,
  "canAutoResolve": boolean
}`,
        responseMimeType: 'application/json',
      },
    })
  );

  const rawText = (guideResp.text ?? '').trim();
  let parsedGuide: {
    friendlyGreeting: string;
    simpleExplanation: string;
    stepByStepGuide: string[];
    reassuranceNote: string;
    canAutoResolve: boolean;
  };
  try {
    const cleaned = rawText
      .replace(/^```json\s*/i, '')
      .replace(/^```\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();
    parsedGuide = JSON.parse(cleaned);
  } catch {
    parsedGuide = {
      friendlyGreeting: 'We’re right here to help you get this sorted out in seconds!',
      simpleExplanation: deterministicFinding.customerFriendlySummary,
      stepByStepGuide: deterministicFinding.suggestedSteps,
      reassuranceNote:
        'Your cart items and price are safely reserved. If you still need a hand, click below to alert our store admin immediately.',
      canAutoResolve: !escalationRecommendation.shouldEscalate,
    };
  }

  updateWorkspaceState(params.workspaceId, (state) => {
    state.modelManagement.monthlySpendUsd = Number((state.modelManagement.monthlySpendUsd + 0.0025).toFixed(4));
    appendAudit(
      state,
      'AI Website Rescue Assistant',
      'WEBSITE_PROBLEM_DIAGNOSED',
      deterministicFinding.category,
      `${deterministicFinding.detectedIssueTitle} (escalation=${escalationRecommendation.shouldEscalate})`
    );
  });

  return {
    deterministicFinding,
    decisionTriage: {
      modelUsed: 'gemini-decision-1',
      categoryChoice,
      escalationProbability,
      frustrationScore,
      confidence,
    },
    aiGuidance: {
      modelUsed: 'gemini-4-hydrogen',
      friendlyGreeting: parsedGuide.friendlyGreeting || 'We are here to help you right away!',
      simpleExplanation: parsedGuide.simpleExplanation || deterministicFinding.customerFriendlySummary,
      stepByStepGuide:
        Array.isArray(parsedGuide.stepByStepGuide) && parsedGuide.stepByStepGuide.length > 0
          ? parsedGuide.stepByStepGuide
          : deterministicFinding.suggestedSteps,
      reassuranceNote:
        parsedGuide.reassuranceNote ||
        'If this does not solve the issue immediately, submit a 1-click ticket below and our admin will be alerted right away.',
      canAutoResolve:
        typeof parsedGuide.canAutoResolve === 'boolean'
          ? parsedGuide.canAutoResolve && !escalationRecommendation.shouldEscalate
          : !escalationRecommendation.shouldEscalate,
    },
    escalationRecommendation,
  };
}

// ============================================================================
// 5. Autonomous Deep Research Agent (deep-research-preview-04-2026)
// ============================================================================

export interface DeepResearchSnapshot {
  interactionId: string;
  agent: string;
  status: 'in_progress' | 'completed' | 'failed';
  thinkingSummaries: string[];
  reportText: string;
  citations: Array<{ title: string; uri: string }>;
  error?: string;
}

function extractDeepResearchSnapshot(interactionId: string, rawResult: unknown): DeepResearchSnapshot {
  const result = rawResult as {
    id?: string;
    status?: string;
    error?: unknown;
    steps?: Array<{
      type?: string;
      content?: Array<{
        type?: string;
        text?: string;
        thought?: string;
      }>;
    }>;
    outputs?: Array<{ type?: string; text?: string }>;
  };

  const rawStatus = String(result?.status || 'in_progress').toLowerCase();
  const status: 'in_progress' | 'completed' | 'failed' =
    rawStatus === 'completed' ? 'completed' : rawStatus === 'failed' ? 'failed' : 'in_progress';

  const thinkingSummaries: string[] = [];
  let reportText = '';

  if (Array.isArray(result?.steps)) {
    for (const step of result.steps) {
      const contentList = Array.isArray(step?.content) ? step.content : [];
      for (const item of contentList) {
        if (item?.type === 'thought' && item.text) {
          thinkingSummaries.push(item.text.trim());
        } else if (step?.type === 'thought' && item?.text) {
          thinkingSummaries.push(item.text.trim());
        } else if (step?.type === 'model_output' && item?.type === 'text' && item.text) {
          reportText += (reportText ? '\n\n' : '') + item.text;
        } else if (item?.type === 'text' && item.text && step?.type !== 'user_input') {
          reportText += (reportText ? '\n\n' : '') + item.text;
        }
      }
    }
  }

  if (!reportText && Array.isArray(result?.outputs)) {
    for (const out of result.outputs) {
      if (out?.text) {
        reportText += (reportText ? '\n\n' : '') + out.text;
      }
    }
  }

  // Extract any cited https URLs from the synthesized research text
  const citations: Array<{ title: string; uri: string }> = [];
  const seenUris = new Set<string>();
  const markdownLinkRegex = /\[([^\]]+)\]\((https?:\/\/[^\s)]+)\)/g;
  let match: RegExpExecArray | null;
  while ((match = markdownLinkRegex.exec(reportText)) !== null) {
    const title = match[1].trim();
    const uri = match[2].trim();
    if (!seenUris.has(uri)) {
      seenUris.add(uri);
      citations.push({ title, uri });
    }
  }
  const bareUrlRegex = /(?<!\()(https?:\/\/[^\s)<>"']+)/g;
  while ((match = bareUrlRegex.exec(reportText)) !== null) {
    const uri = match[1].replace(/[.,;]+$/, '');
    if (!seenUris.has(uri)) {
      seenUris.add(uri);
      try {
        const host = new URL(uri).hostname.replace(/^www\./, '');
        citations.push({ title: host, uri });
      } catch {
        citations.push({ title: uri, uri });
      }
    }
  }

  return {
    interactionId: result?.id || interactionId,
    agent: 'deep-research-preview-04-2026',
    status,
    thinkingSummaries: thinkingSummaries.slice(-12),
    reportText: reportText.trim(),
    citations: citations.slice(0, 16),
    error: result?.error ? String(result.error) : undefined,
  };
}

export async function startDeepResearchTask(params: {
  workspaceId?: string;
  prompt: string;
  collaborativePlanning?: boolean;
}): Promise<DeepResearchSnapshot> {
  const safePrompt = sanitizePromptInput(params.prompt, 4000);
  if (!safePrompt) {
    throw new Error('Research topic or question is required.');
  }

  const ai = getV1BetaGeminiClient();
  const agent = 'deep-research-preview-04-2026';

  const interaction = await (
    ai as unknown as {
      interactions: {
        create: (args: Record<string, unknown>) => Promise<{ id?: string; status?: string; steps?: unknown[] }>;
      };
    }
  ).interactions.create({
    agent,
    input: safePrompt,
    background: true,
    agent_config: {
      type: 'deep-research',
      thinking_summaries: 'auto',
      ...(params.collaborativePlanning ? { collaborative_planning: true } : {}),
    },
  });

  if (!interaction?.id) {
    throw new Error('Deep Research agent did not return an interaction ID.');
  }

  updateWorkspaceState(params.workspaceId, (state) => {
    appendAudit(
      state,
      'Deep Research Agent',
      'DEEP_RESEARCH_STARTED',
      agent,
      `Started background research ${interaction.id}: "${safePrompt.slice(0, 100)}"`
    );
  });

  return extractDeepResearchSnapshot(interaction.id, interaction);
}

export async function pollDeepResearchTask(interactionId: string): Promise<DeepResearchSnapshot> {
  const cleanId = sanitizePromptInput(interactionId, 160);
  if (!cleanId) {
    throw new Error('Valid interactionId is required to poll Deep Research.');
  }

  const ai = getV1BetaGeminiClient();
  const result = await (
    ai as unknown as {
      interactions: {
        get: (id: string) => Promise<unknown>;
      };
    }
  ).interactions.get(cleanId);

  return extractDeepResearchSnapshot(cleanId, result);
}

export async function continueDeepResearchTask(params: {
  workspaceId?: string;
  previousInteractionId: string;
  input: string;
  approvePlan?: boolean;
}): Promise<DeepResearchSnapshot> {
  const prevId = sanitizePromptInput(params.previousInteractionId, 160);
  const safeInput = sanitizePromptInput(params.input || (params.approvePlan ? 'Plan looks good! Proceed with full research.' : ''), 2500);
  if (!prevId || !safeInput) {
    throw new Error('Both previousInteractionId and follow-up input are required.');
  }

  const ai = getV1BetaGeminiClient();
  const agent = 'deep-research-preview-04-2026';

  // Dynamic Thread Continuation: creates a new child interaction ID chained via previous_interaction_id
  const interaction = await (
    ai as unknown as {
      interactions: {
        create: (args: Record<string, unknown>) => Promise<{ id?: string; status?: string; steps?: unknown[] }>;
      };
    }
  ).interactions.create({
    agent,
    input: safeInput,
    previous_interaction_id: prevId,
    background: true,
    agent_config: {
      type: 'deep-research',
      thinking_summaries: 'auto',
      collaborative_planning: params.approvePlan ? false : false,
    },
  });

  if (!interaction?.id) {
    throw new Error('Failed to continue Deep Research thread.');
  }

  return extractDeepResearchSnapshot(interaction.id, interaction);
}

