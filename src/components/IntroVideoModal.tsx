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
import { useDeviceMode } from '../lib/deviceMode';
import { OFFICIAL_BANNER_URL } from '../lib/pdfGenerator';

export interface IntroScene {
  id: number;
  label: string;
  background: string;
  narration: string;
  eyebrow: string;
  headline: string;
  subline: string;
  items?: string[];
  accent: string;
}

export const SCENE_TAIL_PAUSE_SEC = 0.75;
export const SPEECH_RATES = [0.9, 1.0, 1.15, 1.25] as const;

export const INTRO_SCENES: IntroScene[] = [
  {
    id: 0,
    label: 'Welcome',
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
    background: emeraldBanner,
    eyebrow: 'Legacy of Values · Future of Learning',
    headline: 'Ready to Begin Your 2027 Journey?',
    subline: 'Apply at namaste@sarlayash.com · Powered By Kapil',
    narration:
      'Your journey starts here. Sign in with Google to view your offer, or email namaste at sarlayash dot com with your name, duration, and domain. Legacy of values. Future of learning.',
    accent: '#FDE68A',
  },
];

/**
 * Splits a scene's script into natural sentence chunks so browser TTS never hits
 * long-utterance cut-offs and captions stay synced with the spoken sentence.
 * Very short trailing sentences are grouped smoothly with the previous phrase.
 */
export function splitNarrationSentences(text: string): string[] {
  const rawParts = text
    .trim()
    .split(/(?<=[.!?])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  const clauseParts: string[] = [];
  for (const part of rawParts) {
    const words = part.split(/\s+/).length;
    if (words > 20 && part.includes(',')) {
      // Split gently near the midpoint comma so every TTS chunk stays well under browser length limits
      const commaPositions = [...part.matchAll(/,\s+/g)].map((m) => m.index ?? -1).filter((idx) => idx > 15);
      const mid = Math.floor(part.length / 2);
      const bestComma = commaPositions.reduce<number | null>((best, pos) => {
        if (best === null) return pos;
        return Math.abs(pos - mid) < Math.abs(best - mid) ? pos : best;
      }, null);
      if (bestComma !== null && bestComma > 0) {
        const left = part.slice(0, bestComma + 1).trim();
        const right = part.slice(bestComma + 1).trim();
        if (left && right) {
          clauseParts.push(left, right);
          continue;
        }
      }
    }
    clauseParts.push(part);
  }

  if (clauseParts.length <= 1) return clauseParts;

  const grouped: string[] = [];
  for (const part of clauseParts) {
    const words = part.split(/\s+/).length;
    if (grouped.length > 0 && words <= 4) {
      grouped[grouped.length - 1] = `${grouped[grouped.length - 1]} ${part}`;
    } else {
      grouped.push(part);
    }
  }
  return grouped;
}

export function estimateSentenceDurationSec(sentence: string, rate = 1.0): number {
  const safeRate = Math.max(0.7, Math.min(1.6, rate));
  const words = sentence
    .trim()
    .split(/\s+/)
    .filter((w) => /[A-Za-z0-9]/.test(w)).length;
  const commas = (sentence.match(/[,;—-]/g) || []).length;
  const stops = (sentence.match(/[.!?]/g) || []).length;
  const baseSec = words / 2.48 + commas * 0.2 + stops * 0.34;
  return Math.max(1.5, baseSec / safeRate);
}

export function estimateSceneDurationSec(narration: string, rate = 1.0): number {
  const sentences = splitNarrationSentences(narration);
  const spoken = sentences.reduce((sum, s) => sum + estimateSentenceDurationSec(s, rate), 0);
  const interSentenceGap = Math.max(0, sentences.length - 1) * 0.16;
  return Number((spoken + interSentenceGap + SCENE_TAIL_PAUSE_SEC).toFixed(2));
}

function formatTime(sec: number): string {
  const clamped = Math.max(0, Math.round(sec));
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
  const { isMobileMode } = useDeviceMode();
  const [playing, setPlaying] = useState(false);
  const [sceneIndex, setSceneIndex] = useState(0);
  const [sceneElapsed, setSceneElapsed] = useState(0);
  const [sentenceIndex, setSentenceIndex] = useState(0);
  const [voiceMuted, setVoiceMuted] = useState(false);
  const [musicMuted, setMusicMuted] = useState(false);
  const [showCaptions, setShowCaptions] = useState(true);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const [voices, setVoices] = useState<SpeechSynthesisVoice[]>([]);
  const [selectedVoiceUri, setSelectedVoiceUri] = useState<string>('');
  const [speechRate, setSpeechRate] = useState<number>(1.0);
  const [measuredDurations, setMeasuredDurations] = useState<Record<number, number>>({});
  const [ended, setEnded] = useState(false);
  const [isSpeakingScene, setIsSpeakingScene] = useState(false);

  const stageRef = useRef<HTMLDivElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const masterGainRef = useRef<GainNode | null>(null);

  // Monotonic speech token prevents stale onend/onerror callbacks from disrupting playback
  const speechTokenRef = useRef(0);
  const tailTimerRef = useRef<number | null>(null);
  const watchdogTimerRef = useRef<number | null>(null);
  const sceneStartWallRef = useRef<number>(0);
  const sceneOffsetBeforeSpeechRef = useRef<number>(0);
  const lastRafTsRef = useRef<number | null>(null);
  const sceneElapsedRef = useRef<number>(0);
  const playingRef = useRef<boolean>(false);
  const voiceMutedRef = useRef<boolean>(false);
  const speakingRef = useRef<boolean>(false);
  const resumeSentenceRef = useRef<{ scene: number; sentence: number }>({ scene: 0, sentence: 0 });

  sceneElapsedRef.current = sceneElapsed;
  playingRef.current = playing;
  voiceMutedRef.current = voiceMuted;
  speakingRef.current = isSpeakingScene;

  const hasSpeech = typeof window !== 'undefined' && 'speechSynthesis' in window;

  const sceneSentences = useMemo(
    () => INTRO_SCENES.map((s) => splitNarrationSentences(s.narration)),
    []
  );

  // Auto-calculated per-scene durations: prefers real measured duration from the active voice,
  // falls back to script-based estimate adjusted by selected speed.
  const sceneDurations = useMemo(
    () =>
      INTRO_SCENES.map(
        (scene) => measuredDurations[scene.id] ?? estimateSceneDurationSec(scene.narration, speechRate)
      ),
    [measuredDurations, speechRate]
  );

  // Cumulative scene offsets [0, d0, d0+d1, ...] and dynamic total duration
  const { sceneStarts, totalDuration } = useMemo(() => {
    const starts: number[] = [];
    let acc = 0;
    for (const d of sceneDurations) {
      starts.push(acc);
      acc += d;
    }
    return { sceneStarts: starts, totalDuration: acc };
  }, [sceneDurations]);

  const currentScene = INTRO_SCENES[sceneIndex] || INTRO_SCENES[0];
  const currentEstimatedDuration = sceneDurations[sceneIndex] || 10;

  // If live voice runs longer than the initial script estimate, expand total display dynamically
  const liveSceneExtra =
    playing && !voiceMuted && isSpeakingScene
      ? Math.max(0, sceneElapsed - currentEstimatedDuration + 0.5)
      : 0;
  const effectiveTotalDuration = totalDuration + liveSceneExtra;
  const globalElapsed = Math.min(
    effectiveTotalDuration,
    (sceneStarts[sceneIndex] || 0) + sceneElapsed
  );

  // Smooth Ken Burns & entrance progress that gracefully holds near 0.96 if speech runs longer
  const rawProgress = sceneElapsed / Math.max(1, currentEstimatedDuration);
  const sceneProgress = ended && sceneIndex === INTRO_SCENES.length - 1
    ? 1
    : Math.max(0, Math.min(isSpeakingScene ? 0.96 : 1, rawProgress));

  const currentCaption =
    sceneSentences[sceneIndex]?.[sentenceIndex] || currentScene.narration;

  const clearTimers = useCallback(() => {
    if (tailTimerRef.current !== null) {
      window.clearTimeout(tailTimerRef.current);
      tailTimerRef.current = null;
    }
    if (watchdogTimerRef.current !== null) {
      window.clearTimeout(watchdogTimerRef.current);
      watchdogTimerRef.current = null;
    }
  }, []);

  const stopSpeech = useCallback(
    (forceCancel = true) => {
      speechTokenRef.current += 1;
      clearTimers();
      setIsSpeakingScene(false);
      speakingRef.current = false;
      if (forceCancel && typeof window !== 'undefined' && 'speechSynthesis' in window) {
        try {
          if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
            window.speechSynthesis.cancel();
          }
        } catch {
          // Ignore cancellation errors
        }
      }
    },
    [clearTimers]
  );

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
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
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
      masterGainRef.current?.gain.setTargetAtTime(0.03, audioCtxRef.current.currentTime, 0.5);
    } catch {
      // Ignore if AudioContext is blocked
    }
  }, [musicMuted]);

  const finishPresentation = useCallback(() => {
    stopSpeech(false);
    stopMusic();
    setPlaying(false);
    setEnded(true);
    setSceneIndex(INTRO_SCENES.length - 1);
    resumeSentenceRef.current = { scene: 0, sentence: 0 };
  }, [stopSpeech, stopMusic]);

  const advanceAfterScene = useCallback(
    (finishedSceneIdx: number) => {
      if (!playingRef.current) return;
      if (finishedSceneIdx >= INTRO_SCENES.length - 1) {
        setSceneElapsed(sceneDurations[finishedSceneIdx] || 1);
        finishPresentation();
        return;
      }
      const nextIdx = finishedSceneIdx + 1;
      setSceneIndex(nextIdx);
      setSentenceIndex(0);
      setSceneElapsed(0);
      resumeSentenceRef.current = { scene: nextIdx, sentence: 0 };
    },
    [finishPresentation, sceneDurations]
  );

  // Speaks a scene's sentences back-to-back with natural cadence and advances ONLY after audio finishes.
  const speakSceneFromSentence = useCallback(
    (targetSceneIdx: number, startSentenceIdx: number) => {
      if (!hasSpeech || voiceMutedRef.current) return;
      const sentences = sceneSentences[targetSceneIdx];
      if (!sentences || sentences.length === 0) return;

      const token = ++speechTokenRef.current;
      clearTimers();

      const startNow = performance.now();
      sceneStartWallRef.current = startNow;
      sceneOffsetBeforeSpeechRef.current = startSentenceIdx === 0 ? 0 : sceneElapsedRef.current;

      const chosenVoice =
        voices.find((v) => v.voiceURI === selectedVoiceUri) || pickPreferredEnglishVoice(voices);

      const speakChunk = (chunkIdx: number) => {
        if (token !== speechTokenRef.current || !playingRef.current || voiceMutedRef.current) {
          return;
        }
        if (chunkIdx >= sentences.length) {
          // Record exact measured duration for this voice when started from the beginning
          if (startSentenceIdx === 0) {
            const actualSec =
              (performance.now() - sceneStartWallRef.current) / 1000 + SCENE_TAIL_PAUSE_SEC;
            if (actualSec >= 3 && actualSec <= 45) {
              setMeasuredDurations((prev) => ({
                ...prev,
                [targetSceneIdx]: Number(actualSec.toFixed(2)),
              }));
            }
          }
          setIsSpeakingScene(false);
          speakingRef.current = false;
          // Graceful breath pause before advancing to the next slide
          tailTimerRef.current = window.setTimeout(() => {
            if (token !== speechTokenRef.current || !playingRef.current) return;
            advanceAfterScene(targetSceneIdx);
          }, SCENE_TAIL_PAUSE_SEC * 1000);
          return;
        }

        setSentenceIndex(chunkIdx);
        resumeSentenceRef.current = { scene: targetSceneIdx, sentence: chunkIdx };
        setIsSpeakingScene(true);
        speakingRef.current = true;

        const text = sentences[chunkIdx];
        const utter = new SpeechSynthesisUtterance(text);
        utter.lang = chosenVoice?.lang || 'en-US';
        utter.rate = speechRate;
        utter.pitch = 1.0;
        utter.volume = 1;
        if (chosenVoice) utter.voice = chosenVoice;

        let settled = false;
        const proceed = () => {
          if (settled || token !== speechTokenRef.current) return;
          settled = true;
          if (watchdogTimerRef.current !== null) {
            window.clearTimeout(watchdogTimerRef.current);
            watchdogTimerRef.current = null;
          }
          if (!playingRef.current || voiceMutedRef.current) return;
          tailTimerRef.current = window.setTimeout(() => speakChunk(chunkIdx + 1), 120);
        };

        utter.onend = proceed;
        utter.onerror = (ev) => {
          // Ignore intentional cancellations; recover gracefully on real engine errors
          if (ev.error === 'canceled' || ev.error === 'interrupted') return;
          proceed();
        };

        // Generous safety timer ONLY in case a browser silently drops `onend`
        const estChunk = estimateSentenceDurationSec(text, speechRate);
        watchdogTimerRef.current = window.setTimeout(() => {
          proceed();
        }, Math.max(7000, (estChunk * 2.1 + 4) * 1000));

        try {
          window.speechSynthesis.speak(utter);
        } catch {
          proceed();
        }
      };

      // Only cancel when previous speech is still active, with a tiny gap to avoid choppy restart
      let needsGap = false;
      try {
        if (window.speechSynthesis.speaking || window.speechSynthesis.pending) {
          window.speechSynthesis.cancel();
          needsGap = true;
        }
      } catch {
        // Ignore
      }

      if (needsGap) {
        tailTimerRef.current = window.setTimeout(() => speakChunk(startSentenceIdx), 60);
      } else {
        speakChunk(startSentenceIdx);
      }
    },
    [hasSpeech, sceneSentences, voices, selectedVoiceUri, speechRate, clearTimers, advanceAfterScene]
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

  // Smooth animation clock (advances visuals continuously; NEVER cuts off active voiceover!)
  useEffect(() => {
    if (!open || !playing) {
      lastRafTsRef.current = null;
      return;
    }
    let rafId = 0;
    const tick = (ts: number) => {
      if (lastRafTsRef.current === null) lastRafTsRef.current = ts;
      const dt = Math.min(0.25, (ts - lastRafTsRef.current) / 1000);
      lastRafTsRef.current = ts;

      setSceneElapsed((prev) => {
        const next = prev + dt;
        const useVoiceDriven = hasSpeech && !voiceMutedRef.current;

        if (!useVoiceDriven) {
          // Silent / caption-only fallback advances cleanly using script-based duration
          const sentences = sceneSentences[sceneIndex] || [currentScene.narration];
          const spokenWindow = Math.max(1, currentEstimatedDuration - SCENE_TAIL_PAUSE_SEC);
          const ratio = Math.min(0.999, next / spokenWindow);
          const targetSentence = Math.min(
            sentences.length - 1,
            Math.floor(ratio * sentences.length)
          );
          setSentenceIndex((cur) => (cur === targetSentence ? cur : targetSentence));

          if (next >= currentEstimatedDuration) {
            queueMicrotask(() => advanceAfterScene(sceneIndex));
            return currentEstimatedDuration;
          }
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [
    open,
    playing,
    hasSpeech,
    sceneIndex,
    currentEstimatedDuration,
    currentScene.narration,
    sceneSentences,
    advanceAfterScene,
  ]);

  // Start speaking whenever playback enters a new scene (or starts/resumes with voice ON)
  useEffect(() => {
    if (!open || !playing || voiceMuted || !hasSpeech) return;
    const startSentence =
      resumeSentenceRef.current.scene === sceneIndex ? resumeSentenceRef.current.sentence : 0;
    speakSceneFromSentence(sceneIndex, startSentence);
    return () => {
      // Do not double-cancel on non-scene re-renders; handled explicitly by controls
    };
    // Intentionally keyed to scene transitions & play state so voice changes never interrupt mid-sentence unnecessarily
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, playing, sceneIndex, voiceMuted, hasSpeech, selectedVoiceUri, speechRate]);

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
      stopSpeech(true);
      stopMusic();
    }
  }, [open, stopSpeech, stopMusic]);

  useEffect(() => {
    return () => {
      stopSpeech(true);
      if (audioCtxRef.current) {
        audioCtxRef.current.close().catch(() => {});
        audioCtxRef.current = null;
      }
    };
  }, [stopSpeech]);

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
      stopSpeech(true);
      stopMusic();
    } else {
      if (ended || globalElapsed >= effectiveTotalDuration - 0.1) {
        setSceneIndex(0);
        setSentenceIndex(0);
        setSceneElapsed(0);
        setEnded(false);
        resumeSentenceRef.current = { scene: 0, sentence: 0 };
      } else {
        resumeSentenceRef.current = { scene: sceneIndex, sentence: sentenceIndex };
      }
      setPlaying(true);
      if (!musicMuted) startMusicPad();
    }
  };

  const handleRestart = () => {
    stopSpeech(true);
    setSceneIndex(0);
    setSentenceIndex(0);
    setSceneElapsed(0);
    setEnded(false);
    resumeSentenceRef.current = { scene: 0, sentence: 0 };
    setPlaying(true);
    if (!musicMuted) startMusicPad();
  };

  const handleJumpToScene = (idx: number) => {
    const clampedIdx = Math.max(0, Math.min(INTRO_SCENES.length - 1, idx));
    stopSpeech(true);
    setSceneIndex(clampedIdx);
    setSentenceIndex(0);
    setSceneElapsed(0);
    setEnded(false);
    resumeSentenceRef.current = { scene: clampedIdx, sentence: 0 };
    if (playing && !voiceMuted && hasSpeech) {
      // Scene effect automatically speaks cleanly
    }
  };

  const handleSeekGlobal = (targetGlobalSec: number) => {
    const clamped = Math.max(0, Math.min(effectiveTotalDuration - 0.1, targetGlobalSec));
    let targetIdx = INTRO_SCENES.length - 1;
    let offsetInScene = 0;
    for (let i = 0; i < INTRO_SCENES.length; i++) {
      const start = sceneStarts[i];
      const dur = sceneDurations[i];
      if (clamped >= start && clamped < start + dur) {
        targetIdx = i;
        offsetInScene = clamped - start;
        break;
      }
    }
    const sentences = sceneSentences[targetIdx] || [];
    const targetSentence =
      sentences.length > 0
        ? Math.min(
            sentences.length - 1,
            Math.floor((offsetInScene / Math.max(1, sceneDurations[targetIdx])) * sentences.length)
          )
        : 0;

    stopSpeech(true);
    setSceneIndex(targetIdx);
    setSentenceIndex(targetSentence);
    setSceneElapsed(offsetInScene);
    setEnded(false);
    resumeSentenceRef.current = { scene: targetIdx, sentence: targetSentence };
  };

  const handleToggleVoice = () => {
    const next = !voiceMuted;
    setVoiceMuted(next);
    if (next) {
      stopSpeech(true);
    } else if (playing) {
      resumeSentenceRef.current = { scene: sceneIndex, sentence: sentenceIndex };
    }
  };

  const handleRateChange = (nextRate: number) => {
    setSpeechRate(nextRate);
    // Reset measured durations since changing rate changes every scene's real spoken length
    setMeasuredDurations({});
    if (playing) {
      stopSpeech(true);
      resumeSentenceRef.current = { scene: sceneIndex, sentence: sentenceIndex };
    }
  };

  const handleVoiceChange = (nextUri: string) => {
    setSelectedVoiceUri(nextUri);
    setMeasuredDurations({});
    if (playing) {
      stopSpeech(true);
      resumeSentenceRef.current = { scene: sceneIndex, sentence: sentenceIndex };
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
    sceneIndex === 2 ? (
      <Code2 className="w-5 h-5" />
    ) : sceneIndex === 3 ? (
      <ShieldCheck className="w-5 h-5" />
    ) : sceneIndex === 4 ? (
      <Megaphone className="w-5 h-5" />
    ) : null;

  const hasStarted = playing || globalElapsed > 0 || ended;
  const containerClass = standalone
    ? 'min-h-screen bg-[#08080A] flex flex-col items-center justify-center p-4 sm:p-6'
    : 'fixed inset-0 z-50 bg-[#08080A]/85 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6';

  return (
    <div
      className={containerClass}
      role={standalone ? undefined : 'dialog'}
      aria-modal={standalone ? undefined : true}
      aria-label="OfferDesk App Intro Video"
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
              App Intro · Auto-Synced to English Voiceover (~{formatTime(effectiveTotalDuration)})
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
                stopSpeech(true);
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
          {INTRO_SCENES.map((scene) => {
            const active = scene.id === sceneIndex;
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
              0{sceneIndex + 1} / 0{INTRO_SCENES.length} · {currentScene.label}
            </span>
          </div>

          {/* Scene Content */}
          <div
            key={currentScene.id}
            className={`relative z-10 h-full flex flex-col justify-center items-start ${
              isMobileMode ? 'px-4 pt-12 pb-4 gap-2' : 'px-6 sm:px-12 pt-14 pb-20 gap-3 sm:gap-4'
            }`}
            style={{
              opacity: hasStarted ? 1 : 0.96,
              transform: `translateY(${playing ? Math.max(0, 10 - sceneProgress * 50) : 0}px)`,
              transition: 'transform 450ms cubic-bezier(0.16, 1, 0.3, 1), opacity 400ms ease',
            }}
          >
            <div
              className={`inline-flex items-center gap-1.5 ${
                isMobileMode ? 'text-[10px]' : 'text-[11px] sm:text-[12.5px]'
              } font-semibold tracking-[0.12em] uppercase`}
              style={{ color: currentScene.accent }}
            >
              {sceneIcon}
              <span>{currentScene.eyebrow}</span>
            </div>

            <h2
              className={`${
                isMobileMode ? 'text-[17px]' : 'text-[22px] sm:text-[38px] lg:text-[42px]'
              } font-bold text-white leading-[1.15] tracking-[-0.02em] max-w-3xl`}
              style={{ textWrap: 'balance' }}
            >
              {currentScene.headline}
            </h2>

            {!isMobileMode && (
              <p className="text-[13px] sm:text-[17px] text-[#E2E8F0] max-w-2xl leading-relaxed">
                {currentScene.subline}
              </p>
            )}

            {currentScene.items && !isMobileMode && (
              <div className="flex flex-wrap gap-2 sm:gap-2.5 pt-1 max-w-3xl">
                {currentScene.items.map((item, idx) => {
                  const threshold = idx * 0.1;
                  const visible = !playing || sceneProgress >= threshold || sceneElapsed === 0;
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

          {/* Desktop captions overlay */}
          {!isMobileMode && showCaptions && hasStarted && !ended && (
            <div className="absolute inset-x-4 sm:inset-x-10 bottom-4 z-20 flex justify-center pointer-events-none">
              <div className="max-w-3xl px-4 py-2 rounded-md bg-[#08080A]/82 border border-white/15 text-center text-[12px] sm:text-[14px] text-white leading-snug shadow-lg">
                {currentCaption}
              </div>
            </div>
          )}

          {/* Initial Play overlay */}
          {!hasStarted && (
            <button
              type="button"
              onClick={handleTogglePlay}
              className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-3 bg-[#08080A]/45 hover:bg-[#08080A]/35 transition-colors cursor-pointer group"
              aria-label="Play intro video with English voiceover"
            >
              <span className="w-16 h-16 sm:w-20 sm:h-20 rounded-full bg-[#E5C16A] text-[#08080A] flex items-center justify-center shadow-2xl group-hover:scale-105 transition-transform">
                <Play className="w-7 h-7 sm:w-8 sm:h-8 ml-1 fill-current" />
              </span>
              <span className="px-4 py-1.5 rounded-md bg-[#08080A]/85 border border-white/20 text-[12.5px] sm:text-[13.5px] font-semibold text-white">
                Play Intro (English Voiceover · ~{formatTime(totalDuration)})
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
                    stopSpeech(true);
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

        {/* Mobile captions sit cleanly below the stage so nothing ever overlaps */}
        {isMobileMode && showCaptions && hasStarted && !ended && (
          <div className="bg-[#0B0D12] border-t border-white/10 px-4 py-3 text-center text-[12.5px] text-white leading-relaxed">
            {currentCaption}
          </div>
        )}

        {/* Chapter Scrubber & Controls */}
        <div className="bg-[#0F1219] border-t border-white/10 px-3 sm:px-4 py-3 space-y-3 text-white">
          {/* Interactive Progress Track with proportional voice-length scene ticks */}
          <div className="space-y-1.5">
            <div className="relative h-2 bg-white/15 rounded-full overflow-hidden">
              <div
                className="h-full bg-[#E5C16A] transition-all duration-100"
                style={{
                  width: `${Math.min(100, (globalElapsed / Math.max(1, effectiveTotalDuration)) * 100)}%`,
                }}
              />
              {INTRO_SCENES.slice(1).map((s) => (
                <div
                  key={s.id}
                  className="absolute top-0 bottom-0 w-px bg-[#08080A]/80"
                  style={{
                    left: `${((sceneStarts[s.id] || 0) / Math.max(1, effectiveTotalDuration)) * 100}%`,
                  }}
                />
              ))}
              <input
                type="range"
                min={0}
                max={effectiveTotalDuration}
                step={0.5}
                value={globalElapsed}
                onChange={(e) => handleSeekGlobal(Number(e.target.value))}
                aria-label="Seek video timeline"
                className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
              />
            </div>

            <div className={isMobileMode ? 'grid grid-cols-3 gap-1.5' : 'grid grid-cols-6 gap-1'}>
              {INTRO_SCENES.map((s) => {
                const isCurrent = s.id === sceneIndex;
                return (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => handleJumpToScene(s.id)}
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
                {playing ? (
                  <Pause className="w-3.5 h-3.5 fill-current" />
                ) : (
                  <Play className="w-3.5 h-3.5 fill-current" />
                )}
                {playing ? 'Pause' : hasStarted && !ended ? 'Resume' : 'Play'}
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
                {formatTime(globalElapsed)} / {formatTime(effectiveTotalDuration)}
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
              <select
                value={speechRate}
                onChange={(e) => handleRateChange(Number(e.target.value))}
                aria-label="Narration speed"
                title="Narration speed (auto-adjusts video length)"
                className="h-[30px] px-2 text-[11.5px] font-mono bg-[#181C26] text-[#E2E8F0] border border-white/15 rounded focus:outline-none cursor-pointer"
              >
                {SPEECH_RATES.map((r) => (
                  <option key={r} value={r}>
                    {r.toFixed(r === 1.15 ? 2 : 1)}x
                  </option>
                ))}
              </select>
              {voices.length > 1 && (
                <select
                  value={selectedVoiceUri}
                  onChange={(e) => handleVoiceChange(e.target.value)}
                  aria-label="Select English voice"
                  className="hidden sm:block h-[30px] max-w-[155px] px-2 text-[11.5px] bg-[#181C26] text-[#E2E8F0] border border-white/15 rounded focus:outline-none cursor-pointer"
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
