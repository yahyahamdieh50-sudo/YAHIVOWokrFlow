import React, { useEffect, useMemo, useRef, useState } from 'react';
import type { User } from 'firebase/auth';
import {
  AlertTriangle,
  ArrowUpRight,
  Briefcase,
  CalendarClock,
  CheckCircle2,
  ClipboardCheck,
  Copy,
  CreditCard,
  Download,
  ExternalLink,
  FileText,
  Filter,
  GitBranch,
  Lock,
  Mail,
  MessageSquare,
  Play,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Upload,
  UserCheck,
} from 'lucide-react';
import {
  CAREER_SUBSCRIPTION_PLANS,
  INITIAL_RECOMMENDED_JOBS,
  DEFAULT_CAREER_PROFILE,
  hasDuplicateApplication,
  isSafeOfficialPortalUrl,
} from '../lib/careerEngine';
import {
  persistCareerApplicationToFirestore,
  persistCareerProfileToFirestore,
} from '../lib/firebase';
import type {
  CareerApplicationRecord,
  CareerApplicationStatus,
  CareerJobVacancy,
  CareerWorkspaceState,
  CoverLetterArtifact,
  CustomizedCvArtifact,
  InterviewPrepPack,
  JobPlatformId,
} from '../types/career';
import type { AIProviderId } from '../types/saas';

type CareerSubTab =
  | 'jobs'
  | 'studio'
  | 'applications'
  | 'interview'
  | 'emails'
  | 'workflows'
  | 'subscription';

interface CareerAiViewProps {
  authUser: User | null;
  onNavigateTab: (tab: string) => void;
  onRecordAudit: (action: string, target: string, details: string) => void;
}

const DEFAULT_PIPELINE_STEPS = [
  { stepNumber: 1, key: 'search_jobs', label: 'Search Jobs' },
  { stepNumber: 2, key: 'analyze_descriptions', label: 'Analyze Job Descriptions' },
  { stepNumber: 3, key: 'match_cv', label: 'Match CV' },
  { stepNumber: 4, key: 'customize_cv', label: 'Customize CV' },
  { stepNumber: 5, key: 'generate_cover_letter', label: 'Generate Cover Letter' },
  { stepNumber: 6, key: 'user_approval', label: 'User Approval' },
  { stepNumber: 7, key: 'submit_application', label: 'Submit Application' },
  { stepNumber: 8, key: 'track_responses', label: 'Track Responses' },
  { stepNumber: 9, key: 'prepare_interview', label: 'Prepare for Interview' },
] as const;

const STATUS_LABELS: Record<CareerApplicationStatus, string> = {
  discovered: 'Discovered',
  shortlisted: 'Shortlisted',
  pending_approval: 'Pending User Approval',
  ready_for_official_portal: 'Ready for Official Portal',
  submitted: 'Submitted',
  interview: 'Interview',
  rejected: 'Rejected',
  offer: 'Offer',
};

const PLATFORM_OPTIONS: { id: JobPlatformId | 'all'; label: string }[] = [
  { id: 'all', label: 'All Platforms' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'indeed', label: 'Indeed' },
  { id: 'bayt', label: 'Bayt' },
  { id: 'gulftalent', label: 'GulfTalent' },
  { id: 'company_career_site', label: 'Company Career Sites' },
];

export const CareerAiView: React.FC<CareerAiViewProps> = ({
  authUser,
  onNavigateTab,
  onRecordAudit,
}) => {
  const [subTab, setSubTab] = useState<CareerSubTab>('jobs');
  const [state, setState] = useState<CareerWorkspaceState | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [busyAction, setBusyAction] = useState<string | null>(null);
  const [banner, setBanner] = useState<{ type: 'info' | 'success' | 'error'; text: string } | null>(
    null
  );

  // Search & Filter controls
  const [searchQuery, setSearchQuery] = useState('');
  const [locationFilter, setLocationFilter] = useState('');
  const [platformFilter, setPlatformFilter] = useState<JobPlatformId | 'all'>('all');
  const [minScoreFilter, setMinScoreFilter] = useState<number>(0);
  const [selectedProvider, setSelectedProvider] = useState<AIProviderId>('auto');

  // Active job & generated artifacts for Studio / Interview Prep
  const [selectedJobId, setSelectedJobId] = useState<string>(INITIAL_RECOMMENDED_JOBS[0].id);
  const [activeCvArtifact, setActiveCvArtifact] = useState<CustomizedCvArtifact | null>(null);
  const [activeCoverLetter, setActiveCoverLetter] = useState<CoverLetterArtifact | null>(null);
  const [activeInterviewPack, setActiveInterviewPack] = useState<InterviewPrepPack | null>(null);

  // Editable Profile form state
  const [profileDraft, setProfileDraft] = useState(DEFAULT_CAREER_PROFILE);
  const [skillsInput, setSkillsInput] = useState(DEFAULT_CAREER_PROFILE.skills.join(', '));
  const [locationsInput, setLocationsInput] = useState(
    DEFAULT_CAREER_PROFILE.preferredLocations.join(', ')
  );
  const [billingCycle, setBillingCycle] = useState<'monthly' | 'annual'>('monthly');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadCareerState = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/career/state');
      if (!res.ok) throw new Error('Failed to load Qantara Career AI workspace.');
      const json = await res.json();
      const nextState = (json.state ?? json) as CareerWorkspaceState;
      setState(nextState);
      if (nextState.profile) {
        setProfileDraft(nextState.profile);
        setSkillsInput((nextState.profile.skills || []).join(', '));
        setLocationsInput((nextState.profile.preferredLocations || []).join(', '));
        setSelectedProvider(nextState.profile.preferredAiProvider || 'auto');
      }
      if (nextState.subscription) {
        setBillingCycle(nextState.subscription.billingCycle || 'monthly');
      }
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to reach Qantara Career AI service.',
      });
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCareerState();
  }, []);

  const jobs = state?.jobs ?? INITIAL_RECOMMENDED_JOBS;
  const applications = state?.applications ?? [];
  const latestRun = state?.autopilotRuns?.[0] ?? null;

  const selectedJob: CareerJobVacancy = useMemo(() => {
    return jobs.find((j) => j.id === selectedJobId) || jobs[0] || INITIAL_RECOMMENDED_JOBS[0];
  }, [jobs, selectedJobId]);

  const filteredJobs = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const loc = locationFilter.trim().toLowerCase();
    return jobs.filter((job) => {
      if (platformFilter !== 'all' && job.platform !== platformFilter) return false;
      if (job.compatibilityScore < minScoreFilter) return false;
      if (loc && !job.location.toLowerCase().includes(loc)) return false;
      if (q) {
        const hay = `${job.title} ${job.company} ${job.location} ${job.description} ${job.requiredSkills.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [jobs, searchQuery, locationFilter, platformFilter, minScoreFilter]);

  const appCounts = useMemo(() => {
    const counts = {
      pending_approval: 0,
      ready_for_official_portal: 0,
      submitted: 0,
      interview: 0,
      offer: 0,
      rejected: 0,
    };
    for (const app of applications) {
      if (app.status in counts) {
        counts[app.status as keyof typeof counts] += 1;
      }
    }
    return counts;
  }, [applications]);

  const handleCopyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 2000);
    } catch {
      setBanner({ type: 'error', text: 'Clipboard access was blocked by the browser.' });
    }
  };

  const handleDownloadText = (filename: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  const handleUploadCvFile = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      setBanner({ type: 'error', text: 'CV file must be under 500 KB.' });
      return;
    }
    const text = await file.text();
    setProfileDraft((prev) => ({ ...prev, baseCvText: text.slice(0, 12000) }));
    setBanner({
      type: 'info',
      text: `Loaded "${file.name}" into your CV editor. Click "Save Encrypted Profile" to encrypt and recalculate job compatibility scores.`,
    });
  };

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profileDraft.fullName.trim() || !profileDraft.email.includes('@')) {
      setBanner({ type: 'error', text: 'Enter your full name and a valid email address.' });
      return;
    }
    setBusyAction('save_profile');
    setBanner(null);
    const parsedSkills = skillsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);
    const parsedLocations = locationsInput
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    try {
      const res = await fetch('/api/career/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ...profileDraft,
          skills: parsedSkills,
          preferredLocations: parsedLocations,
          preferredAiProvider: selectedProvider,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to save encrypted profile.');
      setState(json.state);
      setProfileDraft(json.state.profile);

      if (authUser && authUser.emailVerified) {
        await persistCareerProfileToFirestore({
          fullName: json.state.profile.fullName,
          email: json.state.profile.email,
          currentTitle: json.state.profile.currentTitle,
          yearsExperience: json.state.profile.yearsExperience,
          expectedSalaryMinUsd: json.state.profile.expectedSalaryMinUsd,
          expectedSalaryMaxUsd: json.state.profile.expectedSalaryMaxUsd,
          preferredAiProvider: json.state.profile.preferredAiProvider,
          subscriptionPlanId: json.state.subscription.planId,
          subscriptionStatus: json.state.subscription.status,
        });
      }

      onRecordAudit(
        'CAREER_PROFILE_SAVED',
        json.state.profile.fullName,
        'Encrypted candidate CV and recalculated smart job compatibility scores.'
      );
      setBanner({
        type: 'success',
        text: 'Profile & CV encrypted with AES-256-GCM on the server. Job compatibility scores refreshed.',
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to save encrypted profile.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleServerSearch = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusyAction('search');
    setBanner(null);
    try {
      const res = await fetch('/api/career/search', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          query: searchQuery,
          location: locationFilter,
          platform: platformFilter,
          minScore: minScoreFilter,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Search failed.');
      setBanner({
        type: 'info',
        text: `Scanned ${json.searchedPlatforms?.length || 5} recruitment platforms. Found ${json.totalMatched} matching vacancies.`,
      });
    } catch (err) {
      setBanner({ type: 'error', text: err instanceof Error ? err.message : 'Search failed.' });
    } finally {
      setBusyAction(null);
    }
  };

  const handleCustomizeCv = async (job: CareerJobVacancy) => {
    setSelectedJobId(job.id);
    setBusyAction(`cv:${job.id}`);
    setBanner(null);
    try {
      const res = await fetch('/api/career/customize-cv', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: job.id, provider: selectedProvider }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to customize CV.');
      if (json.state) setState(json.state);
      setActiveCvArtifact(json.customizedCv);
      setSubTab('studio');
      onRecordAudit(
        'CAREER_CV_CUSTOMIZED',
        `${job.company} — ${job.title}`,
        `ATS-optimized CV generated via ${json.customizedCv.providerUsed} without fabricating qualifications.`
      );
      setBanner({
        type: 'success',
        text: `ATS-optimized CV ready for ${job.title} at ${job.company} (ATS Score: ${json.customizedCv.atsScore}% · Zero fabricated qualifications).`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'CV customization failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateCoverLetter = async (job: CareerJobVacancy) => {
    setSelectedJobId(job.id);
    setBusyAction(`cl:${job.id}`);
    setBanner(null);
    try {
      const res = await fetch('/api/career/cover-letter', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: job.id, provider: selectedProvider }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to generate cover letter.');
      if (json.state) setState(json.state);
      setActiveCoverLetter(json.coverLetter);
      setSubTab('studio');
      onRecordAudit(
        'CAREER_COVER_LETTER_GENERATED',
        `${job.company} — ${job.title}`,
        `Personalized cover letter drafted via ${json.coverLetter.providerUsed}.`
      );
      setBanner({
        type: 'success',
        text: `Personalized cover letter generated for ${job.title} at ${job.company}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Cover letter generation failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleGenerateInterviewPrep = async (job: CareerJobVacancy) => {
    setSelectedJobId(job.id);
    setBusyAction(`int:${job.id}`);
    setBanner(null);
    try {
      const res = await fetch('/api/career/interview-prep', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ jobId: job.id, provider: selectedProvider }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to generate interview prep.');
      if (json.state) setState(json.state);
      setActiveInterviewPack(json.interviewPrep);
      setSubTab('interview');
      onRecordAudit(
        'CAREER_INTERVIEW_PREP_GENERATED',
        `${job.company} — ${job.title}`,
        `Generated technical & HR interview preparation pack.`
      );
      setBanner({
        type: 'success',
        text: `Technical & HR interview preparation generated for ${job.title} at ${job.company}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Interview prep failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleActivateAutopilot = async (jobId?: string) => {
    // Choose requested jobId, or the highest-compatibility non-duplicate job
    const target =
      (jobId ? jobs.find((j) => j.id === jobId) : undefined) ||
      jobs.find((j) => !hasDuplicateApplication(applications, j)) ||
      jobs[0];

    if (!target) return;
    setSelectedJobId(target.id);
    setBusyAction(`autopilot:${target.id}`);
    setBanner(null);

    try {
      const res = await fetch('/api/career/autopilot', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          jobId: target.id,
          provider: selectedProvider,
        }),
      });
      const json = await res.json();
      if (!res.ok) {
        if (json.duplicate) {
          setBanner({
            type: 'error',
            text: json.error || `Duplicate application blocked for ${target.title} at ${target.company}.`,
          });
          setSubTab('applications');
          return;
        }
        throw new Error(json.error || 'Career Autopilot failed.');
      }

      setState(json.state);
      if (json.application?.customizedCv) setActiveCvArtifact(json.application.customizedCv);
      if (json.application?.coverLetter) setActiveCoverLetter(json.application.coverLetter);
      if (json.application?.interviewPrep) setActiveInterviewPack(json.application.interviewPrep);

      if (authUser && authUser.emailVerified && json.application) {
        await persistCareerApplicationToFirestore({
          id: json.application.id,
          jobId: json.application.jobId,
          dedupeKey: json.application.dedupeKey,
          jobTitle: json.application.jobTitle,
          company: json.application.company,
          location: json.application.location,
          platform: json.application.platform,
          officialApplyUrl: json.application.officialApplyUrl,
          compatibilityScore: json.application.compatibilityScore,
          status: json.application.status,
          userApproved: false,
          submissionMethod: json.application.submissionMethod,
        });
      }

      onRecordAudit(
        'CAREER_AUTOPILOT_ACTIVATED',
        `${target.company} — ${target.title}`,
        `9-step workflow executed via Central AI Workflow Orchestrator (wf-template-g); paused at User Approval.`
      );
      setBanner({
        type: 'success',
        text: `Career Autopilot prepared "${target.title}" at ${target.company} (${target.compatibilityScore}%) and paused at Step 6: User Approval. Review & approve in Application Dashboard.`,
      });
      setSubTab('applications');
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Career Autopilot encountered an error.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleApproveApplication = async (app: CareerApplicationRecord) => {
    setBusyAction(`approve:${app.id}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/career/applications/${encodeURIComponent(app.id)}/approve`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          actor: authUser?.displayName || authUser?.email || profileDraft.fullName,
        }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Approval failed.');
      setState(json.state);

      if (authUser && authUser.emailVerified && json.application) {
        await persistCareerApplicationToFirestore({
          id: json.application.id,
          jobId: json.application.jobId,
          dedupeKey: json.application.dedupeKey,
          jobTitle: json.application.jobTitle,
          company: json.application.company,
          location: json.application.location,
          platform: json.application.platform,
          officialApplyUrl: json.application.officialApplyUrl,
          compatibilityScore: json.application.compatibilityScore,
          status: json.application.status,
          userApproved: true,
          submissionMethod: json.application.submissionMethod,
        });
      }

      onRecordAudit(
        'CAREER_APPLICATION_APPROVED',
        `${app.company} — ${app.jobTitle}`,
        json.application.submissionNote
      );
      setBanner({
        type: 'success',
        text:
          json.application.status === 'ready_for_official_portal'
            ? `Approved! Because ${app.platformLabel} does not offer direct automated submission, your tailored CV & Cover Letter are packaged. Use the official HTTPS portal button below to submit cleanly.`
            : `Approved and submitted via official API for ${app.jobTitle} at ${app.company}.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Application approval failed.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleUpdateApplicationStatus = async (
    app: CareerApplicationRecord,
    nextStatus: CareerApplicationStatus
  ) => {
    setBusyAction(`status:${app.id}`);
    setBanner(null);
    try {
      const res = await fetch(`/api/career/applications/${encodeURIComponent(app.id)}/status`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: nextStatus }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Status update failed.');
      setState(json.state);
      onRecordAudit(
        'CAREER_STATUS_UPDATED',
        `${app.company} — ${app.jobTitle}`,
        `Status updated to ${STATUS_LABELS[nextStatus]}.`
      );
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update application status.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleToggleSchedule = async (scheduleId: string) => {
    setBusyAction(`sched:${scheduleId}`);
    try {
      const res = await fetch(`/api/career/schedules/${encodeURIComponent(scheduleId)}/toggle`, {
        method: 'POST',
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to update schedule.');
      setState(json.state);
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to toggle schedule.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const handleSelectCareerPlan = async (
    planId: 'career_starter' | 'career_pro' | 'career_executive'
  ) => {
    setBusyAction(`plan:${planId}`);
    setBanner(null);
    try {
      const res = await fetch('/api/career/subscription', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ planId, billingCycle }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || 'Failed to switch plan.');
      setState(json.state);
      onRecordAudit(
        'CAREER_SUBSCRIPTION_UPDATED',
        planId,
        `Switched standalone Career AI subscription to ${planId} (${billingCycle}, 7-day free trial, no Shopify required).`
      );
      setBanner({
        type: 'success',
        text: `Standalone Qantara Career AI plan updated (${billingCycle}). 7-day free trial active ($0.00 due today) — no Shopify or business account required.`,
      });
    } catch (err) {
      setBanner({
        type: 'error',
        text: err instanceof Error ? err.message : 'Unable to update Career AI subscription.',
      });
    } finally {
      setBusyAction(null);
    }
  };

  const subNavItems: {
    id: CareerSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'jobs', label: 'AI Recommended Jobs', icon: Search, count: jobs.length },
    { id: 'studio', label: 'CV & Cover Letter Studio', icon: FileText },
    {
      id: 'applications',
      label: 'Application Dashboard',
      icon: ClipboardCheck,
      count: applications.length,
    },
    { id: 'interview', label: 'Interview Preparation', icon: MessageSquare },
    {
      id: 'emails',
      label: 'Email Monitor (Gmail & Outlook)',
      icon: Mail,
      count: state?.recruiterEmails.length,
    },
    { id: 'workflows', label: 'Orchestrator & Schedules', icon: GitBranch },
    { id: 'subscription', label: 'Career Plan & Security', icon: CreditCard },
  ];

  return (
    <div className="space-y-6">
      {/* Top Architectural Header + One-Click Activate Career Autopilot */}
      <section className="border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#161619] rounded-[4px] p-6 space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-start justify-between gap-5">
          <div className="space-y-2 max-w-3xl">
            <div className="flex flex-wrap items-center gap-3">
              <span className="v20-label text-[#3b82f6]">
                QANTARA CAREER AI · AI CAREER ASSISTANT &amp; JOB APPLICATION AUTOMATION
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-[2px] border border-emerald-600/40 text-emerald-700 dark:text-emerald-400">
                STANDALONE MODULE · NO SHOPIFY REQUIRED
              </span>
              <span className="font-mono text-[10px] uppercase tracking-[0.12em] px-2 py-0.5 rounded-[2px] border border-black/15 dark:border-white/15 text-[#111113]/65 dark:text-[#f2efeb]/65">
                AES-256-GCM ENCRYPTED CV VAULT
              </span>
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-[-0.03em] text-[#111113] dark:text-[#f2efeb]">
              Autonomous Job Search, Honest ATS CV Tailoring &amp; Human-Approved Applications
            </h1>
            <p className="text-sm text-[#111113]/65 dark:text-[#f2efeb]/65 leading-relaxed">
              Connected to the Central AI Workflow Orchestrator (<span className="font-mono text-xs">Workflow G</span>) without affecting e-commerce operations. Powered by Gemini, ChatGPT, and Claude with strict zero-fabrication rules, duplicate submission blocking, and official portal handoffs.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => handleActivateAutopilot()}
              disabled={busyAction !== null}
              className="inline-flex items-center gap-2 px-5 py-3 rounded-[2px] bg-[#3b82f6] text-white text-xs sm:text-sm font-semibold hover:bg-blue-500 disabled:opacity-60 transition-colors"
            >
              <Play className="w-4 h-4 fill-current" />
              <span>
                {busyAction?.startsWith('autopilot:')
                  ? 'Running 9-Step Autopilot…'
                  : 'Activate Career Autopilot'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => onNavigateTab('command_center')}
              className="inline-flex items-center gap-1.5 px-4 py-3 rounded-[2px] border border-black/15 dark:border-white/15 text-xs font-semibold text-[#111113] dark:text-[#f2efeb] hover:border-[#3b82f6] transition-colors"
            >
              <GitBranch className="w-3.5 h-3.5 text-[#3b82f6]" />
              <span>Workflow Orchestrator</span>
            </button>
          </div>
        </div>

        {/* 9-Step Connected Workflow Strip */}
        <div className="pt-4 border-t border-black/10 dark:border-white/10 space-y-2.5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="v20-label">
              9-STEP CAREER AUTOPILOT WORKFLOW (CENTRAL AI WORKFLOW ORCHESTRATOR · WF-TEMPLATE-G)
            </span>
            {latestRun ? (
              <span className="font-mono text-[11px] text-[#3b82f6]">
                Latest Run: {latestRun.targetCompany} — {latestRun.targetJobTitle} ({latestRun.status.replace(/_/g, ' ')})
              </span>
            ) : (
              <span className="font-mono text-[11px] text-[#111113]/55 dark:text-[#f2efeb]/50">
                Click &ldquo;Activate Career Autopilot&rdquo; to execute end-to-end with mandatory User Approval
              </span>
            )}
          </div>
          <div className="grid grid-cols-3 sm:grid-cols-5 lg:grid-cols-9 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
            {DEFAULT_PIPELINE_STEPS.map((baseStep) => {
              const runStep = latestRun?.steps.find((s) => s.key === baseStep.key);
              const status = runStep?.status ?? 'pending';
              const tone =
                status === 'completed'
                  ? 'text-emerald-700 dark:text-emerald-400'
                  : status === 'awaiting_approval'
                    ? 'text-amber-700 dark:text-amber-400'
                    : status === 'ready_for_portal'
                      ? 'text-[#3b82f6]'
                      : 'text-[#111113]/50 dark:text-[#f2efeb]/45';
              return (
                <div
                  key={baseStep.key}
                  className="bg-[#f7f6f3] dark:bg-[#111113] p-2.5 flex flex-col justify-between gap-1"
                  title={runStep?.detail || baseStep.label}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-mono text-[10px] text-[#111113]/45 dark:text-[#f2efeb]/40">
                      0{baseStep.stepNumber}
                    </span>
                    <span className={`font-mono text-[9.5px] uppercase font-semibold ${tone}`}>
                      {status === 'awaiting_approval'
                        ? 'APPROVE'
                        : status === 'ready_for_portal'
                          ? 'PORTAL'
                          : status === 'completed'
                            ? 'DONE'
                            : 'READY'}
                    </span>
                  </div>
                  <p className="text-[11px] font-medium leading-tight text-[#111113] dark:text-[#f2efeb]">
                    {baseStep.label}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Feedback Banner */}
      {banner && (
        <div
          role="status"
          className={`px-4 py-3 rounded-[2px] border text-xs flex items-center justify-between gap-3 ${
            banner.type === 'error'
              ? 'border-[#ea4b35]/40 bg-[#ea4b35]/10 text-[#991b1b] dark:text-[#fca5a5]'
              : banner.type === 'success'
                ? 'border-emerald-600/40 bg-emerald-600/10 text-emerald-900 dark:text-emerald-300'
                : 'border-[#3b82f6]/40 bg-[#3b82f6]/10 text-blue-950 dark:text-blue-200'
          }`}
        >
          <span>{banner.text}</span>
          <button
            type="button"
            onClick={() => setBanner(null)}
            className="font-mono text-[10px] uppercase tracking-[0.1em] hover:underline shrink-0"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Sub-Navigation Tab Bar */}
      <nav
        aria-label="Qantara Career AI sections"
        className="flex flex-wrap items-center gap-1.5 border-b border-black/10 dark:border-white/10 pb-3"
      >
        {subNavItems.map((item) => {
          const Icon = item.icon;
          const active = subTab === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => setSubTab(item.id)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-[2px] text-xs font-medium transition-colors ${
                active
                  ? 'bg-[#3b82f6] text-white font-semibold'
                  : 'border border-black/10 dark:border-white/10 bg-black/[0.02] dark:bg-white/[0.02] text-[#111113]/75 dark:text-[#f2efeb]/70 hover:border-[#3b82f6]'
              }`}
            >
              <Icon className="w-3.5 h-3.5 shrink-0" />
              <span>{item.label}</span>
              {typeof item.count === 'number' && (
                <span
                  className={`font-mono text-[10px] tabular-nums px-1.5 py-0.5 rounded-[2px] ${
                    active
                      ? 'bg-white/20 text-white'
                      : 'bg-black/5 dark:bg-white/10 text-[#111113]/70 dark:text-[#f2efeb]/70'
                  }`}
                >
                  {item.count}
                </span>
              )}
            </button>
          );
        })}
      </nav>

      {loading && !state ? (
        <div className="p-10 border border-black/10 dark:border-white/10 rounded-[4px] text-center font-mono text-xs text-[#111113]/60 dark:text-[#f2efeb]/60">
          Loading encrypted Qantara Career AI workspace…
        </div>
      ) : null}

      {/* SUBTAB 1: AI RECOMMENDED JOBS & SMART MATCHING */}
      {subTab === 'jobs' && (
        <div className="space-y-6">
          {/* Search & Multi-Platform Filter Bar */}
          <form
            onSubmit={handleServerSearch}
            className="grid grid-cols-1 md:grid-cols-12 gap-3 p-4 border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px]"
          >
            <div className="md:col-span-4 space-y-1">
              <label htmlFor="career-job-query" className="v20-label block">
                Role, Company or Skill
              </label>
              <input
                id="career-job-query"
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="e.g. HVAC, Chiller, Carrier, ADNOC…"
                className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <label htmlFor="career-location-filter" className="v20-label block">
                Preferred Location
              </label>
              <input
                id="career-location-filter"
                type="text"
                value={locationFilter}
                onChange={(e) => setLocationFilter(e.target.value)}
                placeholder="Dubai, Abu Dhabi…"
                className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              />
            </div>
            <div className="md:col-span-2 space-y-1">
              <label htmlFor="career-platform-filter" className="v20-label block">
                Recruitment Platform
              </label>
              <select
                id="career-platform-filter"
                value={platformFilter}
                onChange={(e) => setPlatformFilter(e.target.value as JobPlatformId | 'all')}
                className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              >
                {PLATFORM_OPTIONS.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="md:col-span-2 space-y-1">
              <label htmlFor="career-ai-provider" className="v20-label block">
                AI Model Router
              </label>
              <select
                id="career-ai-provider"
                value={selectedProvider}
                onChange={(e) => setSelectedProvider(e.target.value as AIProviderId)}
                className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              >
                <option value="auto">Auto (Best Available)</option>
                <option value="gemini">Google Gemini</option>
                <option value="openai">OpenAI ChatGPT</option>
                <option value="anthropic">Anthropic Claude</option>
              </select>
            </div>
            <div className="md:col-span-2 flex items-end">
              <button
                type="submit"
                disabled={busyAction === 'search'}
                className="w-full py-2 px-3 rounded-[2px] bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113] text-xs font-semibold hover:opacity-90 flex items-center justify-center gap-1.5"
              >
                <Search className="w-3.5 h-3.5" />
                <span>{busyAction === 'search' ? 'Scanning…' : 'Scan Platforms'}</span>
              </button>
            </div>

            <div className="md:col-span-12 flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-black/10 dark:border-white/10 text-xs">
              <div className="flex flex-wrap items-center gap-2 text-[#111113]/60 dark:text-[#f2efeb]/55">
                <Filter className="w-3.5 h-3.5 text-[#3b82f6]" />
                <span>Connected Sources:</span>
                <span className="font-mono text-[11px] text-[#111113] dark:text-[#f2efeb]">
                  LinkedIn · Indeed · Bayt · GulfTalent · Company Career Websites
                </span>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#111113]/70 dark:text-[#f2efeb]/70">
                <span>Min Compatibility:</span>
                <select
                  aria-label="Minimum compatibility score"
                  value={minScoreFilter}
                  onChange={(e) => setMinScoreFilter(Number(e.target.value))}
                  className="px-2 py-1 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] font-mono text-xs"
                >
                  <option value={0}>All (0%+)</option>
                  <option value={75}>75%+</option>
                  <option value={85}>85%+</option>
                  <option value={90}>90%+</option>
                </select>
              </label>
            </div>
          </form>

          {/* AI Recommended Jobs List */}
          <div className="space-y-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="font-display text-lg font-bold tracking-[-0.02em] text-[#111113] dark:text-[#f2efeb]">
                AI Recommended Jobs
              </h2>
              <span className="font-mono text-[11px] text-[#111113]/55 dark:text-[#f2efeb]/55">
                Matched against {profileDraft.fullName} ({profileDraft.yearsExperience} yrs · {profileDraft.preferredLocations.join(', ')})
              </span>
            </div>

            <div className="grid grid-cols-1 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
              {filteredJobs.map((job) => {
                const isDuplicate = hasDuplicateApplication(applications, job);
                const strong = job.compatibilityScore >= 85;
                return (
                  <article
                    key={job.id}
                    className="bg-[#f7f6f3] dark:bg-[#111113] p-5 sm:p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-5"
                  >
                    <div className="space-y-2.5 min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-lg font-bold text-[#111113] dark:text-[#f2efeb]">
                          {job.title}
                        </h3>
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-[2px] border border-black/15 dark:border-white/15 text-[#111113]/70 dark:text-[#f2efeb]/70">
                          {job.platformLabel}
                        </span>
                        {isDuplicate && (
                          <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-[2px] bg-emerald-600/15 text-emerald-700 dark:text-emerald-400">
                            In Pipeline · Duplicate Protected
                          </span>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-[#111113]/70 dark:text-[#f2efeb]/70">
                        <span className="font-semibold text-[#111113] dark:text-[#f2efeb]">
                          {job.company} · {job.location}
                        </span>
                        <span className="font-mono tabular-nums">{job.salaryRangeUsd}</span>
                        <span>{job.employmentType}</span>
                        <span className="font-mono text-[11px] text-[#111113]/50 dark:text-[#f2efeb]/45">
                          Posted {job.postedAt}
                        </span>
                      </div>

                      <p className="text-xs leading-relaxed text-[#111113]/65 dark:text-[#f2efeb]/65 max-w-3xl">
                        {job.description}
                      </p>

                      {/* Honest Skills & Gap Breakdown */}
                      <div className="flex flex-wrap items-center gap-x-5 gap-y-1.5 pt-1 text-[11.5px]">
                        <div>
                          <span className="font-mono uppercase text-[10px] tracking-[0.08em] text-emerald-700 dark:text-emerald-400 mr-1.5">
                            Matched:
                          </span>
                          <span className="text-[#111113]/80 dark:text-[#f2efeb]/80">
                            {job.matchedSkills.join(' · ') || 'Review profile skills'}
                          </span>
                        </div>
                        {job.missingQualifications.length > 0 && (
                          <div>
                            <span className="font-mono uppercase text-[10px] tracking-[0.08em] text-amber-700 dark:text-amber-400 mr-1.5">
                              Gap Review (Never Fabricated):
                            </span>
                            <span className="text-[#111113]/75 dark:text-[#f2efeb]/75">
                              {job.missingQualifications.join(' · ')}
                            </span>
                          </div>
                        )}
                      </div>
                    </div>

                    {/* Compatibility Score + Actions */}
                    <div className="flex flex-col sm:flex-row lg:flex-col items-start sm:items-center lg:items-end justify-between gap-4 shrink-0 lg:w-72 border-t lg:border-t-0 lg:border-s border-black/10 dark:border-white/10 pt-4 lg:pt-0 lg:ps-5">
                      <div className="lg:text-right">
                        <div className="flex items-baseline gap-2 lg:justify-end">
                          <span
                            className={`font-display text-3xl font-extrabold tabular-nums tracking-[-0.03em] ${
                              strong
                                ? 'text-emerald-700 dark:text-emerald-400'
                                : 'text-amber-600 dark:text-amber-400'
                            }`}
                          >
                            {job.compatibilityScore}%
                          </span>
                          <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#111113]/50 dark:text-[#f2efeb]/45">
                            Match
                          </span>
                        </div>
                        <p
                          className={`text-xs font-semibold ${
                            strong
                              ? 'text-emerald-700 dark:text-emerald-400'
                              : 'text-amber-700 dark:text-amber-400'
                          }`}
                        >
                          {job.compatibilityLabel}
                        </p>
                      </div>

                      <div className="flex flex-wrap lg:justify-end gap-1.5">
                        <button
                          type="button"
                          onClick={() => handleActivateAutopilot(job.id)}
                          disabled={busyAction !== null}
                          className="px-3 py-1.5 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500 disabled:opacity-60"
                        >
                          {isDuplicate ? 'Already Prepared' : 'Autopilot Apply'}
                        </button>
                        <button
                          type="button"
                          onClick={() => handleCustomizeCv(job)}
                          disabled={busyAction !== null}
                          className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs font-medium hover:border-[#3b82f6]"
                        >
                          Customize CV
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateCoverLetter(job)}
                          disabled={busyAction !== null}
                          className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs font-medium hover:border-[#3b82f6]"
                        >
                          Cover Letter
                        </button>
                        <button
                          type="button"
                          onClick={() => handleGenerateInterviewPrep(job)}
                          disabled={busyAction !== null}
                          className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs font-medium hover:border-[#3b82f6]"
                        >
                          Interview Prep
                        </button>
                        {isSafeOfficialPortalUrl(job.officialApplyUrl) && (
                          <a
                            href={job.officialApplyUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs text-[#111113]/75 dark:text-[#f2efeb]/75 hover:border-[#3b82f6]"
                          >
                            <span>Official Site</span>
                            <ExternalLink className="w-3 h-3" />
                          </a>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}

              {filteredJobs.length === 0 && (
                <div className="bg-[#f7f6f3] dark:bg-[#111113] p-8 text-center text-xs text-[#111113]/60 dark:text-[#f2efeb]/60">
                  No vacancies matched your current filters. Clear the search or lower the minimum compatibility threshold.
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 2: CV & COVER LETTER STUDIO */}
      {subTab === 'studio' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Left: Candidate Encrypted Profile & Base CV */}
          <form
            onSubmit={handleSaveProfile}
            className="lg:col-span-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-4"
          >
            <div className="flex items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
              <div>
                <span className="v20-label text-[#3b82f6] block">ENCRYPTED CANDIDATE VAULT</span>
                <h2 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                  Base CV &amp; Preferences
                </h2>
              </div>
              <Lock className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="space-y-1">
                <label htmlFor="cv-fullname" className="v20-label block">
                  Full Name
                </label>
                <input
                  id="cv-fullname"
                  type="text"
                  value={profileDraft.fullName}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, fullName: e.target.value }))}
                  className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cv-email" className="v20-label block">
                  Email Address
                </label>
                <input
                  id="cv-email"
                  type="email"
                  value={profileDraft.email}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, email: e.target.value }))}
                  className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cv-title" className="v20-label block">
                  Current Role
                </label>
                <input
                  id="cv-title"
                  type="text"
                  value={profileDraft.currentTitle}
                  onChange={(e) => setProfileDraft((p) => ({ ...p, currentTitle: e.target.value }))}
                  className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cv-years" className="v20-label block">
                  Years Experience
                </label>
                <input
                  id="cv-years"
                  type="number"
                  min={0}
                  max={50}
                  value={profileDraft.yearsExperience}
                  onChange={(e) =>
                    setProfileDraft((p) => ({ ...p, yearsExperience: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cv-sal-min" className="v20-label block">
                  Min Expected Salary (USD/yr)
                </label>
                <input
                  id="cv-sal-min"
                  type="number"
                  min={0}
                  step={1000}
                  value={profileDraft.expectedSalaryMinUsd}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      expectedSalaryMinUsd: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] font-mono text-xs"
                />
              </div>
              <div className="space-y-1">
                <label htmlFor="cv-sal-max" className="v20-label block">
                  Max Expected Salary (USD/yr)
                </label>
                <input
                  id="cv-sal-max"
                  type="number"
                  min={0}
                  step={1000}
                  value={profileDraft.expectedSalaryMaxUsd}
                  onChange={(e) =>
                    setProfileDraft((p) => ({
                      ...p,
                      expectedSalaryMaxUsd: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] font-mono text-xs"
                />
              </div>
            </div>

            <div className="space-y-1">
              <label htmlFor="cv-locations" className="v20-label block">
                Preferred Locations (comma-separated)
              </label>
              <input
                id="cv-locations"
                type="text"
                value={locationsInput}
                onChange={(e) => setLocationsInput(e.target.value)}
                className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              />
            </div>

            <div className="space-y-1">
              <label htmlFor="cv-skills" className="v20-label block">
                Verified Skills (comma-separated)
              </label>
              <input
                id="cv-skills"
                type="text"
                value={skillsInput}
                onChange={(e) => setSkillsInput(e.target.value)}
                className="w-full px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              />
            </div>

            <div className="space-y-1.5">
              <div className="flex items-center justify-between">
                <label htmlFor="cv-text" className="v20-label">
                  Base CV Text (Source of Truth)
                </label>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#3b82f6] hover:underline"
                >
                  <Upload className="w-3 h-3" />
                  <span>Upload .txt / .md</span>
                </button>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".txt,.md"
                  onChange={handleUploadCvFile}
                  className="hidden"
                />
              </div>
              <textarea
                id="cv-text"
                rows={9}
                value={profileDraft.baseCvText}
                onChange={(e) => setProfileDraft((p) => ({ ...p, baseCvText: e.target.value }))}
                className="w-full p-3 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] font-mono text-[11.5px] leading-relaxed"
              />
            </div>

            <button
              type="submit"
              disabled={busyAction === 'save_profile'}
              className="w-full py-2.5 px-4 rounded-[2px] bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113] text-xs font-semibold hover:opacity-90"
            >
              {busyAction === 'save_profile'
                ? 'Encrypting & Recalculating Scores…'
                : 'Save Encrypted Profile (AES-256-GCM)'}
            </button>
          </form>

          {/* Right: AI ATS CV Customization & Personalized Cover Letter */}
          <div className="lg:col-span-7 space-y-5">
            <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/10 dark:border-white/10">
                <div className="space-y-1">
                  <span className="v20-label text-[#3b82f6] block">
                    ZERO-FABRICATION ATS ENGINE
                  </span>
                  <h2 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                    Target Vacancy &amp; Document Generation
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Target job vacancy"
                    value={selectedJob.id}
                    onChange={(e) => setSelectedJobId(e.target.value)}
                    className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
                  >
                    {jobs.map((j) => (
                      <option key={j.id} value={j.id}>
                        {j.company} — {j.title} ({j.compatibilityScore}%)
                      </option>
                    ))}
                  </select>
                  <button
                    type="button"
                    onClick={() => handleCustomizeCv(selectedJob)}
                    disabled={busyAction !== null}
                    className="px-3 py-1.5 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500"
                  >
                    {busyAction === `cv:${selectedJob.id}` ? 'Tailoring…' : 'Customize CV'}
                  </button>
                  <button
                    type="button"
                    onClick={() => handleGenerateCoverLetter(selectedJob)}
                    disabled={busyAction !== null}
                    className="px-3 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs font-semibold hover:border-[#3b82f6]"
                  >
                    {busyAction === `cl:${selectedJob.id}` ? 'Drafting…' : 'Generate Cover Letter'}
                  </button>
                </div>
              </div>

              {activeCvArtifact ? (
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-bold text-emerald-700 dark:text-emerald-400">
                        ATS Score: {activeCvArtifact.atsScore}%
                      </span>
                      <span className="font-mono text-[10.5px] text-[#111113]/55 dark:text-[#f2efeb]/50">
                        Provider: {activeCvArtifact.providerUsed} ({activeCvArtifact.modelUsed})
                      </span>
                      <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-[2px] border border-emerald-600/35 text-emerald-700 dark:text-emerald-400">
                        Truthfulness Verified · Zero Fabricated Claims
                      </span>
                    </div>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => handleCopyText('cv', activeCvArtifact.optimizedCvText)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-black/15 dark:border-white/15 text-[11px] hover:border-[#3b82f6]"
                      >
                        <Copy className="w-3 h-3" />
                        <span>{copiedId === 'cv' ? 'Copied' : 'Copy CV'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          handleDownloadText(
                            `CV-${selectedJob.company.replace(/\s+/g, '-')}.txt`,
                            activeCvArtifact.optimizedCvText
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-black/15 dark:border-white/15 text-[11px] hover:border-[#3b82f6]"
                      >
                        <Download className="w-3 h-3" />
                        <span>Download</span>
                      </button>
                    </div>
                  </div>

                  {activeCvArtifact.missingQualificationsNotice.length > 0 && (
                    <div className="p-3 rounded-[2px] border border-amber-500/35 bg-amber-500/10 text-xs text-amber-900 dark:text-amber-300 flex items-start gap-2">
                      <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" />
                      <div>
                        <p className="font-semibold">
                          Unmet Qualifications (Explicitly Omitted — Never Invented):
                        </p>
                        <p>{activeCvArtifact.missingQualificationsNotice.join(' · ')}</p>
                      </div>
                    </div>
                  )}

                  <pre className="p-4 rounded-[2px] bg-[#f7f6f3] dark:bg-[#111113] border border-black/10 dark:border-white/10 font-mono text-[11.5px] leading-relaxed whitespace-pre-wrap max-h-80 overflow-y-auto">
                    {activeCvArtifact.optimizedCvText}
                  </pre>
                </div>
              ) : (
                <p className="text-xs text-[#111113]/60 dark:text-[#f2efeb]/60 py-4">
                  Select a vacancy above and click &ldquo;Customize CV&rdquo; to generate an ATS-optimized version grounded strictly in your real experience.
                </p>
              )}
            </div>

            {/* Cover Letter Card */}
            <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-3">
              <div className="flex items-center justify-between gap-2 pb-2 border-b border-black/10 dark:border-white/10">
                <div>
                  <span className="v20-label block">COVER LETTER GENERATOR</span>
                  <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                    Personalized Cover Letter
                  </h3>
                </div>
                {activeCoverLetter && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => handleCopyText('cl', activeCoverLetter.body)}
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-black/15 dark:border-white/15 text-[11px] hover:border-[#3b82f6]"
                    >
                      <Copy className="w-3 h-3" />
                      <span>{copiedId === 'cl' ? 'Copied' : 'Copy'}</span>
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        handleDownloadText(
                          `Cover-Letter-${selectedJob.company.replace(/\s+/g, '-')}.txt`,
                          `${activeCoverLetter.subjectLine}\n\n${activeCoverLetter.body}`
                        )
                      }
                      className="inline-flex items-center gap-1 px-2.5 py-1 rounded-[2px] border border-black/15 dark:border-white/15 text-[11px] hover:border-[#3b82f6]"
                    >
                      <Download className="w-3 h-3" />
                      <span>Download</span>
                    </button>
                  </div>
                )}
              </div>

              {activeCoverLetter ? (
                <div className="space-y-2.5">
                  <p className="font-mono text-xs font-semibold text-[#3b82f6]">
                    Subject: {activeCoverLetter.subjectLine}
                  </p>
                  <pre className="p-4 rounded-[2px] bg-[#f7f6f3] dark:bg-[#111113] border border-black/10 dark:border-white/10 font-sans text-xs leading-relaxed whitespace-pre-wrap max-h-72 overflow-y-auto">
                    {activeCoverLetter.body}
                  </pre>
                </div>
              ) : (
                <p className="text-xs text-[#111113]/60 dark:text-[#f2efeb]/60 py-3">
                  Click &ldquo;Generate Cover Letter&rdquo; or run Career Autopilot to draft a tailored letter for {selectedJob.company}.
                </p>
              )}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 3: APPLICATION DASHBOARD */}
      {subTab === 'applications' && (
        <div className="space-y-6">
          {/* KPI Matrix */}
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
            {[
              { label: 'Pending Approval', value: appCounts.pending_approval, accent: 'text-amber-600 dark:text-amber-400' },
              { label: 'Ready for Portal', value: appCounts.ready_for_official_portal, accent: 'text-[#3b82f6]' },
              { label: 'Submitted', value: appCounts.submitted, accent: 'text-emerald-700 dark:text-emerald-400' },
              { label: 'Interviews', value: appCounts.interview, accent: 'text-emerald-700 dark:text-emerald-400' },
              { label: 'Job Offers', value: appCounts.offer, accent: 'text-[#3b82f6]' },
              { label: 'Rejected', value: appCounts.rejected, accent: 'text-[#111113]/60 dark:text-[#f2efeb]/55' },
            ].map((kpi) => (
              <div key={kpi.label} className="bg-[#f7f6f3] dark:bg-[#111113] p-4 space-y-1">
                <span className="v20-label block">{kpi.label}</span>
                <p className={`font-display text-3xl font-extrabold tabular-nums ${kpi.accent}`}>
                  {kpi.value}
                </p>
              </div>
            ))}
          </div>

          <div className="p-4 rounded-[2px] border border-[#3b82f6]/30 bg-[#3b82f6]/5 text-xs text-[#111113]/80 dark:text-[#f2efeb]/80 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#3b82f6] shrink-0" />
              <span>
                <strong>Honest Submission &amp; Duplicate Guard:</strong> Qantara Career AI never fabricates external submissions. When a recruitment platform does not provide an official direct submission API, your approved CV and cover letter are packaged for a direct HTTPS handoff to the official employer portal, and duplicate applications are blocked automatically.
              </span>
            </div>
            <button
              type="button"
              onClick={() => handleActivateAutopilot()}
              disabled={busyAction !== null}
              className="px-3.5 py-2 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500 shrink-0"
            >
              + Run Career Autopilot on Next Match
            </button>
          </div>

          {/* Application Records */}
          <div className="space-y-3">
            {applications.length === 0 ? (
              <div className="border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#161619] rounded-[4px] p-8 text-center space-y-3">
                <p className="text-sm font-semibold text-[#111113] dark:text-[#f2efeb]">
                  No job applications prepared yet.
                </p>
                <p className="text-xs text-[#111113]/60 dark:text-[#f2efeb]/60 max-w-md mx-auto">
                  Click &ldquo;Activate Career Autopilot&rdquo; to automatically match your CV, tailor it for ATS without inventing qualifications, draft a cover letter, and queue it here for your approval.
                </p>
                <button
                  type="button"
                  onClick={() => handleActivateAutopilot()}
                  className="px-4 py-2 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500"
                >
                  Activate Career Autopilot
                </button>
              </div>
            ) : (
              applications.map((app) => (
                <article
                  key={app.id}
                  className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-3"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                          {app.jobTitle}
                        </h3>
                        <span className="font-mono text-xs font-bold text-[#3b82f6] tabular-nums">
                          {app.compatibilityScore}%
                        </span>
                        <span className="font-mono text-[10.5px] uppercase tracking-[0.08em] px-2 py-0.5 rounded-[2px] border border-black/15 dark:border-white/15">
                          {STATUS_LABELS[app.status]}
                        </span>
                      </div>
                      <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65">
                        {app.company} · {app.location} · {app.platformLabel}
                        {app.orchestratorRunId ? ` · Orchestrator Run ${app.orchestratorRunId}` : ''}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      {app.status === 'pending_approval' && (
                        <button
                          type="button"
                          onClick={() => handleApproveApplication(app)}
                          disabled={busyAction !== null}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-500"
                        >
                          <UserCheck className="w-3.5 h-3.5" />
                          <span>
                            {busyAction === `approve:${app.id}`
                              ? 'Approving…'
                              : 'Approve & Prepare Submission'}
                          </span>
                        </button>
                      )}

                      {app.status === 'ready_for_official_portal' &&
                        isSafeOfficialPortalUrl(app.officialApplyUrl) && (
                          <>
                            <a
                              href={app.officialApplyUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500"
                            >
                              <span>Open Official Application Page</span>
                              <ArrowUpRight className="w-3.5 h-3.5" />
                            </a>
                            <button
                              type="button"
                              onClick={() => handleUpdateApplicationStatus(app, 'submitted')}
                              disabled={busyAction !== null}
                              className="px-3 py-2 rounded-[2px] border border-emerald-600/40 text-emerald-700 dark:text-emerald-400 text-xs font-semibold hover:bg-emerald-600/10"
                            >
                              Mark Submitted
                            </button>
                          </>
                        )}

                      {app.userApproved && (
                        <select
                          aria-label={`Update status for ${app.jobTitle}`}
                          value={app.status}
                          onChange={(e) =>
                            handleUpdateApplicationStatus(
                              app,
                              e.target.value as CareerApplicationStatus
                            )
                          }
                          className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
                        >
                          <option value="ready_for_official_portal">Ready for Official Portal</option>
                          <option value="submitted">Submitted</option>
                          <option value="interview">Interview</option>
                          <option value="offer">Job Offer</option>
                          <option value="rejected">Rejected</option>
                        </select>
                      )}

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedJobId(app.jobId);
                          if (app.customizedCv) setActiveCvArtifact(app.customizedCv);
                          if (app.coverLetter) setActiveCoverLetter(app.coverLetter);
                          setSubTab('studio');
                        }}
                        className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs hover:border-[#3b82f6]"
                      >
                        Inspect CV &amp; Letter
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedJobId(app.jobId);
                          if (app.interviewPrep) {
                            setActiveInterviewPack(app.interviewPrep);
                            setSubTab('interview');
                          } else {
                            const matched = jobs.find((j) => j.id === app.jobId);
                            if (matched) handleGenerateInterviewPrep(matched);
                          }
                        }}
                        className="px-2.5 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs hover:border-[#3b82f6]"
                      >
                        Interview Prep
                      </button>
                    </div>
                  </div>

                  <p className="text-xs text-[#111113]/70 dark:text-[#f2efeb]/65 pt-2 border-t border-black/10 dark:border-white/10">
                    {app.submissionNote}
                  </p>
                </article>
              ))
            )}
          </div>
        </div>
      )}

      {/* SUBTAB 4: INTERVIEW PREPARATION */}
      {subTab === 'interview' && (
        <div className="space-y-5">
          <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="v20-label text-[#3b82f6] block">
                TECHNICAL &amp; HR INTERVIEW COACH
              </span>
              <h2 className="font-display text-lg font-bold text-[#111113] dark:text-[#f2efeb]">
                Role-Specific Interview Preparation
              </h2>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Select job for interview preparation"
                value={selectedJob.id}
                onChange={(e) => setSelectedJobId(e.target.value)}
                className="px-3 py-2 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] text-xs"
              >
                {jobs.map((j) => (
                  <option key={j.id} value={j.id}>
                    {j.company} — {j.title} ({j.compatibilityScore}%)
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => handleGenerateInterviewPrep(selectedJob)}
                disabled={busyAction !== null}
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>
                  {busyAction === `int:${selectedJob.id}`
                    ? 'Generating Pack…'
                    : 'Generate Interview Pack'}
                </span>
              </button>
            </div>
          </div>

          {activeInterviewPack ? (
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
              <div className="border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#111113] rounded-[4px] p-5 space-y-4">
                <div className="flex items-center justify-between">
                  <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                    Technical Interview Questions
                  </h3>
                  <span className="font-mono text-[10.5px] text-[#3b82f6]">
                    {activeInterviewPack.company}
                  </span>
                </div>
                <div className="space-y-3">
                  {activeInterviewPack.technicalQuestions.map((q, idx) => (
                    <div
                      key={idx}
                      className="p-3.5 rounded-[2px] bg-white dark:bg-[#161619] border border-black/10 dark:border-white/10 space-y-1.5"
                    >
                      <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-[#3b82f6]">
                        T{idx + 1} · {q.focusArea}
                      </span>
                      <p className="text-xs font-semibold text-[#111113] dark:text-[#f2efeb]">
                        {q.question}
                      </p>
                      <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65 leading-relaxed">
                        {q.suggestedApproach}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-5">
                <div className="border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#111113] rounded-[4px] p-5 space-y-4">
                  <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                    HR &amp; Behavioral Questions
                  </h3>
                  <div className="space-y-3">
                    {activeInterviewPack.hrQuestions.map((q, idx) => (
                      <div
                        key={idx}
                        className="p-3.5 rounded-[2px] bg-white dark:bg-[#161619] border border-black/10 dark:border-white/10 space-y-1.5"
                      >
                        <span className="font-mono text-[10px] uppercase tracking-[0.1em] text-emerald-700 dark:text-emerald-400">
                          HR{idx + 1} · {q.focusArea}
                        </span>
                        <p className="text-xs font-semibold text-[#111113] dark:text-[#f2efeb]">
                          {q.question}
                        </p>
                        <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65 leading-relaxed">
                          {q.suggestedApproach}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-2.5">
                  <span className="v20-label block">VERIFIED CV METRICS TO HIGHLIGHT</span>
                  <ul className="space-y-1.5 text-xs text-[#111113]/80 dark:text-[#f2efeb]/80">
                    {activeInterviewPack.keyMetricsToHighlight.map((metric, i) => (
                      <li key={i} className="flex items-start gap-2">
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                        <span>{metric}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </div>
            </div>
          ) : (
            <div className="border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#161619] rounded-[4px] p-8 text-center space-y-3">
              <p className="text-sm font-semibold">
                Generate tailored technical &amp; HR questions for {selectedJob.title} at {selectedJob.company}
              </p>
              <button
                type="button"
                onClick={() => handleGenerateInterviewPrep(selectedJob)}
                className="px-4 py-2 rounded-[2px] bg-[#3b82f6] text-white text-xs font-semibold hover:bg-blue-500"
              >
                Generate Interview Preparation Pack
              </button>
            </div>
          )}
        </div>
      )}

      {/* SUBTAB 5: EMAIL INTEGRATION (GMAIL & OUTLOOK) & RECRUITER MONITOR */}
      {subTab === 'emails' && (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {(state?.emailIntegrations ?? []).map((integ) => (
              <div
                key={integ.provider}
                className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-3"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Mail className="w-4 h-4 text-[#3b82f6]" />
                    <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                      {integ.displayName}
                    </h3>
                  </div>
                  <span
                    className={`font-mono text-[10px] uppercase tracking-[0.1em] px-2 py-0.5 rounded-[2px] border ${
                      integ.status === 'connected'
                        ? 'border-emerald-600/40 text-emerald-700 dark:text-emerald-400'
                        : 'border-amber-500/40 text-amber-700 dark:text-amber-400'
                    }`}
                  >
                    {integ.status === 'connected' ? 'Connected' : 'OAuth Ready · Not Configured'}
                  </span>
                </div>
                <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65 leading-relaxed">
                  {integ.note}
                </p>
                <div className="text-[11px] font-mono text-[#111113]/55 dark:text-[#f2efeb]/50">
                  Read-only scopes: {integ.scopes.join(', ')}
                </div>
              </div>
            ))}
          </div>

          <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-black/10 dark:border-white/10">
              <div>
                <span className="v20-label text-[#3b82f6] block">RECRUITER EMAIL MONITOR</span>
                <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                  Tracked Recruiter Responses &amp; Interview Invitations
                </h3>
              </div>
              <button
                type="button"
                onClick={loadCareerState}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] border border-black/15 dark:border-white/15 text-xs hover:border-[#3b82f6]"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                <span>Refresh Feed</span>
              </button>
            </div>

            <div className="divide-y divide-black/10 dark:divide-white/10">
              {(state?.recruiterEmails ?? []).map((mail) => (
                <div key={mail.id} className="py-3.5 flex flex-col sm:flex-row sm:items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-[2px] bg-[#3b82f6]/15 text-[#3b82f6] font-semibold">
                        {mail.classification.replace(/_/g, ' ')}
                      </span>
                      <span className="font-semibold text-xs text-[#111113] dark:text-[#f2efeb]">
                        {mail.company}
                      </span>
                      <span className="font-mono text-[10.5px] text-[#111113]/50 dark:text-[#f2efeb]/45">
                        via {mail.provider.toUpperCase()}
                      </span>
                      {mail.isDemoRecord && (
                        <span className="font-mono text-[10px] uppercase text-amber-700 dark:text-amber-400">
                          Demo Preview
                        </span>
                      )}
                    </div>
                    <p className="text-xs font-semibold text-[#111113] dark:text-[#f2efeb]">
                      {mail.subject}
                    </p>
                    <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65">
                      {mail.snippet}
                    </p>
                  </div>
                  <div className="text-right shrink-0">
                    <p className="text-[11px] font-medium text-[#111113]/75 dark:text-[#f2efeb]/75">
                      {mail.senderName}
                    </p>
                    <p className="font-mono text-[10.5px] text-[#111113]/50 dark:text-[#f2efeb]/45">
                      {mail.senderEmail}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 6: CENTRAL WORKFLOW ORCHESTRATOR & DAILY SCHEDULES */}
      {subTab === 'workflows' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-black/10 dark:border-white/10">
              <div>
                <span className="v20-label text-[#3b82f6] block">
                  CENTRAL AI WORKFLOW ORCHESTRATOR · WF-TEMPLATE-G
                </span>
                <h2 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                  Automated Daily Career Schedules
                </h2>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('command_center')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[2px] bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113] text-xs font-semibold hover:opacity-90"
              >
                <GitBranch className="w-3.5 h-3.5" />
                <span>Inspect Workflow G in Command Center</span>
              </button>
            </div>

            <div className="space-y-3">
              {(state?.dailyAutomationSchedules ?? []).map((sched) => (
                <div
                  key={sched.id}
                  className="p-4 rounded-[2px] border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#111113] flex items-center justify-between gap-3"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <CalendarClock className="w-4 h-4 text-[#3b82f6]" />
                      <h3 className="text-xs font-semibold text-[#111113] dark:text-[#f2efeb]">
                        {sched.name}
                      </h3>
                    </div>
                    <p className="font-mono text-[11px] text-[#111113]/55 dark:text-[#f2efeb]/50">
                      Cadence: {sched.cadence} · Orchestrator ID: {sched.orchestratorWorkflowId}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => handleToggleSchedule(sched.id)}
                    disabled={busyAction === `sched:${sched.id}`}
                    className={`px-3 py-1.5 rounded-[2px] text-xs font-semibold transition-colors ${
                      sched.enabled
                        ? 'bg-emerald-600 text-white hover:bg-emerald-500'
                        : 'border border-black/15 dark:border-white/15 text-[#111113]/70 dark:text-[#f2efeb]/65'
                    }`}
                  >
                    {sched.enabled ? 'Active' : 'Paused'}
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-5 space-y-4">
            <div className="pb-3 border-b border-black/10 dark:border-white/10">
              <span className="v20-label block">AUDIT &amp; GOVERNANCE TRAIL</span>
              <h2 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                Career AI Activity History
              </h2>
            </div>
            <div className="space-y-2.5 max-h-96 overflow-y-auto">
              {(state?.auditLog ?? []).map((entry) => (
                <div
                  key={entry.id}
                  className="p-3 rounded-[2px] border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#111113] space-y-1"
                >
                  <div className="flex items-center justify-between gap-2 font-mono text-[10px] text-[#111113]/55 dark:text-[#f2efeb]/50">
                    <span className="text-[#3b82f6] font-semibold">{entry.action}</span>
                    <span>{entry.timestamp.slice(0, 16).replace('T', ' ')}</span>
                  </div>
                  <p className="text-xs font-medium text-[#111113] dark:text-[#f2efeb]">
                    {entry.target}
                  </p>
                  <p className="text-[11.5px] text-[#111113]/65 dark:text-[#f2efeb]/65">
                    {entry.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* SUBTAB 7: INDEPENDENT CAREER AI SUBSCRIPTION & SECURITY */}
      {subTab === 'subscription' && (
        <div className="space-y-6">
          <div className="border border-black/10 dark:border-white/10 bg-white dark:bg-[#161619] rounded-[4px] p-6 space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <span className="v20-label text-[#3b82f6] block">
                  INDEPENDENT CAREER AI SUBSCRIPTION · NO SHOPIFY OR BUSINESS ACCOUNT REQUIRED
                </span>
                <h2 className="font-display text-xl font-extrabold text-[#111113] dark:text-[#f2efeb]">
                  7-Day Free Trial ($0.00 Today) · Cancel Anytime
                </h2>
                <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65">
                  Subscribe to Qantara Career AI as an individual professional without needing an online store, Shopify integration, or commerce workspace.
                </p>
              </div>
              <div className="inline-flex items-center p-1 rounded-[2px] border border-black/15 dark:border-white/15 bg-[#f7f6f3] dark:bg-[#111113] self-start">
                <button
                  type="button"
                  onClick={() => setBillingCycle('monthly')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[2px] ${
                    billingCycle === 'monthly'
                      ? 'bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113]'
                      : 'text-[#111113]/65 dark:text-[#f2efeb]/65'
                  }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingCycle('annual')}
                  className={`px-3 py-1.5 text-xs font-semibold rounded-[2px] ${
                    billingCycle === 'annual'
                      ? 'bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113]'
                      : 'text-[#111113]/65 dark:text-[#f2efeb]/65'
                  }`}
                >
                  Annual (Save 20%)
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
              {CAREER_SUBSCRIPTION_PLANS.map((plan) => {
                const isCurrent = state?.subscription.planId === plan.id;
                const price =
                  billingCycle === 'annual' ? plan.annualPriceUsd : plan.monthlyPriceUsd;
                return (
                  <div
                    key={plan.id}
                    className="bg-[#f7f6f3] dark:bg-[#111113] p-5 flex flex-col justify-between space-y-5"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <h3 className="font-display text-lg font-bold text-[#111113] dark:text-[#f2efeb]">
                          {plan.name}
                        </h3>
                        {isCurrent && (
                          <span className="font-mono text-[10px] uppercase px-2 py-0.5 rounded-[2px] bg-[#3b82f6]/15 text-[#3b82f6] font-semibold">
                            Active Trial
                          </span>
                        )}
                      </div>
                      <div className="flex items-baseline gap-1.5">
                        <span className="font-display text-3xl font-extrabold tabular-nums text-[#111113] dark:text-[#f2efeb]">
                          ${price}
                        </span>
                        <span className="font-mono text-xs text-[#111113]/55 dark:text-[#f2efeb]/50">
                          /month · {plan.trialDays}-day free trial
                        </span>
                      </div>
                      <p className="font-mono text-[11px] text-[#111113]/65 dark:text-[#f2efeb]/60">
                        Up to {plan.monthlyApplicationsLimit} prepared applications/mo ·{' '}
                        {plan.aiCreditsMonthly.toLocaleString()} AI credits
                      </p>
                      <ul className="space-y-1.5 text-xs text-[#111113]/75 dark:text-[#f2efeb]/75 pt-2 border-t border-black/10 dark:border-white/10">
                        {plan.features.map((feat) => (
                          <li key={feat} className="flex items-start gap-2">
                            <CheckCircle2 className="w-3.5 h-3.5 text-[#3b82f6] shrink-0 mt-0.5" />
                            <span>{feat}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectCareerPlan(plan.id)}
                      disabled={busyAction === `plan:${plan.id}`}
                      className={`w-full py-2.5 px-4 rounded-[2px] text-xs font-semibold transition-colors ${
                        isCurrent
                          ? 'bg-[#3b82f6] text-white'
                          : 'bg-[#111113] dark:bg-[#f2efeb] text-[#f2efeb] dark:text-[#111113] hover:opacity-90'
                      }`}
                    >
                      {isCurrent
                        ? `Current Plan (${state?.subscription.trialDaysRemaining ?? 7} Days Left in Trial)`
                        : `Start 7-Day Free Trial (${plan.name})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Security & Privacy Architecture */}
          <div className="border border-black/10 dark:border-white/10 bg-[#f7f6f3] dark:bg-[#161619] rounded-[4px] p-6 space-y-4">
            <div className="flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-600 dark:text-emerald-400" />
              <h3 className="font-display text-base font-bold text-[#111113] dark:text-[#f2efeb]">
                Candidate Data Security &amp; Privacy Guarantees
              </h3>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-[1px] bg-black/10 dark:bg-white/10 border border-black/10 dark:border-white/10">
              {[
                {
                  title: 'AES-256-GCM Encryption at Rest',
                  detail:
                    'Your CV text, contact details, salary expectations, and email OAuth tokens are encrypted with authenticated AES-256-GCM before being persisted on the server.',
                },
                {
                  title: 'Strict Owner-Only Firestore Rules',
                  detail:
                    'Cloud-synced candidate profiles and applications are isolated under /careerProfiles/{userId} with verified-email owner checks and zero cross-account reads.',
                },
                {
                  title: 'Anti-Fabrication & Official Portal Policy',
                  detail:
                    'AI never invents qualifications or fakes job submissions. Every external application link is verified HTTPS and duplicate applications are blocked automatically.',
                },
              ].map((sec) => (
                <div key={sec.title} className="bg-[#f7f6f3] dark:bg-[#111113] p-4 space-y-1.5">
                  <div className="flex items-center gap-1.5 font-semibold text-xs text-[#111113] dark:text-[#f2efeb]">
                    <Briefcase className="w-3.5 h-3.5 text-[#3b82f6]" />
                    <span>{sec.title}</span>
                  </div>
                  <p className="text-xs text-[#111113]/65 dark:text-[#f2efeb]/65 leading-relaxed">
                    {sec.detail}
                  </p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
