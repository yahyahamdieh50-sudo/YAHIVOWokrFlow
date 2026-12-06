import { GoogleGenAI } from '@google/genai';
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import {
  buildWebVttSubtitles,
  PRESENTER_POSTER_URL,
  SEGMENT_DURATION_SECONDS,
  TOTAL_WELCOME_SEGMENTS,
  TOTAL_WELCOME_TOUR_SECONDS,
  WELCOME_VIDEO_CONTENT,
  type WelcomeVideoChapter,
  type WelcomeVideoContent,
  type WelcomeVideoLang,
} from '../src/lib/welcomeVideoTimeline.ts';

export {
  buildWebVttSubtitles,
  PRESENTER_POSTER_URL,
  TOTAL_WELCOME_SEGMENTS,
  TOTAL_WELCOME_TOUR_SECONDS,
  WELCOME_VIDEO_CONTENT,
  type WelcomeVideoChapter,
  type WelcomeVideoContent,
  type WelcomeVideoLang,
};

const execFileAsync = promisify(execFile);

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');
const MEDIA_DIR = path.join(ROOT_DIR, 'src', 'assets', 'media');
const DIST_MEDIA_DIR = path.join(ROOT_DIR, 'dist', 'src', 'assets', 'media');
const IMAGES_DIR = path.join(ROOT_DIR, 'src', 'assets', 'images');
const POSTER_FILE = 'welcome_presenter_studio_1796549430406.jpg';
const LEAD_SILENCE_SEC = 0.35;

/**
 * Secondary mid-segment screenshots so the dashboard visual crossfades at the exact
 * moment the presenter transitions from one topic to the next inside multi-topic chapters:
 * - Seg 4 (60-75s): Unified Inbox -> Shopify Orders & Delivery
 * - Seg 5 (75-90s): Ad Studio -> Sales & Profit Reports
 */
const SEGMENT_VISUAL_STAGES: Record<
  number,
  { primary: string; secondary?: string; switchRatioEn?: number; switchRatioAr?: number }
> = {
  0: { primary: 'dash_overview.jpg' },
  1: { primary: 'dash_onboarding.jpg' },
  2: { primary: 'dash_integrations.jpg' },
  3: { primary: 'dash_automation.jpg' },
  4: { primary: 'dash_inbox.jpg', secondary: 'dash_orders.jpg', switchRatioEn: 0.68, switchRatioAr: 0.54 },
  5: { primary: 'dash_ad_studio.jpg', secondary: 'dash_analytics.jpg', switchRatioEn: 0.61, switchRatioAr: 0.60 },
  6: { primary: 'dash_career.jpg' },
  7: { primary: 'dash_orders.jpg' },
};

interface MediaDurationCacheEntry {
  mtimeMs: number;
  durationSec: number;
}

interface WalkthroughMetaSidecar {
  hasStudioVoiceover: boolean;
  hasLivePresenter?: boolean;
  voiceSyncedLipTiming?: boolean;
  voiceName?: string;
  updatedAt: string;
}

export interface WelcomeGenerationProgress {
  inProgress: boolean;
  completedSegments: number;
  totalSegments: number;
  currentSegmentLabel: string | null;
  startedAt: string | null;
  lastError: string | null;
}

const mediaDurationCache = new Map<string, MediaDurationCacheEntry>();
const generationProgressByLang: Record<WelcomeVideoLang, WelcomeGenerationProgress> = {
  en: {
    inProgress: false,
    completedSegments: 0,
    totalSegments: TOTAL_WELCOME_SEGMENTS,
    currentSegmentLabel: null,
    startedAt: null,
    lastError: null,
  },
  ar: {
    inProgress: false,
    completedSegments: 0,
    totalSegments: TOTAL_WELCOME_SEGMENTS,
    currentSegmentLabel: null,
    startedAt: null,
    lastError: null,
  },
};

function getPrimaryWalkthroughFilename(lang: WelcomeVideoLang): string {
  return `yahivoworkflow-walkthrough-${lang}.mp4`;
}

function getPresenterFilename(lang: WelcomeVideoLang): string {
  return `welcome-presenter-${lang}.mp4`;
}

function getMetaSidecarPath(lang: WelcomeVideoLang): string {
  return path.join(MEDIA_DIR, `yahivoworkflow-walkthrough-${lang}.meta.json`);
}

function readMetaSidecar(lang: WelcomeVideoLang): WalkthroughMetaSidecar | null {
  try {
    const p = getMetaSidecarPath(lang);
    if (!fs.existsSync(p)) return null;
    return JSON.parse(fs.readFileSync(p, 'utf8')) as WalkthroughMetaSidecar;
  } catch {
    return null;
  }
}

function writeMetaSidecar(lang: WelcomeVideoLang, meta: WalkthroughMetaSidecar): void {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  fs.writeFileSync(getMetaSidecarPath(lang), JSON.stringify(meta, null, 2), 'utf8');
}

export function getWelcomeVideoFilePath(lang: WelcomeVideoLang): string | null {
  const candidates = [
    path.join(MEDIA_DIR, getPrimaryWalkthroughFilename(lang)),
    path.join(DIST_MEDIA_DIR, getPrimaryWalkthroughFilename(lang)),
    path.join(MEDIA_DIR, getPresenterFilename(lang)),
    path.join(DIST_MEDIA_DIR, getPresenterFilename(lang)),
    path.join(MEDIA_DIR, getPrimaryWalkthroughFilename('en')),
    path.join(DIST_MEDIA_DIR, getPrimaryWalkthroughFilename('en')),
  ];
  for (const candidate of candidates) {
    if (fs.existsSync(candidate)) {
      return candidate;
    }
  }
  return null;
}

function hasDedicatedLanguageVideo(lang: WelcomeVideoLang): boolean {
  return (
    fs.existsSync(path.join(MEDIA_DIR, getPrimaryWalkthroughFilename(lang))) ||
    fs.existsSync(path.join(DIST_MEDIA_DIR, getPrimaryWalkthroughFilename(lang)))
  );
}

async function probeMediaDurationSec(filePath: string, fallbackSec: number): Promise<number> {
  try {
    const stat = fs.statSync(filePath);
    const cached = mediaDurationCache.get(filePath);
    if (cached && cached.mtimeMs === stat.mtimeMs) {
      return cached.durationSec;
    }
    const { stdout } = await execFileAsync('ffprobe', [
      '-v',
      'error',
      '-show_entries',
      'format=duration',
      '-of',
      'default=noprint_wrappers=1:nokey=1',
      filePath,
    ]);
    const parsed = Number.parseFloat(stdout.trim());
    const durationSec = Number.isFinite(parsed) && parsed > 0 ? Math.round(parsed * 100) / 100 : fallbackSec;
    mediaDurationCache.set(filePath, { mtimeMs: stat.mtimeMs, durationSec });
    return durationSec;
  } catch {
    return fallbackSec;
  }
}

export async function getWelcomeVideoStatus(lang: WelcomeVideoLang) {
  const filePath = getWelcomeVideoFilePath(lang);
  const content = WELCOME_VIDEO_CONTENT[lang];
  const sidecar = readMetaSidecar(lang);
  let generatedAt: string | null = null;
  let sizeBytes = 0;
  let videoDurationSec = 0;

  if (filePath) {
    try {
      const stat = fs.statSync(filePath);
      generatedAt = stat.mtime.toISOString();
      sizeBytes = stat.size;
      videoDurationSec = Math.round((await probeMediaDurationSec(filePath, TOTAL_WELCOME_TOUR_SECONDS)) * 10) / 10;
    } catch {
      // Ignore stat failure
    }
  }

  const liveMasterExists = fs.existsSync(path.join(MEDIA_DIR, 'welcome-en.mp4'));
  const activePosterUrl = liveMasterExists
    ? '/src/assets/images/welcome_presenter_1796155987326.jpg'
    : PRESENTER_POSTER_URL;

  return {
    available: Boolean(filePath && sizeBytes > 0),
    language: lang,
    availableLanguages: {
      en: hasDedicatedLanguageVideo('en'),
      ar: hasDedicatedLanguageVideo('ar'),
    },
    streamUrl: `/api/welcome-video/stream/${lang}${generatedAt ? `?v=${encodeURIComponent(generatedAt)}` : ''}`,
    subtitlesUrl: `/api/welcome-video/subtitles/${lang}.vtt`,
    posterUrl: activePosterUrl,
    presenterPosterUrl: PRESENTER_POSTER_URL,
    headline: content.headline,
    subheadline: content.subheadline,
    script: content.script,
    chapters: content.chapters,
    segments: content.segments,
    videoDurationSec,
    targetDurationSec: TOTAL_WELCOME_TOUR_SECONDS,
    isFullTwoMinuteVideo: videoDurationSec >= 90,
    hasStudioVoiceover: Boolean(sidecar?.hasStudioVoiceover),
    hasLivePresenter: Boolean(sidecar?.hasLivePresenter),
    voiceSyncedLipTiming: Boolean(sidecar?.voiceSyncedLipTiming),
    generationProgress: generationProgressByLang[lang],
    generatedAt,
    sizeBytes,
  };
}

function getGeminiApiKey(): string {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    throw new Error(
      'GEMINI_API_KEY is not configured on the server. Add GEMINI_API_KEY in Settings > Secrets.'
    );
  }
  return apiKey;
}

function getGeminiTtsClient(): GoogleGenAI {
  return new GoogleGenAI({
    apiKey: getGeminiApiKey(),
    apiVersion: 'v1beta',
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function saveVideoToDisk(filename: string, buffer: Buffer): string {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const outPath = path.join(MEDIA_DIR, filename);
  fs.writeFileSync(outPath, buffer);
  mediaDurationCache.delete(outPath);

  if (fs.existsSync(path.join(ROOT_DIR, 'dist'))) {
    fs.mkdirSync(DIST_MEDIA_DIR, { recursive: true });
    fs.writeFileSync(path.join(DIST_MEDIA_DIR, filename), buffer);
  }
  return outPath;
}

function escapeAssText(text: string): string {
  return text.replace(/\\/g, '\\\\').replace(/\{/g, '\\{').replace(/\}/g, '\\}').replace(/\r?\n/g, ' ');
}

function escapeFilterPath(filePath: string): string {
  return filePath.replace(/\\/g, '/').replace(/:/g, '\\:').replace(/'/g, "\\'");
}

async function extractVideoBuffer(
  interaction: { output_video?: { data?: string; uri?: string } | null }
): Promise<Buffer> {
  const videoPart = interaction.output_video;
  if (videoPart?.data) {
    return Buffer.from(videoPart.data, 'base64');
  }
  if (videoPart?.uri) {
    const apiKey = getGeminiApiKey();
    const dlUrl = videoPart.uri.includes('?')
      ? `${videoPart.uri}&key=${encodeURIComponent(apiKey)}`
      : `${videoPart.uri}?key=${encodeURIComponent(apiKey)}`;
    const res = await fetch(dlUrl);
    if (!res.ok) {
      throw new Error(`Failed to download generated video (HTTP ${res.status}).`);
    }
    return Buffer.from(await res.arrayBuffer());
  }
  throw new Error('Gemini video generation completed without returning video data.');
}

async function ensureTalkingPresenterClips(forceRegenerate = false): Promise<[string, string]> {
  fs.mkdirSync(MEDIA_DIR, { recursive: true });
  const clip1Path = path.join(MEDIA_DIR, 'presenter-studio-clip-1.mp4');
  const clip2Path = path.join(MEDIA_DIR, 'presenter-studio-clip-2.mp4');
  const existingMasterPath = path.join(MEDIA_DIR, 'welcome-en.mp4');

  if (!forceRegenerate && fs.existsSync(clip1Path) && fs.existsSync(clip2Path)) {
    const d1 = await probeMediaDurationSec(clip1Path, 0);
    const d2 = await probeMediaDurationSec(clip2Path, 0);
    if (d1 >= 10 && d2 >= 10) {
      return [clip1Path, clip2Path];
    }
  }

  if (!forceRegenerate && fs.existsSync(existingMasterPath)) {
    const masterDur = await probeMediaDurationSec(existingMasterPath, 0);
    if (masterDur >= 10) {
      return [existingMasterPath, existingMasterPath];
    }
  }

  const posterPath = path.join(IMAGES_DIR, POSTER_FILE);
  if (!fs.existsSync(posterPath)) {
    throw new Error(`Presenter studio portrait not found: ${POSTER_FILE}`);
  }
  const posterBase64 = fs.readFileSync(posterPath).toString('base64');
  const ai = getGeminiTtsClient();

  const clipPrompts = [
    {
      outPath: clip1Path,
      prompt:
        'Photorealistic commercial studio video of this exact attractive, warm woman in her cream white blazer sitting at her light wooden desk in a bright modern office studio. She looks directly into the camera with engaging eye contact, smiles naturally, and speaks clearly and expressively with smooth natural lip movement, natural blinking, gentle head nods, and poised open hand gestures as she welcomes viewers to a modern software platform. Locked tripod medium shot, soft natural daylight, crisp focus, no on-screen text.',
    },
    {
      outPath: clip2Path,
      prompt:
        'Photorealistic commercial studio video of the exact same attractive, confident woman in her cream white blazer seated at her light wooden desk in the same bright modern studio. She looks warmly into the camera and speaks continuously in an upbeat, friendly conversational tone with natural mouth articulation, warm smiles, natural blinking, subtle head movement, and calm explanatory hand gestures while guiding viewers through a live dashboard demo. Locked tripod medium shot, soft daylight, crisp focus, no on-screen text.',
    },
  ];

  for (let i = 0; i < clipPrompts.length; i += 1) {
    const item = clipPrompts[i];
    if (!forceRegenerate && fs.existsSync(item.outPath)) {
      const dur = await probeMediaDurationSec(item.outPath, 0);
      if (dur >= 10) continue;
    }

    const interaction = await ai.interactions.create(
      {
        model: 'gemini-omni-1.2-flash',
        input: [
          { type: 'image', mime_type: 'image/jpeg', data: posterBase64 },
          { type: 'text', text: item.prompt },
        ],
        background: false,
        store: false,
        stream: false,
        response_format: {
          type: 'video',
          aspect_ratio: '16:9',
          duration: '15s',
          resolution: '720p',
        },
      },
      { timeout: 300000 }
    );

    const buf = await extractVideoBuffer(interaction);
    fs.writeFileSync(item.outPath, buf);
    mediaDurationCache.delete(item.outPath);
  }

  return [clip1Path, clip2Path];
}

/**
 * Synthesizes one 15-second segment's clean, zero-repetition female studio voiceover
 * (en-US-AvaNeural for English, ar-SA-ZariyahNeural for Arabic, or Gemini Kore TTS when funded)
 * and returns the exact effective active-speech duration so the presenter's mouth & smile
 * synchronize directly with when she starts and stops speaking.
 */
async function synthesizeSegmentVoiceoverWav(
  ttsAi: GoogleGenAI | null,
  lang: WelcomeVideoLang,
  spokenScript: string,
  tmpDir: string,
  segmentIndex: number
): Promise<{
  wavPath: string;
  rawSpeechDurationSec: number;
  effectiveSpeechDurationSec: number;
  voiceLabel: string;
}> {
  const cleanText = spokenScript.trim();
  const cleanWavPath = path.join(tmpDir, `clean-${segmentIndex}.wav`);
  const finalSegWavPath = path.join(tmpDir, `seg-${segmentIndex}.wav`);
  let voiceLabel = 'Kore (Gemini Studio TTS)';
  let synthesized = false;

  if (ttsAi) {
    try {
      const style =
        lang === 'ar'
          ? 'Warm, natural, clear, confident female commercial studio presenter speaking Modern Standard Arabic at a steady conversational pace'
          : 'Warm, natural, clear, confident female commercial studio presenter speaking American English at a steady, engaging conversational pace';

      const response = await ttsAi.models.generateContent({
        model: 'gemini-3.8-flash-lite-tts',
        contents: [
          {
            role: 'user',
            parts: [
              {
                text: cleanText,
                speechMetadata: { style },
              } as unknown as { text: string },
            ],
          },
        ],
        config: {
          responseModalities: ['AUDIO'],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: { voiceName: 'Kore' },
            },
          },
        },
      });

      const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
      if (base64Audio) {
        const audioBytes = Buffer.from(base64Audio, 'base64');
        const isRiffWav =
          audioBytes.length >= 12 &&
          audioBytes.subarray(0, 4).toString('ascii') === 'RIFF' &&
          audioBytes.subarray(8, 12).toString('ascii') === 'WAVE';

        const rawPath = path.join(tmpDir, `raw-${segmentIndex}.${isRiffWav ? 'wav' : 'pcm'}`);
        fs.writeFileSync(rawPath, audioBytes);

        const decodeArgs = isRiffWav
          ? ['-y', '-i', rawPath, '-ar', '48000', '-ac', '2', cleanWavPath]
          : ['-y', '-f', 's16le', '-ar', '24000', '-ac', '1', '-i', rawPath, '-ar', '48000', '-ac', '2', cleanWavPath];

        await execFileAsync('ffmpeg', decodeArgs);
        synthesized = true;
      }
    } catch {
      synthesized = false;
    }
  }

  if (!synthesized) {
    const neuralVoice = lang === 'ar' ? 'ar-SA-ZariyahNeural' : 'en-US-AvaNeural';
    const rateArg = lang === 'ar' ? '+6%' : '+4%';
    const cacheDir = path.join(os.tmpdir(), 'yahivo-neural-tts-cache');
    fs.mkdirSync(cacheDir, { recursive: true });
    let hash = 2166136261;
    const keyStr = `${neuralVoice}|${rateArg}|${cleanText}`;
    for (let k = 0; k < keyStr.length; k += 1) {
      hash ^= keyStr.charCodeAt(k);
      hash = Math.imul(hash, 16777619);
    }
    const cachedMp3 = path.join(cacheDir, `seg-${(hash >>> 0).toString(16)}.mp3`);

    if (!fs.existsSync(cachedMp3) || fs.statSync(cachedMp3).size < 1024) {
      let lastErr: unknown = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        if (attempt > 0) {
          await new Promise((r) => setTimeout(r, 2500 * attempt));
        } else if (segmentIndex > 0) {
          await new Promise((r) => setTimeout(r, 1500));
        }
        try {
          await execFileAsync(
            'npx',
            ['--yes', 'node-edge-tts', '-v', neuralVoice, '-r', rateArg, '-t', cleanText, '-f', cachedMp3],
            { timeout: 45000 }
          );
          if (fs.existsSync(cachedMp3) && fs.statSync(cachedMp3).size >= 1024) {
            lastErr = null;
            break;
          }
        } catch (err) {
          lastErr = err;
        }
      }
      if (lastErr || !fs.existsSync(cachedMp3) || fs.statSync(cachedMp3).size < 1024) {
        throw lastErr instanceof Error
          ? lastErr
          : new Error(`Neural studio voiceover failed on segment ${segmentIndex + 1}.`);
      }
    }

    await execFileAsync('ffmpeg', ['-y', '-i', cachedMp3, '-ar', '48000', '-ac', '2', cleanWavPath]);
    voiceLabel = `${neuralVoice} (Studio Neural Voice)`;
  }

  const rawSpeechDurationSec = await probeMediaDurationSec(cleanWavPath, 12.0);
  const maxAllowedSec = SEGMENT_DURATION_SECONDS - LEAD_SILENCE_SEC - 0.55; // Leave >=0.55s closing smile

  let effectiveSpeechDurationSec = rawSpeechDurationSec;
  const filters: string[] = [];
  if (rawSpeechDurationSec > maxAllowedSec) {
    const ratio = Math.min(1.25, rawSpeechDurationSec / maxAllowedSec);
    filters.push(`atempo=${ratio.toFixed(3)}`);
    effectiveSpeechDurationSec = rawSpeechDurationSec / ratio;
  }
  const delayMs = Math.round(LEAD_SILENCE_SEC * 1000);
  filters.push(`adelay=${delayMs}|${delayMs}`);
  filters.push(`apad=whole_dur=${SEGMENT_DURATION_SECONDS}`);

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    cleanWavPath,
    '-af',
    filters.join(','),
    '-t',
    String(SEGMENT_DURATION_SECONDS),
    '-ar',
    '48000',
    '-ac',
    '2',
    finalSegWavPath,
  ]);

  return {
    wavPath: finalSegWavPath,
    rawSpeechDurationSec,
    effectiveSpeechDurationSec: Math.max(6.0, Math.min(maxAllowedSec, effectiveSpeechDurationSec)),
    voiceLabel,
  };
}

async function generateCleanAmbientBedWav(tmpDir: string, durationSec: number): Promise<string> {
  const bedPath = path.join(tmpDir, 'ambient-bed.wav');
  await execFileAsync('ffmpeg', [
    '-y',
    '-f',
    'lavfi',
    '-i',
    `aevalsrc=0.18*sin(2*PI*261.63*t)+0.14*sin(2*PI*329.63*t)+0.12*sin(2*PI*392.00*t)+0.09*sin(2*PI*493.88*t)+0.08*sin(2*PI*130.81*t):s=48000:d=${durationSec}`,
    '-af',
    `lowpass=f=750,volume=0.14,afade=t=in:st=0:d=2.5,afade=t=out:st=${Math.max(1, durationSec - 3)}:d=3`,
    '-ac',
    '2',
    bedPath,
  ]);
  return bedPath;
}

/**
 * Generates an ASS subtitle overlay file using libass + HarfBuzz + Noto Sans Arabic
 * so BOTH English (LTR) and Arabic (connected RTL calligraphy with BiDi marks)
 * render with crisp broadcast typography and zero broken or disconnected Arabic glyphs.
 */
function buildSegmentOverlayAss(
  tmpDir: string,
  segIndex: number,
  lang: WelcomeVideoLang,
  isFullScreenPresenter: boolean,
  slideTitle: string,
  slideSubtitle: string
): string {
  const isAr = lang === 'ar';
  const wrapRtl = (s: string) => (isAr ? `\u202B${s}\u202C` : s);
  const partNum = `0${segIndex + 1}`;
  const brandLabel = isAr ? wrapRtl('YahivoWorkflow · العربية') : 'YahivoWorkflow';
  const headerTitle = isAr
    ? wrapRtl(`${partNum} · ${escapeAssText(slideTitle)}`)
    : `${partNum}  ${escapeAssText(slideTitle)}`;
  const bottomSubtitle = wrapRtl(escapeAssText(slideSubtitle.slice(0, 108)));
  const hostBadge = isAr ? wrapRtl('دليل الجولة التعريفية') : 'Product Walkthrough Guide';
  const fontName = 'Noto Sans Arabic';

  let stylesBlock = '';
  let dialogueBlock = '';

  if (isFullScreenPresenter) {
    // Full-screen lower-third banner (y=604..720)
    const align = isAr ? 3 : 1; // 3 = bottom-right (RTL), 1 = bottom-left (LTR)
    stylesBlock = [
      `Style: Brand,${fontName},20,&H00FDCA93,&H00FFFFFF,&H000F172A,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,${align},44,44,86,1`,
      `Style: Title,${fontName},32,&H00FFFFFF,&H00FFFFFF,&H000F172A,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,${align},44,44,46,1`,
      `Style: Sub,${fontName},21,&H00E2E8F0,&H00FFFFFF,&H000F172A,&H00000000,0,0,0,0,100,100,0,0,1,0,0,${align},44,44,16,1`,
    ].join('\n');
    dialogueBlock = [
      `Dialogue: 0,0:00:00.00,0:00:15.00,Brand,,0,0,0,,${brandLabel}`,
      `Dialogue: 0,0:00:00.00,0:00:15.00,Title,,0,0,0,,${headerTitle}`,
      `Dialogue: 0,0:00:00.00,0:00:15.00,Sub,,0,0,0,,${bottomSubtitle}`,
    ].join('\n');
  } else {
    // Split-screen broadcast header (y=0..68), presenter nameplate (x=884..1256, y=570..616), and bottom bar (y=638..720)
    const brandAlign = isAr ? 9 : 7; // 9=top-right, 7=top-left
    const titleAlign = isAr ? 7 : 9; // opposite side of top bar
    const subAlign = isAr ? 3 : 1; // 3=bottom-right, 1=bottom-left
    stylesBlock = [
      `Style: HeaderBrand,${fontName},25,&H00FFFFFF,&H00FFFFFF,&H000F172A,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,${brandAlign},32,32,19,1`,
      `Style: HeaderTitle,${fontName},23,&H00FDCA93,&H00FFFFFF,&H000F172A,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,${titleAlign},32,32,21,1`,
      `Style: HostName,${fontName},19,&H00F8FAFC,&H00FFFFFF,&H000F172A,&H00000000,-1,0,0,0,100,100,0,0,1,0,0,2,884,24,116,1`,
      `Style: BottomSub,${fontName},22,&H00F1F5F9,&H00FFFFFF,&H000F172A,&H00000000,0,0,0,0,100,100,0,0,1,0,0,${subAlign},32,32,26,1`,
    ].join('\n');
    dialogueBlock = [
      `Dialogue: 0,0:00:00.00,0:00:15.00,HeaderBrand,,0,0,0,,${brandLabel}`,
      `Dialogue: 0,0:00:00.00,0:00:15.00,HeaderTitle,,0,0,0,,${headerTitle}`,
      `Dialogue: 0,0:00:00.00,0:00:15.00,HostName,,0,0,0,,${hostBadge}`,
      `Dialogue: 0,0:00:00.00,0:00:15.00,BottomSub,,0,0,0,,${bottomSubtitle}`,
    ].join('\n');
  }

  const assContent = [
    '[Script Info]',
    'ScriptType: v4.00+',
    'PlayResX: 1280',
    'PlayResY: 720',
    'WrapStyle: 2',
    'ScaledBorderAndShadow: yes',
    '',
    '[V4+ Styles]',
    'Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding',
    stylesBlock,
    '',
    '[Events]',
    'Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text',
    dialogueBlock,
    '',
  ].join('\n');

  const assPath = path.join(tmpDir, `overlay-${lang}-${segIndex}.ass`);
  fs.writeFileSync(assPath, assContent, 'utf8');
  return assPath;
}

/**
 * Builds a 15-second voice-synchronized presenter video stream from the master studio clip:
 * - Pre-speech (0.00s -> 0.35s): calm closed-mouth smile before her first word
 * - Active speech (0.35s -> 0.35 + effectiveSpeechDurationSec): live talking & gesturing
 *   frames time-mapped to the exact spoken duration so mouth movement starts & finishes with audio
 * - Post-speech (end of speech -> 15.00s): calm closed-mouth warm studio smile with zero silent lip motion
 */
async function buildVoiceSyncedPresenterTrack(
  presenterClipPath: string,
  effectiveSpeechDurationSec: number,
  segIndex: number,
  tmpDir: string
): Promise<string> {
  const outPath = path.join(tmpDir, `presenter-synced-${segIndex}.mp4`);
  const leadDur = LEAD_SILENCE_SEC;
  const talkDur = Math.max(6.0, Math.min(SEGMENT_DURATION_SECONDS - leadDur - 0.45, effectiveSpeechDurationSec));
  const tailDur = Math.max(0.45, SEGMENT_DURATION_SECONDS - leadDur - talkDur);

  // In welcome-en.mp4 (15.04s):
  //   0.22s..14.30s = continuous active speaking & hand gestures (14.08s span)
  //   14.48s..14.98s = calm closed-mouth warm smile at desk (0.50s span)
  // Vary starting phase slightly inside the speaking window on middle segments for fresh posture
  const clipDur = await probeMediaDurationSec(presenterClipPath, 15.0);
  const smileStart = Math.max(0, clipDur - 0.26);
  const smileEnd = Math.max(smileStart + 0.18, clipDur - 0.04);
  const smileSpan = smileEnd - smileStart;

  const talkSrcStart = segIndex === 0 || segIndex === TOTAL_WELCOME_SEGMENTS - 1 ? 0.22 : 0.22 + ((segIndex * 1.1) % 2.2);
  const talkSrcEnd = Math.min(clipDur - 0.55, 14.42);
  const talkSrcSpan = Math.max(8.0, talkSrcEnd - talkSrcStart);

  const leadScale = leadDur / smileSpan;
  const talkScale = talkDur / talkSrcSpan;
  const tailScale = tailDur / smileSpan;

  const filterComplex = [
    `[0:v]split=3[vlead][vtalk][vtail]`,
    `[vlead]trim=start=${smileStart.toFixed(3)}:end=${smileEnd.toFixed(3)},setpts=${leadScale.toFixed(4)}*(PTS-STARTPTS),fps=24,setsar=1[p0]`,
    `[vtalk]trim=start=${talkSrcStart.toFixed(3)}:end=${talkSrcEnd.toFixed(3)},setpts=${talkScale.toFixed(4)}*(PTS-STARTPTS),fps=24,setsar=1[p1]`,
    `[vtail]trim=start=${smileStart.toFixed(3)}:end=${smileEnd.toFixed(3)},setpts=${tailScale.toFixed(4)}*(PTS-STARTPTS),fps=24,setsar=1[p2]`,
    `[p0][p1][p2]concat=n=3:v=1:a=0,fps=24,trim=duration=${SEGMENT_DURATION_SECONDS},setpts=PTS-STARTPTS[vout]`,
  ].join(';');

  await execFileAsync('ffmpeg', [
    '-y',
    '-i',
    presenterClipPath,
    '-filter_complex',
    filterComplex,
    '-map',
    '[vout]',
    '-t',
    String(SEGMENT_DURATION_SECONDS),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'ultrafast',
    '-crf',
    '18',
    '-pix_fmt',
    'yuv420p',
    outPath,
  ]);
  return outPath;
}

/**
 * Renders one 15-second 1280x720 24fps walkthrough segment with:
 * - Voice-synced talking presenter (closed mouth during silence, expressive speaking during voice)
 * - Exact mid-segment dashboard visual crossfades matching the spoken topic (e.g. Inbox -> Orders, Ad Studio -> Profit Reports)
 * - Native HarfBuzz/libass typography supporting both English (LTR) and connected Arabic (RTL)
 */
async function renderPresenterWalkthroughSegment(
  segIndex: number,
  lang: WelcomeVideoLang,
  presenterClipPath: string,
  effectiveSpeechDurationSec: number,
  slideTitle: string,
  slideSubtitle: string,
  screenshotAsset: string,
  tmpDir: string
): Promise<string> {
  const outPath = path.join(tmpDir, `vid-seg-${lang}-${segIndex}.mp4`);
  const isFullScreenPresenter = segIndex === 0 || segIndex === TOTAL_WELCOME_SEGMENTS - 1;
  const isWelcomeMaster = path.basename(presenterClipPath) === 'welcome-en.mp4';

  const syncedPresenterPath = await buildVoiceSyncedPresenterTrack(
    presenterClipPath,
    effectiveSpeechDurationSec,
    segIndex,
    tmpDir
  );

  const assPath = buildSegmentOverlayAss(
    tmpDir,
    segIndex,
    lang,
    isFullScreenPresenter,
    slideTitle,
    slideSubtitle
  );
  const safeAssPath = escapeFilterPath(assPath);

  if (isFullScreenPresenter) {
    const filter = [
      `[0:v]scale=1280:720:force_original_aspect_ratio=increase,crop=1280:720,fps=24,setsar=1`,
      `drawbox=x=0:y=600:w=1280:h=120:color=0x0F172A@0.86:t=fill`,
      `drawbox=x=0:y=600:w=1280:h=3:color=0x2563EB@1.0:t=fill`,
      `ass='${safeAssPath}'`,
      `fade=t=in:st=0:d=0.32,fade=t=out:st=${SEGMENT_DURATION_SECONDS - 0.32}:d=0.32[vout]`,
    ].join(',');

    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      syncedPresenterPath,
      '-filter_complex',
      filter,
      '-map',
      '[vout]',
      '-t',
      String(SEGMENT_DURATION_SECONDS),
      '-an',
      '-c:v',
      'libx264',
      '-preset',
      'fast',
      '-crf',
      '20',
      '-pix_fmt',
      'yuv420p',
      outPath,
    ]);
    return outPath;
  }

  const stageSpec = SEGMENT_VISUAL_STAGES[segIndex] || { primary: screenshotAsset };
  const primaryPath = path.join(IMAGES_DIR, stageSpec.primary);
  const fallbackShot = path.join(IMAGES_DIR, 'dash_overview.jpg');
  const activePrimary = fs.existsSync(primaryPath) ? primaryPath : fallbackShot;

  const secondaryCandidate = stageSpec.secondary ? path.join(IMAGES_DIR, stageSpec.secondary) : null;
  const hasSecondary = Boolean(secondaryCandidate && fs.existsSync(secondaryCandidate));
  const ratio = lang === 'ar' ? (stageSpec.switchRatioAr ?? 0.56) : (stageSpec.switchRatioEn ?? 0.62);
  const switchAt = Math.max(3.5, Math.min(SEGMENT_DURATION_SECONDS - 3.0, LEAD_SILENCE_SEC + effectiveSpeechDurationSec * ratio));

  const hostCropExpr = isWelcomeMaster ? 'crop=372:528:355:0' : 'crop=372:528:(iw-372)/2:0';

  const inputArgs: string[] = [
    '-y',
    '-i',
    syncedPresenterPath,
    '-loop',
    '1',
    '-t',
    String(SEGMENT_DURATION_SECONDS),
    '-i',
    activePrimary,
  ];
  if (hasSecondary && secondaryCandidate) {
    inputArgs.push('-loop', '1', '-t', String(SEGMENT_DURATION_SECONDS), '-i', secondaryCandidate);
  }

  const dashStageFilter = hasSecondary
    ? [
        `[1:v]scale=844:528:force_original_aspect_ratio=decrease,pad=844:528:(ow-iw)/2:(oh-ih)/2:color=0xFFFFFF,fps=24,setsar=1,format=yuva420p[d1]`,
        `[2:v]scale=844:528:force_original_aspect_ratio=decrease,pad=844:528:(ow-iw)/2:(oh-ih)/2:color=0xFFFFFF,fps=24,setsar=1,format=yuva420p,fade=t=in:st=${switchAt.toFixed(1)}:d=0.45:alpha=1[d2]`,
        `[d1][d2]overlay=0:0:format=auto,format=yuv420p[dash]`,
      ]
    : [
        `[1:v]scale=844:528:force_original_aspect_ratio=decrease,pad=844:528:(ow-iw)/2:(oh-ih)/2:color=0xFFFFFF,fps=24,setsar=1[dash]`,
      ];

  const filter = [
    `color=c=0xF1F5F9:s=1280x720:r=24:d=${SEGMENT_DURATION_SECONDS}[bg]`,
    ...dashStageFilter,
    `[0:v]scale=-2:528,${hostCropExpr},fps=24,setsar=1[host]`,
    `[bg]drawbox=x=0:y=0:w=1280:h=68:color=0x0F172A:t=fill,` +
      `drawbox=x=22:y=86:w=848:h=532:color=0xCBD5E1:t=fill,` +
      `drawbox=x=882:y=86:w=376:h=532:color=0xCBD5E1:t=fill,` +
      `drawbox=x=0:y=638:w=1280:h=82:color=0x0F172A:t=fill,` +
      `drawbox=x=0:y=638:w=1280:h=3:color=0x2563EB:t=fill[canvas]`,
    `[canvas][dash]overlay=x=24:y=88[withdash]`,
    `[withdash][host]overlay=x=884:y=88[withhost]`,
    `[withhost]drawbox=x=884:y=570:w=372:h=46:color=0x0F172A@0.80:t=fill,` +
      `ass='${safeAssPath}',` +
      `fade=t=in:st=0:d=0.28,fade=t=out:st=${SEGMENT_DURATION_SECONDS - 0.28}:d=0.28[vout]`,
  ].join(';');

  await execFileAsync('ffmpeg', [
    ...inputArgs,
    '-filter_complex',
    filter,
    '-map',
    '[vout]',
    '-t',
    String(SEGMENT_DURATION_SECONDS),
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    'fast',
    '-crf',
    '20',
    '-pix_fmt',
    'yuv420p',
    outPath,
  ]);
  return outPath;
}

const inFlightNarrationByLang: Partial<
  Record<WelcomeVideoLang, Promise<Awaited<ReturnType<typeof getWelcomeVideoStatus>>>>
> = {};

/**
 * Builds the complete 2-minute (8x15s) voice-synchronized YahivoWorkflow presenter walkthrough video
 * in either English ('en') or Arabic ('ar'):
 * 1. Synthesizes all 8 segments of crisp, zero-repetition female studio narration.
 * 2. Synchronizes the talking presenter's mouth movement & pauses directly to each segment's
 *    measured speech duration (closed-mouth smile before/after speech, active talking while speaking).
 * 3. Crossfades dashboard visuals mid-segment so every service shown matches what she is explaining.
 * 4. Renders native HarfBuzz/libass broadcast overlays (connected RTL Arabic or crisp English).
 * 5. Mixes over a fresh low-volume warm ambient music bed with EBU R128 broadcast loudness normalization.
 */
export async function generateStudioVoiceoverNarration(
  lang: WelcomeVideoLang,
  options?: { forceRegeneratePresenterClips?: boolean }
): Promise<Awaited<ReturnType<typeof getWelcomeVideoStatus>>> {
  if (inFlightNarrationByLang[lang]) {
    return inFlightNarrationByLang[lang]!;
  }

  const run = (async () => {
    let ttsAi: GoogleGenAI | null = null;
    try {
      ttsAi = getGeminiTtsClient();
    } catch {
      ttsAi = null;
    }
    const content = WELCOME_VIDEO_CONTENT[lang];
    const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), `yahivo-studio-${lang}-`));

    generationProgressByLang[lang] = {
      inProgress: true,
      completedSegments: 0,
      totalSegments: content.segments.length,
      currentSegmentLabel: 'Preparing studio presenter clips',
      startedAt: new Date().toISOString(),
      lastError: null,
    };

    try {
      const [clip1Path, clip2Path] = await ensureTalkingPresenterClips(
        Boolean(options?.forceRegeneratePresenterClips)
      );

      const segWavPaths: string[] = [];
      const segVideoPaths: string[] = [];
      let activeVoiceLabel = 'Kore (Gemini Studio TTS)';

      for (let i = 0; i < content.segments.length; i += 1) {
        const seg = content.segments[i];
        generationProgressByLang[lang] = {
          ...generationProgressByLang[lang],
          completedSegments: i,
          currentSegmentLabel: seg.label,
        };

        const { wavPath, effectiveSpeechDurationSec, voiceLabel } = await synthesizeSegmentVoiceoverWav(
          ttsAi,
          lang,
          seg.spokenScript,
          tmpDir,
          i
        );
        activeVoiceLabel = voiceLabel;
        if (voiceLabel.includes('Neural')) {
          ttsAi = null;
        }
        segWavPaths.push(wavPath);

        const activePresenterClip = i % 2 === 0 ? clip1Path : clip2Path;
        const vidPath = await renderPresenterWalkthroughSegment(
          i,
          lang,
          activePresenterClip,
          effectiveSpeechDurationSec,
          seg.slideTitle,
          seg.slideSubtitle,
          seg.screenshotAsset,
          tmpDir
        );
        segVideoPaths.push(vidPath);

        generationProgressByLang[lang] = {
          ...generationProgressByLang[lang],
          completedSegments: i + 1,
        };
      }

      const videoListPath = path.join(tmpDir, 'vidlist.txt');
      fs.writeFileSync(
        videoListPath,
        segVideoPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
        'utf8'
      );
      const silentMasterMp4 = path.join(tmpDir, 'master-video.mp4');
      await execFileAsync('ffmpeg', [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        videoListPath,
        '-c',
        'copy',
        silentMasterMp4,
      ]);

      const wavListPath = path.join(tmpDir, 'wavlist.txt');
      fs.writeFileSync(
        wavListPath,
        segWavPaths.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
        'utf8'
      );
      const narrationWav = path.join(tmpDir, 'narration-full.wav');
      await execFileAsync('ffmpeg', [
        '-y',
        '-f',
        'concat',
        '-safe',
        '0',
        '-i',
        wavListPath,
        '-c',
        'copy',
        narrationWav,
      ]);

      const ambientBedWav = await generateCleanAmbientBedWav(tmpDir, TOTAL_WELCOME_TOUR_SECONDS);
      const outMp4Path = path.join(tmpDir, 'walkthrough-presenter-voiced.mp4');
      await execFileAsync('ffmpeg', [
        '-y',
        '-i',
        silentMasterMp4,
        '-i',
        narrationWav,
        '-i',
        ambientBedWav,
        '-filter_complex',
        '[1:a]volume=1.0[vo];[2:a]volume=0.18[bg];[vo][bg]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-16:TP=-1.5:LRA=11[aout]',
        '-map',
        '0:v',
        '-map',
        '[aout]',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-ar',
        '48000',
        '-b:a',
        '160k',
        '-movflags',
        '+faststart',
        outMp4Path,
      ]);

      const finalBuffer = fs.readFileSync(outMp4Path);
      saveVideoToDisk(getPrimaryWalkthroughFilename(lang), finalBuffer);
      writeMetaSidecar(lang, {
        hasStudioVoiceover: true,
        hasLivePresenter: true,
        voiceSyncedLipTiming: true,
        voiceName: activeVoiceLabel,
        updatedAt: new Date().toISOString(),
      });

      return getWelcomeVideoStatus(lang);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Studio presenter walkthrough build failed.';
      generationProgressByLang[lang] = {
        ...generationProgressByLang[lang],
        lastError: msg,
      };
      throw err;
    } finally {
      fs.rmSync(tmpDir, { recursive: true, force: true });
      generationProgressByLang[lang].inProgress = false;
      generationProgressByLang[lang].currentSegmentLabel = null;
    }
  })();

  inFlightNarrationByLang[lang] = run;
  try {
    return await run;
  } finally {
    delete inFlightNarrationByLang[lang];
  }
}

export async function verifyWelcomeVideoTranscript(lang: WelcomeVideoLang): Promise<{
  ok: boolean;
  durationSec: number;
  transcript: string;
  hasRepeatedInstructionLeak: boolean;
}> {
  const videoPath = getWelcomeVideoFilePath(lang);
  if (!videoPath || !fs.existsSync(videoPath)) {
    throw new Error('Walkthrough video not found on disk.');
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'yahivo-verify-'));
  try {
    const mp3Path = path.join(tmpDir, 'audit.mp3');
    await execFileAsync('ffmpeg', [
      '-y',
      '-i',
      videoPath,
      '-vn',
      '-ac',
      '1',
      '-ar',
      '16000',
      '-b:a',
      '48k',
      mp3Path,
    ]);

    const b64 = fs.readFileSync(mp3Path).toString('base64');
    const ai = getGeminiTtsClient();
    const res = await ai.models.generateContent({
      model: 'gemini-3.5-transcribe',
      contents: {
        parts: [
          { inlineData: { mimeType: 'audio/mp3', data: b64 } },
          { text: 'Transcribe every single spoken word in this audio verbatim.' },
        ],
      },
    });

    const transcript = (res.text || '').trim();
    const durationSec = await probeMediaDurationSec(videoPath, TOTAL_WELCOME_TOUR_SECONDS);
    const hasRepeatedInstructionLeak = /read the following product walkthrough/i.test(transcript);

    return {
      ok: true,
      durationSec,
      transcript,
      hasRepeatedInstructionLeak,
    };
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

export async function generateWelcomeVideo(
  lang: WelcomeVideoLang
): Promise<Awaited<ReturnType<typeof getWelcomeVideoStatus>>> {
  return generateStudioVoiceoverNarration(lang, { forceRegeneratePresenterClips: true });
}
