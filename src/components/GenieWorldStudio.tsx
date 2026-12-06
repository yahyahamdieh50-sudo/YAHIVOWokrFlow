import React, { useCallback, useEffect, useRef, useState } from 'react';
import { GoogleGenAI } from '@google/genai';
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Compass,
  Play,
  Send,
  Square,
  Upload,
  X,
} from 'lucide-react';

interface GenieWorldStudioProps {
  workspaceId: string;
}

interface GenieSessionHandle {
  send: (event: Record<string, unknown>) => Promise<void> | void;
  receive: () => AsyncIterable<{ event_type?: string; error?: { message?: string } }>;
  complete: () => Promise<void>;
  detach?: () => Promise<void> | void;
  transport?: {
    setVideoElement?: (el: HTMLVideoElement | null) => void;
  };
}

const WORLD_PRESETS = [
  {
    id: 'flagship',
    label: 'Riyadh Flagship Boutique',
    prompt:
      'First-person walkthrough of a sunlit luxury architectural retail flagship boutique in Riyadh. Polished travertine stone floors, oak display plinths with leather weekender bags and steel watches, floor-to-ceiling glass arches, warm late-afternoon desert sunlight casting soft shadows.',
  },
  {
    id: 'pavilion',
    label: 'Desert Pop-Up Pavilion',
    prompt:
      'First-person exploration of a minimalist modern pop-up fashion pavilion built from limestone and brushed brass in open red desert dunes at golden hour. Suspended fabric canopies, curated fragrance pedestals, tranquil horizon.',
  },
  {
    id: 'atelier',
    label: 'Leather & Oud Atelier',
    prompt:
      'First-person view inside a serene European-Gulf craft atelier studio. Warm walnut workbenches, glass perfume flacons glowing under gallery spotlights, hand-stitched full-grain leather goods on brushed steel shelves.',
  },
];

const STEER_PRESETS = [
  'Shift lighting to warm golden sunset rays',
  'Transition into evening gallery spotlight ambiance',
  'Open glass courtyard doors toward a calm garden',
];

const TRACKED_KEY_CODES = new Set([
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
]);

async function compressReferenceImage(file: File): Promise<{ data: string; mime_type: 'image/jpeg'; sizeKb: number }> {
  const bitmap = await createImageBitmap(file);
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 360;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D context unavailable.');

  // Center-crop 16:9
  const srcRatio = bitmap.width / bitmap.height;
  const targetRatio = 16 / 9;
  let sx = 0;
  let sy = 0;
  let sw = bitmap.width;
  let sh = bitmap.height;
  if (srcRatio > targetRatio) {
    sw = bitmap.height * targetRatio;
    sx = (bitmap.width - sw) / 2;
  } else {
    sh = bitmap.width / targetRatio;
    sy = (bitmap.height - sh) / 2;
  }
  ctx.drawImage(bitmap, sx, sy, sw, sh, 0, 0, canvas.width, canvas.height);
  bitmap.close();

  // Step quality down until under 44 KB raw bytes
  let quality = 0.78;
  let base64 = '';
  for (let attempt = 0; attempt < 6; attempt++) {
    const dataUrl = canvas.toDataURL('image/jpeg', quality);
    base64 = dataUrl.replace(/^data:image\/jpeg;base64,/, '');
    const byteSize = Math.ceil((base64.length * 3) / 4);
    if (byteSize <= 44 * 1024) {
      return { data: base64, mime_type: 'image/jpeg', sizeKb: Math.round(byteSize / 1024) };
    }
    quality -= 0.12;
  }
  return {
    data: base64,
    mime_type: 'image/jpeg',
    sizeKb: Math.round(((base64.length * 3) / 4) / 1024),
  };
}

export const GenieWorldStudio: React.FC<GenieWorldStudioProps> = ({ workspaceId }) => {
  const [prompt, setPrompt] = useState(WORLD_PRESETS[0].prompt);
  const [steerText, setSteerText] = useState('');
  const [refImage, setRefImage] = useState<{ data: string; mime_type: 'image/jpeg'; name: string; sizeKb: number } | null>(
    null
  );
  const [status, setStatus] = useState<'idle' | 'connecting' | 'live' | 'stopping'>('idle');
  const [secondsLeft, setSecondsLeft] = useState(120);
  const [steeringBusy, setSteeringBusy] = useState(false);
  const [activeKeys, setActiveKeys] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const sessionRef = useRef<GenieSessionHandle | null>(null);
  const pressedKeysRef = useRef<Set<string>>(new Set());
  const timerRef = useRef<number | null>(null);
  const steerCooldownRef = useRef<number>(0);

  const teardownSession = useCallback(async () => {
    if (timerRef.current !== null) {
      window.clearInterval(timerRef.current);
      timerRef.current = null;
    }
    const active = sessionRef.current;
    sessionRef.current = null;

    if (active) {
      // Release any stuck keys first
      for (const code of pressedKeysRef.current) {
        try {
          await active.send({ event_type: 'user_action', key_up: code });
        } catch {
          // ignore during teardown
        }
      }
      pressedKeysRef.current.clear();
      setActiveKeys([]);

      try {
        // CRITICAL: Always call session.complete() so Genie 4 stops billing/generating immediately
        await active.complete();
      } catch {
        try {
          await active.detach?.();
        } catch {
          // ignore
        }
      }
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setStatus('idle');
    setSecondsLeft(120);
  }, []);

  // Guaranteed unmount teardown
  useEffect(() => {
    return () => {
      void teardownSession();
    };
  }, [teardownSession]);

  const sendKeyAction = useCallback((type: 'key_down' | 'key_up', code: string) => {
    const active = sessionRef.current;
    if (!active) return;
    if (type === 'key_down') {
      if (pressedKeysRef.current.has(code)) return;
      pressedKeysRef.current.add(code);
    } else {
      if (!pressedKeysRef.current.has(code)) return;
      pressedKeysRef.current.delete(code);
    }
    setActiveKeys(Array.from(pressedKeysRef.current));
    void Promise.resolve(active.send({ event_type: 'user_action', [type]: code })).catch(() => {
      // ignore transient transport error
    });
  }, []);

  // Real-time WASD + Arrow key listeners while live
  useEffect(() => {
    if (status !== 'live') return;

    const handleKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (!TRACKED_KEY_CODES.has(e.code)) return;
      e.preventDefault();
      if (e.repeat) return;
      sendKeyAction('key_down', e.code);
    };

    const handleKeyUp = (e: KeyboardEvent) => {
      if (!TRACKED_KEY_CODES.has(e.code)) return;
      sendKeyAction('key_up', e.code);
    };

    const handleBlur = () => {
      for (const code of Array.from(pressedKeysRef.current)) {
        sendKeyAction('key_up', code);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    window.addEventListener('keyup', handleKeyUp);
    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      window.removeEventListener('keyup', handleKeyUp);
      window.removeEventListener('blur', handleBlur);
    };
  }, [status, sendKeyAction]);

  const handleUploadReference = async (file: File | undefined) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      setError('Reference image must be PNG, JPEG, or WebP.');
      return;
    }
    try {
      const compressed = await compressReferenceImage(file);
      setRefImage({ ...compressed, name: file.name });
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not prepare reference image.');
    }
  };

  const handleStartWorld = async () => {
    if (!prompt.trim() || status !== 'idle') return;
    setError(null);
    setStatus('connecting');

    try {
      const res = await fetch('/api/genie/session', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ workspaceId }),
      });
      const json = await res.json();
      if (!res.ok || !json.interactionId || !json.authToken) {
        throw new Error(json.error || 'Could not initialize Genie 4 session.');
      }

      const clientAi = new GoogleGenAI({
        apiKey: json.authToken,
        apiVersion: 'v1beta',
      });

      const session = (await (
        clientAi as unknown as {
          interactions: {
            connect: (
              id: string,
              opts: { transport: 'webrtc' }
            ) => Promise<GenieSessionHandle>;
          };
        }
      ).interactions.connect(json.interactionId, {
        transport: 'webrtc',
      })) as GenieSessionHandle;

      sessionRef.current = session;
      if (videoRef.current && session.transport?.setVideoElement) {
        session.transport.setVideoElement(videoRef.current);
      }

      // Start draining incoming live events in background
      (async () => {
        try {
          for await (const ev of session.receive()) {
            if (ev?.event_type === 'error') {
              setError(ev.error?.message || 'Genie 4 live session encountered an error.');
              await teardownSession();
              break;
            }
            if (ev?.event_type === 'interaction.completed') {
              await teardownSession();
              break;
            }
          }
        } catch {
          // Stream closed cleanly
        }
      })();

      // Mandatory first world_setup event — NO "type" field inside world_prompt or reference_image
      const setupPayload: Record<string, unknown> = {
        event_type: 'world_setup',
        world_prompt: { text: prompt.trim() },
      };
      if (refImage) {
        setupPayload.reference_image = {
          data: refImage.data,
          mime_type: refImage.mime_type,
        };
      }
      await session.send(setupPayload);

      setStatus('live');
      const maxSecs = Number(json.maxDurationSeconds || 120);
      setSecondsLeft(maxSecs);

      timerRef.current = window.setInterval(() => {
        setSecondsLeft((prev) => {
          if (prev <= 1) {
            void teardownSession();
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } catch (err) {
      await teardownSession();
      setError(err instanceof Error ? err.message : 'Unable to connect to Genie 4 playable world.');
    }
  };

  // Mid-session steering (10x @ 150ms with 2s cooldown)
  const handleSteerWorld = async (instructionOverride?: string) => {
    const text = (instructionOverride ?? steerText).trim();
    const active = sessionRef.current;
    if (!active || !text || status !== 'live' || steeringBusy) return;
    if (Date.now() < steerCooldownRef.current) return;

    setSteeringBusy(true);
    setSteerText('');
    try {
      for (let i = 0; i < 10; i++) {
        if (!sessionRef.current) break;
        await sessionRef.current.send({
          event_type: 'user_action',
          text,
        });
        await new Promise((r) => window.setTimeout(r, 150));
      }
    } catch {
      // ignore if session ended mid-steer
    } finally {
      steerCooldownRef.current = Date.now() + 2000;
      setSteeringBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white dark:bg-slate-900 border border-[#e5e7eb] dark:border-slate-800 rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1">
            <span className="font-mono text-[11px] uppercase tracking-wider text-slate-500 dark:text-slate-400">
              LIVE INTERACTIONS WEBRTC · MODELS/GENIE-4
            </span>
            <h2 className="font-display text-xl font-semibold text-[#1a1a1a] dark:text-white flex items-center gap-2">
              <Compass className="w-5 h-5 text-[#2563eb]" />
              Playable Flagship Store &amp; Brand World Simulator
            </h2>
            <p className="text-sm text-slate-600 dark:text-slate-300 max-w-2xl">
              Generate and walk through an interactive real-time retail boutique or pop-up store world streamed over
              WebRTC. Navigate with <span className="font-mono text-xs">WASD</span> / Arrow keys and steer the lighting
              or architecture live.
            </p>
          </div>

          <div className="flex flex-wrap gap-2">
            {WORLD_PRESETS.map((preset) => (
              <button
                key={preset.id}
                type="button"
                disabled={status !== 'idle'}
                onClick={() => setPrompt(preset.prompt)}
                className="px-3 py-1.5 rounded-md text-xs font-medium border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 text-slate-700 dark:text-slate-300 hover:border-[#2563eb] disabled:opacity-50"
              >
                {preset.label}
              </button>
            ))}
          </div>
        </div>

        {/* 16:9 Live WebRTC Stage */}
        <div className="relative w-full aspect-video rounded-lg overflow-hidden border border-[#e5e7eb] dark:border-slate-800 bg-[#111317]">
          <video
            ref={videoRef}
            autoPlay
            playsInline
            muted
            className="w-full h-full object-cover"
          />

          {status !== 'live' && (
            <div className="absolute inset-0 flex flex-col items-center justify-center p-6 text-center bg-[#111317]/90 text-white space-y-3">
              <span className="font-mono text-[11px] uppercase tracking-widest text-blue-400">
                {status === 'connecting' ? 'MINTING EPHEMERAL TOKEN & CONNECTING WEBRTC…' : 'WORLD ENGINE READY'}
              </span>
              <p className="font-display text-lg font-semibold max-w-md">
                {status === 'connecting'
                  ? 'Initializing interactive Genie 4 stream'
                  : 'Launch a playable 16:9 flagship store world'}
              </p>
              <p className="text-xs text-slate-400 max-w-md">
                Sessions stream via short-lived server-minted tokens (up to 120s) and terminate automatically when you
                stop or leave this tab.
              </p>
            </div>
          )}

          {status === 'live' && (
            <div className="absolute top-3 left-3 right-3 flex items-center justify-between pointer-events-none">
              <span className="px-2.5 py-1 rounded bg-[#1a1a1a]/90 text-white font-mono text-[11px] uppercase">
                LIVE WEBRTC · {secondsLeft}s REMAINING
              </span>
              <span className="px-2.5 py-1 rounded bg-[#1a1a1a]/90 text-slate-200 font-mono text-[11px]">
                {activeKeys.length > 0 ? `KEYS: ${activeKeys.join(' + ')}` : 'WASD / ARROWS TO EXPLORE'}
              </span>
            </div>
          )}
        </div>

        {/* World Prompt + Controls */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <div className="lg:col-span-8 space-y-3">
            <label htmlFor="genie-world-prompt" className="block font-mono text-[11px] uppercase tracking-wider text-slate-500">
              WORLD SETUP PROMPT
            </label>
            <textarea
              id="genie-world-prompt"
              rows={3}
              disabled={status !== 'idle'}
              value={prompt}
              onChange={(e) => setPrompt(e.target.value)}
              className="w-full rounded-md border border-[#e5e7eb] dark:border-slate-700 bg-[#f8f9fa] dark:bg-slate-950 p-3 text-sm text-[#1a1a1a] dark:text-slate-100 disabled:opacity-60"
            />

            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <label
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-md border border-[#e5e7eb] dark:border-slate-700 text-xs font-medium ${
                    status !== 'idle' ? 'opacity-50 pointer-events-none' : 'cursor-pointer hover:border-[#2563eb]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  {refImage ? 'Change Seed Image' : 'Optional Seed Image (<=45KB)'}
                  <input
                    type="file"
                    accept="image/png,image/jpeg,image/webp"
                    className="hidden"
                    onChange={(e) => handleUploadReference(e.target.files?.[0])}
                  />
                </label>
                {refImage && (
                  <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-xs text-[#2563eb] dark:text-blue-300">
                    <span className="truncate max-w-[140px]">{refImage.name}</span>
                    <span className="font-mono text-[10px]">({refImage.sizeKb}KB)</span>
                    <button type="button" onClick={() => setRefImage(null)} aria-label="Remove seed image">
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </span>
                )}
              </div>

              {status === 'idle' ? (
                <button
                  type="button"
                  disabled={!prompt.trim()}
                  onClick={handleStartWorld}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
                >
                  <Play className="w-3.5 h-3.5 fill-current" />
                  Launch Playable World
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    setStatus('stopping');
                    void teardownSession();
                  }}
                  className="inline-flex items-center gap-2 px-5 py-2.5 rounded-md bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
                >
                  <Square className="w-3.5 h-3.5 fill-current" />
                  Stop World Session
                </button>
              )}
            </div>

            {error && <p className="text-xs text-rose-600 dark:text-rose-400 font-medium">{error}</p>}
          </div>

          {/* Movement Pad + Live Steering */}
          <div className="lg:col-span-4 rounded-lg border border-[#e5e7eb] dark:border-slate-800 bg-[#f8f9fa] dark:bg-slate-950 p-4 space-y-4">
            <div className="space-y-2">
              <span className="block font-mono text-[11px] uppercase tracking-wider text-slate-500">
                NAVIGATION CONTROLS
              </span>
              <div className="grid grid-cols-3 gap-1.5 max-w-[156px]">
                <div />
                <button
                  type="button"
                  disabled={status !== 'live'}
                  onPointerDown={() => sendKeyAction('key_down', 'KeyW')}
                  onPointerUp={() => sendKeyAction('key_up', 'KeyW')}
                  onPointerLeave={() => sendKeyAction('key_up', 'KeyW')}
                  aria-label="Move forward (W)"
                  className="h-10 rounded border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-[#2563eb] disabled:opacity-40"
                >
                  <ArrowUp className="w-4 h-4" />
                </button>
                <div />
                <button
                  type="button"
                  disabled={status !== 'live'}
                  onPointerDown={() => sendKeyAction('key_down', 'KeyA')}
                  onPointerUp={() => sendKeyAction('key_up', 'KeyA')}
                  onPointerLeave={() => sendKeyAction('key_up', 'KeyA')}
                  aria-label="Move left (A)"
                  className="h-10 rounded border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-[#2563eb] disabled:opacity-40"
                >
                  <ArrowLeft className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={status !== 'live'}
                  onPointerDown={() => sendKeyAction('key_down', 'KeyS')}
                  onPointerUp={() => sendKeyAction('key_up', 'KeyS')}
                  onPointerLeave={() => sendKeyAction('key_up', 'KeyS')}
                  aria-label="Move backward (S)"
                  className="h-10 rounded border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-[#2563eb] disabled:opacity-40"
                >
                  <ArrowDown className="w-4 h-4" />
                </button>
                <button
                  type="button"
                  disabled={status !== 'live'}
                  onPointerDown={() => sendKeyAction('key_down', 'KeyD')}
                  onPointerUp={() => sendKeyAction('key_up', 'KeyD')}
                  onPointerLeave={() => sendKeyAction('key_up', 'KeyD')}
                  aria-label="Move right (D)"
                  className="h-10 rounded border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900 flex items-center justify-center hover:border-[#2563eb] disabled:opacity-40"
                >
                  <ArrowRight className="w-4 h-4" />
                </button>
              </div>
            </div>

            <div className="space-y-2 border-t border-[#e5e7eb] dark:border-slate-800 pt-3">
              <span className="block font-mono text-[11px] uppercase tracking-wider text-slate-500">
                MID-SESSION WORLD STEERING
              </span>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void handleSteerWorld();
                }}
                className="flex gap-1.5"
              >
                <input
                  type="text"
                  disabled={status !== 'live' || steeringBusy}
                  value={steerText}
                  onChange={(e) => setSteerText(e.target.value)}
                  placeholder="e.g., Add golden evening light…"
                  className="flex-1 min-w-0 rounded border border-[#e5e7eb] dark:border-slate-700 bg-white dark:bg-slate-900 px-2.5 py-1.5 text-xs disabled:opacity-50"
                />
                <button
                  type="submit"
                  disabled={status !== 'live' || steeringBusy || !steerText.trim()}
                  className="px-2.5 py-1.5 rounded bg-[#2563eb] text-white text-xs font-medium disabled:opacity-40"
                  aria-label="Send steering prompt"
                >
                  <Send className="w-3.5 h-3.5" />
                </button>
              </form>
              <div className="flex flex-wrap gap-1">
                {STEER_PRESETS.map((sp) => (
                  <button
                    key={sp}
                    type="button"
                    disabled={status !== 'live' || steeringBusy}
                    onClick={() => void handleSteerWorld(sp)}
                    className="px-2 py-0.5 rounded border border-[#e5e7eb] dark:border-slate-800 bg-white dark:bg-slate-900 text-[10px] text-slate-600 dark:text-slate-300 hover:border-[#2563eb] disabled:opacity-40"
                  >
                    {sp}
                  </button>
                ))}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
