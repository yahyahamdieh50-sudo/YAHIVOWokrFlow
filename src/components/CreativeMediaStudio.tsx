import React, { useState } from 'react';
import { Download, Film, Image as ImageIcon, Sparkles, Upload, X } from 'lucide-react';

interface CreativeMediaStudioProps {
  workspaceId: string;
}

export const CreativeMediaStudio: React.FC<CreativeMediaStudioProps> = ({ workspaceId }) => {
  // Image Create & Edit (gemini-nano-banana-2.1)
  const [imgPrompt, setImgPrompt] = useState(
    'Editorial studio campaign photo of a sand-colored full-grain structured leather tote bag on travertine stone pedestal, warm morning sunlight, luxury GCC fashion aesthetic'
  );
  const [imgAspect, setImgAspect] = useState<'1:1' | '4:3' | '16:9' | '9:16'>('1:1');
  const [imgSize, setImgSize] = useState<'1K' | '2K' | '4K'>('1K');
  const [useImageSearch, setUseImageSearch] = useState(false);
  const [imgUpload, setImgUpload] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [imgBusy, setImgBusy] = useState(false);
  const [imgError, setImgError] = useState<string | null>(null);
  const [imgResult, setImgResult] = useState<{ dataUrl: string; mode: string; modelUsed: string; caption: string } | null>(
    null
  );

  // Video Text-to-Video & Animate Photo (gemini-omni-1.2-flash)
  const [vidPrompt, setVidPrompt] = useState(
    'Slow cinematic studio dolly around a luxury structured leather tote bag on warm limestone, golden hour light rays shifting softly, crisp commercial e-commerce advertisement'
  );
  const [vidAspect, setVidAspect] = useState<'16:9' | '9:16'>('16:9');
  const [vidDuration, setVidDuration] = useState<number>(6);
  const [vidUpload, setVidUpload] = useState<{ base64: string; mimeType: string; name: string } | null>(null);
  const [vidBusy, setVidBusy] = useState(false);
  const [vidError, setVidError] = useState<string | null>(null);
  const [vidResult, setVidResult] = useState<{
    videoId: string;
    streamUrl: string;
    aspectRatio: string;
    mode: string;
    modelUsed: string;
  } | null>(null);

  const handleFileUpload = (
    file: File | undefined,
    setter: React.Dispatch<React.SetStateAction<{ base64: string; mimeType: string; name: string } | null>>
  ) => {
    if (!file) return;
    if (!['image/png', 'image/jpeg', 'image/webp'].includes(file.type)) {
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setter({ base64: reader.result, mimeType: file.type, name: file.name });
      }
    };
    reader.readAsDataURL(file);
  };

  const handleGenerateImage = async () => {
    setImgBusy(true);
    setImgError(null);
    try {
      const res = await fetch('/api/media/image', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          prompt: imgPrompt,
          aspectRatio: imgAspect,
          imageSize: imgSize,
          useImageSearch,
          sourceImageBase64: imgUpload?.base64,
          sourceMimeType: imgUpload?.mimeType,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.dataUrl) {
        throw new Error(json.error || 'Image generation failed.');
      }
      setImgResult({
        dataUrl: json.dataUrl,
        mode: json.mode,
        modelUsed: json.modelUsed,
        caption: json.caption || '',
      });
    } catch (err) {
      setImgError(err instanceof Error ? err.message : 'Image generation failed.');
    } finally {
      setImgBusy(false);
    }
  };

  const handleGenerateVideo = async () => {
    setVidBusy(true);
    setVidError(null);
    try {
      const res = await fetch('/api/media/video', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          workspaceId,
          prompt: vidPrompt,
          aspectRatio: vidAspect,
          durationSeconds: vidDuration,
          sourceImageBase64: vidUpload?.base64,
          sourceMimeType: vidUpload?.mimeType,
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.streamUrl) {
        throw new Error(json.error || 'Video generation failed.');
      }
      setVidResult({
        videoId: json.videoId,
        streamUrl: json.streamUrl,
        aspectRatio: json.aspectRatio,
        mode: json.mode,
        modelUsed: json.modelUsed,
      });
    } catch (err) {
      setVidError(err instanceof Error ? err.message : 'Video generation failed.');
    } finally {
      setVidBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
      {/* Left: Create & Edit Images (gemini-nano-banana-2.1) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div className="flex items-start justify-between gap-2">
          <div>
            <h3 className="font-display text-base font-bold flex items-center gap-2">
              <ImageIcon className="w-4 h-4 text-blue-600" />
              AI Ad Image Studio (Create & Edit)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Generate commercial visuals from scratch or upload a product photo to restyle with{' '}
              <span className="font-mono">gemini-nano-banana-2.1</span>.
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Optional: Upload Photo to Edit (PNG / JPEG / WebP)
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                <Upload className="w-3.5 h-3.5" />
                {imgUpload ? 'Change Photo' : 'Upload Product Photo'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], setImgUpload)}
                />
              </label>
              {imgUpload && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                  <span className="truncate max-w-[160px]">{imgUpload.name}</span>
                  <button type="button" onClick={() => setImgUpload(null)} aria-label="Remove uploaded image">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {imgUpload ? 'Edit Instructions (Applied to Uploaded Photo)' : 'Creative Prompt'}
            </label>
            <textarea
              rows={3}
              value={imgPrompt}
              onChange={(e) => setImgPrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Aspect Ratio</label>
              <select
                value={imgAspect}
                onChange={(e) => setImgAspect(e.target.value as typeof imgAspect)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
              >
                <option value="1:1">1:1 Square (IG / Meta Feed)</option>
                <option value="4:3">4:3 Editorial Catalog</option>
                <option value="16:9">16:9 Landscape Banner</option>
                <option value="9:16">9:16 Stories / Snap / Reels</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">Resolution</label>
              <select
                value={imgSize}
                onChange={(e) => setImgSize(e.target.value as typeof imgSize)}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
              >
                <option value="1K">1K Fast Commercial</option>
                <option value="2K">2K High-Resolution</option>
                <option value="4K">4K Ultra Studio Print</option>
              </select>
            </div>
          </div>

          <label className="inline-flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={useImageSearch}
              onChange={(e) => setUseImageSearch(e.target.checked)}
              className="accent-[#2563eb]"
            />
            <span>Enable Google Web &amp; Image Search Grounding for real-world visual references</span>
          </label>

          <button
            type="button"
            disabled={imgBusy || !imgPrompt.trim()}
            onClick={handleGenerateImage}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-md bg-[#1a1a1a] dark:bg-[#2563eb] text-white text-xs font-semibold hover:opacity-90 disabled:opacity-50"
          >
            <Sparkles className="w-4 h-4" />
            {imgBusy
              ? 'Generating with Nano Banana…'
              : imgUpload
                ? 'Edit Uploaded Product Photo'
                : 'Generate Ad Image'}
          </button>

          {imgError && <p className="text-rose-600 dark:text-rose-400 font-medium">{imgError}</p>}

          {imgResult && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-50 dark:bg-slate-950">
              <img
                src={imgResult.dataUrl}
                alt="Generated commercial creative"
                className="w-full max-h-80 object-contain bg-slate-900"
              />
              <div className="p-2.5 flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-500">
                  {imgResult.modelUsed} · {imgResult.mode}
                </span>
                <a
                  href={imgResult.dataUrl}
                  download={`yahivo-ad-creative-${Date.now()}.png`}
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download PNG
                </a>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* Right: Video from Text & Animate Photo (gemini-omni-1.2-flash) */}
      <div className="rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4">
        <div>
          <h3 className="font-display text-base font-bold flex items-center gap-2">
            <Film className="w-4 h-4 text-blue-600" />
            AI Video Ad Studio (Text-to-Video & Animate Photo)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Generate video ads from text or upload a product photo to animate into motion with{' '}
            <span className="font-mono">gemini-omni-1.2-flash</span>.
          </p>
        </div>

        <div className="space-y-3 text-xs">
          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              Optional: Upload Photo to Animate into Video
            </label>
            <div className="flex items-center gap-2">
              <label className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 dark:border-slate-700 cursor-pointer hover:bg-slate-50 dark:hover:bg-slate-800 font-medium">
                <Upload className="w-3.5 h-3.5" />
                {vidUpload ? 'Change Source Photo' : 'Upload Photo to Animate'}
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={(e) => handleFileUpload(e.target.files?.[0], setVidUpload)}
                />
              </label>
              {vidUpload && (
                <div className="flex items-center gap-1.5 px-2.5 py-1 rounded bg-blue-50 dark:bg-blue-950/40 text-blue-700 dark:text-blue-300">
                  <span className="truncate max-w-[160px]">{vidUpload.name}</span>
                  <button type="button" onClick={() => setVidUpload(null)} aria-label="Remove uploaded photo">
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>

          <div>
            <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
              {vidUpload ? 'Animation & Camera Motion Prompt' : 'Video Scene Prompt'}
            </label>
            <textarea
              rows={3}
              value={vidPrompt}
              onChange={(e) => setVidPrompt(e.target.value)}
              className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 p-2.5 text-xs"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Video Orientation
              </label>
              <select
                value={vidAspect}
                onChange={(e) => setVidAspect(e.target.value as '16:9' | '9:16')}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
              >
                <option value="16:9">16:9 Landscape (Web / YouTube)</option>
                <option value="9:16">9:16 Portrait (Reels / Snap / TikTok)</option>
              </select>
            </div>
            <div>
              <label className="block font-semibold text-slate-600 dark:text-slate-300 mb-1">
                Duration (seconds)
              </label>
              <select
                value={vidDuration}
                onChange={(e) => setVidDuration(Number(e.target.value))}
                className="w-full rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-950 px-2.5 py-1.5"
              >
                <option value={5}>5 seconds</option>
                <option value={6}>6 seconds</option>
                <option value={8}>8 seconds</option>
                <option value={10}>10 seconds</option>
              </select>
            </div>
          </div>

          <button
            type="button"
            disabled={vidBusy || !vidPrompt.trim()}
            onClick={handleGenerateVideo}
            className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-lg bg-slate-900 dark:bg-blue-700 text-white text-xs font-semibold hover:bg-slate-800 dark:hover:bg-blue-800 disabled:opacity-50"
          >
            <Film className="w-4 h-4" />
            {vidBusy
              ? 'Rendering Video with Omni Flash (30-60s)…'
              : vidUpload
                ? 'Animate Uploaded Photo into Video'
                : 'Generate Video from Text'}
          </button>

          {vidError && <p className="text-rose-600 dark:text-rose-400 font-medium">{vidError}</p>}

          {vidResult && (
            <div className="rounded-lg border border-slate-200 dark:border-slate-800 overflow-hidden bg-slate-950">
              <video
                src={vidResult.streamUrl}
                controls
                playsInline
                className="w-full max-h-80 object-contain"
              />
              <div className="p-2.5 bg-slate-50 dark:bg-slate-950 flex items-center justify-between text-[11px]">
                <span className="font-mono text-slate-500">
                  {vidResult.modelUsed} · {vidResult.aspectRatio} · {vidResult.mode.replace(/_/g, ' ')}
                </span>
                <a
                  href={vidResult.streamUrl}
                  download={`${vidResult.videoId}.mp4`}
                  className="inline-flex items-center gap-1 font-semibold text-blue-700 dark:text-blue-400 hover:underline"
                >
                  <Download className="w-3.5 h-3.5" />
                  Download MP4
                </a>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
