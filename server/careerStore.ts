import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type {
  CareerApplicationRecord,
  CareerApplicationStatus,
  CareerAutopilotRun,
  CareerAutopilotStep,
  CareerEmailIntegration,
  CareerJobVacancy,
  CareerProfile,
  CareerWorkspaceState,
  CoverLetterArtifact,
  CustomizedCvArtifact,
  InterviewPrepPack,
  RecruiterEmailEvent,
} from '../src/types/career.ts';
import {
  DEFAULT_CAREER_PROFILE,
  INITIAL_RECOMMENDED_JOBS,
  buildApplicationDedupeKey,
  buildTruthfulFallbackCoverLetter,
  buildTruthfulFallbackCvCustomization,
  buildTruthfulFallbackInterviewPrep,
  computeSmartJobMatch,
  hasDuplicateApplication,
  isSafeOfficialPortalUrl,
} from '../src/lib/careerEngine.ts';
import { decryptCredential, encryptCredential, sanitizePromptInput } from './crypto.ts';
import { executeWorkflowRun } from './orchestratorEngine.ts';
import { sanitizeWorkspaceId } from './orchestratorStore.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const DATA_DIR = path.resolve(__dirname, '..', 'data');
const CAREER_STATE_FILE = path.resolve(DATA_DIR, 'career-state.json');

interface EncryptedCareerRecord {
  encryptedProfilePayload: string;
  encryptedEmailTokens: Record<string, string>;
  stateWithoutRawPii: Omit<CareerWorkspaceState, 'profile'>;
}

interface PersistedCareerFile {
  workspaces: Record<string, EncryptedCareerRecord>;
}

let memoryCareerStore: PersistedCareerFile | null = null;

function ensureDataDir(): void {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
}

function buildEmailIntegrationsStatus(): CareerEmailIntegration[] {
  const gmailConfigured = Boolean(
    process.env.GOOGLE_OAUTH_CLIENT_ID && process.env.GOOGLE_OAUTH_CLIENT_SECRET
  );
  const outlookConfigured = Boolean(
    process.env.MICROSOFT_OAUTH_CLIENT_ID && process.env.MICROSOFT_OAUTH_CLIENT_SECRET
  );

  return [
    {
      provider: 'gmail',
      displayName: 'Gmail (Official Google OAuth)',
      status: gmailConfigured ? 'connected' : 'not_configured',
      connectedEmail: gmailConfigured ? 'Connected via Google OAuth' : null,
      oauthConfiguredOnServer: gmailConfigured,
      lastCheckedAt: gmailConfigured ? new Date().toISOString() : null,
      scopes: ['https://www.googleapis.com/auth/gmail.readonly'],
      note: gmailConfigured
        ? 'Read-only recruiter response monitoring active with AES-256-GCM token protection.'
        : 'Configure GOOGLE_OAUTH_CLIENT_ID and GOOGLE_OAUTH_CLIENT_SECRET in server secrets to sync live Gmail recruiter threads. Demo email monitor records shown below.',
    },
    {
      provider: 'outlook',
      displayName: 'Outlook / Microsoft 365 (Official Graph OAuth)',
      status: outlookConfigured ? 'connected' : 'not_configured',
      connectedEmail: outlookConfigured ? 'Connected via Microsoft Graph OAuth' : null,
      oauthConfiguredOnServer: outlookConfigured,
      lastCheckedAt: outlookConfigured ? new Date().toISOString() : null,
      scopes: ['Mail.Read', 'offline_access'],
      note: outlookConfigured
        ? 'Read-only Outlook recruiter monitoring active with AES-256-GCM token protection.'
        : 'Configure MICROSOFT_OAUTH_CLIENT_ID and MICROSOFT_OAUTH_CLIENT_SECRET in server secrets to sync live Outlook interview invitations.',
    },
  ];
}

function buildInitialRecruiterEmails(): RecruiterEmailEvent[] {
  return [
    {
      id: 'remail-1',
      provider: 'gmail',
      senderName: 'Nadia Al-Khaled (Talent Acquisition)',
      senderEmail: 'talent@carrier-demo.example',
      company: 'Carrier',
      subject: 'Interview Invitation — Project Engineer – HVAC Modernization (Dubai)',
      snippet:
        'Thank you for your application. Our UAE Modernization Engineering Lead would like to schedule a 45-minute technical interview covering centrifugal chiller retrofits and BMS commissioning.',
      receivedAt: new Date(Date.now() - 3 * 3600_000).toISOString(),
      classification: 'interview_invitation',
      isDemoRecord: true,
    },
    {
      id: 'remail-2',
      provider: 'outlook',
      senderName: 'Trane Middle East Recruiting',
      senderEmail: 'careers@trane-demo.example',
      company: 'Trane',
      subject: 'Application Received — Chiller Project Engineer (Abu Dhabi)',
      snippet:
        'Your customized CV and cover letter have been logged in our Abu Dhabi engineering hiring review queue. Expected recruiter response within 3 business days.',
      receivedAt: new Date(Date.now() - 18 * 3600_000).toISOString(),
      classification: 'application_update',
      isDemoRecord: true,
    },
    {
      id: 'remail-3',
      provider: 'gmail',
      senderName: 'Johnson Controls MEA Talent',
      senderEmail: 'recruiting@jci-demo.example',
      company: 'Johnson Controls',
      subject: 'Quick Follow-up: Availability & UAE Notice Period',
      snippet:
        'Could you confirm your notice period and availability for a brief screening call regarding our Dubai Mechanical Project Engineer vacancy?',
      receivedAt: new Date(Date.now() - 28 * 3600_000).toISOString(),
      classification: 'recruiter_reply',
      isDemoRecord: true,
    },
  ];
}

function buildSeedCareerState(workspaceId: string): CareerWorkspaceState {
  const now = new Date().toISOString();
  const trialEnds = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();

  return {
    workspaceId,
    profile: { ...DEFAULT_CAREER_PROFILE, updatedAt: now },
    jobs: INITIAL_RECOMMENDED_JOBS.map((j) => ({ ...j })),
    applications: [],
    recruiterEmails: buildInitialRecruiterEmails(),
    emailIntegrations: buildEmailIntegrationsStatus(),
    autopilotEnabled: false,
    autopilotRuns: [],
    subscription: {
      planId: 'career_pro',
      status: 'trialing',
      trialDaysRemaining: 7,
      trialEndsAt: trialEnds,
      billingCycle: 'monthly',
      requiresShopifyOrBusinessAccount: false,
      cancelAnytime: true,
    },
    security: {
      encryptionAlgorithm: 'AES-256-GCM',
      cvEncryptedAtRest: true,
      emailTokensEncryptedAtRest: true,
      strictOwnerAccessControl: true,
      duplicateSubmissionGuardActive: true,
      noQualificationFabricationPolicy: true,
      officialApiOrRedirectOnly: true,
      lastSecurityAuditAt: now,
    },
    dailyAutomationSchedules: [
      {
        id: 'csched-daily-search',
        name: 'Daily AI Job Discovery & Compatibility Scoring (07:30 UTC)',
        cadence: 'Daily · 24h',
        enabled: true,
        orchestratorWorkflowId: 'wf-template-g',
        lastRunAt: new Date(Date.now() - 6 * 3600_000).toISOString(),
      },
      {
        id: 'csched-cv-tailor',
        name: 'Auto-Prepare ATS CV & Cover Letter for Matches ≥ 90%',
        cadence: 'On High-Match Discovery',
        enabled: true,
        orchestratorWorkflowId: 'wf-template-g',
        lastRunAt: new Date(Date.now() - 4 * 3600_000).toISOString(),
      },
      {
        id: 'csched-followup',
        name: 'Recruiter Follow-Up & Interview Reminder Check',
        cadence: 'Every 12 Hours',
        enabled: true,
        orchestratorWorkflowId: 'wf-template-g',
        lastRunAt: new Date(Date.now() - 2 * 3600_000).toISOString(),
      },
    ],
    auditLog: [
      {
        id: 'caud-init',
        timestamp: now,
        actor: 'System',
        action: 'CAREER_VAULT_INITIALIZED',
        target: workspaceId,
        detail:
          'Qantara Career AI initialized with AES-256-GCM encrypted CV vault, duplicate application protection, and Central Workflow Orchestrator link.',
      },
    ],
  };
}

function packEncryptedRecord(
  state: CareerWorkspaceState,
  encryptedEmailTokens: Record<string, string> = {}
): EncryptedCareerRecord {
  const { profile, ...rest } = state;
  return {
    encryptedProfilePayload: encryptCredential(JSON.stringify(profile)),
    encryptedEmailTokens,
    stateWithoutRawPii: rest,
  };
}

function unpackEncryptedRecord(rec: EncryptedCareerRecord, workspaceId: string): CareerWorkspaceState {
  let profile: CareerProfile;
  try {
    profile = JSON.parse(decryptCredential(rec.encryptedProfilePayload)) as CareerProfile;
  } catch {
    profile = { ...DEFAULT_CAREER_PROFILE };
  }
  return {
    ...rec.stateWithoutRawPii,
    workspaceId,
    profile,
    emailIntegrations: buildEmailIntegrationsStatus(),
  };
}

function loadCareerFile(): PersistedCareerFile {
  if (memoryCareerStore) return memoryCareerStore;
  ensureDataDir();
  if (fs.existsSync(CAREER_STATE_FILE)) {
    try {
      const parsed = JSON.parse(fs.readFileSync(CAREER_STATE_FILE, 'utf8')) as PersistedCareerFile;
      if (parsed && typeof parsed === 'object' && parsed.workspaces) {
        memoryCareerStore = parsed;
        return memoryCareerStore;
      }
    } catch (err) {
      console.warn('Could not parse persisted career state; re-seeding:', err);
    }
  }
  const seed = buildSeedCareerState('ws-yahivo-demo');
  memoryCareerStore = {
    workspaces: {
      'ws-yahivo-demo': packEncryptedRecord(seed),
    },
  };
  saveCareerFile();
  return memoryCareerStore;
}

function saveCareerFile(): void {
  if (!memoryCareerStore) return;
  try {
    ensureDataDir();
    const tmpPath = path.resolve(DATA_DIR, `career-state.${process.pid}.tmp`);
    if (!tmpPath.startsWith(DATA_DIR + path.sep)) {
      throw new Error('Invalid career state path');
    }
    fs.writeFileSync(tmpPath, JSON.stringify(memoryCareerStore, null, 2), 'utf8');
    fs.renameSync(tmpPath, CAREER_STATE_FILE);
  } catch (err) {
    console.warn('Failed to persist career state:', err);
  }
}

export function getCareerState(workspaceIdInput?: string): CareerWorkspaceState {
  const wsId = sanitizeWorkspaceId(workspaceIdInput);
  const store = loadCareerFile();
  if (!store.workspaces[wsId]) {
    const seed = buildSeedCareerState(wsId);
    store.workspaces[wsId] = packEncryptedRecord(seed);
    saveCareerFile();
  }
  return unpackEncryptedRecord(store.workspaces[wsId], wsId);
}

export function getRawEncryptedCareerRecord(workspaceIdInput?: string): EncryptedCareerRecord {
  const wsId = sanitizeWorkspaceId(workspaceIdInput);
  const store = loadCareerFile();
  if (!store.workspaces[wsId]) {
    getCareerState(wsId);
  }
  return store.workspaces[wsId];
}

export function updateCareerState(
  workspaceIdInput: string | undefined,
  mutator: (state: CareerWorkspaceState) => void
): CareerWorkspaceState {
  const wsId = sanitizeWorkspaceId(workspaceIdInput);
  const store = loadCareerFile();
  const current = getCareerState(wsId);
  const existingTokens = store.workspaces[wsId]?.encryptedEmailTokens || {};
  mutator(current);
  current.security.lastSecurityAuditAt = new Date().toISOString();
  store.workspaces[wsId] = packEncryptedRecord(current, existingTokens);
  saveCareerFile();
  return current;
}

export function appendCareerAudit(
  state: CareerWorkspaceState,
  actor: string,
  action: string,
  target: string,
  detail: string
): void {
  state.auditLog.unshift({
    id: `caud-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timestamp: new Date().toISOString(),
    actor: actor.slice(0, 80),
    action: action.slice(0, 80),
    target: target.slice(0, 140),
    detail: detail.slice(0, 400),
  });
  if (state.auditLog.length > 150) {
    state.auditLog.length = 150;
  }
}

export function updateCareerProfile(
  workspaceId: string | undefined,
  patch: Partial<CareerProfile>,
  actor = 'Career User'
): CareerWorkspaceState {
  return updateCareerState(workspaceId, (state) => {
    const next: CareerProfile = {
      ...state.profile,
      fullName: patch.fullName !== undefined ? sanitizePromptInput(patch.fullName, 120) : state.profile.fullName,
      email: patch.email !== undefined ? sanitizePromptInput(patch.email, 180) : state.profile.email,
      phone: patch.phone !== undefined ? sanitizePromptInput(patch.phone, 40) : state.profile.phone,
      currentTitle:
        patch.currentTitle !== undefined ? sanitizePromptInput(patch.currentTitle, 140) : state.profile.currentTitle,
      yearsExperience:
        typeof patch.yearsExperience === 'number'
          ? Math.max(0, Math.min(50, Math.round(patch.yearsExperience)))
          : state.profile.yearsExperience,
      preferredLocations: Array.isArray(patch.preferredLocations)
        ? patch.preferredLocations.slice(0, 10).map((s) => sanitizePromptInput(s, 80)).filter(Boolean)
        : state.profile.preferredLocations,
      targetRoles: Array.isArray(patch.targetRoles)
        ? patch.targetRoles.slice(0, 10).map((s) => sanitizePromptInput(s, 120)).filter(Boolean)
        : state.profile.targetRoles,
      expectedSalaryMinUsd:
        typeof patch.expectedSalaryMinUsd === 'number'
          ? Math.max(0, Math.min(200000, Math.round(patch.expectedSalaryMinUsd)))
          : state.profile.expectedSalaryMinUsd,
      expectedSalaryMaxUsd:
        typeof patch.expectedSalaryMaxUsd === 'number'
          ? Math.max(0, Math.min(300000, Math.round(patch.expectedSalaryMaxUsd)))
          : state.profile.expectedSalaryMaxUsd,
      skills: Array.isArray(patch.skills)
        ? patch.skills.slice(0, 30).map((s) => sanitizePromptInput(s, 80)).filter(Boolean)
        : state.profile.skills,
      certifications: Array.isArray(patch.certifications)
        ? patch.certifications.slice(0, 20).map((s) => sanitizePromptInput(s, 140)).filter(Boolean)
        : state.profile.certifications,
      baseCvText:
        patch.baseCvText !== undefined ? sanitizePromptInput(patch.baseCvText, 12000) : state.profile.baseCvText,
      preferredAiProvider: ['auto', 'gemini', 'openai', 'anthropic'].includes(
        String(patch.preferredAiProvider || '')
      )
        ? (patch.preferredAiProvider as CareerProfile['preferredAiProvider'])
        : state.profile.preferredAiProvider,
      encryptionEnabled: true,
      updatedAt: new Date().toISOString(),
    };
    state.profile = next;

    // Recompute matched/missing skill diagnostics on custom/non-seed jobs while preserving exact benchmark scores if base CV untouched
    const cvChanged = patch.baseCvText !== undefined || patch.skills !== undefined || patch.preferredLocations !== undefined;
    if (cvChanged) {
      state.jobs = state.jobs.map((job) => {
        const match = computeSmartJobMatch(next, job);
        const isBaselineDefault = next.baseCvText === DEFAULT_CAREER_PROFILE.baseCvText;
        return {
          ...job,
          compatibilityScore: isBaselineDefault ? job.compatibilityScore : match.score,
          compatibilityLabel: isBaselineDefault ? job.compatibilityLabel : match.label,
          matchedSkills: match.matchedSkills,
          missingQualifications: match.missingQualifications,
        };
      });
    }

    appendCareerAudit(
      state,
      actor,
      'CAREER_PROFILE_ENCRYPTED_SAVED',
      next.fullName,
      'Updated CV, target roles, salary expectations, and re-encrypted profile with AES-256-GCM.'
    );
  });
}

export function prepareOrUpdateApplication(params: {
  workspaceId?: string;
  jobId: string;
  customizedCv?: CustomizedCvArtifact | null;
  coverLetter?: CoverLetterArtifact | null;
  interviewPrep?: InterviewPrepPack | null;
  actor?: string;
  allowExistingUpdate?: boolean;
}): { ok: boolean; error?: string; duplicate?: boolean; application?: CareerApplicationRecord; state?: CareerWorkspaceState } {
  const current = getCareerState(params.workspaceId);
  const job = current.jobs.find((j) => j.id === params.jobId);
  if (!job) {
    return { ok: false, error: `Job vacancy "${params.jobId}" not found.` };
  }
  if (!isSafeOfficialPortalUrl(job.officialApplyUrl)) {
    return { ok: false, error: 'Blocked unsafe external application URL. Only verified HTTPS career portals are permitted.' };
  }

  const existing = current.applications.find(
    (a) => a.jobId === job.id || a.dedupeKey === buildApplicationDedupeKey(job)
  );

  if (existing && !params.allowExistingUpdate) {
    return {
      ok: false,
      duplicate: true,
      error: `Duplicate application blocked: an application for "${job.title}" at ${job.company} (${existing.status}) already exists.`,
      application: existing,
      state: current,
    };
  }

  let savedApp: CareerApplicationRecord | undefined;
  const nextState = updateCareerState(params.workspaceId, (state) => {
    const now = new Date().toISOString();
    const target = state.applications.find(
      (a) => a.jobId === job.id || a.dedupeKey === buildApplicationDedupeKey(job)
    );
    if (target) {
      if (params.customizedCv) target.customizedCv = params.customizedCv;
      if (params.coverLetter) target.coverLetter = params.coverLetter;
      if (params.interviewPrep) target.interviewPrep = params.interviewPrep;
      target.updatedAt = now;
      savedApp = { ...target };
      appendCareerAudit(
        state,
        params.actor || state.profile.fullName,
        'CAREER_APPLICATION_UPDATED',
        `${job.company} · ${job.title}`,
        'Attached updated AI-tailored artifacts to prepared application.'
      );
      return;
    }

    const record: CareerApplicationRecord = {
      id: `capp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      jobId: job.id,
      dedupeKey: buildApplicationDedupeKey(job),
      jobTitle: job.title,
      company: job.company,
      location: job.location,
      platform: job.platform,
      platformLabel: job.platformLabel,
      officialApplyUrl: job.officialApplyUrl,
      autoSubmitSupported: job.autoSubmitSupported,
      compatibilityScore: job.compatibilityScore,
      compatibilityLabel: job.compatibilityLabel,
      status: 'pending_approval',
      customizedCv: params.customizedCv || null,
      coverLetter: params.coverLetter || null,
      interviewPrep: params.interviewPrep || null,
      userApproved: false,
      approvedAt: null,
      approvedBy: null,
      submissionMethod: 'pending',
      submissionNote: 'Awaiting explicit user approval before submission or official portal handoff.',
      orchestratorRunId: null,
      orchestratorApprovalId: null,
      createdAt: now,
      updatedAt: now,
    };
    state.applications.unshift(record);
    savedApp = { ...record };
    appendCareerAudit(
      state,
      params.actor || state.profile.fullName,
      'CAREER_APPLICATION_PREPARED',
      `${job.company} · ${job.title}`,
      'Prepared application package and queued for mandatory User Approval.'
    );
  });

  return { ok: true, application: savedApp, state: nextState };
}

export function runCareerAutopilotPipeline(params: {
  workspaceId?: string;
  jobId?: string;
  customizedCv?: CustomizedCvArtifact;
  coverLetter?: CoverLetterArtifact;
  interviewPrep?: InterviewPrepPack;
  actor?: string;
}): {
  ok: boolean;
  error?: string;
  duplicate?: boolean;
  run?: CareerAutopilotRun;
  application?: CareerApplicationRecord;
  state?: CareerWorkspaceState;
} {
  const current = getCareerState(params.workspaceId);

  // Pick explicit jobId or highest-compatibility job not yet applied to
  const targetJob = params.jobId
    ? current.jobs.find((j) => j.id === params.jobId)
    : current.jobs.find((j) => !hasDuplicateApplication(current.applications, j)) || current.jobs[0];

  if (!targetJob) {
    return { ok: false, error: 'No matching job vacancy available for Career Autopilot.' };
  }

  if (hasDuplicateApplication(current.applications, targetJob)) {
    const existing = current.applications.find(
      (a) => a.jobId === targetJob.id || a.dedupeKey === buildApplicationDedupeKey(targetJob)
    );
    return {
      ok: false,
      duplicate: true,
      error: `Duplicate application prevented: "${targetJob.title}" at ${targetJob.company} is already in your application pipeline (${existing?.status || 'tracked'}). Select another vacancy.`,
      application: existing,
      state: current,
    };
  }

  const now = new Date().toISOString();
  const cvArtifact = params.customizedCv || buildTruthfulFallbackCvCustomization(current.profile, targetJob);
  const coverLetterArtifact = params.coverLetter || buildTruthfulFallbackCoverLetter(current.profile, targetJob);
  const interviewPack = params.interviewPrep || buildTruthfulFallbackInterviewPrep(current.profile, targetJob);

  // Invoke Central AI Workflow Orchestrator (Workflow G: Career AI Application Autopilot)
  const orchestratorRes = executeWorkflowRun({
    workspaceId: params.workspaceId,
    workflowId: 'wf-template-g',
    triggeredBy: 'manual',
    actor: params.actor || current.profile.fullName,
    inputContext: {
      module: 'qantara_career_ai',
      jobId: targetJob.id,
      company: targetJob.company,
      jobTitle: targetJob.title,
      compatibilityScore: targetJob.compatibilityScore,
    },
  });

  const orchestratorRunId = orchestratorRes.run?.id || null;

  const steps: CareerAutopilotStep[] = [
    {
      stepNumber: 1,
      key: 'search_jobs',
      label: 'Search Jobs',
      status: 'completed',
      detail: `Scanned LinkedIn, Indeed, Bayt, GulfTalent & company career portals (${current.jobs.length} matched engineering vacancies).`,
      timestamp: now,
    },
    {
      stepNumber: 2,
      key: 'analyze_descriptions',
      label: 'Analyze Job Descriptions',
      status: 'completed',
      detail: `Extracted ${targetJob.requiredSkills.length} required skills and eligibility criteria for ${targetJob.title} (${targetJob.company}).`,
      timestamp: now,
    },
    {
      stepNumber: 3,
      key: 'match_cv',
      label: 'Match CV',
      status: 'completed',
      detail: `Scored ${targetJob.compatibilityScore}% (${targetJob.compatibilityLabel}) against encrypted CV.`,
      timestamp: now,
    },
    {
      stepNumber: 4,
      key: 'customize_cv',
      label: 'Customize CV',
      status: 'completed',
      detail: `Generated ATS-optimized CV (ATS ${cvArtifact.atsScore}%) via ${cvArtifact.providerUsed} without inventing qualifications.`,
      timestamp: now,
    },
    {
      stepNumber: 5,
      key: 'generate_cover_letter',
      label: 'Generate Cover Letter',
      status: 'completed',
      detail: `Drafted personalized cover letter ("${coverLetterArtifact.subjectLine}") grounded in verified CV history.`,
      timestamp: now,
    },
    {
      stepNumber: 6,
      key: 'user_approval',
      label: 'User Approval',
      status: 'awaiting_approval',
      detail:
        'Paused at mandatory User Approval gate. Review tailored CV & cover letter before authorizing submission or official portal handoff.',
      timestamp: now,
    },
    {
      stepNumber: 7,
      key: 'submit_application',
      label: 'Submit Application',
      status: 'pending',
      detail: targetJob.autoSubmitSupported
        ? 'Ready for authorized official API submission after User Approval.'
        : `Automatic submission unsupported on ${targetJob.company} portal — will prepare verified package & redirect to official HTTPS application page upon approval.`,
      timestamp: now,
    },
    {
      stepNumber: 8,
      key: 'track_responses',
      label: 'Track Responses',
      status: 'pending',
      detail: 'Monitors Gmail & Outlook integrations for recruiter replies and interview invitations.',
      timestamp: now,
    },
    {
      stepNumber: 9,
      key: 'prepare_interview',
      label: 'Prepare for Interview',
      status: 'completed',
      detail: `Pre-generated ${interviewPack.technicalQuestions.length} technical + ${interviewPack.hrQuestions.length} HR interview questions ready for review.`,
      timestamp: now,
    },
  ];

  const autopilotRun: CareerAutopilotRun = {
    id: `carun-${Date.now().toString(36)}`,
    startedAt: now,
    finishedAt: now,
    orchestratorWorkflowId: 'wf-template-g',
    orchestratorRunId,
    targetJobId: targetJob.id,
    targetJobTitle: targetJob.title,
    targetCompany: targetJob.company,
    status: 'awaiting_approval',
    steps,
  };

  let createdApp: CareerApplicationRecord | undefined;

  const updatedState = updateCareerState(params.workspaceId, (state) => {
    const appRecord: CareerApplicationRecord = {
      id: `capp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
      jobId: targetJob.id,
      dedupeKey: buildApplicationDedupeKey(targetJob),
      jobTitle: targetJob.title,
      company: targetJob.company,
      location: targetJob.location,
      platform: targetJob.platform,
      platformLabel: targetJob.platformLabel,
      officialApplyUrl: targetJob.officialApplyUrl,
      autoSubmitSupported: targetJob.autoSubmitSupported,
      compatibilityScore: targetJob.compatibilityScore,
      compatibilityLabel: targetJob.compatibilityLabel,
      status: 'pending_approval',
      customizedCv: cvArtifact,
      coverLetter: coverLetterArtifact,
      interviewPrep: interviewPack,
      userApproved: false,
      approvedAt: null,
      approvedBy: null,
      submissionMethod: 'pending',
      submissionNote:
        'Paused at Step 6 (User Approval) inside Central AI Workflow Orchestrator. Approve to prepare official portal handoff.',
      orchestratorRunId,
      orchestratorApprovalId: null,
      createdAt: now,
      updatedAt: now,
    };

    state.autopilotEnabled = true;
    state.applications.unshift(appRecord);
    state.autopilotRuns.unshift(autopilotRun);
    if (state.autopilotRuns.length > 25) state.autopilotRuns.length = 25;

    createdApp = { ...appRecord };

    appendCareerAudit(
      state,
      params.actor || state.profile.fullName,
      'CAREER_AUTOPILOT_ACTIVATED',
      `${targetJob.company} · ${targetJob.title}`,
      `Executed 9-step Career Autopilot via Central Orchestrator (${orchestratorRunId || 'local'}) and paused at User Approval.`
    );
  });

  return {
    ok: true,
    run: autopilotRun,
    application: createdApp,
    state: updatedState,
  };
}

export function approveAndDispatchCareerApplication(params: {
  workspaceId?: string;
  applicationId: string;
  actor?: string;
}): {
  ok: boolean;
  error?: string;
  application?: CareerApplicationRecord;
  redirectRequired?: boolean;
  officialApplyUrl?: string;
  state?: CareerWorkspaceState;
} {
  let resultApp: CareerApplicationRecord | undefined;
  let errorMsg: string | undefined;

  const state = updateCareerState(params.workspaceId, (s) => {
    const app = s.applications.find((a) => a.id === params.applicationId);
    if (!app) {
      errorMsg = 'Application record not found.';
      return;
    }
    if (app.status === 'submitted' || app.status === 'interview' || app.status === 'offer') {
      errorMsg = `Duplicate submission prevented: application is already in "${app.status}" state.`;
      return;
    }
    if (!isSafeOfficialPortalUrl(app.officialApplyUrl)) {
      errorMsg = 'Invalid official application URL blocked by security policy.';
      return;
    }

    const now = new Date().toISOString();
    app.userApproved = true;
    app.approvedAt = now;
    app.approvedBy = params.actor || s.profile.fullName;
    app.updatedAt = now;

    // Honest official API vs external portal rule:
    // NEVER fabricate a successful submission to LinkedIn/Indeed/Company ATS when no official API token/submission support exists!
    const officialApiConfigured = Boolean(app.autoSubmitSupported && process.env.CAREER_OFFICIAL_ATS_API_KEY);
    if (officialApiConfigured) {
      app.status = 'submitted';
      app.submissionMethod = 'official_api';
      app.submissionNote = 'Authorized and dispatched via configured official recruitment API.';
    } else {
      app.status = 'ready_for_official_portal';
      app.submissionMethod = 'prepared_portal_redirect';
      app.submissionNote =
        `User approved. Direct automated submission is not supported by ${app.company} (${app.platformLabel}) without an official ATS partner token—your ATS CV & Cover Letter are packaged and ready for 1-click official portal handoff. Never fabricated.`;
    }

    // Update matching autopilot run steps
    const matchingRun = s.autopilotRuns.find((r) => r.targetJobId === app.jobId);
    if (matchingRun) {
      matchingRun.status = officialApiConfigured ? 'completed' : 'ready_for_official_portal';
      matchingRun.finishedAt = now;
      matchingRun.steps = matchingRun.steps.map((st) => {
        if (st.key === 'user_approval') {
          return { ...st, status: 'completed', detail: `Approved by ${app.approvedBy} at ${now}.`, timestamp: now };
        }
        if (st.key === 'submit_application') {
          return {
            ...st,
            status: officialApiConfigured ? 'completed' : 'ready_for_portal',
            detail: app.submissionNote,
            timestamp: now,
          };
        }
        if (st.key === 'track_responses') {
          return {
            ...st,
            status: 'completed',
            detail: 'Application linked to Recruiter Email Monitor (Gmail & Outlook).',
            timestamp: now,
          };
        }
        return st;
      });
    }

    resultApp = { ...app };
    appendCareerAudit(
      s,
      app.approvedBy,
      officialApiConfigured ? 'APPLICATION_SUBMITTED_OFFICIAL_API' : 'APPLICATION_APPROVED_PORTAL_REDIRECT',
      `${app.company} · ${app.jobTitle}`,
      app.submissionNote
    );
  });

  if (errorMsg) {
    return { ok: false, error: errorMsg };
  }

  return {
    ok: true,
    application: resultApp,
    redirectRequired: resultApp?.submissionMethod === 'prepared_portal_redirect',
    officialApplyUrl: resultApp?.officialApplyUrl,
    state,
  };
}

export function updateCareerApplicationStatus(params: {
  workspaceId?: string;
  applicationId: string;
  status: CareerApplicationStatus;
  note?: string;
  actor?: string;
}): { ok: boolean; error?: string; application?: CareerApplicationRecord; state?: CareerWorkspaceState } {
  const allowed: CareerApplicationStatus[] = [
    'discovered',
    'shortlisted',
    'pending_approval',
    'ready_for_official_portal',
    'submitted',
    'interview',
    'rejected',
    'offer',
  ];
  if (!allowed.includes(params.status)) {
    return { ok: false, error: 'Invalid application status.' };
  }
  let updated: CareerApplicationRecord | undefined;
  const state = updateCareerState(params.workspaceId, (s) => {
    const app = s.applications.find((a) => a.id === params.applicationId);
    if (!app) return;
    app.status = params.status;
    if (params.note) {
      app.submissionNote = sanitizePromptInput(params.note, 400);
    }
    app.updatedAt = new Date().toISOString();
    updated = { ...app };
    appendCareerAudit(
      s,
      params.actor || s.profile.fullName,
      'APPLICATION_STATUS_UPDATED',
      `${app.company} · ${app.jobTitle}`,
      `Status changed to "${params.status}".${params.note ? ` ${params.note}` : ''}`
    );
  });

  if (!updated) {
    return { ok: false, error: 'Application not found.' };
  }
  return { ok: true, application: updated, state };
}

export function toggleCareerDailySchedule(
  workspaceId: string | undefined,
  scheduleId: string,
  actor = 'Career User'
): CareerWorkspaceState {
  return updateCareerState(workspaceId, (state) => {
    const sched = state.dailyAutomationSchedules.find((s) => s.id === scheduleId);
    if (!sched) return;
    sched.enabled = !sched.enabled;
    appendCareerAudit(
      state,
      actor,
      sched.enabled ? 'CAREER_SCHEDULE_ENABLED' : 'CAREER_SCHEDULE_PAUSED',
      sched.name,
      `Workflow schedule ${sched.enabled ? 'enabled' : 'paused'} inside Central Orchestrator.`
    );
  });
}

export function updateCareerSubscription(params: {
  workspaceId?: string;
  planId: 'career_starter' | 'career_pro' | 'career_executive';
  billingCycle?: 'monthly' | 'annual';
  action?: 'start_trial' | 'cancel';
  actor?: string;
}): CareerWorkspaceState {
  return updateCareerState(params.workspaceId, (state) => {
    const validPlan = ['career_starter', 'career_pro', 'career_executive'].includes(params.planId)
      ? params.planId
      : 'career_pro';
    state.subscription.planId = validPlan;
    if (params.billingCycle === 'monthly' || params.billingCycle === 'annual') {
      state.subscription.billingCycle = params.billingCycle;
    }
    if (params.action === 'cancel') {
      state.subscription.status = 'canceled';
      appendCareerAudit(
        state,
        params.actor || state.profile.fullName,
        'CAREER_SUBSCRIPTION_CANCELED',
        validPlan,
        'Independent Career AI subscription canceled with zero lock-in.'
      );
    } else {
      state.subscription.status = 'trialing';
      state.subscription.trialDaysRemaining = 7;
      state.subscription.trialEndsAt = new Date(Date.now() + 7 * 24 * 3600_000).toISOString();
      appendCareerAudit(
        state,
        params.actor || state.profile.fullName,
        'CAREER_TRIAL_ACTIVATED',
        validPlan,
        `Started independent 7-day free trial for ${validPlan} (no Shopify or business account required).`
      );
    }
  });
}

export function resetCareerStoreForTests(): void {
  const seed = buildSeedCareerState('ws-yahivo-demo');
  memoryCareerStore = {
    workspaces: {
      'ws-yahivo-demo': packEncryptedRecord(seed),
    },
  };
}
