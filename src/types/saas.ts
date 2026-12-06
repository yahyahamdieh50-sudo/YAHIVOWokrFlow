export type LanguageCode = 'en' | 'ar';
export type ThemeMode = 'light' | 'dark';

export type UserRole =
  | 'super_admin'
  | 'business_owner'
  | 'store_manager'
  | 'marketing_manager'
  | 'support_agent'
  | 'read_only_analyst';

export type AIProviderId = 'auto' | 'gemini' | 'openai' | 'anthropic';
export type AIAgentMode = 'manual' | 'hybrid' | 'automatic';

export type CampaignStatus =
  | 'draft'
  | 'ai_generated'
  | 'preview'
  | 'human_review'
  | 'approved'
  | 'scheduled'
  | 'live'
  | 'paused'
  | 'rejected';

export type ChannelType = 'whatsapp' | 'instagram' | 'messenger' | 'webchat';

export interface Product {
  id: string;
  title: string;
  sku: string;
  price: number;
  cost: number | null; // null explicitly indicates unconfigured COGS
  inventory: number;
  status: 'active' | 'draft' | 'archived';
  category: string;
  collection: string;
  variants: string[];
  description: string;
  seoTitle?: string;
  image: string;
  url: string;
  unitsSold30d: number;
  revenue30d: number;
}

export interface Order {
  id: string;
  orderNumber: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  country: string;
  items: { sku: string; title: string; qty: number; unitPrice: number }[];
  subtotal: number;
  shippingCost: number;
  paymentFee: number;
  refundAmount: number;
  total: number;
  fulfillmentStatus: 'fulfilled' | 'in_transit' | 'unfulfilled' | 'delayed' | 'cancelled';
  financialStatus: 'paid' | 'refunded' | 'partially_refunded' | 'pending';
  trackingCode?: string;
  refundRequested?: boolean;
  cancellationRequested?: boolean;
  createdAt: string;
  channel: 'online_store' | 'ai_chat' | 'whatsapp' | 'instagram';
}

export interface Customer {
  id: string;
  name: string;
  email: string;
  phone: string;
  country: string;
  segment: 'VIP' | 'Returning' | 'New' | 'At Risk';
  ordersCount: number;
  lifetimeValue: number;
  lastOrderAt: string;
  marketingConsent: boolean;
  whatsappOptIn: boolean;
  preferredLanguage: LanguageCode;
  notes: string;
}

export interface DiscountCode {
  id: string;
  code: string;
  type: 'percentage' | 'fixed_amount' | 'free_shipping';
  value: number;
  minOrderUsd: number;
  usageCount: number;
  usageLimit: number;
  revenueGenerated: number;
  expiresAt: string;
  active: boolean;
}

export interface InboxMessage {
  id: string;
  sender: 'customer' | 'ai' | 'agent';
  text: string;
  timestamp: string;
  aiProvider?: string;
}

export interface Conversation {
  id: string;
  customerId: string;
  customerName: string;
  customerEmail: string;
  channel: ChannelType;
  language: LanguageCode;
  status: 'open' | 'human_takeover' | 'resolved';
  priority: 'low' | 'medium' | 'high' | 'urgent';
  sentiment: 'positive' | 'neutral' | 'negative' | 'urgent';
  assignedTo: string;
  unreadCount: number;
  summary: string;
  intent: string;
  orderNumber?: string;
  orderVerified: boolean;
  convertedSaleUsd: number;
  lastCustomerMessageAt: string; // ISO timestamp for 24h WhatsApp window check
  messages: InboxMessage[];
}

export interface AdVariation {
  variantLabel: string;
  hook: string;
  headline: string;
  caption: string;
  cta: string;
  visualDirection: string;
}

export interface AdCampaign {
  id: string;
  name: string;
  productId: string;
  productTitle: string;
  productImage: string;
  platform: 'meta' | 'instagram' | 'snapchat' | 'multi';
  campaignType: string;
  objective: string;
  country: string;
  audience: string;
  ageRange: string;
  language: string;
  creativeStyle: string;
  aiProvider: AIProviderId;
  status: CampaignStatus;
  maxBudgetUsd: number;
  spentUsd: number;
  durationDays: number;
  scheduledDate?: string;
  approvedBy?: string;
  approvedAt?: string;
  headline: string;
  caption: string;
  cta: string;
  reelsScript: string[];
  facebookAdCopy: string;
  snapchatAdCopy: string;
  retargetingAngle: string;
  variations: AdVariation[];
  impressions: number;
  clicks: number;
  conversions: number;
  attributedRevenue: number;
  createdAt: string;
}

export interface WorkflowNode {
  id: string;
  type: 'trigger' | 'condition' | 'delay' | 'ai_action' | 'channel' | 'approval';
  label: string;
  configSummary: string;
}

export interface AutomationWorkflow {
  id: string;
  templateKey: string;
  name: string;
  description: string;
  trigger: string;
  channel: 'whatsapp' | 'email' | 'instagram' | 'messenger' | 'webchat';
  enabled: boolean;
  requireHumanApproval: boolean;
  respectConsent: boolean;
  whatsappTemplateApproved: boolean;
  runs30d: number;
  conversions30d: number;
  nodes: WorkflowNode[];
}

export interface TeamMember {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status: 'active' | 'invited' | 'suspended';
  lastActive: string;
}

export interface PlanConfig {
  id: 'starter' | 'professional' | 'business';
  name: string;
  audience: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  trialDays: number;
  aiMonthlyCredits: number;
  maxStores: number;
  enabled: boolean;
  features: string[];
}

export interface AuditEntry {
  id: string;
  timestamp: string;
  actor: string;
  role: UserRole;
  action: string;
  target: string;
  details: string;
}

export interface WorkspaceConfig {
  id: string;
  businessName: string;
  storeDomain: string;
  isDemoData: boolean;
  planTier: 'starter' | 'professional' | 'business';
  subscriptionStatus: 'trialing' | 'active' | 'past_due' | 'canceled' | 'suspended';
  trialEndsAt: string;
  aiProvider: AIProviderId;
  aiMode: AIAgentMode;
  aiMonthlyLimit: number;
  aiMonthlyUsed: number;
  shippingPolicy: string;
  returnPolicy: string;
  brandVoice: string;
  widgetColor: string;
  widgetGreeting: string;
  whatsappNumber: string;
}

export interface IntegrationDescriptorClient {
  id: string;
  name: string;
  category: 'commerce' | 'messaging' | 'advertising' | 'analytics' | 'ai' | 'payments' | 'fulfillment';
  status: 'connected' | 'not_configured' | 'ready' | 'error';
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

export interface TenantOverview {
  id: string;
  businessName: string;
  ownerEmail: string;
  storeDomain: string;
  planTier: 'starter' | 'professional' | 'business';
  status: 'trialing' | 'active' | 'canceled' | 'suspended';
  mrrUsd: number;
  aiCreditsUsed: number;
  aiCostUsd: number;
  connectedIntegrations: number;
}
