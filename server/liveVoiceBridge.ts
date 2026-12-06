import type { IncomingMessage } from 'node:http';
import type { Duplex } from 'node:stream';
import { GoogleGenAI, Modality } from '@google/genai';
import { WebSocket, WebSocketServer } from 'ws';
import { getWorkspaceState } from './orchestratorStore.ts';

interface LiveSessionHandle {
  sendRealtimeInput: (payload: {
    audio?: { data: string; mimeType: string };
    text?: string;
  }) => void;
  close: () => void;
}

export function createLiveVoiceBridge() {
  const wss = new WebSocketServer({ noServer: true });

  wss.on('connection', async (clientWs: WebSocket, req: IncomingMessage) => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      clientWs.send(
        JSON.stringify({
          type: 'error',
          message: 'GEMINI_API_KEY is not configured on the server for Live Voice.',
        })
      );
      clientWs.close();
      return;
    }

    const url = new URL(req.url || '/api/live-voice', 'http://localhost');
    const workspaceId = url.searchParams.get('workspaceId') || 'ws-yahivo-demo';
    const voiceName = url.searchParams.get('voice') || 'Zephyr';
    const wsState = getWorkspaceState(workspaceId);

    const systemInstruction = `You are the YAHIVO Commerce OS AI Supervisor Voice Assistant for ${wsState.storeName} (${wsState.storeDomain}).
Live operational status: Autopilot is ${wsState.autopilotActive ? `ACTIVE (${wsState.autopilotMode})` : 'PAUSED'}.
There are ${wsState.metrics.pendingApprovalsCount} pending approvals in the Approval Center, ${wsState.metrics.ordersAwaitingPicking + wsState.metrics.ordersAwaitingPacking} orders awaiting picking/packing, and ${wsState.metrics.deliveryIssues} flagged delivery issue.
Speak concisely, naturally, and helpfully in English or Arabic depending on how the business owner speaks to you. Never claim an external order or paid ad was published without explicit owner approval.`;

    let liveSession: LiveSessionHandle | null = null;
    let isClosed = false;

    const sendJson = (payload: Record<string, unknown>) => {
      if (!isClosed && clientWs.readyState === WebSocket.OPEN) {
        clientWs.send(JSON.stringify(payload));
      }
    };

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      liveSession = (await ai.live.connect({
        model: 'gemini-3.8-live',
        callbacks: {
          onopen: () => {
            sendJson({ type: 'ready', model: 'gemini-3.8-live', voice: voiceName });
          },
          onmessage: (message: unknown) => {
            const msg = message as {
              serverContent?: {
                interrupted?: boolean;
                turnComplete?: boolean;
                inputTranscription?: { text?: string };
                outputTranscription?: { text?: string };
                modelTurn?: {
                  parts?: Array<{
                    inlineData?: { data?: string; mimeType?: string };
                    text?: string;
                  }>;
                };
              };
            };

            const sc = msg?.serverContent;
            if (!sc) return;

            if (sc.interrupted) {
              sendJson({ type: 'interrupted' });
            }
            if (sc.inputTranscription?.text) {
              sendJson({ type: 'input_transcript', text: sc.inputTranscription.text });
            }
            if (sc.outputTranscription?.text) {
              sendJson({ type: 'output_transcript', text: sc.outputTranscription.text });
            }
            const parts = sc.modelTurn?.parts || [];
            for (const part of parts) {
              if (part.inlineData?.data) {
                sendJson({
                  type: 'audio',
                  data: part.inlineData.data,
                  mimeType: part.inlineData.mimeType || 'audio/pcm;rate=24000',
                });
              }
            }
            if (sc.turnComplete) {
              sendJson({ type: 'turn_complete' });
            }
          },
          onerror: (err: unknown) => {
            const msg = err instanceof Error ? err.message : 'Live voice stream encountered an error.';
            sendJson({ type: 'error', message: msg });
          },
          onclose: () => {
            if (!isClosed) {
              sendJson({ type: 'closed' });
              clientWs.close();
            }
          },
        },
        config: {
          responseModalities: [Modality.AUDIO],
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: ['Zephyr', 'Puck', 'Charon', 'Kore', 'Fenrir'].includes(voiceName)
                  ? voiceName
                  : 'Zephyr',
              },
            },
          },
          inputAudioTranscription: {},
          outputAudioTranscription: {},
          systemInstruction,
        },
      })) as unknown as LiveSessionHandle;
    } catch (err) {
      sendJson({
        type: 'error',
        message:
          err instanceof Error
            ? err.message
            : 'Unable to open Gemini Live voice session. Verify GEMINI_API_KEY supports Live API.',
      });
      clientWs.close();
      return;
    }

    clientWs.on('message', (raw) => {
      if (!liveSession || isClosed) return;
      try {
        const parsed = JSON.parse(raw.toString()) as {
          type?: string;
          data?: string;
          mimeType?: string;
          text?: string;
        };
        if (parsed.type === 'audio' && typeof parsed.data === 'string' && parsed.data.length > 0) {
          liveSession.sendRealtimeInput({
            audio: {
              data: parsed.data,
              mimeType: parsed.mimeType || 'audio/pcm;rate=16000',
            },
          });
        } else if (parsed.type === 'text' && typeof parsed.text === 'string' && parsed.text.trim()) {
          liveSession.sendRealtimeInput({ text: parsed.text.trim().slice(0, 1000) });
        }
      } catch {
        // Ignore malformed frame
      }
    });

    clientWs.on('close', () => {
      isClosed = true;
      try {
        liveSession?.close();
      } catch {
        // Ignore close errors
      }
    });
  });

  function handleUpgrade(req: IncomingMessage, socket: Duplex, head: Buffer): boolean {
    const pathname = new URL(req.url || '/', 'http://localhost').pathname;
    if (pathname !== '/api/live-voice') {
      return false;
    }
    wss.handleUpgrade(req, socket, head, (ws) => {
      wss.emit('connection', ws, req);
    });
    return true;
  }

  return { wss, handleUpgrade };
}
