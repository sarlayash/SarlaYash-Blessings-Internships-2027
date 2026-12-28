import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Check,
  Code2,
  Copy,
  Maximize2,
  Megaphone,
  Minimize2,
  Music,
  Pause,
  Play,
  RotateCcw,
  ShieldCheck,
  Subtitles,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import obsidianBanner from '../assets/images/bulletin_cohort_banner_1798445488436.jpg';
import emeraldBanner from '../assets/images/bulletin_milestone_gold_1798445529678.jpg';
import studioPhoto from '../assets/images/intro_learning_studio_1798445488348.jpg';
import { OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';

interface IntroScene {
  id: number;
  label: string;
  startSec: number;
  endSec: number;
  background: string;
  narration: string;
  eyebrow: string;
  headline: string;
  subline: string;
  items?: string[];
  accent: string;
}

const TOTAL_SECONDS = 60;

const SCENES: IntroScene[] = [
  {
    id: 0,
    label: 'Welcome',
    startSec: 0,
    endSec: 10,
    background: obsidianBanner,
    eyebrow: 'SarlaYash Learning Solutions LLP',
    headline: 'Welcome to OfferDesk — Blessings Internships 2027',
    subline: "Don't just learn. Build something you can prove.",
    narration:
      "Welcome to OfferDesk, the official portal for SarlaYash Blessings Internships 2027. Here, we believe you shouldn't just learn — you should build something you can prove.",
    accent: '#E5C16A',
  },
  {
    id: 1,
    label: 'Programme',
    startSec: 10,
    endSec: 20,
    background: studioPhoto,
    eyebrow: 'Cohort Schedule',
    headline: 'Flexible. Focused. 100% Online.',
    subline: 'Starting 05 January 2027 · Open to learners across backgrounds and regions.',
    items: [
      '30, 60, or 90 Days',
      '1 Hour Daily Commitment',
      '20 Working Days / Month',
      'Merit Stipend: ₹2,500–₹5,000',
    ],
    narration:
      'Starting January fifth, twenty twenty-seven, choose thirty, sixty, or ninety days with just one focused hour daily, completely online. Top performers can earn a merit-based stipend up to five thousand rupees.',
    accent: '#F59E0B',
  },
  {
    id: 2,
    label: 'Domains',
    startSec: 20,
    endSec: 30,
    background: obsidianBanner,
    eyebrow: 'Real Technical Work',
    headline: 'Build Portfolio & GitHub Proof of Work',
    subline: 'Discover → Learn → Build → Demonstrate → Receive Feedback → Improve',
    items: [
      'Programming & Web Dev',
      'AI & Generative AI',
      'Data Analytics',
      'Java, Python & DSA',
      'Cybersecurity',
    ],
    narration:
      'Work on real projects across Web Development, Artificial Intelligence, Data Analytics, Java, Python, and Cybersecurity. Discover, learn, build, demonstrate, receive feedback, and continuously improve.',
    accent: '#60A5FA',
  },
  {
    id: 3,
    label: 'Clarity',
    startSec: 30,
    endSec: 40,
    background: studioPhoto,
    eyebrow: 'Before You Join',
    headline: 'Clarity Over Confusion. Always.',
    subline: 'Every participant receives written criteria and transparent guidance.',
    items: [
      '₹250 weekly refundable deposit',
      'Refunded after first 30 days',
      'Structured mentorship & reviews',
      'Proof-of-work certificates',
    ],
    narration:
      'We respect thoughtful questions. Our two hundred fifty rupee weekly commitment deposit builds accountability and is refundable after thirty days under clear written criteria, backed by real mentorship and reviews.',
    accent: '#34D399',
  },
  {
    id: 4,
    label: 'OfferDesk',
    startSec: 40,
    endSec: 50,
    background: obsidianBanner,
    eyebrow: 'Verified Portal',
    headline: 'QR-Verified Offers & Live Bulletin Board',
    subline: 'Sign in with Google to access your offer, accept digitally, and stay notified.',
    items: [
      'Private Google Sign-In access',
      'Single-page QR-verified PDFs',
      'In-app acknowledge & accept',
      'Live announcements & alerts',
    ],
    narration:
      'Inside OfferDesk, sign in securely with Google to download your QR-verified offer letter, acknowledge and accept terms right in the app, and receive live banner announcements on the Bulletin Board.',
    accent: '#E5C16A',
  },
  {
    id: 5,
    label: 'Join Us',
    startSec: 50,
    endSec: 60,
    background: emeraldBanner,
    eyebrow: 'Legacy of Values · Future of Learning',
    headline: 'Ready to Begin Your 2027 Journey?',
    subline: 'Apply at namaste@sarlayash.com · Powered By Kapil',
    narration:
      'Your journey starts here. Sign in with Google to view your offer, or email namaste at sarlayash dot com with your name, duration, and domain. Legacy of values. Future of learning.',
    accent: '#FDE68A',
  },
];

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.min(TOTAL_SECONDS, Math.floor(sec)));
  const m = Math.floor(clamped / 60);
  const s = clamped % 60;
  return `${m}:${String(s).padStart(2, '0')}`;
}

function pickPreferredEnglishVoice(voices: SpeechSynthesisVoice[]): SpeechSynthesisVoice | null {
  const english = voices.filter((v) => v.lang.toLowerCase().startsWith('en'));
  if (english.length === 0) return null;
  const preferred = [
    /google.*us.*english/i,
    /google.*uk.*english/i,
    /microsoft.*(aria|jenny|neerja|sonia|ryan)/i,
    /samantha/i,
    /daniel/i,
    /rishi/i,
    /natural/i,
  ];
  for (const rx of preferred) {
    const match = english.find((v) => rx.test(v.name));
    if (match) return match;
  }
  return english.find((v) => v.default) || english[0];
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
  const [playing, setPlaying] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [ended, setEnded] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const spokenSceneRef = useRef<number | null>(null);
  const lastTickRef = useRef<number | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);

  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const stopSpeech = useCallback(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // Ignore cancellation errors
      }
    }
    spokenSceneRef.current = null;
  }, []);

  const stopMusic = useCallback(() => {
    if (masterGainRef.current && audioCtxRef.current) {
      try {
        masterGainRef.current.gain.setTargetAtTime(0, audioCtxRef.current.currentTime, 0.15);
      } catch {
        // Ignore audio errors
      }
    }
  }, []);

  const startMusicPad = useCallback(() => {
    if (typeof window === 'undefined' || musicMuted) return;
    try {
      const Ctx =
        window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!Ctx) return;
      if (!audioCtxRef.current) {
        const ctx = new Ctx();
        const master = ctx.createGain();
        master.gain.value = 0;
        master.connect(ctx.destination);

        // Warm subtle harmonic pad (C2, G2, E3, B3) filtered softly
        const filter = ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.value = 460;
        filter.connect(master);

        const freqs = [130.81, 196.0, 246.94, 329.63];
        freqs.forEach((f, idx) => {
          const osc = ctx.createOscillator();
          osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
          osc.frequency.value = f;
          const g = ctx.createGain();
          g.gain.value = idx === 0 ? 0.35 : 0.18;
          osc.connect(g);
          g.connect(filter);
          osc.start();
        });

        audioCtxRef.current = ctx;
        masterGainRef.current = master;
      }
      if (audioCtxRef.current.state === 'suspended') {
        audioCtxRef.current.resume().catch(() => {});
      }
      masterGainRef.current?.gain.setTargetAtTime(0.032, audioCtxRef.current.currentTime, 0.5);
    } catch {
      // Ignore if AudioContext is blocked
    }
  }, [musicMuted]);

  const speakScene = useCallback(
    (sceneIdx: number) => {
      if (!hasSpeech || voiceMuted) return;
      if (spokenSceneRef.current === sceneIdx) return;
      const scene = SCENES[sceneIdx];
      if (!scene) return;
      try {
        window.speechSynthesis.cancel();
        const utter = new SpeechSynthesisUtterance(scene.narration);
        utter.lang = 'en-US';
        utter.rate = 0.96;
        utter.pitch = 1.0;
        utter.volume = 1;
        const chosen =
          voices.find((v) => v.voiceURI === selectedVoiceUri) ||
          pickPreferredEnglishVoice(voices);
        if (chosen) utter.voice = chosen;
        spokenSceneRef.current = sceneIdx;
        window.speechSynthesis.speak(utter);
      } catch {
        // Fallback silently with captions if speech synthesis is unavailable
      }
    },
    [hasSpeech, voiceMuted, voices, selectedVoiceUri]
  );

  // Load available English voices
  useEffect(() => {
    if (!hasSpeech) return;
    const load = () => {
      const list = window.speechSynthesis.getVoices() || [];
      const eng = list.filter((v) => v.lang.toLowerCase().startsWith('en'));
      setVoices(eng);
      setSelectedVoiceUri((prev) => {
        if (prev && eng.some((v) => v.voiceURI === prev)) return prev;
        const best = pickPreferredEnglishVoice(eng);
        return best ? best.voiceURI : '';
      });
    };
    load();
    window.speechSynthesis.addEventListener?.('voiceschanged', load);
    return () => {
      window.speechSynthesis.removeEventListener?.('voiceschanged', load);
    };
  }, [hasSpeech]);

  const currentSceneIndex = useMemo(() => {
    const idx = SCENES.findIndex((s) => elapsed >= s.startSec && elapsed < s.endSec);
    return idx >= 0 ? idx : SCENES.length - 1;
  }, [elapsed]);

  const currentScene = SCENES[currentSceneIndex];
  const sceneProgress = Math.max(
    0,
    Math.min(1, (elapsed - currentScene.startSec) / (currentScene.endSec - currentScene.startSec))
  );

  // Main 60s playback clock
  useEffect(() => {
    if (!open || !playing) {
      lastTickRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (ts: number) => {
      if (lastTickRef.current === null) lastTickRef.current = ts;
      const dt = (ts - lastTickRef.current) / 1000;
      lastTickRef.current = ts;
      setElapsed((prev) => {
        const next = prev + dt;
        if (next >= TOTAL_SECONDS) {
          setPlaying(false);
          setEnded(true);
          stopMusic();
          return TOTAL_SECONDS;
        }
        return next;
      });
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [open, playing, stopMusic]);

  // Trigger voiceover on scene transitions
  useEffect(() => {
    if (!open || !playing) return;
    if (!voiceMuted) {
      speakScene(currentSceneIndex);
    }
  }, [open, playing, currentSceneIndex, voiceMuted, speakScene]);

  // Handle music mute toggle during playback
  useEffect(() => {
    if (!open || !playing || musicMuted) {
      stopMusic();
    } else {
      startMusicPad();
    }
  }, [open, playing, musicMuted, startMusicPad, stopMusic]);

  // Cleanup when modal closes or unmounts
  useEffect(() => {
    if (!open) {
      setPlaying(false);
      stopSpeech();
      stopMusic();
    }
  }, [open, stopSpeech, stopMusic]);

  useEffect(() => {
    return () => {
      stopSpeech();
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopSpeech]);

  // Keyboard shortcuts (Escape / Space)
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !standalone) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, standalone, onClose]);

  useEffect(() => {
    const onFs = () => setIsFullscreen(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  if (!open) return null;

  const handleTogglePlay = () => {
    if (playing) {
      setPlaying(false);
      stopSpeech();
      stopMusic();
    } else {
      if (elapsed >= TOTAL_SECONDS) {
        setElapsed(0);
        setEnded(false);
      }
      spokenSceneRef.current = null;
      setPlaying(true);
      if (!musicMuted) startMusicPad();
    }
  };

  const handleRestart = () => {
    stopSpeech();
    setElapsed(0);
    setEnded(false);
    setPlaying(true);
    if (!musicMuted) startMusicPad();
  };

  const handleJumpTo = (targetSec: number) => {
    const clamped = Math.max(0, Math.min(TOTAL_SECONDS - 0.1, targetSec));
    stopSpeech();
    setElapsed(clamped);
    setEnded(false);
    if (playing) {
      const idx = SCENES.findIndex((s) => clamped >= s.startSec && clamped < s.endSec);
      if (idx >= 0 && !voiceMuted) {
        setTimeout(() => speakScene(idx), 40);
      }
    }
  };

  const handleToggleVoice = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    if (next) {
      stopSpeech();
    } else if (playing) {
      spokenSceneRef.current = null;
      speakScene(currentSceneIndex);
    }
  };

  const handleToggleFullscreen = async () => {
    try {
      if (!document.fullscreenElement && stageRef.current?.requestFullscreen) {
        await stageRef.current.requestFullscreen();
      } else if (document.fullscreenElement && document.exitFullscreen) {
        await document.exitFullscreen();
      }
    } catch {
      // Ignore fullscreen restrictions
    }
  };

  const handleCopyShareLink = async () => {
    const url = `${window.location.origin}${window.location.pathname}#intro`;
    try {
      await navigator.clipboard.writeText(url);
      setCopiedLink(true);
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      // Ignore clipboard failure
    }
  };

  const sceneIcon =
    currentSceneIndex === 2 ? (
      <Code2 className="w-5 h-5" />
    ) : currentSceneIndex === 3 ? (
      <ShieldCheck className="w-5 h-5" />
    ) : currentSceneIndex === 4 ? (
      <Megaphone className="w-5 h-5" />
    ) : null;

  const containerClass = standalone
    ? 'min-h-screen bg-[#08080A] flex flex-col items-center justify-center p-4 sm:p-6'
    : 'fixed inset-0 z-50 bg-[#08080A]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6';

  return (
    <div
      className={containerClass}
      role={standalone ? undefined : 'dialog'}
      aria-modal={standalone ? undefined : true}
      aria-label="OfferDesk 60-Second Intro Video"
      onClick={!standalone ? onClose : undefined}
    >
      <div
        ref={stageRef}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-[980px] bg-[#0B0D12] border border-[#272D3A] rounded-xl overflow-hidden shadow-2xl flex flex-col"
      >
        {/* Top chrome */}
        <div className="h-12 px-4 bg-[#0B0D12] border-b border-white/10 flex items-center justify-between gap-3 text-white">
          <div className="flex items-center gap-2.5 min-w-0">
            <span className="text-[13.5px] font-bold tracking-tight font-display">
              OfferDesk
            </span>
            <span className="text-white/30">|</span>
            <span className="text-[12.5px] text-[#CBD5E1] truncate">
              60-Second App Intro · English Voiceover
            </span>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleCopyShareLink}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 text-[11.5px] font-medium text-[#E2E8F0] bg-white/10 hover:bg-white/15 rounded cursor-pointer"
            >
              {copiedLink ? <Check className="w-3.5 h-3.5 text-[#86EFAC]" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedLink ? 'Link Copied' : 'Share Link'}
            </button>
            <button
              type="button"
              onClick={handleToggleFullscreen}
              className="p-1.5 text-[#CBD5E1] hover:text-white rounded hover:bg-white/10 cursor-pointer"
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
            >
              {isFullscreen ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={() => {
                stopSpeech();
                stopMusic();
                onClose();
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 text-[12px] font-medium text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded cursor-pointer"
              aria-label="Close video"
            >
              <X className="w-4 h-4" />
              {standalone && <span>Back to Portal</span>}
            </button>
          </div>
        </div>

        {/* 16:9 Animated Theatre Stage */}
        <div className="relative w-full aspect-video bg-[#08080A] overflow-hidden select-none">
          {/* Background crossfade with smooth Ken Burns zoom */}
          {SCENES.map((scene) => {
            const active = scene.id === currentSceneIndex;
            const scale = 1.0 + (active ? sceneProgress * 0.08 : 0);
            return (
              <div
                key={scene.id}
                className={`absolute inset-0 transition-opacity duration-700 ${
                  active ? 'opacity-100' : 'opacity-0 pointer-events-none'
                }`}
              >
                <img
                  src={scene.background}
                  alt=""
                  aria-hidden="true"
                  className="w-full h-full object-cover transition-transform duration-300 ease-linear"
                  style={{ transform: `scale(${scale.toFixed(4)})` }}
                />
                <div
                  className="absolute inset-0"
                  style={{
                    background:
                      'linear-gradient(120deg, rgba(8,8,10,0.88) 0%, rgba(15,23,42,0.74) 55%, rgba(8,8,10,0.82) 100%)',
                  }}
                />
              </div>
            );
          })}

          {/* Animated gold top hairline */}
          <div className="absolute top-0 inset-x-0 h-[3px] bg-gradient-to-r from-transparent via-[#E5C16A] to-transparent opacity-80" />

          {/* Official mini brand watermark inside stage */}
          <div className="absolute top-4 left-5 right-5 flex items-center justify-between z-10">
            <img
              src={OFFICIAL_BANNER_URL}
              alt="SarlaYash Learning Solutions LLP"
              referrerPolicy="no-referrer"
              className="h-7 sm:h-9 w-auto rounded-sm border border-[#CAA040]/50 shadow-md"
            />
            <span className="font-mono text-[11px] sm:text-[12px] text-[#E5C16A] tracking-wider uppercase">
              0{currentSceneIndex + 1} / 0{SCENES.length} · {currentScene.label}
            </span>
          </div>

          {/* Scene Content */}
          <div
            key={currentScene.id}
            className="relative z-10 h-full px-6 sm:px-12 pt-14 pb-20 flex flex-col justify-center items-start gap-3 sm:gap-4"
            style={{
              opacity: playing || elapsed > 0 ? 1 : 0.96,
              transform: `translateY(${playing ? Math.max(0, 12 - sceneProgress * 60) : 0}px)`,
              transition: 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease',
            }}
          >
            <div
              className="inline-flex items-center gap-2 text-[11px] sm:text-[12.5px] font-semibold tracking-[0.12em] uppercase"
              style={{ color: currentScene.accent }}
            >
              {sceneIcon}
              <span>{currentScene.eyebrow}</span>
            </div>

            <h2
              className="text-[22px] sm:text-[38px] lg:text-[42px] font-bold text-white leading-[1.12] tracking-[-0.02em] max-w-3xl"
              style={{ textWrap: 'balance' }}
            >
              {currentScene.headline}
            </h2>

            <p className="text-[13px] sm:text-[17px] text-[#E2E8F0] max-w-2xl leading-relaxed">
              {currentScene.subline}
            </p>

            {currentScene.items && (
              <div className="flex flex-wrap gap-2 sm:gap-2.5 pt-1 max-w-3xl">
                {currentScene.items.map((item, idx) => {
                  const threshold = idx * 0.14;
                  const visible = !playing || sceneProgress >= threshold || elapsed === 0;
                  return (
                    <div
                      key={item}
                      className="px-3 py-1.5 sm:px-4 sm:py-2 rounded-md bg-white/10 border border-white/20 backdrop-blur-sm text-[11.5px] sm:text-[13.5px] font-medium text-white transition-all duration-500"
                      style={{
                        opacity: visible ? 1 : 0,
                        transform: visible ? 'translateY(0)' : 'translateY(10px)',
                      }}
                    >
                      {item}
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {/* Captions overlay */}
          {showCaptions && (playing || elapsed > 0) && !ended && (
            <div className="absolute inset-x-4 sm:inset-x-10 bottom-4 z-20 flex justify-center pointer-events-none">
              <div className="max-w-3xl px-4 py-2 rounded-md bg-[#08080A]/80 border border-white/15 text-center text-[11.5px] sm:text-[13.5px] text-white leading-snug">
                {currentScene.narration}
              </div>
            </div>
          )}

          {/* Initial Play overlay */}
          {!playing && elapsed === 0 && (
            <button
              type="button"
              onClick={handleTogglePlay}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#08080A]/45 hover:bg-[#08080A]/35 transition-colors cursor-pointer group"
              aria-label="Play 60-second intro video with English voiceover"
            >
              <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#E5C16A] text-[#08080A] flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform">
                <Play className="w-7 h-7 sm:w-8 sm:h-8 ml-1 fill-current" />
              </span>
              <span className="px-4 py-1.5 rounded-md bg-[#08080A]/85 border border-white/20 text-[12.5px] sm:text-[13.5px] font-semibold text-white">
                Play 60-Second Intro (English Voiceover)
              </span>
            </button>
          )}

          {/* End Screen Overlay */}
          {ended && (
            <div className="absolute inset-0 z-30 bg-[#08080A]/80 backdrop-blur-sm flex flex-col items-center justify-center gap-4 p-6 text-center">
              <div className="text-[12px] font-semibold tracking-[0.14em] uppercase text-[#E5C16A]">
                SarlaYash Blessings Internships 2027
              </div>
              <h3 className="text-[22px] sm:text-[30px] font-bold text-white max-w-lg leading-tight">
                Legacy of Values. Future of Learning.
              </h3>
              <p className="text-[13.5px] text-[#CBD5E1]">
                Apply at <strong className="text-white">namaste@sarlayash.com</strong> · Powered By Kapil
              </p>
              <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                <button
                  type="button"
                  onClick={handleRestart}
                  className="inline-flex items-center gap-2 px-5 py-2.5 text-[13px] font-semibold text-[#08080A] bg-[#E5C16A] rounded-md hover:bg-[#F3D285] cursor-pointer"
                >
                  <RotateCcw className="w-4 h-4" />
                  Replay Video
                </button>
                <button
                  type="button"
                  onClick={() => {
                    stopSpeech();
                    stopMusic();
                    onClose();
                  }}
                  className="px-5 py-2.5 text-[13px] font-medium text-white border border-white/25 rounded-md hover:bg-white/10 cursor-pointer"
                >
                  Continue to OfferDesk
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Chapter Scrubber & Controls */}
        <div className="bg-[#0F1219] border-t border-white/10 px-4 py-3 space-y-3 text-white">
          {/* Interactive Progress Track with 6 scene ticks */}
          <div className="space-y-1.5">
            <div className="relative h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E5C16A] transition-all duration-100"
                style={{ width: `${(elapsed / TOTAL_SECONDS) * 100}%` }}
              />
              {SCENES.slice(1).map((s) => (
                <div
                  key={s.id}
                  className="absolute top-0 bottom-0 w-px bg-[#08080A]/80"
                  style={{ left: `${(s.startSec / TOTAL_SECONDS) * 100}%` }}
                />
              ))}
              <input
                type="range"
                min={0}
                max={TOTAL_SECONDS}
                step={0.5}
                value={elapsed}
                onChange={(e) => handleJumpTo(Number(e.target.value))}
                aria-label="Seek video timeline"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            <div className="grid grid-cols-6 gap-1">
              {SCENES.map((s) => {
                const isCurrent = s.id === currentSceneIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleJumpTo(s.startSec)}
                    className={`text-[10.5px] sm:text-[11px] py-1 rounded truncate transition-colors cursor-pointer ${
                      isCurrent
                        ? 'text-[#E5C16A] font-semibold bg-white/10'
                        : 'text-[#94A3B8] hover:text-white hover:bg-white/5'
                    }`}
                  >
                    {s.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transport Bar */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleTogglePlay}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-[12.5px] font-semibold text-[#08080A] bg-[#E5C16A] rounded hover:bg-[#F3D285] cursor-pointer"
              >
                {playing ? <Pause className="w-3.5 h-3.5 fill-current" /> : <Play className="w-3.5 h-3.5 fill-current" />}
                {playing ? 'Pause' : elapsed > 0 && !ended ? 'Resume' : 'Play'}
              </button>
              <button
                type="button"
                onClick={handleRestart}
                className="p-1.5 text-[#CBD5E1] hover:text-white hover:bg-white/10 rounded cursor-pointer"
                aria-label="Restart"
                title="Restart"
              >
                <RotateCcw className="w-4 h-4" />
              </button>
              <span className="font-mono text-[12px] text-[#CBD5E1] tabular-nums ml-1">
                {formatTime(elapsed)} / {formatTime(TOTAL_SECONDS)}
              </span>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleToggleVoice}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-medium rounded border cursor-pointer ${
                  voiceMuted
                    ? 'border-white/15 text-[#94A3B8]'
                    : 'border-[#E5C16A]/50 text-[#E5C16A] bg-[#E5C16A]/10'
                }`}
                title="Toggle English voiceover"
              >
                {voiceMuted ? <VolumeX className="w-3.5 h-3.5" /> : <Volume2 className="w-3.5 h-3.5" />}
                Voice
              </button>
              <button
                type="button"
                onClick={() => setMusicMuted((m) => !m)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-medium rounded border cursor-pointer ${
                  musicMuted
                    ? 'border-white/15 text-[#94A3B8]'
                    : 'border-white/25 text-white bg-white/10'
                }`}
                title="Toggle background music"
              >
                <Music className="w-3.5 h-3.5" />
                Music
              </button>
              <button
                type="button"
                onClick={() => setShowCaptions((c) => !c)}
                className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11.5px] font-medium rounded border cursor-pointer ${
                  showCaptions
                    ? 'border-white/25 text-white bg-white/10'
                    : 'border-white/15 text-[#94A3B8]'
                }`}
                title="Toggle English captions"
              >
                <Subtitles className="w-3.5 h-3.5" />
                CC
              </button>
              {voices.length > 1 && (
                <select
                  value={selectedVoiceUri}
                  onChange={(e) => {
                    setSelectedVoiceUri(e.target.value);
                    if (playing && !voiceMuted) {
                      spokenSceneRef.current = null;
                    }
                  }}
                  aria-label="Select English voice"
                  className="hidden sm:block h-[30px] max-w-[155px] px-2 text-[11.5px] bg-[#181C26] text-[#E2E8F0] border border-white/15 rounded focus:outline-none"
                >
                  {voices.map((v) => (
                    <option key={v.voiceURI} value={v.voiceURI}>
                      {v.name.replace(/Microsoft |Google /g, '')} ({v.lang})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
