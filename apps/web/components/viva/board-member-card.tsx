'use client';

import { useEffect, useId, useRef, type RefObject } from 'react';
import { Mic } from 'lucide-react';
import { cn } from '@/lib/utils';

export type BoardAvatarType = 'male-senior' | 'female-officer' | 'male-expert';

export interface BoardMemberCardProps {
  name: string;
  designation: string;
  avatarSvgType: BoardAvatarType;
  isActiveSpeaker: boolean;
  audioAnalyser: AnalyserNode | null;
  className?: string;
}

/** Speech energy sits roughly in this band; averaging only it keeps the mouth from reacting to hiss. */
const VOICE_BAND_HZ = [85, 3000] as const;

/** Linear amplitude floor (≈ -50 dB) so silence never gets normalised up into mouth movement. */
const MIN_PEAK = 0.003;
const PEAK_DECAY = 0.995;
/** Energy below this share of the recent peak counts as a pause between syllables. */
const SILENCE_RATIO = 0.35;

const MOUTH_Y = 77;

function mouthPath(openness: number): string {
  const halfWidth = 7.5 - openness * 1.5;
  const lift = 0.6 + openness * 2;
  const drop = 1.2 + openness * 9;
  return `M${60 - halfWidth} ${MOUTH_Y} Q60 ${MOUTH_Y - lift} ${60 + halfWidth} ${MOUTH_Y} Q60 ${MOUTH_Y + drop} ${60 - halfWidth} ${MOUTH_Y} Z`;
}

const CLOSED_MOUTH = mouthPath(0);

const THEME: Record<BoardAvatarType, { suit: string; badge: string; bg: [string, string] }> = {
  'male-senior': { suit: '#0a2f5b', badge: 'bg-[#0a2f5b] text-white', bg: ['#e8f1fa', '#cfe3f7'] },
  'female-officer': { suit: '#1566b8', badge: 'bg-[#e8f1fa] text-[#1566b8]', bg: ['#eaf6fb', '#cdeaf4'] },
  'male-expert': { suit: '#334155', badge: 'bg-[#d9f3fa] text-[#0b7a96]', bg: ['#eef2f6', '#d9e2ec'] },
};

const SKIN = { male: '#c58a5f', female: '#cf9670', shade: '#a8714b' };

function Portrait({
  type,
  mouthRef,
}: {
  type: BoardAvatarType;
  mouthRef: RefObject<SVGPathElement | null>;
}) {
  const uid = useId().replace(/:/g, '');
  const theme = THEME[type];
  const female = type === 'female-officer';
  const skin = female ? SKIN.female : SKIN.male;

  return (
    <svg viewBox="0 0 120 120" className="relative h-full w-full" aria-hidden>
      <defs>
        <linearGradient id={`bg-${uid}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={theme.bg[0]} />
          <stop offset="1" stopColor={theme.bg[1]} />
        </linearGradient>
        <clipPath id={`clip-${uid}`}>
          <circle cx="60" cy="60" r="60" />
        </clipPath>
      </defs>

      <g clipPath={`url(#clip-${uid})`}>
        <rect width="120" height="120" fill={`url(#bg-${uid})`} />

        {female ? (
          <path d="M34 58 C30 34 46 24 60 24 C76 24 90 34 86 58 C88 74 87 86 83 94 L37 94 C33 86 32 74 34 58Z" fill="#2b1d16" />
        ) : null}

        <path d="M12 122 C14 98 34 89 60 89 C86 89 106 98 108 122 Z" fill={theme.suit} />
        {female ? (
          <>
            <path d="M44 90 Q60 104 76 90 L76 92 Q60 108 44 92Z" fill="#f8fafc" />
            <path d="M24 100 C40 96 66 108 84 122 L66 122 C52 112 36 106 22 106Z" fill="#2bb5d8" opacity="0.85" />
          </>
        ) : (
          <>
            <path d="M49 89 L60 106 L71 89 Z" fill="#f8fafc" />
            <path d="M58 92 L62 92 L63.6 108 L60 112.5 L56.4 108 Z" fill={type === 'male-senior' ? '#8b1e2d' : '#1566b8'} />
            <path d="M49 89 L55 99 L60 106 L52 92Z M71 89 L65 99 L60 106 L68 92Z" fill="#000" opacity="0.12" />
          </>
        )}

        <rect x="52" y="70" width="16" height="22" rx="7" fill={SKIN.shade} />
        <ellipse cx="37" cy="59" rx="4" ry="6" fill={skin} />
        <ellipse cx="83" cy="59" rx="4" ry="6" fill={skin} />
        <ellipse cx="60" cy="56" rx="23" ry="27" fill={skin} />

        {type === 'male-senior' ? (
          <>
            <path d="M37 56 C35 40 44 31 60 31 C76 31 85 40 83 56 C81 47 79 43 76 41 C74 46 72 39 60 38 C48 39 46 46 44 41 C41 43 39 47 37 56Z" fill="#d4d7db" />
            <path d="M44 48 Q51 45 57 48" stroke="#b9bdc2" strokeWidth="2" fill="none" strokeLinecap="round" />
            <path d="M63 48 Q69 45 76 48" stroke="#b9bdc2" strokeWidth="2" fill="none" strokeLinecap="round" />
          </>
        ) : type === 'male-expert' ? (
          <>
            <path d="M36 56 C34 34 48 26 62 27 C76 28 86 38 84 56 C82 45 76 40 66 39 C55 38 44 43 36 56Z" fill="#1f1a17" />
            <path d="M38 62 C40 80 50 87 60 87 C70 87 80 80 82 62 C79 73 72 81 60 81 C48 81 41 73 38 62Z" fill="#1f1a17" opacity="0.8" />
            <path d="M44 48 Q51 45 57 48" stroke="#1f1a17" strokeWidth="2.2" fill="none" strokeLinecap="round" />
            <path d="M63 48 Q69 45 76 48" stroke="#1f1a17" strokeWidth="2.2" fill="none" strokeLinecap="round" />
          </>
        ) : (
          <>
            <path d="M37 54 C38 36 50 30 62 31 C74 32 82 40 83 54 C77 43 67 39 58 41 C50 43 42 47 37 54Z" fill="#2b1d16" />
            <circle cx="37" cy="66" r="1.8" fill="#e0b84a" />
            <circle cx="83" cy="66" r="1.8" fill="#e0b84a" />
            <path d="M45 49 Q51 46.5 57 49" stroke="#2b1d16" strokeWidth="1.6" fill="none" strokeLinecap="round" />
            <path d="M63 49 Q69 46.5 75 49" stroke="#2b1d16" strokeWidth="1.6" fill="none" strokeLinecap="round" />
          </>
        )}

        <ellipse cx="51" cy="55" rx="2.4" ry="2.1" fill="#1b1410" />
        <ellipse cx="69" cy="55" rx="2.4" ry="2.1" fill="#1b1410" />
        <circle cx="51.8" cy="54.3" r="0.7" fill="#fff" />
        <circle cx="69.8" cy="54.3" r="0.7" fill="#fff" />

        {type === 'male-senior' ? (
          <g stroke="#3a3f45" strokeWidth="1.4" fill="#ffffff" fillOpacity="0.15">
            <rect x="43.5" y="50" width="14" height="10" rx="3.5" />
            <rect x="62.5" y="50" width="14" height="10" rx="3.5" />
            <path d="M57.5 54 Q60 52.5 62.5 54" fill="none" />
          </g>
        ) : null}

        <path d="M60 58 Q57.5 66 59.5 68 Q61.5 68.6 63 67.4" stroke={SKIN.shade} strokeWidth="1.4" fill="none" strokeLinecap="round" />

        {type === 'male-senior' ? (
          <path d="M51 72.5 Q60 68.5 69 72.5 Q60 71.5 51 72.5Z" fill="#c9ccd0" stroke="#c9ccd0" strokeWidth="1.6" strokeLinejoin="round" />
        ) : null}

        <path ref={mouthRef} d={CLOSED_MOUTH} fill={female ? '#8e3b46' : '#6e3530'} />
      </g>
    </svg>
  );
}

export function BoardMemberCard({
  name,
  designation,
  avatarSvgType,
  isActiveSpeaker,
  audioAnalyser,
  className,
}: BoardMemberCardProps) {
  const mouthRef = useRef<SVGPathElement>(null);
  const levelRingRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const mouth = mouthRef.current;
    const ring = levelRingRef.current;
    if (!mouth || !ring) return;

    const reset = () => {
      mouth.setAttribute('d', CLOSED_MOUTH);
      ring.style.transform = 'scale(1)';
      ring.style.opacity = '0';
    };
    if (!isActiveSpeaker) {
      reset();
      return;
    }

    const data = audioAnalyser ? new Uint8Array(audioAnalyser.frequencyBinCount) : null;
    const binHz = audioAnalyser ? audioAnalyser.context.sampleRate / audioAnalyser.fftSize : 1;
    const lo = Math.max(1, Math.floor(VOICE_BAND_HZ[0] / binHz));
    const hi = data ? Math.min(data.length, Math.ceil(VOICE_BAND_HZ[1] / binHz)) : 0;
    // Byte bins are decibels, which flatten the dips between syllables; converting back to linear amplitude restores them.
    const minDb = audioAnalyser?.minDecibels ?? -100;
    const dbPerStep = audioAnalyser ? (audioAnalyser.maxDecibels - minDb) / 255 : 0;
    const toAmplitude = new Float32Array(256);
    for (let v = 1; v < 256; v++) toAmplitude[v] = 10 ** ((minDb + v * dbPerStep) / 20);

    let level = 0;
    let peak = MIN_PEAK;
    let frame = 0;
    const tick = () => {
      let target = 0;
      if (audioAnalyser && data && hi > lo) {
        audioAnalyser.getByteFrequencyData(data);
        let sum = 0;
        for (let i = lo; i < hi; i++) sum += toAmplitude[data[i] ?? 0] ?? 0;
        const energy = sum / (hi - lo);
        // Normalise against a slowly decaying recent peak so loud and quiet voices both use the full mouth range.
        peak = Math.max(energy, peak * PEAK_DECAY, MIN_PEAK);
        target = Math.min(1, Math.max(0, (energy - peak * SILENCE_RATIO) / (peak * (1 - SILENCE_RATIO))));
      }
      // Open quickly on syllables, close a little slower so the motion reads as speech rather than flicker.
      level += (target - level) * (target > level ? 0.55 : 0.22);
      mouth.setAttribute('d', mouthPath(level));
      ring.style.transform = `scale(${1 + level * 0.14})`;
      ring.style.opacity = String(0.25 + level * 0.65);
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);

    return () => {
      cancelAnimationFrame(frame);
      reset();
    };
  }, [isActiveSpeaker, audioAnalyser]);

  const theme = THEME[avatarSvgType];

  return (
    <div
      role="group"
      aria-label={`${name}, ${designation}`}
      aria-current={isActiveSpeaker ? 'true' : undefined}
      className={cn(
        'flex flex-col items-center rounded-2xl border bg-white px-2 pb-4 pt-5 text-center transition duration-300 sm:px-4',
        isActiveSpeaker
          ? 'border-[#2bb5d8] shadow-[0_12px_32px_rgba(43,181,216,0.22)]'
          : 'border-[#e2ebf3] shadow-[0_6px_18px_rgba(10,47,91,0.05)]',
        className,
      )}
    >
      <div className="relative h-20 w-20 sm:h-24 sm:w-24 lg:h-28 lg:w-28">
        {isActiveSpeaker ? (
          <>
            <span className="absolute -inset-1 rounded-full border-2 border-[#2bb5d8]/50 motion-safe:animate-ping motion-safe:[animation-duration:1.8s]" />
            <span className="absolute -inset-3 rounded-full border border-[#2bb5d8]/25 motion-safe:animate-ping motion-safe:[animation-delay:0.6s] motion-safe:[animation-duration:2.4s]" />
          </>
        ) : null}
        <span
          ref={levelRingRef}
          className="absolute -inset-1.5 rounded-full border-[3px] border-[#2bb5d8] opacity-0 will-change-transform"
        />
        <div
          className={cn(
            'relative h-full w-full overflow-hidden rounded-full ring-2 transition duration-300',
            isActiveSpeaker ? 'ring-[#2bb5d8]' : 'ring-white saturate-[0.8]',
          )}
        >
          <Portrait type={avatarSvgType} mouthRef={mouthRef} />
        </div>
        {isActiveSpeaker ? (
          <span className="absolute -bottom-1 -right-1 flex h-7 w-7 items-center justify-center rounded-full border-2 border-white bg-[#2bb5d8] text-white shadow">
            <Mic className="h-3.5 w-3.5" strokeWidth={2.5} />
          </span>
        ) : null}
      </div>

      <p className="mt-4 text-xs font-bold leading-snug text-[#0a2f5b] sm:text-sm lg:text-base">{name}</p>
      <span className={cn('mt-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold sm:px-2.5 sm:text-[11px]', theme.badge)}>
        {designation}
      </span>
    </div>
  );
}
