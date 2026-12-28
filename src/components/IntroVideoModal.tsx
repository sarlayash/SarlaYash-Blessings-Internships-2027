import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Copy,
  Download,
  Loader2,
  Maximize2,
  Minimize2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useDeviceMode } from '../lib/deviceMode';
import { APP_LOGO_URL, OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';

const resolvedBase =
  typeof import.meta !== 'undefined' && import.meta.env?.BASE_URL
    ? import.meta.env.BASE_URL
    : '/';

export const INTRO_VIDEO_URL = `${resolvedBase}assets/sarlayash-intro-2027.mp4`;
export const INTRO_VIDEO_FILENAME = 'SarlaYash-OfferDesk-Intro-2027.mp4';
export const INTRO_VIDEO_DEFAULT_DURATION_SEC = 90.17;
export const PLAYBACK_RATES = [0.9, 1.0, 1.15, 1.25] as const;

export interface IntroChapter {
  id: number;
  label: string;
  startSec: number;
  endSec: number;
}

// Exact timestamps measured from public/assets/sarlayash-intro-2027.mp4
export const INTRO_VIDEO_CHAPTERS: IntroChapter[] = [
  { id: 0, label: 'Welcome', startSec: 0.0, endSec: 13.5 },
  { id: 1, label: 'Programme', startSec: 13.5, endSec: 28.84 },
  { id: 2, label: 'Domains', startSec: 28.84, endSec: 45.22 },
  { id: 3, label: 'Clarity', startSec: 45.22, endSec: 60.16 },
  { id: 4, label: 'OfferDesk', startSec: 60.16, endSec: 73.45 },
  { id: 5, label: 'Join Us', startSec: 73.45, endSec: 90.17 },
];

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.floor(sec));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

interface IntroVideoModalProps {
  open: boolean;
  standalone?: boolean;
  onClose: () => void;
}

export const IntroVideoModal: React.FC<IntroVideoModalProps> = ({
  open,
  standalone = false,
  onClose,
}) => {
  const { isMobileMode } = useDeviceMode();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const [playing, setPlaying] = useState(false);
  const [ended, setEnded] = useState(false);
  const [muted, setMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(INTRO_VIDEO_DEFAULT_DURATION_SEC);
  const [playbackRate, setPlaybackRate] = useState<number>(1.0);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [downloadDone, setDownloadDone] = useState(false);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [buffering, setBuffering] = useState(false);

  const activeChapter = useMemo(() => {
    for (let i = INTRO_VIDEO_CHAPTERS.length - 1; i >= 0; i--) {
      if (currentTime >= INTRO_VIDEO_CHAPTERS[i].startSec - 0.1) {
        return INTRO_VIDEO_CHAPTERS[i].id;
      }
    }
    return 0;
  }, [currentTime]);

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  // Keep video playback rate synchronized
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.playbackRate = playbackRate;
    }
  }, [playbackRate]);

  // Keep muted state synchronized
  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.muted = muted;
    }
  }, [muted]);

  // Pause & reset cleanly when closed
  useEffect(() => {
    if (!open && videoRef.current) {
      videoRef.current.pause();
      setPlaying(false);
    }
  }, [open]);

  // Fullscreen listener
  useEffect(() => {
    const onFsChange = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, []);

  // Keyboard shortcuts while open
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !standalone) {
        onClose();
      } else if (e.key === ' ' && (e.target as HTMLElement)?.tagName !== 'BUTTON' && (e.target as HTMLElement)?.tagName !== 'SELECT') {
        e.preventDefault();
        const v = videoRef.current;
        if (!v) return;
        if (v.paused) {
          v.play().catch(() => {});
        } else {
          v.pause();
        }
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, standalone, onClose]);

  const handleTogglePlay = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    setVideoError(null);
    if (ended || v.currentTime >= (v.duration || duration) - 0.15) {
      v.currentTime = 0;
      setEnded(false);
    }
    if (v.paused) {
      v.play().catch(() => {
        setVideoError('Tap Play again to start audio and video playback.');
      });
    } else {
      v.pause();
    }
  }, [ended, duration]);

  const handleRestart = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    setVideoError(null);
    setEnded(false);
    v.currentTime = 0;
    v.play().catch(() => {});
  }, []);

  const handleSeek = useCallback((clientX: number, rect: DOMRect) => {
    const v = videoRef.current;
    if (!v || rect.width <= 0) return;
    const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const target = ratio * (v.duration || duration);
    v.currentTime = target;
    setCurrentTime(target);
    setEnded(false);
  }, [duration]);

  const handleJumpChapter = useCallback((startSec: number) => {
    const v = videoRef.current;
    if (!v) return;
    setVideoError(null);
    setEnded(false);
    v.currentTime = startSec;
    setCurrentTime(startSec);
    if (v.paused) {
      v.play().catch(() => {});
    }
  }, []);

  const handleToggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    const v = videoRef.current as (HTMLVideoElement & { webkitEnterFullscreen?: () => void }) | null;
    if (!document.fullscreenElement) {
      if (el?.requestFullscreen) {
        el.requestFullscreen().catch(() => {
          v?.webkitEnterFullscreen?.();
        });
      } else if (v?.webkitEnterFullscreen) {
        v.webkitEnterFullscreen();
      }
    } else {
      document.exitFullscreen().catch(() => {});
    }
  }, []);

  const handleCopyLink = useCallback(async () => {
    const shareUrl = `${window.location.origin}${window.location.pathname}#intro`;
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      setCopiedLink(false);
    }
  }, []);

  const handleDownloadVideo = useCallback(async () => {
    if (downloading) return;
    setDownloading(true);
    setDownloadDone(false);
    setVideoError(null);
    try {
      const res = await fetch(INTRO_VIDEO_URL, { cache: 'force-cache' });
      if (!res.ok) {
        throw new Error(`HTTP ${res.status}`);
      }
      const blob = await res.blob();
      const blobUrl = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = blobUrl;
      a.download = INTRO_VIDEO_FILENAME;
      a.rel = 'noopener';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(blobUrl), 60_000);
      setDownloadDone(true);
      setTimeout(() => setDownloadDone(false), 3200);
    } catch {
      // Fallback: trigger direct anchor download if blob fetch fails in restricted environments
      try {
        const a = document.createElement('a');
        a.href = INTRO_VIDEO_URL;
        a.download = INTRO_VIDEO_FILENAME;
        a.rel = 'noopener';
        document.body.appendChild(a);
        a.click();
        a.remove();
        setDownloadDone(true);
        setTimeout(() => setDownloadDone(false), 3200);
      } catch {
        setVideoError('Could not download the video file right now. Please try again.');
      }
    } finally {
      setDownloading(false);
    }
  }, [downloading]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[80] bg-[#08080A]/90 backdrop-blur-sm flex items-center justify-center p-2 sm:p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="OfferDesk Official Intro Video"
      onClick={() => {
        if (!standalone) onClose();
      }}
    >
      <div
        ref={containerRef}
        className={`w-full ${
          isFullscreen ? 'max-w-none h-full rounded-none' : isMobileMode ? 'max-w-[520px] rounded-xl' : 'max-w-[920px] rounded-xl'
        } bg-[#0B0D14] border border-white/15 shadow-2xl overflow-hidden flex flex-col my-auto`}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Modal Header */}
        <div className={`${isMobileMode ? 'px-3 py-2.5' : 'px-5 py-3'} bg-[#0F172A] border-b border-white/10 flex items-center justify-between gap-2`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={APP_LOGO_URL}
              alt="SarlaYash OfferDesk logo"
              className="w-8 h-8 rounded-md bg-black object-contain shrink-0 border border-[#E5C16A]/40"
            />
            <div className="min-w-0">
              <h2 className={`${isMobileMode ? 'text-[13.5px]' : 'text-[15px]'} font-bold text-white truncate`}>
                {isMobileMode ? 'OfferDesk Intro Video' : 'OfferDesk — Official Intro Video'}
              </h2>
              <p className="text-[11px] text-[#94A3B8] truncate">
                {formatTime(duration)} · HD 720p · English Voiceover & Captions
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            {!isMobileMode && (
              <button
                type="button"
                onClick={handleCopyLink}
                className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[12px] font-medium text-[#E2E8F0] bg-white/10 border border-white/15 rounded-md hover:bg-white/20 cursor-pointer whitespace-nowrap"
              >
                {copiedLink ? <Check className="w-3.5 h-3.5 text-[#34D399]" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedLink ? 'Copied' : 'Copy Link'}
              </button>
            )}
            <button
              type="button"
              onClick={handleDownloadVideo}
              disabled={downloading}
              className="inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 text-[12px] font-semibold text-[#0F172A] bg-[#E5C16A] rounded-md hover:bg-[#F3D285] disabled:opacity-70 cursor-pointer whitespace-nowrap"
              aria-label="Download video MP4 with English voiceover"
            >
              {downloading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : downloadDone ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Download className="w-3.5 h-3.5" />
              )}
              <span>
                {downloading
                  ? 'Saving…'
                  : downloadDone
                  ? 'Saved'
                  : isMobileMode
                  ? 'MP4'
                  : 'Download MP4'}
              </span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 text-[#CBD5E1] hover:text-white rounded-md hover:bg-white/10 cursor-pointer"
              aria-label="Close intro video"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* 16:9 HD Video Stage */}
        <div className="relative w-full aspect-video bg-black flex items-center justify-center overflow-hidden">
          <video
            ref={videoRef}
            src={INTRO_VIDEO_URL}
            poster={OFFICIAL_BANNER_URL}
            playsInline
            preload="metadata"
            className="w-full h-full object-contain cursor-pointer"
            onClick={handleTogglePlay}
            onPlay={() => {
              setPlaying(true);
              setEnded(false);
            }}
            onPause={() => setPlaying(false)}
            onEnded={() => {
              setPlaying(false);
              setEnded(true);
            }}
            onWaiting={() => setBuffering(true)}
            onPlaying={() => setBuffering(false)}
            onCanPlay={() => setBuffering(false)}
            onTimeUpdate={(e) => setCurrentTime(e.currentTarget.currentTime)}
            onLoadedMetadata={(e) => {
              const d = e.currentTarget.duration;
              if (Number.isFinite(d) && d > 1) setDuration(d);
              e.currentTarget.playbackRate = playbackRate;
            }}
            onError={() => {
              setVideoError('Unable to load the video stream. You can still download the MP4 directly using the button above.');
              setPlaying(false);
              setBuffering(false);
            }}
          />

          {/* Buffering spinner */}
          {buffering && playing && (
            <div className="absolute inset-0 flex items-center justify-center bg-black/30 pointer-events-none">
              <Loader2 className="w-9 h-9 text-[#E5C16A] animate-spin" />
            </div>
          )}

          {/* Center Play / Replay overlay when paused or ended */}
          {!playing && !videoError && (
            <button
              type="button"
              onClick={handleTogglePlay}
              className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-black/35 hover:bg-black/25 transition-colors cursor-pointer group"
              aria-label={ended ? 'Replay intro video' : 'Play intro video'}
            >
              <span className={`${isMobileMode ? 'w-14 h-14' : 'w-16 h-16'} rounded-full bg-[#E5C16A] text-[#0F172A] shadow-xl flex items-center justify-center group-hover:scale-105 transition-transform`}>
                {ended ? (
                  <RotateCcw className="w-7 h-7" />
                ) : (
                  <Play className="w-7 h-7 ml-1 fill-current" />
                )}
              </span>
              <span className="px-3 py-1 rounded-md bg-black/75 border border-white/15 text-[12px] font-medium text-white">
                {ended ? 'Replay Intro Video' : 'Play with English Voiceover'}
              </span>
            </button>
          )}

          {/* Error fallback overlay */}
          {videoError && (
            <div className="absolute inset-0 bg-[#08080A]/90 flex flex-col items-center justify-center p-6 text-center gap-3">
              <p className="text-[13px] text-[#E2E8F0] max-w-md">{videoError}</p>
              <button
                type="button"
                onClick={handleDownloadVideo}
                className="inline-flex items-center gap-2 px-4 py-2 text-[13px] font-semibold text-[#0F172A] bg-[#E5C16A] rounded-md hover:bg-[#F3D285] cursor-pointer"
              >
                <Download className="w-4 h-4" />
                Download Video (MP4)
              </button>
            </div>
          )}
        </div>

        {/* Controls Bar (sits cleanly BELOW the video so captions are never covered) */}
        <div className={`${isMobileMode ? 'px-3 py-3 space-y-2.5' : 'px-5 py-3.5 space-y-3'} bg-[#0F172A] border-t border-white/10`}>
          {/* Interactive Progress / Seek Bar */}
          <div className="flex items-center gap-2.5">
            <span className="font-mono text-[11px] text-[#CBD5E1] tabular-nums w-9 shrink-0">
              {formatTime(currentTime)}
            </span>
            <div
              role="slider"
              aria-label="Video progress"
              aria-valuemin={0}
              aria-valuemax={Math.round(duration)}
              aria-valuenow={Math.round(currentTime)}
              tabIndex={0}
              className="relative flex-1 h-2 bg-white/15 rounded-full cursor-pointer group"
              onClick={(e) => handleSeek(e.clientX, e.currentTarget.getBoundingClientRect())}
            >
              <div
                className="h-full bg-[#E5C16A] rounded-full transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
              <span
                className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-3.5 h-3.5 rounded-full bg-[#FDE68A] shadow border border-[#0F172A]"
                style={{ left: `${progressPct}%` }}
              />
            </div>
            <span className="font-mono text-[11px] text-[#94A3B8] tabular-nums w-9 text-right shrink-0">
              {formatTime(duration)}
            </span>
          </div>

          {/* Primary Controls Row */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-[#E5C16A] text-[#0F172A] hover:bg-[#F3D285] cursor-pointer"
                aria-label={playing ? 'Pause video' : 'Play video'}
              >
                {playing ? <Pause className="w-4 h-4 fill-current" /> : <Play className="w-4 h-4 ml-0.5 fill-current" />}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/10 text-[#E2E8F0] hover:bg-white/20 cursor-pointer"
                aria-label="Restart video"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setMuted((m) => !m)}
                className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/10 text-[#E2E8F0] hover:bg-white/20 cursor-pointer"
                aria-label={muted ? 'Unmute audio' : 'Mute audio'}
              >
                {muted ? <VolumeX className="w-4 h-4 text-[#FCA5A5]" /> : <Volume2 className="w-4 h-4" />}
              </button>
            </div>

            <div className="flex items-center gap-1.5">
              <select
                value={playbackRate}
                onChange={(e) => setPlaybackRate(Number(e.target.value))}
                aria-label="Playback speed"
                className="h-9 px-2 text-[12px] font-mono text-white bg-white/10 border border-white/15 rounded-md focus:outline-none focus:ring-1 focus:ring-[#E5C16A] cursor-pointer"
              >
                {PLAYBACK_RATES.map((r) => (
                  <option key={r} value={r} className="bg-[#0F172A] text-white">
                    {r.toFixed(r === 1 ? 1 : r === 1.15 ? 2 : r === 1.25 ? 2 : 1)}x
                  </option>
                ))}
              </select>
              {isMobileMode && (
                <button
                  type="button"
                  onClick={handleCopyLink}
                  className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/10 text-[#E2E8F0] hover:bg-white/20 cursor-pointer"
                  aria-label="Copy video link"
                >
                  {copiedLink ? <Check className="w-4 h-4 text-[#34D399]" /> : <Copy className="w-4 h-4" />}
                </button>
              )}
              <button
                type="button"
                onClick={handleToggleFullscreen}
                className="inline-flex items-center justify-center w-9 h-9 rounded-md bg-white/10 text-[#E2E8F0] hover:bg-white/20 cursor-pointer"
                aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              >
                {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
              </button>
            </div>
          </div>

          {/* Chapter Jump Buttons */}
          <div className={`grid ${isMobileMode ? 'grid-cols-3' : 'grid-cols-3 sm:grid-cols-6'} gap-1.5`}>
            {INTRO_VIDEO_CHAPTERS.map((ch) => {
              const active = activeChapter === ch.id;
              return (
                <button
                  key={ch.id}
                  type="button"
                  onClick={() => handleJumpChapter(ch.startSec)}
                  className={`px-2 py-1.5 rounded-md text-left transition-colors cursor-pointer border ${
                    active
                      ? 'bg-[#E5C16A]/18 border-[#E5C16A] text-white'
                      : 'bg-white/5 border-white/10 text-[#CBD5E1] hover:bg-white/10'
                  }`}
                >
                  <div className="font-mono text-[10px] text-[#E5C16A] tabular-nums">
                    {formatTime(ch.startSec)}
                  </div>
                  <div className="text-[11.5px] font-medium truncate">{ch.label}</div>
                </button>
              );
            })}
          </div>

          {/* Download Callout Footer */}
          <div className={`pt-2 border-t border-white/10 flex ${isMobileMode ? 'flex-col items-stretch' : 'flex-row items-center justify-between'} gap-2`}>
            <p className="text-[11.5px] text-[#94A3B8]">
              Share on WhatsApp, LinkedIn, or Instagram — includes full English voiceover, music & captions.
            </p>
            <button
              type="button"
              onClick={handleDownloadVideo}
              disabled={downloading}
              className="inline-flex items-center justify-center gap-2 px-4 py-2 text-[12.5px] font-semibold text-[#0F172A] bg-[#E5C16A] rounded-md hover:bg-[#F3D285] disabled:opacity-70 cursor-pointer whitespace-nowrap shrink-0"
            >
              {downloading ? (
                <Loader2 className="w-4 h-4 animate-spin" />
              ) : downloadDone ? (
                <Check className="w-4 h-4" />
              ) : (
                <Download className="w-4 h-4" />
              )}
              <span>
                {downloading
                  ? 'Preparing Download…'
                  : downloadDone
                  ? 'Video Downloaded!'
                  : 'Download Video (MP4 · 3.9 MB)'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
