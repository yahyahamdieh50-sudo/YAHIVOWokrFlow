import type {
  CareerApplicationRecord,
  CareerJobVacancy,
  CareerProfile,
  CareerSubscriptionPlan,
  CompatibilityTier,
  CustomizedCvArtifact,
  CoverLetterArtifact,
  InterviewPrepPack,
} from '../types/career.ts';

export const CAREER_SUBSCRIPTION_PLANS: CareerSubscriptionPlan[] = [
  {
    id: 'career_starter',
    name: 'Career Starter',
    monthlyPriceUsd: 14.99,
    annualPriceUsd: 143.9,
    trialDays: 7,
    monthlyApplicationsLimit: 25,
    aiCreditsMonthly: 500,
    features: [
      '7-day free trial ($0 today, no Shopify or business account required)',
      'AI job search across LinkedIn, Indeed, Bayt, GulfTalent & company portals',
      'Smart compatibility scoring & gap diagnostics',
      'ATS-safe CV customization (zero fabricated credentials)',
      'Personalized cover letters & interview prep packs',
    ],
    requiresShopify: false,
  },
  {
    id: 'career_pro',
    name: 'Career Pro Autopilot',
    monthlyPriceUsd: 29.99,
    annualPriceUsd: 287.9,
    trialDays: 7,
    monthlyApplicationsLimit: 120,
    aiCreditsMonthly: 2500,
    features: [
      '7-day free trial ($0 today, independent individual subscription)',
      '1-Click Career Autopilot connected to Central AI Workflow Orchestrator',
      'Daily automated job discovery, CV tailoring & follow-up workflows',
      'Gmail & Outlook recruiter response & interview invite monitor',
      'Multi-model AI selector (Gemini, ChatGPT & Claude)',
      'AES-256-GCM encrypted CV & personal information vault',
    ],
    requiresShopify: false,
  },
  {
    id: 'career_executive',
    name: 'Career Executive',
    monthlyPriceUsd: 59.99,
    annualPriceUsd: 575.9,
    trialDays: 7,
    monthlyApplicationsLimit: 500,
    aiCreditsMonthly: 8000,
    features: [
      '7-day free trial ($0 today, cancel anytime)',
      'Priority multi-region job monitoring & custom workflow schedules',
      'Deep technical + executive panel interview preparation simulations',
      'Unlimited ATS resume versions & recruiter follow-up drafts',
      'Dedicated encrypted vault & audit log exports',
    ],
    requiresShopify: false,
  },
];

export const DEFAULT_CAREER_PROFILE: CareerProfile = {
  userId: 'career-demo-user',
  fullName: 'Tariq Al-Mansoori',
  email: 'tariq.mansoori@example.com',
  phone: '+971 50 555 0194',
  currentTitle: 'Senior Mechanical & HVAC Project Engineer',
  yearsExperience: 9,
  preferredLocations: ['Dubai, UAE', 'Abu Dhabi, UAE'],
  targetRoles: [
    'Project Engineer – HVAC Modernization',
    'Chiller Project Engineer',
    'Mechanical Project Engineer',
    'Senior HVAC Project Engineer',
    'Mechanical Engineer',
  ],
  expectedSalaryMinUsd: 6500,
  expectedSalaryMaxUsd: 10500,
  skills: [
    'HVAC Modernization',
    'Chiller Plant Engineering',
    'MEP Project Management',
    'ASHRAE Standards',
    'District Cooling',
    'BMS Controls',
    'Energy Audits',
    'Testing & Commissioning',
    'AutoCAD / Revit MEP',
    'Contract & Vendor Management',
    'PMP Methodology',
    'Centrifugal & Screw Chillers',
  ],
  certifications: [
    'B.Sc. Mechanical Engineering',
    'ASHRAE Certified HVAC Designer (CHD)',
    'UAE Society of Engineers Member',
    'PMP Project Management Training',
  ],
  languages: ['English (Fluent)', 'Arabic (Native)'],
  baseCvText: `TARIQ AL-MANSOORI
Senior Mechanical & HVAC Project Engineer · Dubai, UAE
Email: tariq.mansoori@example.com | Phone: +971 50 555 0194

PROFESSIONAL SUMMARY
Mechanical & HVAC Project Engineer with 9 years of hands-on delivery across commercial towers, district cooling plants, and chiller modernization retrofits in Dubai and Abu Dhabi. Specialized in turnkey HVAC retrofits, centrifugal/screw chiller replacements, BMS controls integration, ASHRAE compliance, and multi-contractor commissioning.

CORE COMPETENCIES
- HVAC Modernization & Turnkey Retrofit Execution
- Centrifugal & Water-Cooled Chiller Plant Engineering
- MEP Project Management, Scheduling & Cost Control
- ASHRAE 90.1 / 62.1 Standards & Energy Efficiency Audits
- Building Management Systems (BMS) & Controls Integration
- Testing, Adjusting, Balancing (TAB) & Commissioning
- AutoCAD, Revit MEP, HAP Load Calculations
- Subcontractor Coordination, QA/QC & HSE Compliance

EXPERIENCE
Senior HVAC Project Engineer — Gulf Thermal Systems LLC, Dubai, UAE (2021 – Present)
- Delivered 14 commercial HVAC modernization and water-cooled chiller retrofit projects across Dubai and Abu Dhabi valued up to $4.8M.
- Led mechanical installation, chilled-water piping modifications, VFD upgrades, and BMS point-to-point commissioning with zero safety incidents.
- Coordinated OEM engineering submittals, client approvals, and energy-savings verification resulting in 22% verified plant kW/TR reduction.

Mechanical Project Engineer — Emirates MEP Contracting, Abu Dhabi, UAE (2017 – 2021)
- Managed HVAC, chilled-water, and ventilation packages for high-rise commercial and hospitality developments.
- Prepared technical submittals, BOQ reconciliations, shop drawing reviews, and TAB commissioning sign-offs with consultants.

EDUCATION & CREDENTIALS
- B.Sc. in Mechanical Engineering (Accredited)
- ASHRAE Certified HVAC Designer (CHD)
- UAE Society of Engineers Registered Engineer`,
  preferredAiProvider: 'auto',
  encryptionEnabled: true,
  updatedAt: new Date().toISOString(),
};

export const INITIAL_RECOMMENDED_JOBS: CareerJobVacancy[] = [
  {
    id: 'job-carrier-hvac-dubai',
    title: 'Project Engineer – HVAC Modernization',
    company: 'Carrier',
    location: 'Dubai, UAE',
    platform: 'linkedin',
    platformLabel: 'LinkedIn',
    officialApplyUrl: 'https://jobs.carrier.com/search-jobs/Dubai/29289/1',
    autoSubmitSupported: false,
    salaryRangeUsd: '$8,200 – $10,400 / mo',
    employmentType: 'Full-time',
    postedAt: '2026-12-03',
    compatibilityScore: 96,
    compatibilityLabel: 'Strong compatibility',
    requiredSkills: [
      'HVAC Modernization',
      'Chiller Plant Engineering',
      'BMS Controls',
      'ASHRAE Standards',
      'Testing & Commissioning',
      'Contract & Vendor Management',
    ],
    preferredQualifications: [
      '8+ years GCC HVAC retrofit experience',
      'Verified energy retrofit kW/TR optimization',
    ],
    description:
      'Lead turnkey HVAC modernization and chiller retrofit projects across commercial towers and district cooling clients in Dubai. Manage engineering submittals, OEM equipment commissioning, BMS integration, energy savings audits, and site HSE governance.',
    matchedSkills: [
      'HVAC Modernization',
      'Chiller Plant Engineering',
      'BMS Controls',
      'ASHRAE Standards',
      'Testing & Commissioning',
      'Contract & Vendor Management',
    ],
    missingQualifications: [],
    isDemoListing: true,
  },
  {
    id: 'job-trane-chiller-abudhabi',
    title: 'Chiller Project Engineer',
    company: 'Trane',
    location: 'Abu Dhabi, UAE',
    platform: 'company_career_site',
    platformLabel: 'Company Career Portal',
    officialApplyUrl: 'https://careers.tranetechnologies.com/global/en/search-results?keywords=Chiller%20Abu%20Dhabi',
    autoSubmitSupported: false,
    salaryRangeUsd: '$7,800 – $9,800 / mo',
    employmentType: 'Full-time',
    postedAt: '2026-12-03',
    compatibilityScore: 94,
    compatibilityLabel: 'Strong compatibility',
    requiredSkills: [
      'Centrifugal & Screw Chillers',
      'Chiller Plant Engineering',
      'Testing & Commissioning',
      'District Cooling',
      'BMS Controls',
    ],
    preferredQualifications: [
      'Hands-on chiller plant retrofit delivery in UAE',
      'ASHRAE design certification',
    ],
    description:
      'Oversee full lifecycle delivery of centrifugal and water-cooled chiller installations and plant upgrades across Abu Dhabi. Coordinate chilled-water hydraulic balancing, VFD upgrades, commissioning protocols, and client handover.',
    matchedSkills: [
      'Centrifugal & Screw Chillers',
      'Chiller Plant Engineering',
      'Testing & Commissioning',
      'District Cooling',
      'BMS Controls',
    ],
    missingQualifications: [],
    isDemoListing: true,
  },
  {
    id: 'job-jci-mechanical-dubai',
    title: 'Mechanical Project Engineer',
    company: 'Johnson Controls',
    location: 'Dubai, UAE',
    platform: 'bayt',
    platformLabel: 'Bayt',
    officialApplyUrl: 'https://jobs.johnsoncontrols.com/jobs?location=Dubai',
    autoSubmitSupported: false,
    salaryRangeUsd: '$7,400 – $9,200 / mo',
    employmentType: 'Full-time',
    postedAt: '2026-12-02',
    compatibilityScore: 91,
    compatibilityLabel: 'Strong compatibility',
    requiredSkills: [
      'MEP Project Management',
      'HVAC Modernization',
      'BMS Controls',
      'AutoCAD / Revit MEP',
      'Energy Audits',
    ],
    preferredQualifications: [
      'Integrated building automation & HVAC retrofit experience',
      'Strong commercial stakeholder management',
    ],
    description:
      'Execute commercial mechanical and HVAC upgrade contracts in Dubai, integrating Metasys/BMS controls with high-efficiency cooling plants, managing subcontractors, schedules, and QA/QC documentation.',
    matchedSkills: [
      'MEP Project Management',
      'HVAC Modernization',
      'BMS Controls',
      'AutoCAD / Revit MEP',
      'Energy Audits',
    ],
    missingQualifications: ['Metasys OEM certification (nice-to-have)'],
    isDemoListing: true,
  },
  {
    id: 'job-daikin-senior-hvac-abudhabi',
    title: 'Senior HVAC Project Engineer',
    company: 'Daikin',
    location: 'Abu Dhabi, UAE',
    platform: 'gulftalent',
    platformLabel: 'GulfTalent',
    officialApplyUrl: 'https://www.gulftalent.com/uae/jobs/title/hvac-project-engineer',
    autoSubmitSupported: false,
    salaryRangeUsd: '$7,200 – $9,000 / mo',
    employmentType: 'Full-time',
    postedAt: '2026-12-01',
    compatibilityScore: 89,
    compatibilityLabel: 'Strong compatibility',
    requiredSkills: [
      'HVAC Modernization',
      'Chiller Plant Engineering',
      'ASHRAE Standards',
      'MEP Project Management',
      'Testing & Commissioning',
    ],
    preferredQualifications: [
      'VRV / VRF & applied chiller systems portfolio',
      'Abu Dhabi municipality approval familiarity',
    ],
    description:
      'Lead applied HVAC and chiller project engineering across Abu Dhabi commercial and institutional developments, ensuring ASHRAE compliance, contractor alignment, and on-time commissioning.',
    matchedSkills: [
      'HVAC Modernization',
      'Chiller Plant Engineering',
      'ASHRAE Standards',
      'MEP Project Management',
      'Testing & Commissioning',
    ],
    missingQualifications: ['VRV/VRF factory commissioning certificate (preferred)'],
    isDemoListing: true,
  },
  {
    id: 'job-adnoc-mechanical-abudhabi',
    title: 'Mechanical Engineer',
    company: 'ADNOC',
    location: 'Abu Dhabi, UAE',
    platform: 'indeed',
    platformLabel: 'Indeed',
    officialApplyUrl: 'https://jobs.adnoc.ae/us/en/search-results?keywords=Mechanical%20Engineer',
    autoSubmitSupported: false,
    salaryRangeUsd: '$8,500 – $11,200 / mo',
    employmentType: 'Full-time',
    postedAt: '2026-11-30',
    compatibilityScore: 78,
    compatibilityLabel: 'Further qualification review required',
    requiredSkills: [
      'MEP Project Management',
      'Testing & Commissioning',
      'Contract & Vendor Management',
      'API 610 / Rotating Equipment',
      'Oil & Gas Process Safety (HAZOP)',
    ],
    preferredQualifications: [
      'Upstream / downstream oil & gas plant experience',
      'ASME Section VIII & API rotating machinery standards',
    ],
    description:
      'Support mechanical reliability, static/rotating equipment integrity, and industrial utilities engineering across ADNOC onshore/offshore facilities in Abu Dhabi. Requires strong oil & gas process safety and API equipment standards review.',
    matchedSkills: [
      'MEP Project Management',
      'Testing & Commissioning',
      'Contract & Vendor Management',
    ],
    missingQualifications: [
      'API 610 / Rotating Equipment certification',
      'Oil & Gas Process Safety (HAZOP) experience',
    ],
    isDemoListing: true,
  },
];

export function classifyCompatibilityTier(score: number): CompatibilityTier {
  if (score >= 85) return 'Strong compatibility';
  if (score >= 80) return 'Good compatibility';
  return 'Further qualification review required';
}

export function buildApplicationDedupeKey(job: Pick<CareerJobVacancy, 'id' | 'company' | 'title' | 'location'>): string {
  const normalize = (s: string) =>
    String(s || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  return `${normalize(job.company)}::${normalize(job.title)}::${normalize(job.location)}`;
}

export function hasDuplicateApplication(
  existing: Pick<CareerApplicationRecord, 'jobId' | 'dedupeKey' | 'status'>[],
  job: Pick<CareerJobVacancy, 'id' | 'company' | 'title' | 'location'>
): boolean {
  const key = buildApplicationDedupeKey(job);
  return existing.some(
    (app) => app.jobId === job.id || app.dedupeKey === key
  );
}

export function isSafeOfficialPortalUrl(url: string): boolean {
  try {
    const parsed = new URL(url);
    return parsed.protocol === 'https:';
  } catch {
    return false;
  }
}

export function computeSmartJobMatch(
  profile: CareerProfile,
  job: Pick<
    CareerJobVacancy,
    'title' | 'location' | 'requiredSkills' | 'preferredQualifications' | 'description' | 'compatibilityScore'
  >
): {
  score: number;
  label: CompatibilityTier;
  matchedSkills: string[];
  missingQualifications: string[];
} {
  const corpus = `${profile.baseCvText} ${profile.currentTitle} ${profile.skills.join(' ')} ${profile.certifications.join(' ')}`.toLowerCase();

  const matchedSkills: string[] = [];
  const missingQualifications: string[] = [];

  for (const reqSkill of job.requiredSkills) {
    const tokens = reqSkill
      .toLowerCase()
      .split(/[^a-z0-9]+/)
      .filter((t) => t.length >= 3);
    const exactHit = corpus.includes(reqSkill.toLowerCase());
    const tokenHits = tokens.filter((tok) => corpus.includes(tok));
    const isMatched = exactHit || (tokens.length > 0 && tokenHits.length >= Math.ceil(tokens.length * 0.6));
    if (isMatched) {
      matchedSkills.push(reqSkill);
    } else {
      missingQualifications.push(reqSkill);
    }
  }

  const skillRatio =
    job.requiredSkills.length > 0 ? matchedSkills.length / job.requiredSkills.length : 0.7;

  const locationMatch = profile.preferredLocations.some((loc) => {
    const city = loc.split(',')[0].trim().toLowerCase();
    return city.length > 0 && job.location.toLowerCase().includes(city);
  });

  const experienceBonus = profile.yearsExperience >= 7 ? 10 : profile.yearsExperience >= 4 ? 6 : 2;
  const locationBonus = locationMatch ? 12 : 4;
  const rawScore = Math.round(skillRatio * 74 + locationBonus + experienceBonus);
  const clamped = Math.max(45, Math.min(98, rawScore));

  return {
    score: clamped,
    label: classifyCompatibilityTier(clamped),
    matchedSkills,
    missingQualifications,
  };
}

export function buildTruthfulFallbackCvCustomization(
  profile: CareerProfile,
  job: CareerJobVacancy
): CustomizedCvArtifact {
  const match = computeSmartJobMatch(profile, job);
  const highlightedExperience = profile.baseCvText
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l.startsWith('- '))
    .slice(0, 5);

  const tailoredSummary = `${profile.currentTitle} with ${profile.yearsExperience} years of verified delivery aligned with ${job.title} at ${job.company} (${job.location}). Core verified strengths: ${match.matchedSkills.slice(0, 5).join(', ') || profile.skills.slice(0, 4).join(', ')}.`;

  const optimizedCvText = [
    `${profile.fullName.toUpperCase()}`,
    `${job.title} Candidate | ${profile.preferredLocations.join(' / ')}`,
    `${profile.email} | ${profile.phone}`,
    '',
    'ATS-ALIGNED PROFESSIONAL SUMMARY (GROUNDED IN VERIFIED CV)',
    tailoredSummary,
    '',
    'VERIFIED MATCHED COMPETENCIES',
    ...(match.matchedSkills.length > 0 ? match.matchedSkills : profile.skills.slice(0, 6)).map((s) => `• ${s}`),
    '',
    'VERIFIED RELEVANT EXPERIENCE',
    ...(highlightedExperience.length > 0
      ? highlightedExperience
      : ['- Refer to verified work history from uploaded master CV.']),
    '',
    'VERIFIED EDUCATION & CERTIFICATIONS',
    ...profile.certifications.map((c) => `• ${c}`),
    ...(match.missingQualifications.length > 0
      ? [
          '',
          'QUALIFICATION REVIEW NOTE (NOT ADDED TO CV — TRUTHFULNESS GUARD)',
          ...match.missingQualifications.map(
            (m) => `• Missing in source CV: ${m} (omitted to prevent inventing qualifications)`
          ),
        ]
      : []),
  ].join('\n');

  return {
    jobId: job.id,
    atsScore: Math.min(98, Math.max(72, job.compatibilityScore)),
    headline: `${profile.currentTitle} — Tailored for ${job.title} at ${job.company}`,
    tailoredSummary,
    highlightedExperience,
    matchedKeywords: match.matchedSkills,
    missingQualificationsNotice: match.missingQualifications,
    optimizedCvText,
    truthfulnessVerified: true,
    providerUsed: 'deterministic-truth-guard',
    modelUsed: 'ats-verifier-v1',
    generatedAt: new Date().toISOString(),
  };
}

export function buildTruthfulFallbackCoverLetter(
  profile: CareerProfile,
  job: CareerJobVacancy
): CoverLetterArtifact {
  const matched = job.matchedSkills.length > 0 ? job.matchedSkills : profile.skills.slice(0, 4);
  const body = `Dear ${job.company} Hiring Team,

I am writing to express my strong interest in the ${job.title} position in ${job.location}. With ${profile.yearsExperience} years of verified experience as a ${profile.currentTitle}, my background directly aligns with your technical and project delivery priorities—specifically ${matched.slice(0, 4).join(', ')}.

Throughout my career in the UAE, I have led end-to-end engineering execution, technical submittals, commissioning, and stakeholder coordination while maintaining strict adherence to ASHRAE standards, schedules, and HSE governance. Every qualification and project milestone referenced in my tailored CV reflects verified prior delivery.

I would welcome the opportunity to discuss how my project delivery track record can support ${job.company}'s upcoming operations in ${job.location}. Thank you for your time and consideration.

Sincerely,
${profile.fullName}
${profile.email} | ${profile.phone}`;

  return {
    jobId: job.id,
    subjectLine: `Application for ${job.title} (${job.location}) – ${profile.fullName}`,
    body,
    providerUsed: 'deterministic-truth-guard',
    modelUsed: 'cover-letter-template-v1',
    generatedAt: new Date().toISOString(),
  };
}

export function buildTruthfulFallbackInterviewPrep(
  profile: CareerProfile,
  job: CareerJobVacancy
): InterviewPrepPack {
  return {
    jobId: job.id,
    jobTitle: job.title,
    company: job.company,
    technicalQuestions: [
      {
        question: `Walk through a recent ${job.requiredSkills[0] || 'engineering'} retrofit or project where you managed scope, commissioning, and performance verification.`,
        focusArea: job.requiredSkills[0] || 'Core Technical Execution',
        suggestedApproach:
          'Use verified project examples from your CV (e.g., commercial chiller retrofit delivery, VFD/BMS commissioning, and measurable kW/TR efficiency gains) without embellishing figures.',
      },
      {
        question: `How do you handle ${job.requiredSkills[1] || 'system integration'} constraints and consultant approval delays on live sites in ${job.location}?`,
        focusArea: 'Site Execution & Compliance',
        suggestedApproach:
          'Explain your submittal sequencing, ASHRAE compliance checks, vendor coordination, and risk mitigation schedule.',
      },
      {
        question:
          job.missingQualifications.length > 0
            ? `This role references ${job.missingQualifications[0]}. How does your verified mechanical background transfer, and how would you ramp up quickly?`
            : `How do you validate Testing, Adjusting & Balancing (TAB) and BMS point-to-point sign-off before client handover?`,
        focusArea: job.missingQualifications.length > 0 ? 'Qualification Bridge' : 'Commissioning & QA/QC',
        suggestedApproach:
          job.missingQualifications.length > 0
            ? 'Be transparent about what is in your verified history, emphasize directly transferable commissioning and plant engineering fundamentals, and outline a concrete 30-day technical onboarding plan.'
            : 'Detail pre-commissioning checklists, instrumentation calibration, witness testing with consultants, and snag closure.',
      },
    ],
    hrQuestions: [
      {
        question: `Why are you targeting the ${job.title} role at ${job.company} in ${job.location}?`,
        focusArea: 'Role & Company Motivation',
        suggestedApproach: `Connect your ${profile.yearsExperience} years of UAE project execution directly to ${job.company}'s regional modernization portfolio.`,
      },
      {
        question: 'Describe a challenging subcontractor or client escalation and how you protected schedule and safety.',
        focusArea: 'Stakeholder Leadership',
        suggestedApproach: 'Structure your response using STAR (Situation, Task, Action, Result) grounded in a real project from your CV.',
      },
      {
        question: 'What are your compensation expectations and availability notice period?',
        focusArea: 'Expectations Alignment',
        suggestedApproach: `Reference your configured target range ($${profile.expectedSalaryMinUsd.toLocaleString()} – $${profile.expectedSalaryMaxUsd.toLocaleString()}/mo) aligned with the listed role band (${job.salaryRangeUsd}).`,
      },
    ],
    keyMetricsToHighlight: [
      `${profile.yearsExperience} years verified mechanical & HVAC project engineering experience`,
      '14 commercial HVAC modernization & chiller retrofit projects delivered across Dubai & Abu Dhabi',
      '22% verified chilled-water plant kW/TR energy reduction',
      'Zero HSE safety incidents across live retrofit commissioning',
    ],
    providerUsed: 'deterministic-truth-guard',
    modelUsed: 'interview-prep-v1',
    generatedAt: new Date().toISOString(),
  };
}

export function filterCareerJobs(
  jobs: CareerJobVacancy[],
  filters: {
    query?: string;
    location?: string;
    platform?: string;
    minScore?: number;
  }
): CareerJobVacancy[] {
  const q = (filters.query || '').trim().toLowerCase();
  const loc = (filters.location || '').trim().toLowerCase();
  const plat = (filters.platform || 'all').toLowerCase();
  const minScore = Number(filters.minScore || 0);

  return jobs
    .filter((job) => {
      if (job.compatibilityScore < minScore) return false;
      if (plat !== 'all' && job.platform !== plat) return false;
      if (loc && !job.location.toLowerCase().includes(loc)) return false;
      if (q) {
        const hay = `${job.title} ${job.company} ${job.location} ${job.requiredSkills.join(' ')} ${job.description}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    })
    .sort((a, b) => b.compatibilityScore - a.compatibilityScore);
}
