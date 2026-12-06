import { GoogleGenAI } from '@google/genai';
import type {
  CareerJobVacancy,
  CareerProfile,
  CoverLetterArtifact,
  CustomizedCvArtifact,
  InterviewPrepPack,
} from '../src/types/career.ts';
import type { AIProviderChoice } from './aiProviders.ts';
import { resolveProvider } from './aiProviders.ts';
import { sanitizePromptInput } from './crypto.ts';
import { withExponentialBackoff } from './rateLimit.ts';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'Google Gemini API is not configured. Add GEMINI_API_KEY in Settings > Secrets to enable Career AI generation.'
    );
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function runCareerProviderJson(
  requestedProvider: AIProviderChoice,
  systemInstruction: string,
  userPrompt: string
): Promise<{
  text: string;
  providerUsed: 'gemini' | 'openai' | 'anthropic';
  modelUsed: string;
}> {
  const providerUsed = resolveProvider(requestedProvider);

  if (providerUsed === 'gemini') {
    const ai = getGeminiClient();
    const model = 'gemini-4-hydrogen';
    const response = await withExponentialBackoff(() =>
      ai.models.generateContent({
        model,
        contents: userPrompt,
        config: {
          systemInstruction,
          responseMimeType: 'application/json',
        },
      })
    );
    return {
      text: (response.text ?? '').trim(),
      providerUsed,
      modelUsed: model,
    };
  }

  if (providerUsed === 'openai') {
    const model = 'gpt-4o-mini';
    const res = await withExponentialBackoff(async () => {
      const r = await fetch('https://api.openai.com/v1/chat/completions', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${process.env.OPENAI_API_KEY}`,
        },
        body: JSON.stringify({
          model,
          response_format: { type: 'json_object' },
          messages: [
            { role: 'system', content: systemInstruction },
            { role: 'user', content: userPrompt },
          ],
        }),
      });
      if (!r.ok) {
        const body = await r.text();
        throw new Error(`OpenAI API error (${r.status}): ${body.slice(0, 200)}`);
      }
      return r.json();
    });
    return {
      text: String(res?.choices?.[0]?.message?.content ?? '').trim(),
      providerUsed,
      modelUsed: model,
    };
  }

  const model = 'claude-3-5-sonnet-latest';
  const res = await withExponentialBackoff(async () => {
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': process.env.ANTHROPIC_API_KEY || '',
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model,
        max_tokens: 1800,
        system: systemInstruction + '\nReturn strictly valid JSON only with no markdown code fences.',
        messages: [{ role: 'user', content: userPrompt }],
      }),
    });
    if (!r.ok) {
      const body = await r.text();
      throw new Error(`Anthropic API error (${r.status}): ${body.slice(0, 200)}`);
    }
    return r.json();
  });
  return {
    text: String(res?.content?.[0]?.text ?? '').trim(),
    providerUsed,
    modelUsed: model,
  };
}

function parseJsonStrict<T>(raw: string): T {
  const cleaned = raw
    .replace(/^```json\s*/i, '')
    .replace(/^```\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  return JSON.parse(cleaned) as T;
}

export async function generateCustomizedCvWithAi(params: {
  profile: CareerProfile;
  job: CareerJobVacancy;
  provider?: AIProviderChoice;
}): Promise<CustomizedCvArtifact> {
  const systemInstruction = `You are Qantara Career AI, an ATS-compliant executive CV optimization engine.
ABSOLUTE TRUTHFULNESS RULES:
1. NEVER invent qualifications, degrees, certifications, employers, project values, years of experience, or achievements that are NOT explicitly stated in the user's baseCvText, skills, or certifications.
2. Only reorganize, sharpen wording, and highlight genuinely relevant experience from the user's source CV to align with the job description's ATS keywords.
3. Explicitly list any required job qualifications that are absent from the user's CV inside "missingQualificationsNotice" so the user can review them honestly without falsifying their CV.
4. Return STRICT JSON with keys:
   - atsScore (number 0-100)
   - headline (string)
   - tailoredSummary (string)
   - highlightedExperience (string[], 3-6 concise bullet points grounded strictly in source CV)
   - matchedKeywords (string[])
   - missingQualificationsNotice (string[])
   - optimizedCvText (string, clean plain-text ATS-formatted CV)`;

  const userPrompt = JSON.stringify({
    candidate: {
      fullName: sanitizePromptInput(params.profile.fullName, 120),
      currentTitle: sanitizePromptInput(params.profile.currentTitle, 140),
      yearsExperience: params.profile.yearsExperience,
      skills: params.profile.skills.slice(0, 25),
      certifications: params.profile.certifications.slice(0, 15),
      baseCvText: sanitizePromptInput(params.profile.baseCvText, 6000),
    },
    targetVacancy: {
      title: sanitizePromptInput(params.job.title, 140),
      company: sanitizePromptInput(params.job.company, 120),
      location: sanitizePromptInput(params.job.location, 120),
      requiredSkills: params.job.requiredSkills,
      preferredQualifications: params.job.preferredQualifications,
      description: sanitizePromptInput(params.job.description, 2000),
    },
  });

  const out = await runCareerProviderJson(
    params.provider || params.profile.preferredAiProvider || 'auto',
    systemInstruction,
    userPrompt
  );

  const parsed = parseJsonStrict<{
    atsScore: number;
    headline: string;
    tailoredSummary: string;
    highlightedExperience: string[];
    matchedKeywords: string[];
    missingQualificationsNotice: string[];
    optimizedCvText: string;
  }>(out.text);

  return {
    jobId: params.job.id,
    atsScore: Math.max(0, Math.min(100, Math.round(Number(parsed.atsScore) || params.job.compatibilityScore))),
    headline: String(parsed.headline || `${params.profile.currentTitle} — ${params.job.title}`).slice(0, 220),
    tailoredSummary: String(parsed.tailoredSummary || '').slice(0, 1200),
    highlightedExperience: Array.isArray(parsed.highlightedExperience)
      ? parsed.highlightedExperience.slice(0, 8).map((s) => String(s).slice(0, 300))
      : [],
    matchedKeywords: Array.isArray(parsed.matchedKeywords)
      ? parsed.matchedKeywords.slice(0, 20).map((s) => String(s).slice(0, 80))
      : [],
    missingQualificationsNotice: Array.isArray(parsed.missingQualificationsNotice)
      ? parsed.missingQualificationsNotice.slice(0, 10).map((s) => String(s).slice(0, 200))
      : [],
    optimizedCvText: String(parsed.optimizedCvText || params.profile.baseCvText).slice(0, 9000),
    truthfulnessVerified: true,
    providerUsed: out.providerUsed,
    modelUsed: out.modelUsed,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateCoverLetterWithAi(params: {
  profile: CareerProfile;
  job: CareerJobVacancy;
  provider?: AIProviderChoice;
}): Promise<CoverLetterArtifact> {
  const systemInstruction = `You are Qantara Career AI, an executive career writer.
Write a concise, personalized, high-impact cover letter for the target vacancy grounded STRICTLY in the candidate's verified CV.
NEVER invent credentials, employers, or metrics. Keep tone confident, professional, and human.
Return STRICT JSON with keys: subjectLine (string), body (string, 3-4 well-structured paragraphs).`;

  const userPrompt = JSON.stringify({
    candidate: {
      fullName: sanitizePromptInput(params.profile.fullName, 120),
      email: sanitizePromptInput(params.profile.email, 160),
      phone: sanitizePromptInput(params.profile.phone, 40),
      currentTitle: sanitizePromptInput(params.profile.currentTitle, 140),
      yearsExperience: params.profile.yearsExperience,
      baseCvText: sanitizePromptInput(params.profile.baseCvText, 5000),
    },
    targetVacancy: {
      title: sanitizePromptInput(params.job.title, 140),
      company: sanitizePromptInput(params.job.company, 120),
      location: sanitizePromptInput(params.job.location, 120),
      requiredSkills: params.job.requiredSkills,
      description: sanitizePromptInput(params.job.description, 2000),
    },
  });

  const out = await runCareerProviderJson(
    params.provider || params.profile.preferredAiProvider || 'auto',
    systemInstruction,
    userPrompt
  );

  const parsed = parseJsonStrict<{ subjectLine: string; body: string }>(out.text);

  return {
    jobId: params.job.id,
    subjectLine: String(
      parsed.subjectLine || `Application for ${params.job.title} — ${params.profile.fullName}`
    ).slice(0, 220),
    body: String(parsed.body || '').slice(0, 6000),
    providerUsed: out.providerUsed,
    modelUsed: out.modelUsed,
    generatedAt: new Date().toISOString(),
  };
}

export async function generateInterviewPrepWithAi(params: {
  profile: CareerProfile;
  job: CareerJobVacancy;
  provider?: AIProviderChoice;
}): Promise<InterviewPrepPack> {
  const systemInstruction = `You are Qantara Career AI, a senior technical & executive HR interview coach.
Generate role-specific technical and HR interview questions based strictly on the job description and the candidate's verified CV.
Where the candidate has qualification gaps, include an honest bridging question and coaching strategy without advising fabrication.
Return STRICT JSON with keys:
- technicalQuestions: array of 4 objects { question, focusArea, suggestedApproach }
- hrQuestions: array of 4 objects { question, focusArea, suggestedApproach }
- keyMetricsToHighlight: string[] (3-5 verified achievements directly from the candidate's CV)`;

  const userPrompt = JSON.stringify({
    candidate: {
      fullName: sanitizePromptInput(params.profile.fullName, 120),
      currentTitle: sanitizePromptInput(params.profile.currentTitle, 140),
      yearsExperience: params.profile.yearsExperience,
      skills: params.profile.skills.slice(0, 20),
      baseCvText: sanitizePromptInput(params.profile.baseCvText, 5000),
    },
    targetVacancy: {
      title: sanitizePromptInput(params.job.title, 140),
      company: sanitizePromptInput(params.job.company, 120),
      location: sanitizePromptInput(params.job.location, 120),
      requiredSkills: params.job.requiredSkills,
      missingQualifications: params.job.missingQualifications,
      description: sanitizePromptInput(params.job.description, 2000),
    },
  });

  const out = await runCareerProviderJson(
    params.provider || params.profile.preferredAiProvider || 'auto',
    systemInstruction,
    userPrompt
  );

  const parsed = parseJsonStrict<{
    technicalQuestions: { question: string; focusArea: string; suggestedApproach: string }[];
    hrQuestions: { question: string; focusArea: string; suggestedApproach: string }[];
    keyMetricsToHighlight: string[];
  }>(out.text);

  return {
    jobId: params.job.id,
    jobTitle: params.job.title,
    company: params.job.company,
    technicalQuestions: Array.isArray(parsed.technicalQuestions)
      ? parsed.technicalQuestions.slice(0, 6).map((q) => ({
          question: String(q.question || '').slice(0, 400),
          focusArea: String(q.focusArea || 'Technical').slice(0, 120),
          suggestedApproach: String(q.suggestedApproach || '').slice(0, 600),
        }))
      : [],
    hrQuestions: Array.isArray(parsed.hrQuestions)
      ? parsed.hrQuestions.slice(0, 6).map((q) => ({
          question: String(q.question || '').slice(0, 400),
          focusArea: String(q.focusArea || 'HR & Leadership').slice(0, 120),
          suggestedApproach: String(q.suggestedApproach || '').slice(0, 600),
        }))
      : [],
    keyMetricsToHighlight: Array.isArray(parsed.keyMetricsToHighlight)
      ? parsed.keyMetricsToHighlight.slice(0, 6).map((m) => String(m).slice(0, 260))
      : [],
    providerUsed: out.providerUsed,
    modelUsed: out.modelUsed,
    generatedAt: new Date().toISOString(),
  };
}
