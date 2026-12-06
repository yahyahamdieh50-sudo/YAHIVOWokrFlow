import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowRight,
  Captions,
  CheckCircle2,
  Languages,
  Loader2,
  Maximize2,
  Mic,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  formatTimecode,
  getActiveChapter,
  getActiveSegment,
  TOTAL_WELCOME_TOUR_SECONDS,
  WELCOME_VIDEO_CONTENT,
  type WelcomeVideoLang,
} from '../lib/welcomeVideoTimeline';

interface WelcomeVideoSectionProps {
  lang: WelcomeVideoLang;
  onStartOnboarding: () => void;
  onEnterDemoDashboard: (initialTab?: string) => void;
}

interface WelcomeVideoStatusResponse {
  available: boolean;
  language: WelcomeVideoLang;
  availableLanguages?: {
    en: boolean;
    ar: boolean;
  };
  streamUrl: string;
  subtitlesUrl: string;
  posterUrl: string;
  videoDurationSec: number;
  targetDurationSec: number;
  isFullTwoMinuteVideo: boolean;
  hasStudioVoiceover: boolean;
  voiceSyncedLipTiming?: boolean;
  generationProgress?: {
    inProgress: boolean;
    completedSegments: number;
    totalSegments: number;
    currentSegmentLabel: string | null;
    lastError: string | null;
  };
}

export const WelcomeVideoSection: React.FC<WelcomeVideoSectionProps> = ({
  lang,
  onStartOnboarding,
  onEnterDemoDashboard,
}) => {
  const [videoLang, setVideoLang] = useState<WelcomeVideoLang>(lang);
  const content = WELCOME_VIDEO_CONTENT[videoLang];
  const secondaryLang: WelcomeVideoLang = videoLang === 'ar' ? 'en' : 'ar';
  const secondaryContent = WELCOME_VIDEO_CONTENT[secondaryLang];
  const isAr = videoLang === 'ar';

  const playerShellRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pendingResumeRef = useRef<{ timeSec: number; wasPlaying: boolean } | null>(null);

  const [videoStatus, setVideoStatus] = useState<WelcomeVideoStatusResponse | null>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(TOTAL_WELCOME_TOUR_SECONDS);
  const [volume, setVolume] = useState(0.85);
  const [muted, setMuted] = useState(false);
  const [captionsOn, setCaptionsOn] = useState(true);
  const [bilingualCaptions, setBilingualCaptions] = useState(false);
  const [playbackRate, setPlaybackRate] = useState<number>(1);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [narrationBusy, setNarrationBusy] = useState(false);
  const [narrationMessage, setNarrationMessage] = useState<string | null>(null);

  const activeChapter = getActiveChapter(content.chapters, currentTime) || content.chapters[0];
  const activeSegment = getActiveSegment(content.segments, currentTime) || content.segments[0];
  const secondarySegment =
    getActiveSegment(secondaryContent.segments, currentTime) || secondaryContent.segments[0];

  const fetchStatus = async (targetLang: WelcomeVideoLang) => {
    try {
      const res = await fetch(`/api/welcome-video/status?lang=${targetLang}`);
      if (!res.ok) return;
      const json = (await res.json()) as WelcomeVideoStatusResponse;
      setVideoStatus(json);
      if (json.videoDurationSec > 0) {
        setDuration(json.videoDurationSec);
      }
    } catch {
      // Preserve existing metadata on transient fetch issue
    }
  };

  useEffect(() => {
    setVideoLang(lang);
  }, [lang]);

  useEffect(() => {
    setNarrationMessage(null);
    fetchStatus(videoLang);
  }, [videoLang]);

  const handleSelectVideoLang = (nextLang: WelcomeVideoLang) => {
    if (nextLang === videoLang) return;
    const video = videoRef.current;
    pendingResumeRef.current = {
      timeSec: video ? video.currentTime : currentTime,
      wasPlaying: Boolean(video && !video.paused && !video.ended),
    };
    setVideoLang(nextLang);
  };

  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.volume = volume;
    video.muted = muted;
  }, [volume, muted, videoStatus?.streamUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    video.playbackRate = playbackRate;
  }, [playbackRate, videoStatus?.streamUrl]);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || !video.textTracks || video.textTracks.length === 0) return;
    // Use our crisp docked subtitle bar in normal view and native cues cleanly in fullscreen
    for (let i = 0; i < video.textTracks.length; i += 1) {
      video.textTracks[i].mode = captionsOn && isFullscreen ? 'showing' : 'hidden';
    }
  }, [captionsOn, isFullscreen, videoStatus?.streamUrl]);

  const togglePlayPause = async () => {
    const video = videoRef.current;
    if (!video) return;
    if (video.paused || video.ended) {
      if (video.ended) {
        video.currentTime = 0;
        setCurrentTime(0);
      }
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        setIsPlaying(false);
      }
    } else {
      video.pause();
      setIsPlaying(false);
    }
  };

  const handleReplay = async () => {
    const video = videoRef.current;
    if (!video) return;
    video.currentTime = 0;
    setCurrentTime(0);
    try {
      await video.play();
      setIsPlaying(true);
    } catch {
      setIsPlaying(false);
    }
  };

  const handleSeek = (nextSec: number) => {
    const safe = Math.max(0, Math.min(duration || TOTAL_WELCOME_TOUR_SECONDS, nextSec));
    setCurrentTime(safe);
    const video = videoRef.current;
    if (video) {
      video.currentTime = safe;
    }
  };

  const handleJumpToChapter = async (startSec: number) => {
    handleSeek(startSec);
    const video = videoRef.current;
    if (video && video.paused) {
      try {
        await video.play();
        setIsPlaying(true);
      } catch {
        // Ignore autoplay restriction
      }
    }
  };

  const handleToggleFullscreen = async () => {
    const shell = playerShellRef.current;
    const video = videoRef.current;
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
        return;
      }
      if (shell && shell.requestFullscreen) {
        await shell.requestFullscreen();
        return;
      }
      if (video && video.requestFullscreen) {
        await video.requestFullscreen();
      }
    } catch {
      // Fullscreen may be blocked inside restricted embeds
    }
  };

  const handleCycleSpeed = () => {
    const speeds = [1, 1.25, 1.5];
    const nextIdx = (speeds.indexOf(playbackRate) + 1) % speeds.length;
    setPlaybackRate(speeds[nextIdx]);
  };

  const handleSynthesizeVoiceover = async () => {
    setNarrationBusy(true);
    setNarrationMessage(null);
    try {
      const res = await fetch('/api/welcome-video/narration', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ language: videoLang }),
      });
      const json = await res.json();
      if (!res.ok || !json.ok) {
        setNarrationMessage(
          json.error ||
            'Could not synthesize studio voiceover narration right now. Please try again.'
        );
      } else {
        setVideoStatus(json);
        setNarrationMessage(
          isAr
            ? 'تم تجهيز التعليق الصوتي البشري بالعربية ومزامنته مع الفيديو بالكامل.'
            : 'Studio human voiceover synthesized and synchronized with the 2-minute walkthrough.'
        );
      }
    } catch {
      setNarrationMessage('Could not reach the server narration endpoint.');
    } finally {
      setNarrationBusy(false);
    }
  };

  const totalDuration = duration > 0 ? duration : TOTAL_WELCOME_TOUR_SECONDS;
  const progressPct = Math.min(100, Math.max(0, (currentTime / totalDuration) * 100));

  return (
    <div className="space-y-6">
      {/* Header Row + In-Player Video Language Switcher */}
      <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
        <div className="max-w-3xl space-y-2" dir={isAr ? 'rtl' : 'ltr'}>
          <p className="text-sm font-semibold text-blue-700 dark:text-blue-400">
            {isAr ? 'الفيديو التعريفي الكامل · دقيقتان · بالعربية والإنجليزية' : 'Complete Product Walkthrough · 2 Minutes · English & Arabic'}
          </p>
          <h2 className="font-display text-2xl sm:text-3xl font-bold text-slate-900 dark:text-white tracking-tight">
            {content.headline}
          </h2>
          <p className="text-sm sm:text-base text-slate-600 dark:text-slate-300 leading-relaxed">
            {content.subheadline}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {/* Segmented Video Audio & Overlay Language Switcher */}
          <div
            role="group"
            aria-label="Video language"
            className="inline-flex items-center p-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-slate-100/80 dark:bg-slate-800/80"
          >
            <button
              type="button"
              onClick={() => handleSelectVideoLang('en')}
              aria-pressed={videoLang === 'en'}
              data-testid="video-lang-en"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                videoLang === 'en'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              English
            </button>
            <button
              type="button"
              onClick={() => handleSelectVideoLang('ar')}
              aria-pressed={videoLang === 'ar'}
              data-testid="video-lang-ar"
              className={`px-3 py-1.5 rounded-md text-xs font-semibold transition-colors ${
                videoLang === 'ar'
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-white shadow-xs'
                  : 'text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white'
              }`}
            >
              العربية
            </button>
          </div>

          {videoStatus && !videoStatus.hasStudioVoiceover && (
            <button
              type="button"
              onClick={handleSynthesizeVoiceover}
              disabled={narrationBusy}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-900 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-semibold text-slate-700 dark:text-slate-200 transition-colors disabled:opacity-60"
            >
              {narrationBusy ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin text-blue-700" />
              ) : (
                <Mic className="w-3.5 h-3.5 text-blue-700 dark:text-blue-400" />
              )}
              <span>
                {narrationBusy
                  ? isAr
                    ? 'جاري تجهيز الصوت…'
                    : 'Synthesizing Voiceover…'
                  : isAr
                    ? 'توليد التعليق الصوتي البشري'
                    : 'Add Studio Voiceover'}
              </span>
            </button>
          )}
        </div>
      </div>

      {narrationMessage && (
        <div className="px-4 py-2.5 rounded-lg border border-blue-200 dark:border-blue-900 bg-blue-50 dark:bg-blue-950/40 text-xs text-blue-900 dark:text-blue-200">
          {narrationMessage}
        </div>
      )}

      {/* Main Cinema Player + Chapter Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Video Player Frame + Docked Subtitles + Full Controls */}
        <div
          ref={playerShellRef}
          className="lg:col-span-8 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 overflow-hidden shadow-sm flex flex-col"
        >
          {/* 16:9 Clean Video Viewport (Never Obstructed by Controls) */}
          <div className="relative aspect-video w-full bg-slate-900 overflow-hidden">
            {videoStatus?.available ? (
              <video
                key={videoStatus.streamUrl}
                ref={videoRef}
                src={videoStatus.streamUrl}
                poster={videoStatus.posterUrl}
                playsInline
                preload="metadata"
                onClick={togglePlayPause}
                onLoadedMetadata={(e) => {
                  const vid = e.currentTarget;
                  if (Number.isFinite(vid.duration) && vid.duration > 0) {
                    setDuration(vid.duration);
                  }
                  const pending = pendingResumeRef.current;
                  if (pending) {
                    pendingResumeRef.current = null;
                    const safeTime = Math.max(
                      0,
                      Math.min(vid.duration || TOTAL_WELCOME_TOUR_SECONDS, pending.timeSec)
                    );
                    vid.currentTime = safeTime;
                    setCurrentTime(safeTime);
                    if (pending.wasPlaying) {
                      vid.play().then(
                        () => setIsPlaying(true),
                        () => setIsPlaying(false)
                      );
                    }
                  }
                }}
                onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onEnded={() => setIsPlaying(false)}
                className="w-full h-full object-cover bg-slate-950 cursor-pointer"
              >
                <track
                  kind="subtitles"
                  src={videoStatus.subtitlesUrl}
                  srcLang={videoLang}
                  label={isAr ? 'العربية' : 'English'}
                />
              </video>
            ) : (
              <div className="w-full h-full flex items-center justify-center text-slate-300 text-sm p-6 text-center">
                {isAr
                  ? 'جاري تحميل الجولة التعريفية الكاملة لمنصة YahivoWorkflow…'
                  : 'Loading YahivoWorkflow 2-minute product walkthrough…'}
              </div>
            )}

            {/* Center Play Button Overlay only when Paused at Start */}
            {!isPlaying && currentTime < 0.5 && videoStatus?.available && (
              <button
                type="button"
                aria-label="Play 2-minute introduction video"
                onClick={togglePlayPause}
                className="absolute inset-0 flex items-center justify-center bg-slate-950/35 hover:bg-slate-950/25 transition-colors group"
              >
                <span className="inline-flex items-center gap-3 px-6 py-3.5 rounded-full bg-white text-slate-900 font-semibold text-sm shadow-lg group-hover:scale-[1.02] transition-transform">
                  <Play className="w-5 h-5 fill-blue-700 text-blue-700" />
                  <span>{isAr ? 'تشغيل الجولة بالعربية (2:00)' : 'Play 2-Minute Walkthrough'}</span>
                </span>
              </button>
            )}
          </div>

          {/* Docked Synchronized Subtitles Strip (Zero Visual Overlap) */}
          {captionsOn && (
            <div
              aria-live="polite"
              className="px-4 sm:px-5 py-3 bg-slate-900 text-slate-50 border-t border-slate-800 min-h-[72px] flex flex-col justify-center gap-1.5"
            >
              <div
                dir={isAr ? 'rtl' : 'ltr'}
                className="flex items-center justify-between gap-2 text-[11px] font-medium text-blue-300"
              >
                <span>{activeSegment.label}</span>
                <span className="font-mono tabular-nums text-slate-400">
                  {formatTimecode(currentTime)} / {formatTimecode(totalDuration)}
                </span>
              </div>
              <p
                dir={isAr ? 'rtl' : 'ltr'}
                className="text-xs sm:text-sm text-white leading-relaxed"
              >
                {activeSegment.spokenScript}
              </p>
              {bilingualCaptions && (
                <p
                  dir={secondaryLang === 'ar' ? 'rtl' : 'ltr'}
                  className="text-xs text-slate-300 leading-relaxed pt-1 border-t border-slate-800/90"
                >
                  {secondarySegment.spokenScript}
                </p>
              )}
            </div>
          )}

          {/* Full Commercial Playback Controls Bar (Desktop & Mobile) */}
          <div className="px-4 sm:px-5 py-3.5 bg-white dark:bg-slate-900 border-t border-slate-200 dark:border-slate-800 space-y-3">
            {/* Timeline Scrubber */}
            <div className="space-y-1">
              <div className="relative flex items-center">
                <input
                  type="range"
                  aria-label="Video timeline position"
                  min={0}
                  max={totalDuration}
                  step={0.25}
                  value={Math.min(currentTime, totalDuration)}
                  onChange={(e) => handleSeek(Number(e.target.value))}
                  className="w-full h-1.5 accent-blue-700 cursor-pointer"
                />
              </div>
              <div className="flex items-center justify-between text-[11px] font-mono tabular-nums text-slate-500 dark:text-slate-400">
                <span>{formatTimecode(currentTime)}</span>
                <span
                  dir={isAr ? 'rtl' : 'ltr'}
                  className="truncate px-2 font-sans text-slate-600 dark:text-slate-300 font-medium"
                >
                  {activeChapter.title}
                </span>
                <span>{formatTimecode(totalDuration)}</span>
              </div>
              {/* Subtle progress track indicator */}
              <div className="sr-only" aria-valuenow={Math.round(progressPct)}>
                {Math.round(progressPct)}%
              </div>
            </div>

            {/* Primary Controls Row */}
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={togglePlayPause}
                  aria-label={isPlaying ? 'Pause video' : 'Play video'}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-700 hover:bg-blue-800 text-white text-xs font-semibold transition-colors"
                >
                  {isPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                  <span>{isPlaying ? (isAr ? 'إيقاف' : 'Pause') : isAr ? 'تشغيل' : 'Play'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleReplay}
                  aria-label="Replay video from start"
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">{isAr ? 'إعادة' : 'Replay'}</span>
                </button>

                {/* Mute & Volume Slider */}
                <div className="flex items-center gap-1.5 pl-1">
                  <button
                    type="button"
                    onClick={() => setMuted((m) => !m)}
                    aria-label={muted ? 'Unmute audio' : 'Mute audio'}
                    className="p-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-slate-700 dark:text-slate-200 transition-colors"
                  >
                    {muted || volume === 0 ? (
                      <VolumeX className="w-3.5 h-3.5" />
                    ) : (
                      <Volume2 className="w-3.5 h-3.5" />
                    )}
                  </button>
                  <input
                    type="range"
                    aria-label="Volume"
                    min={0}
                    max={1}
                    step={0.05}
                    value={muted ? 0 : volume}
                    onChange={(e) => {
                      const next = Number(e.target.value);
                      setVolume(next);
                      if (next > 0 && muted) setMuted(false);
                    }}
                    className="w-16 sm:w-20 accent-blue-700 cursor-pointer"
                  />
                </div>
              </div>

              <div className="flex items-center gap-1.5 sm:gap-2">
                <button
                  type="button"
                  onClick={() => setCaptionsOn((c) => !c)}
                  aria-pressed={captionsOn}
                  aria-label="Toggle subtitles"
                  className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    captionsOn
                      ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Captions className="w-3.5 h-3.5" />
                  <span>CC</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    if (!captionsOn) setCaptionsOn(true);
                    setBilingualCaptions((b) => !b);
                  }}
                  aria-pressed={captionsOn && bilingualCaptions}
                  aria-label="Toggle bilingual Arabic and English subtitles"
                  data-testid="video-bilingual-cc"
                  className={`inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border text-xs font-semibold transition-colors ${
                    captionsOn && bilingualCaptions
                      ? 'border-blue-700 bg-blue-50 dark:bg-blue-950/50 text-blue-700 dark:text-blue-300'
                      : 'border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                  }`}
                >
                  <Languages className="w-3.5 h-3.5" />
                  <span>AR+EN</span>
                </button>

                <button
                  type="button"
                  onClick={handleCycleSpeed}
                  aria-label="Change playback speed"
                  className="px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 font-mono text-xs font-medium text-slate-700 dark:text-slate-200 tabular-nums transition-colors"
                >
                  {playbackRate}x
                </button>

                <button
                  type="button"
                  onClick={handleToggleFullscreen}
                  aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
                  className="inline-flex items-center gap-1 px-2.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 hover:bg-slate-50 dark:hover:bg-slate-800 text-xs font-medium text-slate-700 dark:text-slate-200 transition-colors"
                >
                  {isFullscreen ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  <span className="hidden sm:inline">
                    {isFullscreen ? (isAr ? 'خروج' : 'Exit') : isAr ? 'ملء الشاشة' : 'Fullscreen'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Interactive Chapter Guide & Active Topic Details */}
        <div
          dir={isAr ? 'rtl' : 'ltr'}
          className="lg:col-span-4 rounded-xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 space-y-4"
        >
          <div className="space-y-1 border-b border-slate-200 dark:border-slate-800 pb-3">
            <h3 className="font-display text-sm font-bold text-slate-900 dark:text-white">
              {isAr ? 'فصول الجولة التعريفية (2:00)' : 'Walkthrough Chapters (2:00)'}
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              {isAr
                ? 'اضغط على أي فصل للانتقال مباشرة في الفيديو'
                : 'Select any chapter to jump directly to that part of the demonstration'}
            </p>
          </div>

          <div className="space-y-1.5">
            {content.chapters.map((chapter) => {
              const isActive = chapter.id === activeChapter.id;
              return (
                <button
                  key={chapter.id}
                  type="button"
                  onClick={() => handleJumpToChapter(chapter.startSec)}
                  className={`w-full ${isAr ? 'text-right' : 'text-left'} px-3 py-2.5 rounded-lg border transition-colors flex items-center justify-between gap-2 ${
                    isActive
                      ? 'border-blue-200 dark:border-blue-900 bg-blue-50/70 dark:bg-blue-950/40 text-blue-900 dark:text-blue-200'
                      : 'border-transparent hover:bg-slate-50 dark:hover:bg-slate-800/70 text-slate-700 dark:text-slate-300'
                  }`}
                >
                  <span className="text-xs font-semibold truncate">{chapter.title}</span>
                  <span className="font-mono text-[11px] text-slate-400 tabular-nums shrink-0">
                    {formatTimecode(chapter.startSec)}
                  </span>
                </button>
              );
            })}
          </div>

          {/* Active Chapter Key Takeaways */}
          <div className="pt-3 border-t border-slate-200 dark:border-slate-800 space-y-3">
            <p className="text-xs font-semibold text-slate-900 dark:text-white">
              {activeChapter.benefit}
            </p>
            <ul className="space-y-1.5">
              {activeChapter.steps.slice(0, 3).map((step) => (
                <li key={step} className="flex items-start gap-2 text-xs text-slate-600 dark:text-slate-300">
                  <CheckCircle2 className="w-3.5 h-3.5 text-teal-600 shrink-0 mt-0.5" />
                  <span>{step}</span>
                </li>
              ))}
            </ul>
            <button
              type="button"
              onClick={() =>
                activeChapter.ctaAction === 'onboarding'
                  ? onStartOnboarding()
                  : onEnterDemoDashboard('overview')
              }
              className="w-full inline-flex items-center justify-center gap-1.5 py-2.5 px-4 rounded-lg bg-slate-900 dark:bg-white text-white dark:text-slate-900 text-xs font-semibold hover:bg-slate-800 dark:hover:bg-slate-100 transition-colors"
            >
              <span>{activeChapter.ctaLabel}</span>
              <ArrowRight className={`w-3.5 h-3.5 ${isAr ? 'rotate-180' : ''}`} />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
