import type { AIProviderId } from './saas';

export type JobPlatformId =
  | 'linkedin'
  | 'indeed'
  | 'bayt'
  | 'gulftalent'
  | 'company_career_site';

export type CareerApplicationStatus =
  | 'discovered'
  | 'shortlisted'
  | 'pending_approval'
  | 'ready_for_official_portal'
  | 'submitted'
  | 'interview'
  | 'rejected'
  | 'offer';

export type CompatibilityTier =
  | 'Strong compatibility'
  | 'Good compatibility'
  | 'Further qualification review required';

export interface CareerProfile {
  userId: string;
  fullName: string;
  email: string;
  phone: string;
  currentTitle: string;
  yearsExperience: number;
  preferredLocations: string[];
  targetRoles: string[];
  expectedSalaryMinUsd: number;
  expectedSalaryMaxUsd: number;
  skills: string[];
  certifications: string[];
  languages: string[];
  baseCvText: string;
  preferredAiProvider: AIProviderId;
  encryptionEnabled: boolean;
  updatedAt: string;
}

export interface CareerJobVacancy {
  id: string;
  title: string;
  company: string;
  location: string;
  platform: JobPlatformId;
  platformLabel: string;
  officialApplyUrl: string;
  autoSubmitSupported: boolean;
  salaryRangeUsd: string;
  employmentType: 'Full-time' | 'Contract' | 'Hybrid';
  postedAt: string;
  compatibilityScore: number;
  compatibilityLabel: CompatibilityTier;
  requiredSkills: string[];
  preferredQualifications: string[];
  description: string;
  matchedSkills: string[];
  missingQualifications: string[];
  isDemoListing: boolean;
}

export interface CustomizedCvArtifact {
  jobId: string;
  atsScore: number;
  headline: string;
  tailoredSummary: string;
  highlightedExperience: string[];
  matchedKeywords: string[];
  missingQualificationsNotice: string[];
  optimizedCvText: string;
  truthfulnessVerified: boolean;
  providerUsed: string;
  modelUsed: string;
  generatedAt: string;
}

export interface CoverLetterArtifact {
  jobId: string;
  subjectLine: string;
  body: string;
  providerUsed: string;
  modelUsed: string;
  generatedAt: string;
}

export interface InterviewPrepPack {
  jobId: string;
  jobTitle: string;
  company: string;
  technicalQuestions: {
    question: string;
    focusArea: string;
    suggestedApproach: string;
  }[];
  hrQuestions: {
    question: string;
    focusArea: string;
    suggestedApproach: string;
  }[];
  keyMetricsToHighlight: string[];
  providerUsed: string;
  modelUsed: string;
  generatedAt: string;
}

export interface CareerApplicationRecord {
  id: string;
  jobId: string;
  dedupeKey: string;
  jobTitle: string;
  company: string;
  location: string;
  platform: JobPlatformId;
  platformLabel: string;
  officialApplyUrl: string;
  autoSubmitSupported: boolean;
  compatibilityScore: number;
  compatibilityLabel: CompatibilityTier;
  status: CareerApplicationStatus;
  customizedCv: CustomizedCvArtifact | null;
  coverLetter: CoverLetterArtifact | null;
  interviewPrep: InterviewPrepPack | null;
  userApproved: boolean;
  approvedAt: string | null;
  approvedBy: string | null;
  submissionMethod: 'official_api' | 'prepared_portal_redirect' | 'pending';
  submissionNote: string;
  orchestratorRunId: string | null;
  orchestratorApprovalId: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface RecruiterEmailEvent {
  id: string;
  provider: 'gmail' | 'outlook';
  senderName: string;
  senderEmail: string;
  company: string;
  subject: string;
  snippet: string;
  receivedAt: string;
  classification: 'interview_invitation' | 'recruiter_reply' | 'application_update' | 'offer' | 'rejection';
  linkedApplicationId?: string;
  isDemoRecord: boolean;
}

export interface CareerEmailIntegration {
  provider: 'gmail' | 'outlook';
  displayName: string;
  status: 'connected' | 'not_configured';
  connectedEmail: string | null;
  oauthConfiguredOnServer: boolean;
  lastCheckedAt: string | null;
  scopes: string[];
  note: string;
}

export interface CareerAutopilotStep {
  stepNumber: number;
  key:
    | 'search_jobs'
    | 'analyze_descriptions'
    | 'match_cv'
    | 'customize_cv'
    | 'generate_cover_letter'
    | 'user_approval'
    | 'submit_application'
    | 'track_responses'
    | 'prepare_interview';
  label: string;
  status: 'completed' | 'awaiting_approval' | 'ready_for_portal' | 'pending' | 'blocked';
  detail: string;
  timestamp: string;
}

export interface CareerAutopilotRun {
  id: string;
  startedAt: string;
  finishedAt: string;
  orchestratorWorkflowId: string;
  orchestratorRunId: string | null;
  targetJobId: string;
  targetJobTitle: string;
  targetCompany: string;
  status: 'awaiting_approval' | 'ready_for_official_portal' | 'completed';
  steps: CareerAutopilotStep[];
}

export interface CareerSubscriptionPlan {
  id: 'career_starter' | 'career_pro' | 'career_executive';
  name: string;
  monthlyPriceUsd: number;
  annualPriceUsd: number;
  trialDays: number;
  monthlyApplicationsLimit: number;
  aiCreditsMonthly: number;
  features: string[];
  requiresShopify: false;
}

export interface CareerSubscriptionState {
  planId: 'career_starter' | 'career_pro' | 'career_executive';
  status: 'trialing' | 'active' | 'canceled';
  trialDaysRemaining: number;
  trialEndsAt: string;
  billingCycle: 'monthly' | 'annual';
  requiresShopifyOrBusinessAccount: false;
  cancelAnytime: true;
}

export interface CareerSecurityStatus {
  encryptionAlgorithm: 'AES-256-GCM';
  cvEncryptedAtRest: boolean;
  emailTokensEncryptedAtRest: boolean;
  strictOwnerAccessControl: boolean;
  duplicateSubmissionGuardActive: boolean;
  noQualificationFabricationPolicy: boolean;
  officialApiOrRedirectOnly: boolean;
  lastSecurityAuditAt: string;
}

export interface CareerWorkspaceState {
  workspaceId: string;
  profile: CareerProfile;
  jobs: CareerJobVacancy[];
  applications: CareerApplicationRecord[];
  recruiterEmails: RecruiterEmailEvent[];
  emailIntegrations: CareerEmailIntegration[];
  autopilotEnabled: boolean;
  autopilotRuns: CareerAutopilotRun[];
  subscription: CareerSubscriptionState;
  security: CareerSecurityStatus;
  dailyAutomationSchedules: {
    id: string;
    name: string;
    cadence: string;
    enabled: boolean;
    orchestratorWorkflowId: string;
    lastRunAt: string | null;
  }[];
  auditLog: {
    id: string;
    timestamp: string;
    actor: string;
    action: string;
    target: string;
    detail: string;
  }[];
}
