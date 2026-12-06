import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import type {
  AgentId,
  AIModelTier,
  GeneratedWorkflowProposal,
  OrchestratorWorkflow,
  WorkflowNode,
  WorkflowNodeCategory,
} from '../src/types/orchestrator.ts';
import { sanitizePromptInput } from './crypto.ts';
import { checkIntegrationConfigured } from './orchestratorEngine.ts';
import {
  appendAudit,
  appendExecutionLog,
  getWorkspaceState,
  updateWorkspaceState,
} from './orchestratorStore.ts';
import { withExponentialBackoff } from './rateLimit.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const MEDIA_DIR = path.resolve(__dirname, '..', 'data', 'media');

const ALLOWED_IMAGE_MIMES = new Set(['image/png', 'image/jpeg', 'image/webp']);
const ALLOWED_CHAT_MODELS = new Set<AIModelTier>([
  'gemini-4-carbon',
  'gemini-4-neon',
  'gemini-4-hydrogen',
  'gemini-3.1-flash-lite',
]);

function ensureMediaDir(): void {
  if (!fs.existsSync(MEDIA_DIR)) {
    fs.mkdirSync(MEDIA_DIR, { recursive: true });
  }
}

function getGeminiClient(apiVersion?: 'v1beta'): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error('GEMINI_API_KEY is not configured in server environment secrets.');
  }
  return new GoogleGenAI({
    apiKey,
    ...(apiVersion ? { apiVersion } : {}),
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function estimateCostUsd(model: string, tokens: number): number {
  const perMillion =
    model === 'gemini-4-carbon'
      ? 2.2
      : model === 'gemini-4-neon'
        ? 1.1
        : model === 'gemini-3.1-flash-lite'
          ? 0.15
          : 0.45;
  return Number(((tokens / 1_000_000) * perMillion).toFixed(5));
}

function parseJsonStrict<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

export interface ChatGroundingSource {
  title: string;
  uri: string;
}

export async function runOrchestratorChat(params: {
  workspaceId?: string;
  messages: { role: 'user' | 'model'; text: string }[];
  model?: AIModelTier;
  agentRole?: AgentId;
  useGoogleSearch?: boolean;
}): Promise<{
  reply: string;
  modelUsed: string;
  sources: ChatGroundingSource[];
  estimatedTokens: number;
  estimatedCostUsd: number;
}> {
  const ws = getWorkspaceState(params.workspaceId);
  const ai = getGeminiClient();

  const useSearch = Boolean(params.useGoogleSearch);
  const selectedModel: AIModelTier = useSearch
    ? 'gemini-4-hydrogen'
    : params.model && ALLOWED_CHAT_MODELS.has(params.model)
      ? params.model
      : 'gemini-4-hydrogen';

  const roleAgent = ws.agents.find((a) => a.id === (params.agentRole || 'supervisor')) || ws.agents[0];
  const systemInstruction = `You are ${roleAgent.name} (${roleAgent.roleTitle}) inside YAHIVO Commerce OS for store ${ws.storeName} (${ws.storeDomain}).
Autopilot status: ${ws.autopilotActive ? `ACTIVE (${ws.autopilotMode})` : 'PAUSED'}, Pending Approvals: ${ws.metrics.pendingApprovalsCount}, Active Workflows: ${ws.workflows.filter((w) => w.enabled).length}.
RULES:
1. Be concise, operational, and grounded strictly in facts. Never fabricate live Shopify orders, ad spend, or carrier tracking numbers.
2. Always remind the owner that paid advertising publication, refunds, order cancellations, and bulk price changes require explicit human approval in the Approval Center.
3. Support both English and Arabic seamlessly based on the user's message language.
4. When Google Search grounding is enabled, synthesize current real-world e-commerce, shipping, or market information clearly.`;

  const historyContents = (params.messages || [])
    .slice(-14)
    .filter((m) => m && typeof m.text === 'string' && m.text.trim())
    .map((m) => ({
      role: m.role === 'model' ? 'model' : 'user',
      parts: [{ text: sanitizePromptInput(m.text, 2500) }],
    }));

  if (historyContents.length === 0) {
    throw new Error('At least one message is required.');
  }

  const response = await withExponentialBackoff(() =>
    ai.models.generateContent({
      model: selectedModel,
      contents: historyContents,
      config: {
        systemInstruction,
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
      },
    })
  );

  const reply = (response.text ?? '').trim() || 'No response generated. Please try again.';
  const sources: ChatGroundingSource[] = [];
  const chunks = (
    response as unknown as {
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
        };
      }>;
    }
  ).candidates?.[0]?.groundingMetadata?.groundingChunks;

  if (Array.isArray(chunks)) {
    const seen = new Set<string>();
    for (const chunk of chunks) {
      const uri = chunk?.web?.uri;
      if (uri && (uri.startsWith('https://') || uri.startsWith('http://')) && !seen.has(uri)) {
        seen.add(uri);
        sources.push({
          title: chunk.web?.title || uri,
          uri,
        });
      }
    }
  }

  const charCount =
    systemInstruction.length +
    historyContents.reduce((s, c) => s + c.parts[0].text.length, 0) +
    reply.length;
  const estimatedTokens = Math.ceil(charCount / 4);
  const cost = estimateCostUsd(selectedModel, estimatedTokens);

  updateWorkspaceState(params.workspaceId, (state) => {
    const agent = state.agents.find((a) => a.id === roleAgent.id);
    if (agent) {
      agent.tasksCompleted += 1;
      agent.tokensUsed += estimatedTokens;
      agent.costUsd = Number((agent.costUsd + cost).toFixed(5));
      agent.lastRunAt = new Date().toISOString();
      agent.lastSummary = reply.slice(0, 140);
    }
    state.modelManagement.monthlySpendUsd = Number(
      (state.modelManagement.monthlySpendUsd + cost).toFixed(4)
    );
  });

  return {
    reply,
    modelUsed: selectedModel,
    sources,
    estimatedTokens,
    estimatedCostUsd: cost,
  };
}

export async function runSpecializedAgentTask(params: {
  workspaceId?: string;
  agentId: AgentId;
  objective?: string;
  useGoogleSearch?: boolean;
}): Promise<{
  agentId: AgentId;
  modelUsed: string;
  headline: string;
  summary: string;
  highlights: string[];
  escalations: string[];
  recommendations: string[];
  sources: ChatGroundingSource[];
  estimatedTokens: number;
  estimatedCostUsd: number;
}> {
  const ws = getWorkspaceState(params.workspaceId);
  const agent = ws.agents.find((a) => a.id === params.agentId);
  if (!agent) {
    throw new Error(`Unknown agent "${params.agentId}".`);
  }

  const ai = getGeminiClient();
  const useSearch = Boolean(params.useGoogleSearch || params.agentId === 'marketing');
  const modelToUse: AIModelTier = useSearch
    ? 'gemini-4-hydrogen'
    : ALLOWED_CHAT_MODELS.has(agent.model)
      ? agent.model
      : 'gemini-4-hydrogen';

  const systemInstruction = `You are the ${agent.name} (${agent.roleTitle}) for ${ws.storeName} (${ws.storeDomain}).
Role description: ${agent.description}
Never fabricate live external orders, API successes, or confirmed profit from missing COGS. Clearly flag when external credentials require configuration.
Return ONLY valid JSON with keys:
{
  "headline": string,
  "summary": string,
  "highlights": string[],
  "escalations": string[],
  "recommendations": string[]
}`;

  const prompt = JSON.stringify({
    objective: sanitizePromptInput(
      params.objective || `Run routine operational audit and recommendations for ${agent.name}.`,
      800
    ),
    workspaceMetrics: ws.metrics,
    autopilotActive: ws.autopilotActive,
    autopilotMode: ws.autopilotMode,
    pendingApprovals: ws.approvals
      .filter((a) => a.status === 'pending')
      .map((a) => ({ id: a.id, category: a.category, title: a.title, impactUsd: a.estimatedFinancialImpactUsd })),
    fulfillmentSummary: ws.fulfillmentPipeline.map((f) => ({
      orderNumber: f.orderNumber,
      stage: f.stage,
      supplier: f.supplier,
      issueNote: f.issueNote,
    })),
  });

  const response = await withExponentialBackoff(() =>
    ai.models.generateContent({
      model: modelToUse,
      contents: prompt,
      config: {
        systemInstruction,
        ...(useSearch ? { tools: [{ googleSearch: {} }] } : { responseMimeType: 'application/json' }),
      },
    })
  );

  const rawText = (response.text ?? '').trim();
  let parsed: {
    headline: string;
    summary: string;
    highlights: string[];
    escalations: string[];
    recommendations: string[];
  };
  try {
    const jsonMatch = rawText.match(/\{[\s\S]*\}/);
    parsed = parseJsonStrict(jsonMatch ? jsonMatch[0] : rawText);
  } catch {
    parsed = {
      headline: `${agent.name} Operational Brief`,
      summary: rawText.slice(0, 600),
      highlights: [rawText.slice(0, 180)],
      escalations: [],
      recommendations: ['Review live integrations and pending approvals in AI Command Center.'],
    };
  }

  const sources: ChatGroundingSource[] = [];
  const chunks = (
    response as unknown as {
      candidates?: Array<{
        groundingMetadata?: {
          groundingChunks?: Array<{ web?: { title?: string; uri?: string } }>;
        };
      }>;
    }
  ).candidates?.[0]?.groundingMetadata?.groundingChunks;
  if (Array.isArray(chunks)) {
    for (const c of chunks) {
      if (c?.web?.uri && (c.web.uri.startsWith('https://') || c.web.uri.startsWith('http://'))) {
        sources.push({ title: c.web.title || c.web.uri, uri: c.web.uri });
      }
    }
  }

  const estimatedTokens = Math.ceil((systemInstruction.length + prompt.length + rawText.length) / 4);
  const cost = estimateCostUsd(modelToUse, estimatedTokens);
  const now = new Date().toISOString();

  updateWorkspaceState(params.workspaceId, (state) => {
    const target = state.agents.find((a) => a.id === agent.id);
    if (target) {
      target.tasksCompleted += 1;
      target.tokensUsed += estimatedTokens;
      target.costUsd = Number((target.costUsd + cost).toFixed(5));
      target.lastRunAt = now;
      target.lastSummary = parsed.headline || parsed.summary.slice(0, 140);
    }
    state.modelManagement.monthlySpendUsd = Number(
      (state.modelManagement.monthlySpendUsd + cost).toFixed(4)
    );
    if (agent.id === 'supervisor') {
      state.lastSupervisorSummary = {
        generatedAt: now,
        headline: parsed.headline,
        highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
        escalations: Array.isArray(parsed.escalations) ? parsed.escalations : [],
        recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
        modelUsed: modelToUse,
      };
    }
    appendExecutionLog(state, {
      runId: `agent-${Date.now().toString(36)}`,
      workflowName: `${agent.name} Direct Run`,
      agentId: agent.id,
      action: parsed.headline,
      status: 'completed',
      dataUsed: sanitizePromptInput(params.objective || 'Workspace snapshot', 140),
      result: parsed.summary.slice(0, 260),
      error: null,
    });
    appendAudit(state, 'Workspace Owner', 'AGENT_EXECUTED', agent.name, parsed.headline);
  });

  return {
    agentId: agent.id,
    modelUsed: modelToUse,
    headline: parsed.headline,
    summary: parsed.summary,
    highlights: Array.isArray(parsed.highlights) ? parsed.highlights : [],
    escalations: Array.isArray(parsed.escalations) ? parsed.escalations : [],
    recommendations: Array.isArray(parsed.recommendations) ? parsed.recommendations : [],
    sources,
    estimatedTokens,
    estimatedCostUsd: cost,
  };
}

const VALID_CATEGORIES = new Set<WorkflowNodeCategory>([
  'trigger',
  'ai_agent',
  'shopify',
  'whatsapp',
  'instagram',
  'facebook',
  'meta_ads',
  'snapchat_ads',
  'shipping_fulfillment',
  'condition',
  'filter',
  'delay',
  'human_approval',
  'notification',
  'database',
  'webhook',
  'error_handling',
  'scheduled_task',
]);

export async function generateWorkflowFromNaturalLanguage(params: {
  workspaceId?: string;
  command: string;
}): Promise<GeneratedWorkflowProposal> {
  const safeCommand = sanitizePromptInput(params.command, 1200);
  if (!safeCommand) {
    throw new Error('Please describe the workflow you want to create.');
  }

  const ai = getGeminiClient();
  const model: AIModelTier = 'gemini-4-neon';

  const systemInstruction = `You are the YAHIVO Commerce OS Visual Workflow Architect.
Convert the business owner's natural language command into a structured, executable visual workflow graph.
Allowed node categories: trigger, ai_agent, shopify, whatsapp, instagram, facebook, meta_ads, snapchat_ads, shipping_fulfillment, condition, filter, delay, human_approval, notification, database, webhook, error_handling, scheduled_task.
Allowed agentId values (for ai_agent nodes): supervisor, customer_service, sales, order_management, delivery, marketing, advertising, finance_analytics.
Allowed requiresIntegration ids: shopify, whatsapp, instagram, messenger, meta_ads, snapchat, google_analytics, gemini.
SAFETY RULE: Any workflow that creates/publishes paid ads, changes ad budgets, issues refunds, cancels orders, applies bulk price edits, or launches discount campaigns MUST include a human_approval node before execution!
Return STRICT JSON with keys:
{
  "name": string,
  "description": string,
  "triggerType": string,
  "scheduleIntervalMinutes": number | null,
  "parallelEnabled": boolean,
  "nodes": [
    {
      "id": "n1",
      "label": string,
      "category": string,
      "actionType": string,
      "agentId": string | null,
      "requiresIntegration": string | null,
      "requiresApproval": boolean,
      "approvalCategory": string | null,
      "config": { "note": string }
    }
  ],
  "edges": [
    { "id": "e1", "source": "n1", "target": "n2", "label": string | null }
  ],
  "estimatedOperatingCostPerRunUsd": number,
  "requiredPermissions": string[],
  "approvalRequirements": string[],
  "expectedActions": string[]
}`;

  const response = await withExponentialBackoff(() =>
    ai.models.generateContent({
      model,
      contents: `Create an executable e-commerce automation workflow for this command: "${safeCommand}"`,
      config: {
        systemInstruction,
        responseMimeType: 'application/json',
      },
    })
  );

  const raw = (response.text ?? '').trim();
  const parsed = parseJsonStrict<{
    name: string;
    description: string;
    triggerType: string;
    scheduleIntervalMinutes?: number | null;
    parallelEnabled?: boolean;
    nodes: Array<Record<string, unknown>>;
    edges: Array<Record<string, unknown>>;
    estimatedOperatingCostPerRunUsd?: number;
    requiredPermissions?: string[];
    approvalRequirements?: string[];
    expectedActions?: string[];
  }>(raw);

  const now = new Date().toISOString();
  const wfId = `wf-nl-${Date.now().toString(36)}`;

  const nodes: WorkflowNode[] = (Array.isArray(parsed.nodes) ? parsed.nodes : []).map((rawNode, idx) => {
    const cat = VALID_CATEGORIES.has(rawNode.category as WorkflowNodeCategory)
      ? (rawNode.category as WorkflowNodeCategory)
      : 'ai_agent';
    const col = idx % 4;
    const row = Math.floor(idx / 4);
    const reqInt =
      typeof rawNode.requiresIntegration === 'string' && rawNode.requiresIntegration.trim()
        ? rawNode.requiresIntegration.trim()
        : undefined;
    const isSensitive =
      cat === 'human_approval' || cat === 'meta_ads' || cat === 'snapchat_ads' || Boolean(rawNode.requiresApproval);

    return {
      id: String(rawNode.id || `n-${idx + 1}`),
      label: String(rawNode.label || `Step ${idx + 1}`).slice(0, 80),
      category: cat,
      actionType: String(rawNode.actionType || `${cat}_step`).slice(0, 60),
      x: 60 + col * 270,
      y: 80 + row * 170,
      agentId: typeof rawNode.agentId === 'string' && rawNode.agentId ? (rawNode.agentId as AgentId) : undefined,
      requiresIntegration: reqInt,
      requiresApproval: isSensitive,
      approvalCategory:
        typeof rawNode.approvalCategory === 'string' && rawNode.approvalCategory
          ? (rawNode.approvalCategory as WorkflowNode['approvalCategory'])
          : cat === 'meta_ads' || cat === 'snapchat_ads'
            ? 'ad_campaign'
            : undefined,
      config:
        rawNode.config && typeof rawNode.config === 'object'
          ? (rawNode.config as Record<string, string | number | boolean>)
          : {},
    };
  });

  const nodeIds = new Set(nodes.map((n) => n.id));
  const edges = (Array.isArray(parsed.edges) ? parsed.edges : [])
    .filter((e) => nodeIds.has(String(e.source)) && nodeIds.has(String(e.target)))
    .map((e, idx) => ({
      id: String(e.id || `e-${idx + 1}`),
      source: String(e.source),
      target: String(e.target),
      label: typeof e.label === 'string' && e.label ? e.label : undefined,
    }));

  // Ensure connected chain if model omitted edges
  if (edges.length === 0 && nodes.length > 1) {
    for (let i = 0; i < nodes.length - 1; i++) {
      edges.push({ id: `e-auto-${i}`, source: nodes[i].id, target: nodes[i + 1].id, label: undefined });
    }
  }

  const workflow: OrchestratorWorkflow = {
    id: wfId,
    name: String(parsed.name || 'AI Generated Workflow').slice(0, 100),
    description: String(parsed.description || safeCommand).slice(0, 320),
    enabled: false,
    triggerType: String(parsed.triggerType || 'manual'),
    scheduleIntervalMinutes:
      typeof parsed.scheduleIntervalMinutes === 'number' && parsed.scheduleIntervalMinutes > 0
        ? parsed.scheduleIntervalMinutes
        : null,
    parallelEnabled: Boolean(parsed.parallelEnabled),
    maxRetries: 2,
    version: 1,
    createdAt: now,
    updatedAt: now,
    lastRunAt: null,
    runsCount: 0,
    successCount: 0,
    failureCount: 0,
    nodes,
    edges,
    versions: [
      {
        version: 1,
        savedAt: now,
        note: `Generated from natural language: "${safeCommand.slice(0, 80)}"`,
        nodeCount: nodes.length,
        edgeCount: edges.length,
        nodes,
        edges,
      },
    ],
  };

  const integrationIds = Array.from(
    new Set(nodes.map((n) => n.requiresIntegration).filter((v): v is string => Boolean(v)))
  );
  const requiredIntegrations = integrationIds.map((id) => {
    const status = checkIntegrationConfigured(id);
    return { id, name: status.displayName, configured: status.configured };
  });

  const tokens = Math.ceil((systemInstruction.length + safeCommand.length + raw.length) / 4);
  const genCost = estimateCostUsd(model, tokens);
  updateWorkspaceState(params.workspaceId, (state) => {
    state.modelManagement.monthlySpendUsd = Number(
      (state.modelManagement.monthlySpendUsd + genCost).toFixed(4)
    );
  });

  return {
    prompt: safeCommand,
    workflow,
    requiredIntegrations,
    estimatedOperatingCostPerRunUsd: Number(
      Math.max(0.002, Number(parsed.estimatedOperatingCostPerRunUsd || nodes.length * 0.004)).toFixed(4)
    ),
    requiredPermissions: Array.isArray(parsed.requiredPermissions)
      ? parsed.requiredPermissions.map(String)
      : ['Workspace Automation Execute', 'Audit Log Write'],
    approvalRequirements: Array.isArray(parsed.approvalRequirements)
      ? parsed.approvalRequirements.map(String)
      : ['Human approval required before any paid ad launch, refund, or bulk price edit.'],
    expectedActions: Array.isArray(parsed.expectedActions)
      ? parsed.expectedActions.map(String)
      : nodes.map((n) => n.label),
    modelUsed: model,
  };
}

export async function generateOrEditAdImage(params: {
  workspaceId?: string;
  prompt: string;
  aspectRatio?: '1:1' | '4:3' | '16:9' | '9:16';
  imageSize?: '1K' | '2K' | '4K';
  useImageSearch?: boolean;
  sourceImageBase64?: string;
  sourceMimeType?: string;
}): Promise<{
  dataUrl: string;
  mimeType: string;
  modelUsed: string;
  mode: 'create' | 'edit';
  caption: string;
}> {
  const safePrompt = sanitizePromptInput(params.prompt, 1200);
  if (!safePrompt) {
    throw new Error('Image prompt is required.');
  }

  const aspectRatio = ['1:1', '4:3', '16:9', '9:16'].includes(params.aspectRatio || '')
    ? (params.aspectRatio as '1:1' | '4:3' | '16:9' | '9:16')
    : '1:1';
  const imageSize = params.imageSize === '4K' ? '4K' : params.imageSize === '2K' ? '2K' : '1K';
  const useSearch = Boolean(params.useImageSearch);

  const ai = getGeminiClient();
  const model = 'gemini-nano-banana-2.1';
  let mode: 'create' | 'edit' = 'create';

  const parts: Array<{ text: string } | { inlineData: { data: string; mimeType: string } }> = [];

  if (params.sourceImageBase64 && params.sourceMimeType) {
    if (!ALLOWED_IMAGE_MIMES.has(params.sourceMimeType)) {
      throw new Error('Only PNG, JPEG, and WebP images are supported for image editing.');
    }
    const stripped = params.sourceImageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    if (stripped.length > 12 * 1024 * 1024) {
      throw new Error('Uploaded image exceeds maximum allowed size (9 MB).');
    }
    parts.push({
      inlineData: {
        data: stripped,
        mimeType: params.sourceMimeType,
      },
    });
    mode = 'edit';
  }

  parts.push({
    text:
      mode === 'edit'
        ? `${safePrompt}. Preserve product authenticity and produce a crisp studio commercial photograph.`
        : `${safePrompt}. High-craft commercial e-commerce studio photography, balanced natural lighting, crisp detail, no watermarks.`,
  });

  // Note: NEVER set responseMimeType or responseSchema for gemini-nano-banana-2.1
  const response = await withExponentialBackoff(() =>
    ai.models.generateContent({
      model,
      contents: { parts },
      config: {
        imageConfig: {
          aspectRatio,
          imageSize,
        },
        ...(useSearch
          ? {
              tools: [
                {
                  googleSearch: {
                    searchTypes: {
                      webSearch: {},
                      imageSearch: {},
                    },
                  },
                } as unknown as Record<string, unknown>,
              ],
            }
          : {}),
      },
    })
  );

  let imageData: string | null = null;
  let outMime = 'image/png';
  let caption = '';

  const candidateParts = response.candidates?.[0]?.content?.parts || [];
  for (const part of candidateParts) {
    if (part.inlineData?.data) {
      imageData = part.inlineData.data;
      outMime = part.inlineData.mimeType || 'image/png';
    } else if (part.text) {
      caption += part.text;
    }
  }

  if (!imageData) {
    throw new Error('Image model did not return image bytes. Try rephrasing your creative prompt.');
  }

  updateWorkspaceState(params.workspaceId, (state) => {
    state.metrics.adsGenerated += 1;
    state.modelManagement.monthlySpendUsd = Number(
      (state.modelManagement.monthlySpendUsd + 0.04).toFixed(4)
    );
    const adAgent = state.agents.find((a) => a.id === 'advertising');
    if (adAgent) {
      adAgent.tasksCompleted += 1;
      adAgent.costUsd = Number((adAgent.costUsd + 0.04).toFixed(4));
      adAgent.lastRunAt = new Date().toISOString();
      adAgent.lastSummary = `${mode === 'edit' ? 'Edited' : 'Generated'} ${aspectRatio} creative via ${model}.`;
    }
    appendAudit(
      state,
      'AI Advertising Agent',
      mode === 'edit' ? 'AD_IMAGE_EDITED' : 'AD_IMAGE_GENERATED',
      model,
      `${aspectRatio} (${imageSize}): ${safePrompt.slice(0, 120)}`
    );
  });

  return {
    dataUrl: `data:${outMime};base64,${imageData}`,
    mimeType: outMime,
    modelUsed: model,
    mode,
    caption: caption.trim(),
  };
}

export async function generateAdVideo(params: {
  workspaceId?: string;
  prompt: string;
  aspectRatio?: '16:9' | '9:16';
  durationSeconds?: number;
  sourceImageBase64?: string;
  sourceMimeType?: string;
}): Promise<{
  videoId: string;
  streamUrl: string;
  aspectRatio: '16:9' | '9:16';
  mode: 'text_to_video' | 'image_to_video';
  modelUsed: string;
  sizeBytes: number;
}> {
  const safePrompt = sanitizePromptInput(params.prompt, 1200);
  if (!safePrompt) {
    throw new Error('Video prompt is required.');
  }

  const aspectRatio: '16:9' | '9:16' = params.aspectRatio === '9:16' ? '9:16' : '16:9';
  const durationSeconds = Math.min(10, Math.max(4, Math.round(Number(params.durationSeconds || 6))));
  const model = 'gemini-omni-1.2-flash';
  const ai = getGeminiClient('v1beta');

  let mode: 'text_to_video' | 'image_to_video' = 'text_to_video';
  let input: unknown = safePrompt;

  if (params.sourceImageBase64 && params.sourceMimeType) {
    if (!ALLOWED_IMAGE_MIMES.has(params.sourceMimeType)) {
      throw new Error('Only PNG, JPEG, and WebP photos are supported for image-to-video animation.');
    }
    const stripped = params.sourceImageBase64.replace(/^data:image\/[a-zA-Z0-9.+-]+;base64,/, '');
    if (stripped.length > 12 * 1024 * 1024) {
      throw new Error('Uploaded photo exceeds maximum allowed size (9 MB).');
    }
    mode = 'image_to_video';
    input = [
      { type: 'image', data: stripped, mime_type: params.sourceMimeType },
      { type: 'text', text: safePrompt },
    ];
  }

  const interaction = await (
    ai as unknown as {
      interactions: {
        create: (args: Record<string, unknown>) => Promise<{
          outputs?: Array<{ type?: string; data?: string; mime_type?: string }>;
        }>;
      };
    }
  ).interactions.create({
    model,
    input,
    response_modalities: ['video'],
    generation_config: {
      video: {
        aspect_ratio: aspectRatio,
        duration_seconds: durationSeconds,
        resolution: '720p',
      },
    },
  });

  const videoOutput = interaction.outputs?.find(
    (o) => o.type === 'video' || (o.mime_type && o.mime_type.startsWith('video/'))
  );
  if (!videoOutput?.data) {
    throw new Error('Video model did not return a video payload. Please try again with a clearer prompt.');
  }

  ensureMediaDir();
  const videoId = `vid_${Date.now().toString(36)}_${crypto.randomBytes(4).toString('hex')}`;
  const outPath = path.resolve(MEDIA_DIR, `${videoId}.mp4`);
  if (!outPath.startsWith(MEDIA_DIR + path.sep)) {
    throw new Error('Invalid video output path.');
  }

  const buffer = Buffer.from(videoOutput.data, 'base64');
  fs.writeFileSync(outPath, buffer);

  updateWorkspaceState(params.workspaceId, (state) => {
    state.metrics.adsGenerated += 1;
    state.modelManagement.monthlySpendUsd = Number(
      (state.modelManagement.monthlySpendUsd + 0.18).toFixed(4)
    );
    const adAgent = state.agents.find((a) => a.id === 'advertising');
    if (adAgent) {
      adAgent.tasksCompleted += 1;
      adAgent.costUsd = Number((adAgent.costUsd + 0.18).toFixed(4));
      adAgent.lastRunAt = new Date().toISOString();
      adAgent.lastSummary = `Generated ${aspectRatio} ${mode === 'image_to_video' ? 'animated photo' : 'text-to-video'} ad via ${model}.`;
    }
    appendAudit(
      state,
      'AI Advertising Agent',
      mode === 'image_to_video' ? 'AD_VIDEO_ANIMATED_FROM_PHOTO' : 'AD_VIDEO_GENERATED',
      videoId,
      `${aspectRatio} (${durationSeconds}s): ${safePrompt.slice(0, 120)}`
    );
  });

  return {
    videoId,
    streamUrl: `/api/media/video/${videoId}`,
    aspectRatio,
    mode,
    modelUsed: model,
    sizeBytes: buffer.length,
  };
}

export function resolveGeneratedVideoPath(videoId: string): string | null {
  if (!/^vid_[a-z0-9_]{6,40}$/.test(videoId)) {
    return null;
  }
  const candidate = path.resolve(MEDIA_DIR, `${videoId}.mp4`);
  if (!candidate.startsWith(MEDIA_DIR + path.sep)) {
    return null;
  }
  if (!fs.existsSync(candidate)) {
    return null;
  }
  return candidate;
}
