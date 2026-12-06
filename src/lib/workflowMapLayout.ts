export type FlowPresetId =
  | 'full'
  | 'inquiry_to_sale'
  | 'shopify_tapstitch'
  | 'ads_approval'
  | 'autopilot_control';

export type MapNodeShape =
  | 'trigger'
  | 'square'
  | 'merge'
  | 'if_branch'
  | 'loop'
  | 'tools_agent'
  | 'circle_subnode';

export type MapNodeRole = 'trigger' | 'controller' | 'subnode' | 'agent' | 'guardrail' | 'output';

export interface MapNodeSpec {
  id: string;
  title: string;
  subtitle: string;
  shape: MapNodeShape;
  role: MapNodeRole;
  x: number;
  y: number;
  logoIds?: string[];
  integrationIds?: string[];
  alwaysActiveEngine?: boolean;
  inputLabels?: string[];
  outputLabels?: string[];
  bottomPortLabels?: string[];
  terminalStub?: boolean;
  falseStub?: boolean;
  controls: string[];
  controlledBy: string[];
  howItWorks: string[];
  protocolTag: string;
  envVars?: string[];
  actionLabel: string;
  actionTarget:
    | { kind: 'main_tab'; tab: string }
    | {
        kind: 'sub_tab';
        subTab:
          | 'operations'
          | 'builder'
          | 'approvals'
          | 'agents'
          | 'assistant_voice'
          | 'creative_studio';
      }
    | { kind: 'toggle_autopilot' };
}

export interface MapEdgeSpec {
  id: string;
  source: string;
  target: string;
  sourcePortIndex?: number;
  targetPortIndex?: number;
  sourceBottomPortIndex?: number;
  label?: string;
  style?: 'solid' | 'dashed' | 'loop_back';
  flows: FlowPresetId[];
}

export const N8N_CANVAS_W = 1520;
export const N8N_CANVAS_H = 820;

export function getNodeDimensions(shape: MapNodeShape): { width: number; height: number } {
  switch (shape) {
    case 'tools_agent':
      return { width: 236, height: 84 };
    case 'circle_subnode':
      return { width: 78, height: 78 };
    case 'merge':
      return { width: 96, height: 112 };
    default:
      return { width: 96, height: 96 };
  }
}

export const INITIAL_MAP_NODES: MapNodeSpec[] = [
  {
    id: 'trig-shopify',
    title: 'Shopify Webhooks',
    subtitle: 'Orders & Storefront',
    shape: 'trigger',
    role: 'trigger',
    x: 48,
    y: 72,
    logoIds: ['shopify'],
    integrationIds: ['shopify'],
    protocolTag: 'GraphQL + HMAC',
    envVars: [
      'SHOPIFY_STORE_DOMAIN',
      'SHOPIFY_STOREFRONT_ACCESS_TOKEN',
      'SHOPIFY_WEBHOOK_SECRET',
    ],
    controls: ['Autopilot Gate Input 1 (triggers Order & Fulfillment workflows)'],
    controlledBy: ['Live Shopify customer checkouts & webhook events'],
    howItWorks: [
      'Receives Shopify webhook events on /api/webhooks/shopify and verifies X-Shopify-Hmac-Sha256 signatures before execution.',
      'Fetches live catalog products, variants, and shipping rates via Shopify Storefront GraphQL API (2025-01).',
      'Prevents duplicate webhook replay via server-side event ID deduplication.',
    ],
    actionLabel: 'Configure Shopify Scopes',
    actionTarget: { kind: 'main_tab', tab: 'integrations' },
  },
  {
    id: 'trig-channels',
    title: 'Messaging Channels',
    subtitle: 'WA · IG · FB · Webchat',
    shape: 'trigger',
    role: 'trigger',
    x: 48,
    y: 272,
    logoIds: ['whatsapp', 'instagram', 'messenger', 'webchat'],
    integrationIds: ['whatsapp', 'instagram', 'messenger', 'webchat'],
    protocolTag: 'Meta Webhooks + Widget',
    envVars: ['WHATSAPP_PHONE_NUMBER_ID', 'WHATSAPP_ACCESS_TOKEN', 'META_ACCESS_TOKEN'],
    controls: ['Autopilot Gate Input 2 (triggers Customer Inquiry → Sale)'],
    controlledBy: ['Incoming WhatsApp, Instagram, Messenger DMs & Website Live Chat'],
    howItWorks: [
      'Ingests Meta webhooks on /api/webhooks/meta (X-Hub-Signature-256 verified) and live storefront chats on /api/widget/chat.',
      'Detects Arabic/English language, checks marketing consent, and attaches verified customer order history.',
      'Website Live Chat Widget is active immediately with zero external developer account required.',
    ],
    actionLabel: 'Open Unified Inbox',
    actionTarget: { kind: 'main_tab', tab: 'inbox' },
  },
  {
    id: 'trig-scheduler',
    title: 'Run every 30s',
    subtitle: 'Server Autopilot Clock',
    shape: 'trigger',
    role: 'trigger',
    x: 48,
    y: 472,
    alwaysActiveEngine: true,
    protocolTag: 'Server Interval Timer',
    controls: ['Autopilot Gate Input 3 (scheduled optimization & 60m delivery audits)'],
    controlledBy: ['Express server lifecycle (startOrchestratorScheduler)'],
    howItWorks: [
      'Runs continuously inside server/orchestratorEngine.ts every 30 seconds — even when all browser tabs are closed.',
      'Evaluates enabled scheduled workflows against their lastRunAt timestamps.',
      'Immediately skips execution if AI Autopilot is paused or Emergency Stop is engaged.',
    ],
    actionLabel: 'Edit Scheduled Workflows',
    actionTarget: { kind: 'sub_tab', subTab: 'builder' },
  },
  {
    id: 'ctrl-autopilot',
    title: 'Autopilot Gate',
    subtitle: 'merge · Manual / Smart / Adv',
    shape: 'merge',
    role: 'controller',
    x: 264,
    y: 264,
    alwaysActiveEngine: true,
    inputLabels: ['Input 1', 'Input 2', 'Input 3'],
    protocolTag: 'Master State Machine',
    controls: [
      'Emergency Kill-Switch Check (allows or blocks downstream orchestration)',
      'Execution strictness across Manual, Smart Autopilot, and Advanced Autopilot',
    ],
    controlledBy: ['Business Owner in AI Command Center', 'Triggers (Inputs 1, 2 & 3)'],
    howItWorks: [
      'Merges incoming Shopify webhooks (Input 1), customer messages (Input 2), and 30s scheduled ticks (Input 3).',
      'Enforces Manual (approve all external actions), Smart Autopilot (routine tasks auto-run; financial writes pause), or Advanced Autopilot.',
      'Logs every state change into the workspace immutable audit trail.',
    ],
    actionLabel: 'Toggle AI Autopilot',
    actionTarget: { kind: 'toggle_autopilot' },
  },
  {
    id: 'if-killswitch',
    title: 'Kill Switch Off?',
    subtitle: 'IF · Emergency Stop',
    shape: 'if_branch',
    role: 'guardrail',
    x: 428,
    y: 272,
    alwaysActiveEngine: true,
    outputLabels: ['true', 'false'],
    falseStub: true,
    protocolTag: 'Hard Safety Branch',
    controls: [
      'Routes true branch into AI Supervisor Tools Agent',
      'Halts false branch immediately when Emergency Stop is active',
    ],
    controlledBy: ['Autopilot Gate', 'Owner "Stop All Workflows" button'],
    howItWorks: [
      'Evaluates workspace.emergencyStopped before any AI agent or integration runs.',
      'When true (normal operation), forwards the event payload to AI Supervisor Agent.',
      'When false (Emergency Stop engaged), all 8 agents pause and zero external calls execute.',
    ],
    actionLabel: 'Inspect Operations',
    actionTarget: { kind: 'sub_tab', subTab: 'operations' },
  },
  {
    id: 'ctrl-supervisor',
    title: 'AI Supervisor Agent',
    subtitle: 'Tools Agent',
    shape: 'tools_agent',
    role: 'controller',
    x: 616,
    y: 278,
    alwaysActiveEngine: true,
    bottomPortLabels: ['Chat Model*', 'Memory', 'Tool'],
    protocolTag: 'Multi-Agent Router',
    controls: [
      'Support & Sales AI Agents (top lane)',
      'Order & Delivery Audit Loop (middle lane)',
      'Marketing, Ads & Finance AI (bottom lane)',
    ],
    controlledBy: ['Kill Switch Check (true branch)', '3 Sub-Nodes (Model, Memory, Tool)'],
    howItWorks: [
      'Acts as the central n8n Tools Agent: reads live store context, resolves conflicts between workflows, and delegates tasks to specialized agents.',
      'Queries the AI Model Router sub-node for inference, Dedupe & Quotas sub-node for state/limits, and Shopify Storefront Tool for real catalog & cart data.',
      'Produces executive summaries and owner escalations inside AI Command Center.',
    ],
    actionLabel: 'Manage 8 AI Agents',
    actionTarget: { kind: 'sub_tab', subTab: 'agents' },
  },
  {
    id: 'sub-models',
    title: 'AI Model Router',
    subtitle: 'Gemini · GPT · Claude',
    shape: 'circle_subnode',
    role: 'subnode',
    x: 564,
    y: 470,
    logoIds: ['gemini', 'openai', 'anthropic'],
    integrationIds: ['gemini', 'openai', 'anthropic'],
    protocolTag: 'Server AI Proxy',
    envVars: ['GEMINI_API_KEY', 'OPENAI_API_KEY', 'ANTHROPIC_API_KEY'],
    controls: ['Supplies LLM reasoning to AI Supervisor & all 7 specialized agents'],
    controlledBy: ['AI Supervisor Chat Model* port'],
    howItWorks: [
      'Routes routine chat to low-latency models and complex analytics/workflow synthesis to higher-reasoning Gemini/GPT/Claude models.',
      'All API keys remain strictly on the server in environment secrets — never exposed in client JS.',
      'Automatically applies fallback models and respects daily/monthly USD spend caps.',
    ],
    actionLabel: 'Configure AI Models',
    actionTarget: { kind: 'sub_tab', subTab: 'agents' },
  },
  {
    id: 'sub-dedupe',
    title: 'Dedupe & Quotas',
    subtitle: 'Audit & Spend Caps',
    shape: 'circle_subnode',
    role: 'subnode',
    x: 695,
    y: 470,
    alwaysActiveEngine: true,
    protocolTag: 'Safety Memory',
    controls: ['Blocks duplicate webhook/timer runs and enforces plan run quotas'],
    controlledBy: ['AI Supervisor Memory port'],
    howItWorks: [
      'Tracks eventDedupeKey per workspace so customers never receive double replies or duplicate orders.',
      'Enforces monthly workflow run limits (Starter / Professional / Business) and daily/monthly AI cost caps.',
      'Records every run checkpoint and error honestly without silent fallbacks.',
    ],
    actionLabel: 'Review Plan & Limits',
    actionTarget: { kind: 'main_tab', tab: 'billing' },
  },
  {
    id: 'sub-catalog',
    title: 'Storefront GraphQL',
    subtitle: 'Catalog & Cart Tool',
    shape: 'circle_subnode',
    role: 'subnode',
    x: 826,
    y: 470,
    logoIds: ['shopify'],
    integrationIds: ['shopify'],
    protocolTag: 'Storefront Tool',
    envVars: ['SHOPIFY_STORE_DOMAIN', 'SHOPIFY_STOREFRONT_ACCESS_TOKEN'],
    controls: ['Provides real product prices, variants & Cart API shipping rates to AI'],
    controlledBy: ['AI Supervisor Tool port'],
    howItWorks: [
      'Grounds AI responses in real Shopify Storefront GraphQL inventory, prices, and variants so AI never invents stock.',
      'Computes live shipping rates via Shopify Cart API (including rates synced from Tapstitch).',
      'Honors strict *.myshopify.com domain allowlisting on the server.',
    ],
    actionLabel: 'View Store Products',
    actionTarget: { kind: 'main_tab', tab: 'products' },
  },
  {
    id: 'agent-cs-sales',
    title: 'Support & Sales AI',
    subtitle: 'EN/AR · Cart Links',
    shape: 'square',
    role: 'agent',
    x: 966,
    y: 54,
    alwaysActiveEngine: true,
    protocolTag: 'Catalog-Grounded AI',
    controls: ['Sends consented product/order replies to Messaging Channels'],
    controlledBy: ['AI Supervisor Agent'],
    howItWorks: [
      'Answers customer questions in English or Arabic (RTL) grounded in live Shopify Storefront catalog data.',
      'Verifies customer identity before sharing order status and builds personalized Shopify checkout links.',
      'Routes any discount code or refund proposal to Owner Approval before issuing.',
    ],
    actionLabel: 'Test in Gemini Chat',
    actionTarget: { kind: 'sub_tab', subTab: 'assistant_voice' },
  },
  {
    id: 'out-messaging',
    title: 'Send Customer Reply',
    subtitle: 'send: WA / IG / Chat',
    shape: 'square',
    role: 'output',
    x: 1188,
    y: 54,
    logoIds: ['whatsapp', 'instagram', 'messenger', 'webchat'],
    integrationIds: ['whatsapp', 'instagram', 'messenger', 'webchat'],
    terminalStub: true,
    protocolTag: '24h Policy Compliant',
    envVars: ['WHATSAPP_ACCESS_TOKEN', 'META_ACCESS_TOKEN'],
    controls: ['Delivers verified support answers, tracking & cart links to shoppers'],
    controlledBy: ['Support & Sales AI Agent'],
    howItWorks: [
      'Enforces WhatsApp 24-hour customer service windows and requires Meta-approved templates outside the window.',
      'Respects customer marketing opt-out flags before any promotional or abandoned-cart outreach.',
      'Supports instant human takeover in Unified Inbox.',
    ],
    actionLabel: 'Open Unified Inbox',
    actionTarget: { kind: 'main_tab', tab: 'inbox' },
  },
  {
    id: 'agent-ops-delivery',
    title: 'Order & Delivery Loop',
    subtitle: 'Loop Over Orders',
    shape: 'loop',
    role: 'agent',
    x: 966,
    y: 272,
    alwaysActiveEngine: true,
    outputLabels: ['done', 'loop'],
    protocolTag: 'Fulfillment Loop',
    controls: [
      'done → Updates Shopify Admin Orders & picking lists',
      'loop → Polls Tapstitch POD tracking inside Shopify per order',
    ],
    controlledBy: ['AI Supervisor Agent', 'Loop-back from Tapstitch POD App'],
    howItWorks: [
      'Iterates through active unfulfilled and in-transit orders every 60 minutes or on order webhooks.',
      'Verifies payment status and variant inventory, generating warehouse picking & packing lists.',
      'Flags missing Shopify tokens honestly as Configuration Required instead of faking tracking.',
    ],
    actionLabel: 'View Store Orders',
    actionTarget: { kind: 'main_tab', tab: 'orders' },
  },
  {
    id: 'out-shopify',
    title: 'Shopify Admin API',
    subtitle: 'read: orders & ship',
    shape: 'square',
    role: 'output',
    x: 1188,
    y: 224,
    logoIds: ['shopify'],
    integrationIds: ['shopify'],
    terminalStub: true,
    protocolTag: 'Admin GraphQL 2025-01',
    envVars: ['SHOPIFY_STORE_DOMAIN', 'SHOPIFY_ADMIN_ACCESS_TOKEN'],
    controls: ['Reads order financialStatus, fulfillmentStatus & Tapstitch trackingInfo'],
    controlledBy: ['Order & Delivery Loop (done branch)'],
    howItWorks: [
      'Queries Shopify Admin GraphQL API (/api/shopify/orders) for order line items, shipping lines, and fulfillment tracking.',
      'Uses Storefront Cart API (/api/shopify/storefront/shipping-rates) so Shopify & Tapstitch shipping rates appear automatically.',
      'Syncs live catalog & orders into the YAHIVO workspace.',
    ],
    actionLabel: 'Sync Shopify Store',
    actionTarget: { kind: 'main_tab', tab: 'products' },
  },
  {
    id: 'out-tapstitch',
    title: 'Tapstitch POD App',
    subtitle: 'native: auto-fulfill',
    shape: 'square',
    role: 'output',
    x: 1188,
    y: 396,
    integrationIds: ['shopify'],
    protocolTag: 'Native Shopify App',
    controls: ['Syncs POD fulfillment & tracking back to Order & Delivery Loop'],
    controlledBy: ['Order & Delivery Loop (loop branch)', 'Shopify Admin Order Events'],
    howItWorks: [
      'Tapstitch has no public API — no TAPSTITCH_API_KEY is needed or used.',
      'Shipping rates synced from Tapstitch inside Shopify appear automatically in Storefront Cart checkout.',
      'Once paid, the native Tapstitch Shopify app fulfills POD orders and writes tracking numbers back to Shopify Orders, which YAHIVO reads via SHOPIFY_ADMIN_ACCESS_TOKEN.',
    ],
    actionLabel: 'View Fulfillment Pipeline',
    actionTarget: { kind: 'sub_tab', subTab: 'operations' },
  },
  {
    id: 'agent-mkt-ads-fin',
    title: 'Ads & Profit AI',
    subtitle: 'Creatives · ROAS · COGS',
    shape: 'square',
    role: 'agent',
    x: 966,
    y: 616,
    alwaysActiveEngine: true,
    protocolTag: 'Creative + Finance AI',
    controls: ['Sends ad drafts, budgets & price edits to Owner Approval Gate'],
    controlledBy: ['AI Supervisor Agent'],
    howItWorks: [
      'Generates product ad visuals and A/B copy variations via Gemini and computes true ROAS & net profit.',
      'Explicitly flags missing SKU unit COGS so estimated profit is never misrepresented as confirmed.',
      'Cannot spend ad money or publish campaigns directly — strictly passes drafts to the Owner Approved? gate.',
    ],
    actionLabel: 'Open Creative Studio',
    actionTarget: { kind: 'sub_tab', subTab: 'creative_studio' },
  },
  {
    id: 'gate-approvals',
    title: 'Owner Approved?',
    subtitle: 'IF · Spend & Refunds',
    shape: 'if_branch',
    role: 'guardrail',
    x: 1168,
    y: 616,
    alwaysActiveEngine: true,
    outputLabels: ['true', 'false'],
    falseStub: true,
    protocolTag: 'Mandatory Pause Gate',
    controls: [
      'true → Unlocks Meta & Snapchat Ad publishing + financial actions',
      'false → Pauses in Central Approval Center awaiting owner decision',
    ],
    controlledBy: ['Business Owner in Central Approval Center'],
    howItWorks: [
      'Hardcoded in server/orchestratorEngine.ts (ALWAYS_REQUIRE_APPROVAL_CATEGORIES): cannot be bypassed even in Advanced Autopilot.',
      'Pauses execution at "awaiting_approval" with estimated USD impact until the business owner clicks Approve, Edit, or Reject.',
      'Logs the exact approver identity and timestamp in the audit trail.',
    ],
    actionLabel: 'Open Approval Center',
    actionTarget: { kind: 'sub_tab', subTab: 'approvals' },
  },
  {
    id: 'out-ads',
    title: 'Publish Ads & GA4',
    subtitle: 'Meta · Snap · Stripe',
    shape: 'square',
    role: 'output',
    x: 1368,
    y: 590,
    logoIds: ['meta_ads', 'snapchat', 'google_analytics', 'stripe'],
    integrationIds: ['meta_ads', 'snapchat', 'google_analytics', 'stripe'],
    terminalStub: true,
    protocolTag: 'OAuth 2.0 + CAPI',
    envVars: ['META_AD_ACCOUNT_ID', 'SNAPCHAT_CLIENT_ID', 'GA4_PROPERTY_ID'],
    controls: ['Publishes PAUSED human-approved ad drafts & tracks store ROAS'],
    controlledBy: ['Owner Approved? Gate (true branch)'],
    howItWorks: [
      'Only executes after explicit human approval in Central Approval Center.',
      'Connects to Snapchat Marketing API via OAuth 2.0 and Meta Marketing API on the server.',
      'Feeds conversion and spend data back to Finance & Analytics AI.',
    ],
    actionLabel: 'Open Ad Studio',
    actionTarget: { kind: 'main_tab', tab: 'ad_studio' },
  },
];

export const MAP_EDGES: MapEdgeSpec[] = [
  // Column 1 -> Merge Inputs 1, 2, 3
  {
    id: 'e-shp-merge',
    source: 'trig-shopify',
    target: 'ctrl-autopilot',
    targetPortIndex: 0,
    flows: ['full', 'shopify_tapstitch', 'autopilot_control'],
  },
  {
    id: 'e-chn-merge',
    source: 'trig-channels',
    target: 'ctrl-autopilot',
    targetPortIndex: 1,
    flows: ['full', 'inquiry_to_sale', 'autopilot_control'],
  },
  {
    id: 'e-sch-merge',
    source: 'trig-scheduler',
    target: 'ctrl-autopilot',
    targetPortIndex: 2,
    flows: ['full', 'ads_approval', 'autopilot_control'],
  },

  // Merge -> Kill Switch IF -> Supervisor Tools Agent
  {
    id: 'e-merge-kill',
    source: 'ctrl-autopilot',
    target: 'if-killswitch',
    flows: ['full', 'inquiry_to_sale', 'shopify_tapstitch', 'ads_approval', 'autopilot_control'],
  },
  {
    id: 'e-kill-sup',
    source: 'if-killswitch',
    target: 'ctrl-supervisor',
    sourcePortIndex: 0,
    flows: ['full', 'inquiry_to_sale', 'shopify_tapstitch', 'ads_approval', 'autopilot_control'],
  },

  // Tools Agent bottom dashed sub-node connections
  {
    id: 'e-sup-model',
    source: 'ctrl-supervisor',
    target: 'sub-models',
    sourceBottomPortIndex: 0,
    style: 'dashed',
    flows: ['full', 'inquiry_to_sale', 'ads_approval', 'autopilot_control'],
  },
  {
    id: 'e-sup-memory',
    source: 'ctrl-supervisor',
    target: 'sub-dedupe',
    sourceBottomPortIndex: 1,
    style: 'dashed',
    flows: ['full', 'shopify_tapstitch', 'autopilot_control'],
  },
  {
    id: 'e-sup-tool',
    source: 'ctrl-supervisor',
    target: 'sub-catalog',
    sourceBottomPortIndex: 2,
    style: 'dashed',
    flows: ['full', 'inquiry_to_sale', 'shopify_tapstitch'],
  },

  // Supervisor -> 3 Parallel Agent Lanes
  {
    id: 'e-sup-cs',
    source: 'ctrl-supervisor',
    target: 'agent-cs-sales',
    flows: ['full', 'inquiry_to_sale', 'autopilot_control'],
  },
  {
    id: 'e-sup-ops',
    source: 'ctrl-supervisor',
    target: 'agent-ops-delivery',
    flows: ['full', 'shopify_tapstitch', 'autopilot_control'],
  },
  {
    id: 'e-sup-mkt',
    source: 'ctrl-supervisor',
    target: 'agent-mkt-ads-fin',
    flows: ['full', 'ads_approval', 'autopilot_control'],
  },

  // Top Lane
  {
    id: 'e-cs-msg',
    source: 'agent-cs-sales',
    target: 'out-messaging',
    flows: ['full', 'inquiry_to_sale'],
  },

  // Middle Lane (Loop Over Orders -> done / loop + loop-back wire)
  {
    id: 'e-ops-shp',
    source: 'agent-ops-delivery',
    target: 'out-shopify',
    sourcePortIndex: 0,
    flows: ['full', 'shopify_tapstitch'],
  },
  {
    id: 'e-ops-tap',
    source: 'agent-ops-delivery',
    target: 'out-tapstitch',
    sourcePortIndex: 1,
    flows: ['full', 'shopify_tapstitch'],
  },
  {
    id: 'e-tap-loopback',
    source: 'out-tapstitch',
    target: 'agent-ops-delivery',
    style: 'loop_back',
    flows: ['full', 'shopify_tapstitch'],
  },

  // Bottom Lane (Ads & Profit AI -> Owner Approved? IF -> Publish Ads)
  {
    id: 'e-mkt-gate',
    source: 'agent-mkt-ads-fin',
    target: 'gate-approvals',
    flows: ['full', 'ads_approval', 'autopilot_control'],
  },
  {
    id: 'e-gate-ads',
    source: 'gate-approvals',
    target: 'out-ads',
    sourcePortIndex: 0,
    flows: ['full', 'ads_approval'],
  },
];

export const FLOW_PRESETS: {
  id: FlowPresetId;
  label: string;
  summary: string;
  traceSequence: string[];
}[] = [
  {
    id: 'full',
    label: 'Full Workflow',
    summary:
      'Complete n8n-style map showing all triggers, Autopilot merge gate, AI Supervisor Tools Agent + sub-nodes, loop-back fulfillment, and approval gates.',
    traceSequence: [
      'trig-shopify',
      'ctrl-autopilot',
      'if-killswitch',
      'ctrl-supervisor',
      'sub-catalog',
      'agent-ops-delivery',
      'out-shopify',
      'out-tapstitch',
    ],
  },
  {
    id: 'inquiry_to_sale',
    label: 'Inquiry → Sale',
    summary:
      'WhatsApp, Instagram, Messenger, or Webchat triggers pass Autopilot Gate into AI Supervisor (grounded in Storefront GraphQL) and reply via Support & Sales AI.',
    traceSequence: [
      'trig-channels',
      'ctrl-autopilot',
      'if-killswitch',
      'ctrl-supervisor',
      'sub-catalog',
      'agent-cs-sales',
      'out-messaging',
    ],
  },
  {
    id: 'shopify_tapstitch',
    label: 'Shopify → Tapstitch POD',
    summary:
      'Storefront Cart API computes Tapstitch shipping rates automatically while Order & Delivery Loop syncs Tapstitch tracking via Shopify Admin API.',
    traceSequence: [
      'trig-shopify',
      'ctrl-autopilot',
      'if-killswitch',
      'ctrl-supervisor',
      'agent-ops-delivery',
      'out-shopify',
      'out-tapstitch',
    ],
  },
  {
    id: 'ads_approval',
    label: 'AI Ads → Approval',
    summary:
      '30s scheduler & AI Supervisor run Ads & Profit AI, then strictly pause at the Owner Approved? IF gate before publishing to Meta or Snapchat.',
    traceSequence: [
      'trig-scheduler',
      'ctrl-autopilot',
      'if-killswitch',
      'ctrl-supervisor',
      'sub-models',
      'agent-mkt-ads-fin',
      'gate-approvals',
      'out-ads',
    ],
  },
  {
    id: 'autopilot_control',
    label: 'Autopilot & Kill Switch',
    summary:
      'How Manual, Smart, and Advanced Autopilot modes, Emergency Kill-Switch, AI Model Router, and Dedupe/Quotas govern the whole system.',
    traceSequence: [
      'trig-scheduler',
      'ctrl-autopilot',
      'if-killswitch',
      'ctrl-supervisor',
      'sub-models',
      'sub-dedupe',
      'gate-approvals',
    ],
  },
];

export function computePortPoint(
  node: MapNodeSpec,
  pos: { x: number; y: number },
  side: 'left' | 'right' | 'bottom' | 'top',
  index = 0
): { x: number; y: number } {
  const { width, height } = getNodeDimensions(node.shape);

  if (side === 'left') {
    if (node.shape === 'merge') {
      const count = node.inputLabels?.length || 3;
      const step = height / (count + 1);
      return { x: pos.x, y: pos.y + step * (index + 1) };
    }
    return { x: pos.x, y: pos.y + height / 2 };
  }

  if (side === 'right') {
    if (node.shape === 'if_branch' || node.shape === 'loop') {
      return { x: pos.x + width, y: pos.y + (index === 0 ? height * 0.32 : height * 0.68) };
    }
    return { x: pos.x + width, y: pos.y + height / 2 };
  }

  if (side === 'bottom') {
    const count = node.bottomPortLabels?.length || 3;
    const step = width / (count + 1);
    return { x: pos.x + step * (index + 1), y: pos.y + height };
  }

  // top (circle sub-nodes)
  return { x: pos.x + width / 2, y: pos.y };
}

export function computeEdgeGeometry(
  edge: MapEdgeSpec,
  nodesById: Map<string, MapNodeSpec>,
  positions: Record<string, { x: number; y: number }>
): { d: string; labelX: number; labelY: number } | null {
  const srcNode = nodesById.get(edge.source);
  const tgtNode = nodesById.get(edge.target);
  const sPos = positions[edge.source];
  const tPos = positions[edge.target];
  if (!srcNode || !tgtNode || !sPos || !tPos) return null;

  if (edge.style === 'dashed' && edge.sourceBottomPortIndex !== undefined) {
    const p1 = computePortPoint(srcNode, sPos, 'bottom', edge.sourceBottomPortIndex);
    const p2 = computePortPoint(tgtNode, tPos, 'top', 0);
    const midY = (p1.y + p2.y) / 2;
    return {
      d: `M ${p1.x} ${p1.y} C ${p1.x} ${midY}, ${p2.x} ${midY}, ${p2.x} ${p2.y}`,
      labelX: (p1.x + p2.x) / 2,
      labelY: (p1.y + p2.y) / 2 + 8,
    };
  }

  if (edge.style === 'loop_back') {
    const p1 = computePortPoint(srcNode, sPos, 'right', 0);
    const p2 = computePortPoint(tgtNode, tPos, 'left', 0);
    const tgtDim = getNodeDimensions(tgtNode.shape);
    const srcDim = getNodeDimensions(srcNode.shape);
    const exitX = p1.x + 28;
    const enterX = p2.x - 28;
    const bottomY = Math.max(sPos.y + srcDim.height, tPos.y + tgtDim.height) + 64;
    const r = 12;
    const d = [
      `M ${p1.x} ${p1.y}`,
      `L ${exitX - r} ${p1.y}`,
      `Q ${exitX} ${p1.y}, ${exitX} ${p1.y + r}`,
      `L ${exitX} ${bottomY - r}`,
      `Q ${exitX} ${bottomY}, ${exitX - r} ${bottomY}`,
      `L ${enterX + r} ${bottomY}`,
      `Q ${enterX} ${bottomY}, ${enterX} ${bottomY - r}`,
      `L ${enterX} ${p2.y + r}`,
      `Q ${enterX} ${p2.y}, ${enterX + r} ${p2.y}`,
      `L ${p2.x} ${p2.y}`,
    ].join(' ');
    return {
      d,
      labelX: (exitX + enterX) / 2,
      labelY: bottomY - 8,
    };
  }

  const p1 = computePortPoint(srcNode, sPos, 'right', edge.sourcePortIndex ?? 0);
  const p2 = computePortPoint(tgtNode, tPos, 'left', edge.targetPortIndex ?? 0);
  const dx = Math.max(46, Math.abs(p2.x - p1.x) * 0.48);
  return {
    d: `M ${p1.x} ${p1.y} C ${p1.x + dx} ${p1.y}, ${p2.x - dx} ${p2.y}, ${p2.x} ${p2.y}`,
    labelX: (p1.x + p2.x) / 2,
    labelY: (p1.y + p2.y) / 2,
  };
}
