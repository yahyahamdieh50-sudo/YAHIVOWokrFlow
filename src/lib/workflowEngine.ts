import type { CampaignStatus, UserRole } from '../types/saas';

const ALLOWED_CAMPAIGN_TRANSITIONS: Record<CampaignStatus, CampaignStatus[]> = {
  draft: ['ai_generated', 'preview', 'human_review', 'rejected'],
  ai_generated: ['preview', 'human_review', 'draft', 'rejected'],
  preview: ['human_review', 'draft', 'rejected'],
  human_review: ['approved', 'rejected', 'draft'],
  approved: ['scheduled', 'paused', 'draft'],
  scheduled: ['live', 'paused'],
  live: ['paused'],
  paused: ['scheduled', 'live'],
  rejected: ['draft'],
};

export function canTransitionCampaign(params: {
  from: CampaignStatus;
  to: CampaignStatus;
  hasExplicitHumanApproval: boolean;
  hasConfiguredAdPlatform: boolean;
}): { allowed: boolean; reason?: string } {
  const allowedNext = ALLOWED_CAMPAIGN_TRANSITIONS[params.from] || [];
  if (!allowedNext.includes(params.to)) {
    return {
      allowed: false,
      reason: `Cannot move campaign directly from "${params.from}" to "${params.to}". Follow the human review workflow.`,
    };
  }
  if ((params.to === 'approved' || params.to === 'scheduled' || params.to === 'live') && !params.hasExplicitHumanApproval) {
    return {
      allowed: false,
      reason: 'Explicit human authorization is required before approving, scheduling, or spending ad budget.',
    };
  }
  if (params.to === 'live' && !params.hasConfiguredAdPlatform) {
    return {
      allowed: false,
      reason: 'External advertising API (Meta Ads Manager or Snapchat Marketing API) is not configured. Connect official credentials before publishing live.',
    };
  }
  return { allowed: true };
}

export type PermissionKey =
  | 'manage_billing'
  | 'manage_team'
  | 'manage_products'
  | 'approve_refunds'
  | 'approve_campaigns'
  | 'manage_automations'
  | 'reply_inbox'
  | 'view_analytics'
  | 'access_super_admin';

export const ROLE_PERMISSIONS: Record<UserRole, PermissionKey[]> = {
  super_admin: [
    'manage_billing',
    'manage_team',
    'manage_products',
    'approve_refunds',
    'approve_campaigns',
    'manage_automations',
    'reply_inbox',
    'view_analytics',
    'access_super_admin',
  ],
  business_owner: [
    'manage_billing',
    'manage_team',
    'manage_products',
    'approve_refunds',
    'approve_campaigns',
    'manage_automations',
    'reply_inbox',
    'view_analytics',
  ],
  store_manager: ['manage_products', 'approve_refunds', 'reply_inbox', 'view_analytics'],
  marketing_manager: ['approve_campaigns', 'manage_automations', 'view_analytics'],
  support_agent: ['reply_inbox'],
  read_only_analyst: ['view_analytics'],
};

export function hasPermission(role: UserRole, permission: PermissionKey): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function validateWhatsAppOutboundCompliance(params: {
  lastCustomerMessageIso: string;
  nowIso: string;
  customerOptedIn: boolean;
  isApprovedTemplate: boolean;
}): { allowed: boolean; mode: 'free_form_session' | 'approved_template' | 'blocked'; reason: string } {
  if (!params.customerOptedIn) {
    return {
      allowed: false,
      mode: 'blocked',
      reason: 'Customer has not opted in or has opted out of WhatsApp communications.',
    };
  }
  const lastMs = Date.parse(params.lastCustomerMessageIso);
  const nowMs = Date.parse(params.nowIso);
  const hoursElapsed = (nowMs - lastMs) / (1000 * 60 * 60);

  if (Number.isFinite(hoursElapsed) && hoursElapsed >= 0 && hoursElapsed <= 24) {
    return {
      allowed: true,
      mode: 'free_form_session',
      reason: 'Within the active 24-hour WhatsApp customer service window.',
    };
  }
  if (params.isApprovedTemplate) {
    return {
      allowed: true,
      mode: 'approved_template',
      reason: 'Outside 24-hour window; allowed via Meta-approved message template.',
    };
  }
  return {
    allowed: false,
    mode: 'blocked',
    reason: 'Outside the 24-hour WhatsApp messaging window. A Meta-approved template is required.',
  };
}
