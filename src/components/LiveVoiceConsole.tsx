import React, { useEffect, useRef, useState } from 'react';
import { Mic, MicOff, PhoneCall, PhoneOff, Send, Volume2 } from 'lucide-react';

interface LiveVoiceConsoleProps {
  workspaceId: string;
}

interface TranscriptEntry {
  id: string;
  role: 'user' | 'assistant' | 'system';
  text: string;
}

function int16ToBase64(pcm: Int16Array): string {
  const bytes = new Uint8Array(pcm.buffer);
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary);
}

function base64ToFloat32(base64: string): Float32Array {
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const int16 = new Int16Array(bytes.buffer);
  const float32 = new Float32Array(int16.length);
  for (let i = 0; i < int16.length; i++) {
    float32[i] = int16[i] / 32768;
  }
  return float32;
}

export const LiveVoiceConsole: React.FC<LiveVoiceConsoleProps> = ({ workspaceId }) => {
  const [status, setStatus] = useState<'disconnected' | 'connecting' | 'connected' | 'error'>('disconnected');
  const [voice, setVoice] = useState<'Zephyr' | 'Puck' | 'Charon' | 'Kore' | 'Fenrir'>('Zephyr');
  const [muted, setMuted] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [quickText, setQuickText] = useState('');
  const [transcript, setTranscript] = useState<TranscriptEntry[]>([
    {
      id: 'init',
      role: 'system',
      text: 'Connect to speak live with the YAHIVO AI Supervisor (gemini-3.8-live) in English or Arabic.',
    },
  ]);

  const wsRef = useRef<WebSocket | null>(null);
  const mutedRef = useRef(muted);
  mutedRef.current = muted;

  const micStreamRef = useRef<MediaStream | null>(null);
  const captureCtxRef = useRef<AudioContext | null>(null);
  const processorRef = useRef<ScriptProcessorNode | null>(null);

  const playCtxRef = useRef<AudioContext | null>(null);
  const nextStartTimeRef = useRef<number>(0);
  const activeSourcesRef = useRef<AudioBufferSourceNode[]>([]);

  const appendTranscript = (role: TranscriptEntry['role'], text: string) => {
    if (!text.trim()) return;
    setTranscript((prev) => {
      const last = prev[prev.length - 1];
      if (last && last.role === role && role !== 'system') {
        const merged = [...prev];
        merged[merged.length - 1] = { ...last, text: `${last.text}${text}` };
        return merged;
      }
      return [...prev, { id: `tr-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`, role, text }];
    });
  };

  const stopAllPlayback = () => {
    for (const src of activeSourcesRef.current) {
      try {
        src.stop();
      } catch {
        // Ignore already stopped source
      }
    }
    activeSourcesRef.current = [];
    if (playCtxRef.current) {
      nextStartTimeRef.current = playCtxRef.current.currentTime;
    }
  };

  const schedulePcmPlayback = (base64Pcm: string) => {
    const ctx = playCtxRef.current;
    if (!ctx) return;
    const samples = base64ToFloat32(base64Pcm);
    const buffer = ctx.createBuffer(1, samples.length, 24000);
    buffer.getChannelData(0).set(samples);

    const source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);

    const now = ctx.currentTime;
    const startAt = Math.max(now + 0.015, nextStartTimeRef.current);
    source.start(startAt);
    nextStartTimeRef.current = startAt + buffer.duration;
    activeSourcesRef.current.push(source);

    source.onended = () => {
      activeSourcesRef.current = activeSourcesRef.current.filter((s) => s !== source);
    };
  };

  const disconnect = () => {
    try {
      wsRef.current?.close();
    } catch {
      // Ignore
    }
    wsRef.current = null;

    try {
      processorRef.current?.disconnect();
    } catch {
      // Ignore
    }
    processorRef.current = null;

    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }

    if (captureCtxRef.current) {
      captureCtxRef.current.close().catch(() => {});
      captureCtxRef.current = null;
    }

    stopAllPlayback();
    if (playCtxRef.current) {
      playCtxRef.current.close().catch(() => {});
      playCtxRef.current = null;
    }

    setStatus('disconnected');
  };

  const connect = async () => {
    setErrorMsg(null);
    setStatus('connecting');

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: {
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
        },
      });
      micStreamRef.current = stream;

      const captureCtx = new AudioContext({ sampleRate: 16000 });
      captureCtxRef.current = captureCtx;

      const playCtx = new AudioContext({ sampleRate: 24000 });
      playCtxRef.current = playCtx;
      nextStartTimeRef.current = playCtx.currentTime;

      const wsProto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const wsUrl = `${wsProto}//${window.location.host}/api/live-voice?workspaceId=${encodeURIComponent(
        workspaceId
      )}&voice=${encodeURIComponent(voice)}`;
      const socket = new WebSocket(wsUrl);
      wsRef.current = socket;

      socket.onopen = () => {
        const source = captureCtx.createMediaStreamSource(stream);
        const processor = captureCtx.createScriptProcessor(4096, 1, 1);
        processorRef.current = processor;

        processor.onaudioprocess = (ev) => {
          if (mutedRef.current || socket.readyState !== WebSocket.OPEN) return;
          const input = ev.inputBuffer.getChannelData(0);
          const pcm16 = new Int16Array(input.length);
          for (let i = 0; i < input.length; i++) {
            const clamped = Math.max(-1, Math.min(1, input[i]));
            pcm16[i] = clamped < 0 ? clamped * 0x8000 : clamped * 0x7fff;
          }
          socket.send(
            JSON.stringify({
              type: 'audio',
              data: int16ToBase64(pcm16),
              mimeType: 'audio/pcm;rate=16000',
            })
          );
        };

        source.connect(processor);
        processor.connect(captureCtx.destination);
      };

      socket.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          if (msg.type === 'ready') {
            setStatus('connected');
            appendTranscript('system', `Live voice connected (${msg.model} · ${msg.voice}). Start speaking now.`);
          } else if (msg.type === 'audio' && typeof msg.data === 'string') {
            schedulePcmPlayback(msg.data);
          } else if (msg.type === 'interrupted') {
            stopAllPlayback();
          } else if (msg.type === 'input_transcript' && msg.text) {
            appendTranscript('user', msg.text);
          } else if (msg.type === 'output_transcript' && msg.text) {
            appendTranscript('assistant', msg.text);
          } else if (msg.type === 'error') {
            setErrorMsg(msg.message || 'Live voice error.');
            setStatus('error');
          }
        } catch {
          // Ignore invalid JSON
        }
      };

      socket.onerror = () => {
        setErrorMsg('WebSocket connection to /api/live-voice failed.');
        setStatus('error');
      };

      socket.onclose = () => {
        setStatus((prev) => (prev === 'error' ? 'error' : 'disconnected'));
      };
    } catch (err) {
      setErrorMsg(
        err instanceof Error
          ? err.message
          : 'Microphone permission denied or audio device unavailable.'
      );
      setStatus('error');
      disconnect();
    }
  };

  useEffect(() => {
    return () => disconnect();
  }, []);

  const handleSendTextTurn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickText.trim() || !wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) return;
    wsRef.current.send(JSON.stringify({ type: 'text', text: quickText.trim() }));
    appendTranscript('user', quickText.trim());
    setQuickText('');
  };

  return (
    <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 flex flex-col h-[560px]">
      <div className="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-200 dark:border-slate-800">
        <div>
          <h3 className="font-display text-sm font-bold flex items-center gap-2">
            <Volume2 className="w-4 h-4 text-blue-600" />
            Real-Time AI Supervisor Voice Console
          </h3>
          <p className="text-[11px] text-slate-500">
            Bidirectional low-latency voice via Gemini Live API (`gemini-3.8-live`)
          </p>
        </div>
        <div className="flex items-center gap-2">
          <select
            aria-label="Voice preset"
            disabled={status === 'connected' || status === 'connecting'}
            value={voice}
            onChange={(e) => setVoice(e.target.value as typeof voice)}
            className="rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5 text-xs"
          >
            <option value="Zephyr">Zephyr</option>
            <option value="Puck">Puck</option>
            <option value="Charon">Charon</option>
            <option value="Kore">Kore</option>
            <option value="Fenrir">Fenrir</option>
          </select>

          {status === 'connected' ? (
            <>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                  muted
                    ? 'border-amber-500 text-amber-700 dark:text-amber-400'
                    : 'border-slate-300 dark:border-slate-700'
                }`}
              >
                {muted ? <MicOff className="w-3.5 h-3.5" /> : <Mic className="w-3.5 h-3.5" />}
                {muted ? 'Muted' : 'Mic Live'}
              </button>
              <button
                type="button"
                onClick={disconnect}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-600 text-white text-xs font-semibold hover:bg-rose-700"
              >
                <PhoneOff className="w-3.5 h-3.5" />
                End Call
              </button>
            </>
          ) : (
            <button
              type="button"
              onClick={connect}
              disabled={status === 'connecting'}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-semibold hover:bg-emerald-700 disabled:opacity-50"
            >
              <PhoneCall className="w-3.5 h-3.5" />
              {status === 'connecting' ? 'Connecting…' : 'Start Live Voice'}
            </button>
          )}
        </div>
      </div>

      {errorMsg && (
        <div className="mt-3 rounded-lg border border-rose-200 dark:border-rose-900 bg-rose-50 dark:bg-rose-950/30 p-2.5 text-xs text-rose-700 dark:text-rose-300">
          {errorMsg}
        </div>
      )}

      {/* Live Transcript Feed */}
      <div className="flex-1 overflow-y-auto py-3 space-y-2.5">
        {transcript.map((item) => (
          <div
            key={item.id}
            className={`flex ${
              item.role === 'user'
                ? 'justify-end'
                : item.role === 'system'
                  ? 'justify-center'
                  : 'justify-start'
            }`}
          >
            <div
              dir="auto"
              className={`max-w-[85%] rounded-lg px-3 py-2 text-xs leading-relaxed ${
                item.role === 'user'
                  ? 'bg-blue-700 text-white'
                  : item.role === 'system'
                    ? 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 font-mono text-[11px]'
                    : 'bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100 border border-slate-200 dark:border-slate-700'
              }`}
            >
              {item.text}
            </div>
          </div>
        ))}
      </div>

      {/* Optional text turn while voice call is active */}
      <form onSubmit={handleSendTextTurn} className="pt-3 border-t border-slate-200 dark:border-slate-800 flex gap-2">
        <input
          type="text"
          disabled={status !== 'connected'}
          value={quickText}
          onChange={(e) => setQuickText(e.target.value)}
          placeholder={
            status === 'connected'
              ? 'Speak into your mic or send a quick text instruction...'
              : 'Click "Start Live Voice" to speak with your AI Supervisor...'
          }
          className="flex-1 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs disabled:opacity-50"
        />
        <button
          type="submit"
          disabled={status !== 'connected' || !quickText.trim()}
          className="px-3 py-2 rounded-lg bg-blue-700 text-white text-xs font-semibold hover:bg-blue-800 disabled:opacity-50 inline-flex items-center gap-1"
        >
          <Send className="w-3.5 h-3.5" />
          Send
        </button>
      </form>
    </div>
  );
};
