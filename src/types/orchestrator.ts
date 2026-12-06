export type AutopilotMode = 'manual' | 'smart_autopilot' | 'advanced_autopilot';

export type AgentId =
  | 'supervisor'
  | 'customer_service'
  | 'sales'
  | 'order_management'
  | 'delivery'
  | 'marketing'
  | 'advertising'
  | 'finance_analytics'
  | 'career_ai';

export type AIModelTier =
  | 'gemini-4-carbon'
  | 'gemini-4-neon'
  | 'gemini-4-hydrogen'
  | 'gemini-3.1-flash-lite'
  | 'gpt-4o-mini'
  | 'claude-3-5-sonnet-latest';

export type AIProviderName = 'gemini' | 'openai' | 'anthropic';

export type WorkflowNodeCategory =
  | 'trigger'
  | 'ai_agent'
  | 'shopify'
  | 'whatsapp'
  | 'instagram'
  | 'facebook'
  | 'meta_ads'
  | 'snapchat_ads'
  | 'shipping_fulfillment'
  | 'condition'
  | 'filter'
  | 'delay'
  | 'human_approval'
  | 'notification'
  | 'database'
  | 'webhook'
  | 'error_handling'
  | 'scheduled_task';

export type ApprovalCategory =
  | 'ad_campaign'
  | 'social_post'
  | 'ad_budget_change'
  | 'refund'
  | 'order_cancellation'
  | 'bulk_price_change'
  | 'discount_campaign'
  | 'sensitive_customer_comm'
  | 'unusual_fulfillment'
  | 'job_application';

export interface AgentConfig {
  id: AgentId;
  name: string;
  roleTitle: string;
  description: string;
  enabled: boolean;
  status: 'active' | 'idle' | 'paused' | 'awaiting_approval' | 'error';
  provider: AIProviderName;
  model: AIModelTier;
  fallbackModel: AIModelTier;
  autoSelectByComplexity: boolean;
  tasksCompleted: number;
  tokensUsed: number;
  costUsd: number;
  lastRunAt: string | null;
  lastSummary: string;
  capabilities: string[];
}

export interface AIModelManagementConfig {
  defaultProvider: AIProviderName;
  complexityAutoRouting: boolean;
  dailySpendLimitUsd: number;
  monthlySpendLimitUsd: number;
  dailySpendUsd: number;
  monthlySpendUsd: number;
  totalTokensUsed: number;
}

export interface WorkflowNode {
  id: string;
  label: string;
  category: WorkflowNodeCategory;
  actionType: string;
  x: number;
  y: number;
  agentId?: AgentId;
  requiresIntegration?: string;
  requiresApproval?: boolean;
  approvalCategory?: ApprovalCategory;
  retries?: number;
  delaySeconds?: number;
  config: Record<string, string | number | boolean>;
}

export interface WorkflowEdge {
  id: string;
  source: string;
  target: string;
  label?: string; // e.g. 'true', 'false', 'on_error', 'parallel'
}

export interface WorkflowVersionSnapshot {
  version: number;
  savedAt: string;
  note: string;
  nodeCount: number;
  edgeCount: number;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
}

export interface OrchestratorWorkflow {
  id: string;
  name: string;
  description: string;
  templateKey?: 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G';
  enabled: boolean;
  triggerType: string;
  scheduleIntervalMinutes?: number | null;
  parallelEnabled: boolean;
  maxRetries: number;
  version: number;
  createdAt: string;
  updatedAt: string;
  lastRunAt: string | null;
  runsCount: number;
  successCount: number;
  failureCount: number;
  nodes: WorkflowNode[];
  edges: WorkflowEdge[];
  versions: WorkflowVersionSnapshot[];
}

export type StepExecutionStatus =
  | 'completed'
  | 'awaiting_approval'
  | 'configuration_required'
  | 'skipped'
  | 'failed'
  | 'retrying';

export interface StepCheckpoint {
  nodeId: string;
  nodeLabel: string;
  category: WorkflowNodeCategory;
  agentId?: AgentId;
  status: StepExecutionStatus;
  startedAt: string;
  finishedAt: string;
  attempt: number;
  summary: string;
  requiredIntegration?: string;
  outputPreview?: string;
  error?: string | null;
}

export interface WorkflowRunRecord {
  id: string;
  workflowId: string;
  workflowName: string;
  triggeredBy: 'manual' | 'autopilot_scheduler' | 'webhook' | 'agent_supervisor' | 'nl_generator';
  eventDedupeKey: string;
  status: 'running' | 'completed' | 'awaiting_approval' | 'configuration_required' | 'failed' | 'stopped';
  startedAt: string;
  finishedAt: string | null;
  estimatedCostUsd: number;
  checkpoints: StepCheckpoint[];
}

export interface ExecutionLogEntry {
  id: string;
  timestamp: string;
  runId: string;
  workflowName: string;
  agentId: AgentId | 'system';
  action: string;
  status: StepExecutionStatus | 'info';
  dataUsed: string;
  result: string;
  error: string | null;
}

export interface ApprovalItem {
  id: string;
  category: ApprovalCategory;
  title: string;
  summary: string;
  requestedByAgent: AgentId;
  workflowId?: string;
  workflowRunId?: string;
  nodeId?: string;
  estimatedFinancialImpactUsd: number | null;
  payloadPreview: Record<string, string | number | boolean>;
  status: 'pending' | 'approved' | 'rejected' | 'edited' | 'regeneration_requested';
  createdAt: string;
  decidedAt: string | null;
  decidedBy: string | null;
  decisionNote: string | null;
}

export interface OrderFulfillmentItem {
  id: string;
  orderNumber: string;
  customerName: string;
  itemsSummary: string;
  totalUsd: number;
  paymentStatus: 'paid' | 'pending' | 'refunded';
  stage: 'awaiting_picking' | 'awaiting_packing' | 'awaiting_fulfillment' | 'shipped' | 'delivery_issue';
  supplier: 'Internal Warehouse' | 'Tapstitch Print-on-Demand' | '3PL Carrier';
  trackingNumber: string | null;
  issueNote: string | null;
  updatedAt: string;
}

export interface LiveOperationsMetrics {
  activeAgentsCount: number;
  runningWorkflowsCount: number;
  completedWorkflowsCount: number;
  failedWorkflowsCount: number;
  pendingApprovalsCount: number;
  messagesAnsweredByAi: number;
  ordersAwaitingPicking: number;
  ordersAwaitingPacking: number;
  ordersAwaitingFulfillment: number;
  shippedOrders: number;
  deliveryIssues: number;
  adsGenerated: number;
  adsAwaitingApproval: number;
  activeAds: number;
  revenueUsd: number;
  aiAssistedSalesUsd: number;
  aiOperatingCostsUsd: number;
  advertisingSpendUsd: number;
  estimatedTimeSavedHours: number;
}

export interface OrchestratorAuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  action: string;
  target: string;
  detail: string;
}

export interface OrchestratorWorkspaceState {
  workspaceId: string;
  storeName: string;
  storeDomain: string;
  planTier: 'starter' | 'professional' | 'business';
  autopilotActive: boolean;
  autopilotMode: AutopilotMode;
  emergencyStopped: boolean;
  emergencyStoppedAt: string | null;
  schedulerLastTickAt: string | null;
  agents: AgentConfig[];
  modelManagement: AIModelManagementConfig;
  workflows: OrchestratorWorkflow[];
  runs: WorkflowRunRecord[];
  logs: ExecutionLogEntry[];
  approvals: ApprovalItem[];
  fulfillmentPipeline: OrderFulfillmentItem[];
  metrics: LiveOperationsMetrics;
  auditTrail: OrchestratorAuditEntry[];
  lastSupervisorSummary: {
    generatedAt: string;
    headline: string;
    highlights: string[];
    escalations: string[];
    recommendations: string[];
    modelUsed: string;
  } | null;
}

export interface GeneratedWorkflowProposal {
  prompt: string;
  workflow: OrchestratorWorkflow;
  requiredIntegrations: { id: string; name: string; configured: boolean }[];
  estimatedOperatingCostPerRunUsd: number;
  requiredPermissions: string[];
  approvalRequirements: string[];
  expectedActions: string[];
  modelUsed: string;
}
