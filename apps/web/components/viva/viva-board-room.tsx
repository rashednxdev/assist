'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Headphones, Loader2, Mic, Pause, Play, RotateCcw, Square, Volume2 } from 'lucide-react';
import type { BoardSpeaker, VivaMessage, VivaScorecard, VivaTurnResponse } from '@ibas/shared-types';
import { ApiError, apiFetch } from '@/lib/api-client';
import { toBanglaDigits } from '@/lib/bangla-format';
import { cn } from '@/lib/utils';
import { PageHeader } from '@/components/shared/page-header';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { BoardMemberCard, type BoardAvatarType } from './board-member-card';
import { ScorecardModal } from './scorecard-modal';
import { useBoardAudio, useHandsFreeMic, type RecordedAnswer } from './use-viva-audio';

type Phase = 'setup' | 'starting' | 'board' | 'listening' | 'thinking' | 'evaluating' | 'finished' | 'paused';

const EXAM_CATEGORIES = [
  { value: 'BCS', label: 'বিসিএস (BCS)', hint: 'ক্যাডার সার্ভিস ভাইভা' },
  { value: 'Bank', label: 'ব্যাংক নিয়োগ', hint: 'সরকারি ব্যাংক অফিসার' },
  { value: 'Departmental', label: 'বিভাগীয় / পদোন্নতি', hint: 'দপ্তরভিত্তিক পরীক্ষা' },
  { value: 'Govt non-cadre', label: 'সরকারি চাকরি (নন-ক্যাডার)', hint: 'অন্যান্য নিয়োগ বোর্ড' },
] as const;

const BOARD: Record<BoardSpeaker, { name: string; designation: string; avatar: BoardAvatarType; subtitleLabel: string }> = {
  chairman: {
    name: 'ড. মোহাম্মদ রফিকুল ইসলাম',
    designation: 'চেয়ারম্যান',
    avatar: 'male-senior',
    subtitleLabel: 'চেয়ারম্যান',
  },
  member1: {
    name: 'নাসরিন আক্তার',
    designation: 'সদস্য · বিধি ও বিষয়',
    avatar: 'female-officer',
    subtitleLabel: 'সদস্য ১',
  },
  member2: {
    name: 'Dr. Tanvir Ahmed',
    designation: 'Member · Analytical',
    avatar: 'male-expert',
    subtitleLabel: 'Member 2',
  },
};

/** Chairman in the middle, as boards are seated. */
const SEATING: BoardSpeaker[] = ['member1', 'chairman', 'member2'];

/** Below this, a detected "utterance" is a cough or click rather than an answer. */
const MIN_ANSWER_MS = 500;

interface Subtitle {
  speaker: BoardSpeaker;
  words: string[];
}

function errorMessage(err: unknown): string {
  if (err instanceof DOMException && (err.name === 'NotAllowedError' || err.name === 'SecurityError')) {
    return 'মাইক্রোফোন ব্যবহারের অনুমতি দেওয়া হয়নি। ব্রাউজারের ঠিকানা-বারের পাশের আইকন থেকে মাইক্রোফোন চালু করে আবার শুরু করুন।';
  }
  if (err instanceof DOMException && err.name === 'NotFoundError') {
    return 'কোনো মাইক্রোফোন পাওয়া যায়নি। হেডসেট বা মাইক্রোফোন সংযুক্ত করে আবার চেষ্টা করুন।';
  }
  if (err instanceof Error && err.message === 'UNSUPPORTED') {
    return 'এই ব্রাউজারে ভয়েস রেকর্ডিং সমর্থিত নয়। Chrome, Edge বা আধুনিক Safari ব্যবহার করুন।';
  }
  return err instanceof Error ? err.message : 'কিছু একটা ভুল হয়েছে। আবার চেষ্টা করুন।';
}

function StatusIndicator({
  phase,
  speaker,
  userSpeaking,
  level,
}: {
  phase: Phase;
  speaker: BoardSpeaker | null;
  userSpeaking: boolean;
  level: number;
}) {
  const listening = phase === 'listening';
  const label =
    phase === 'board' && speaker
      ? `${BOARD[speaker].subtitleLabel} বলছেন…`
      : listening
        ? userSpeaking
          ? 'আপনি বলছেন… থামলে নিজে থেকেই জমা হবে'
          : 'শুনছি… আপনার উত্তর বলুন'
        : phase === 'thinking'
          ? 'বোর্ড ভাবছেন…'
          : phase === 'evaluating'
            ? 'স্কোরকার্ড তৈরি হচ্ছে…'
            : phase === 'paused'
              ? 'বিরতি — মাইক্রোফোন শুনছে না'
              : phase === 'finished'
                ? 'ভাইভা শেষ'
                : 'বোর্ড আসছেন…';

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        'flex min-h-14 w-full max-w-md items-center justify-center gap-3 rounded-full border px-5 py-3 text-sm font-semibold transition-colors sm:text-base',
        listening
          ? userSpeaking
            ? 'border-emerald-300 bg-emerald-50 text-emerald-800'
            : 'border-[#2bb5d8]/50 bg-[#eaf8fc] text-[#0b6b84]'
          : phase === 'board'
            ? 'border-[#9fbcd9] bg-[#e8f1fa] text-[#0a2f5b]'
            : phase === 'paused'
              ? 'border-amber-200 bg-amber-50 text-amber-800'
              : 'border-[#e2ebf3] bg-slate-50 text-slate-600',
      )}
    >
      {listening ? (
        <span className="flex h-6 items-end gap-0.5" aria-hidden>
          {[0.55, 0.85, 1, 0.75, 0.5].map((weight, i) => (
            <span
              key={i}
              className={cn('w-1 rounded-full transition-[height] duration-100', userSpeaking ? 'bg-emerald-500' : 'bg-[#2bb5d8]')}
              style={{ height: `${Math.max(18, Math.min(100, level * weight * 140))}%` }}
            />
          ))}
        </span>
      ) : phase === 'board' ? (
        <Volume2 className="h-5 w-5 motion-safe:animate-pulse" aria-hidden />
      ) : phase === 'paused' ? (
        <Pause className="h-5 w-5" aria-hidden />
      ) : phase === 'finished' ? null : (
        <Loader2 className="h-5 w-5 animate-spin" aria-hidden />
      )}
      <span>{label}</span>
    </div>
  );
}

export function VivaBoardRoom() {
  const audio = useBoardAudio();

  const [phase, setPhase] = useState<Phase>('setup');
  const [category, setCategory] = useState<string>(EXAM_CATEGORIES[0].value);
  const [history, setHistory] = useState<VivaMessage[]>([]);
  const [activeSpeaker, setActiveSpeaker] = useState<BoardSpeaker | null>(null);
  const [subtitle, setSubtitle] = useState<Subtitle | null>(null);
  const [revealed, setRevealed] = useState(0);
  const [lastAnswer, setLastAnswer] = useState('');
  const [userSpeaking, setUserSpeaking] = useState(false);
  const [micLevel, setMicLevel] = useState(0);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [scorecard, setScorecard] = useState<VivaScorecard | null>(null);
  const [showScorecard, setShowScorecard] = useState(false);

  const phaseRef = useRef<Phase>('setup');
  const historyRef = useRef<VivaMessage[]>([]);
  const sessionRef = useRef(0);
  const interruptedRef = useRef(false);
  const lastTurnRef = useRef<VivaTurnResponse | null>(null);
  const revealTimerRef = useRef<number | undefined>(undefined);

  const examLabel = EXAM_CATEGORIES.find((c) => c.value === category)?.label ?? category;
  const boardTurns = history.filter((m) => m.role === 'board').length;

  const changePhase = useCallback((next: Phase) => {
    phaseRef.current = next;
    setPhase(next);
    if (next !== 'listening') setUserSpeaking(false);
  }, []);

  const commitHistory = useCallback((next: VivaMessage[]) => {
    historyRef.current = next;
    setHistory(next);
  }, []);

  const startReveal = useCallback((total: number, seconds: number) => {
    window.clearInterval(revealTimerRef.current);
    const startedAt = performance.now();
    // Finish slightly before the audio so the last words are on screen while they are spoken.
    const span = Math.max(0.5, seconds * 0.9) * 1000;
    revealTimerRef.current = window.setInterval(() => {
      const progress = (performance.now() - startedAt) / span;
      setRevealed(Math.min(total, Math.ceil(total * progress)));
      if (progress >= 1) window.clearInterval(revealTimerRef.current);
    }, 80);
  }, []);

  /** Plays the reply with subtitles. Resolves `false` if the candidate interrupted it. */
  const speakBoard = useCallback(
    async (turn: Pick<VivaTurnResponse, 'speaker' | 'replyText' | 'audioBase64'>): Promise<boolean> => {
      const words = turn.replyText.split(/\s+/).filter(Boolean);
      interruptedRef.current = false;
      setSubtitle({ speaker: turn.speaker, words });
      setRevealed(0);
      setActiveSpeaker(turn.speaker);
      try {
        if (turn.audioBase64) {
          await audio.play(
            turn.audioBase64,
            (seconds) => startReveal(words.length, seconds),
            () => interruptedRef.current,
          );
        } else {
          // Speech synthesis failed server-side: still pace the subtitle like speech.
          const seconds = Math.max(2, words.length * 0.45);
          startReveal(words.length, seconds);
          await new Promise<void>((resolve) => {
            const end = Date.now() + seconds * 1000;
            const poll = window.setInterval(() => {
              if (interruptedRef.current || Date.now() >= end) {
                window.clearInterval(poll);
                resolve();
              }
            }, 100);
          });
        }
      } finally {
        window.clearInterval(revealTimerRef.current);
        setRevealed(words.length);
        setActiveSpeaker(null);
      }
      return !interruptedRef.current;
    },
    [audio, startReveal],
  );

  const handleUtteranceRef = useRef<(answer: RecordedAnswer) => void>(() => {});

  const mic = useHandsFreeMic(
    useMemo(
      () => ({
        onSpeechStart: () => {
          setUserSpeaking(true);
          setNotice('');
        },
        onUtterance: (answer: RecordedAnswer) => handleUtteranceRef.current(answer),
        onBargeIn: () => {
          if (phaseRef.current !== 'board') return;
          interruptedRef.current = true;
          audio.stop();
          changePhase('listening');
          setUserSpeaking(true);
        },
        onIdle: () => setNotice('আমরা শুনছি — উত্তর দিন, অথবা নিচে প্রশ্নটি আবার শুনুন।'),
        onLevel: (level: number, speaking: boolean) => {
          setMicLevel(level);
          if (phaseRef.current === 'listening') setUserSpeaking(speaking);
        },
      }),
      [audio, changePhase],
    ),
  );

  const evaluate = useCallback(
    async (finalHistory: VivaMessage[]) => {
      const session = sessionRef.current;
      mic.close();
      changePhase('evaluating');
      setError('');
      setNotice('');
      try {
        const res = await apiFetch<{ data: VivaScorecard }>('/viva/evaluate', {
          method: 'POST',
          body: JSON.stringify({ history: finalHistory, examCategory: category }),
        });
        if (session !== sessionRef.current) return;
        setScorecard(res.data);
        setShowScorecard(true);
      } catch (err) {
        if (session !== sessionRef.current) return;
        setError(errorMessage(err));
      }
      changePhase('finished');
    },
    [category, changePhase, mic],
  );

  const postTurn = useCallback(
    async (answer: RecordedAnswer | null) => {
      const body = new FormData();
      body.append('history', JSON.stringify(historyRef.current));
      body.append('examCategory', category);
      if (answer) body.append('audio', answer.blob, answer.fileName);
      const res = await apiFetch<{ data: VivaTurnResponse }>('/viva/turn', { method: 'POST', body });
      return res.data;
    },
    [category],
  );

  const handleTurn = useCallback(
    async (turn: VivaTurnResponse) => {
      const session = sessionRef.current;
      const now = Date.now();
      const next = [...historyRef.current];
      if (turn.userTranscript) next.push({ role: 'user', text: turn.userTranscript, timestamp: now });
      next.push({ role: 'board', speaker: turn.speaker, text: turn.replyText, timestamp: now + 1 });
      commitHistory(next);
      setLastAnswer(turn.userTranscript);
      lastTurnRef.current = turn;

      changePhase('board');
      if (turn.isFinished) {
        // The goodbye plays to the end uninterrupted; only then is the mic released and the scorecard requested.
        mic.pause();
        try {
          await speakBoard(turn);
        } catch {
          // A goodbye that fails to play must not block the scorecard.
        }
        if (session !== sessionRef.current) return;
        await evaluate(next);
        return;
      }

      mic.watchForBargeIn();
      const completed = await speakBoard(turn);
      if (session !== sessionRef.current || !completed) return;
      changePhase('listening');
      mic.listen();
    },
    [changePhase, commitHistory, evaluate, mic, speakBoard],
  );

  handleUtteranceRef.current = (answer: RecordedAnswer) => {
    if (phaseRef.current !== 'listening') return;
    if (answer.durationMs < MIN_ANSWER_MS || answer.blob.size < 1500) {
      mic.listen();
      return;
    }
    const session = sessionRef.current;
    changePhase('thinking');
    void (async () => {
      try {
        const turn = await postTurn(answer);
        if (session !== sessionRef.current) return;
        await handleTurn(turn);
      } catch (err) {
        if (session !== sessionRef.current) return;
        if (err instanceof ApiError && err.code === 'EMPTY_TRANSCRIPT') {
          setNotice('আপনার উত্তর শোনা যায়নি। মাইক্রোফোনের কাছে থেকে আবার বলুন।');
          changePhase('listening');
          mic.listen();
          return;
        }
        // Don't keep listening after a server/network failure — the candidate resumes when ready.
        setError(errorMessage(err));
        mic.pause();
        changePhase('paused');
      }
    })();
  };

  const startViva = useCallback(async () => {
    const session = ++sessionRef.current;
    setError('');
    setNotice('');
    setScorecard(null);
    setLastAnswer('');
    setSubtitle(null);
    commitHistory([]);
    changePhase('starting');
    try {
      // Both must happen inside the click: autoplay policies and the mic permission prompt need a user gesture.
      const ctx = await audio.unlock();
      await mic.open(ctx);
      mic.pause();
      const turn = await postTurn(null);
      if (session !== sessionRef.current) return;
      await handleTurn(turn);
    } catch (err) {
      if (session !== sessionRef.current) return;
      mic.close();
      setError(errorMessage(err));
      changePhase('setup');
    }
  }, [audio, changePhase, commitHistory, handleTurn, mic, postTurn]);

  const replayLast = useCallback(async () => {
    const turn = lastTurnRef.current;
    if (!turn || phaseRef.current !== 'listening') return;
    const session = sessionRef.current;
    setNotice('');
    changePhase('board');
    mic.watchForBargeIn();
    const completed = await speakBoard(turn);
    if (session !== sessionRef.current || !completed) return;
    changePhase('listening');
    mic.listen();
  }, [changePhase, mic, speakBoard]);

  const togglePause = useCallback(() => {
    if (phaseRef.current === 'paused') {
      setError('');
      setNotice('');
      changePhase('listening');
      mic.listen();
    } else if (phaseRef.current === 'listening') {
      mic.pause();
      changePhase('paused');
    }
  }, [changePhase, mic]);

  const resetToSetup = useCallback(() => {
    sessionRef.current++;
    audio.stop();
    mic.close();
    window.clearInterval(revealTimerRef.current);
    commitHistory([]);
    setSubtitle(null);
    setActiveSpeaker(null);
    setLastAnswer('');
    setScorecard(null);
    setShowScorecard(false);
    setError('');
    setNotice('');
    changePhase('setup');
  }, [audio, changePhase, commitHistory, mic]);

  const endViva = useCallback(() => {
    const answered = historyRef.current.some((m) => m.role === 'user');
    if (!answered) {
      resetToSetup();
      return;
    }
    sessionRef.current++;
    audio.stop();
    void evaluate(historyRef.current);
  }, [audio, evaluate, resetToSetup]);

  useEffect(
    () => () => {
      sessionRef.current++;
      window.clearInterval(revealTimerRef.current);
    },
    [],
  );

  const inSession = phase !== 'setup';

  return (
    <div className="mx-auto max-w-5xl space-y-5">
      <PageHeader
        title="মক ভাইভা বোর্ড"
        description="তিন সদস্যের AI ভাইভা বোর্ডের সামনে সরাসরি কথা বলুন — কোনো বোতাম চাপতে হবে না। শেষে বিপিএসসি মানে স্কোরকার্ড।"
        backHref="/home"
        backLabel="হোম"
        action={
          inSession && phase !== 'finished' && phase !== 'evaluating' ? (
            <Button variant="outline" size="sm" onClick={endViva}>
              <Square className="h-3.5 w-3.5" /> ভাইভা শেষ করুন
            </Button>
          ) : null
        }
      />

      {error ? <Alert variant="error">{error}</Alert> : null}

      {!inSession ? (
        <section className="rounded-2xl border border-[#e2ebf3] bg-white p-5 sm:p-7">
          <h2 className="text-lg font-bold text-[#0a2f5b]">কোন ভাইভার প্রস্তুতি নিচ্ছেন?</h2>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4" role="radiogroup" aria-label="পরীক্ষার ধরন">
            {EXAM_CATEGORIES.map((c) => (
              <button
                key={c.value}
                type="button"
                role="radio"
                aria-checked={category === c.value}
                onClick={() => setCategory(c.value)}
                className={cn(
                  'rounded-xl border px-4 py-3 text-left transition',
                  category === c.value
                    ? 'border-[#1566b8] bg-[#e8f1fa] ring-2 ring-[#1566b8]/20'
                    : 'border-[#e2ebf3] hover:border-[#9fbcd9]',
                )}
              >
                <span className="block font-bold text-[#0a2f5b]">{c.label}</span>
                <span className="mt-0.5 block text-xs text-slate-500">{c.hint}</span>
              </button>
            ))}
          </div>

          <ul className="mt-5 grid gap-2 text-sm text-slate-600 sm:grid-cols-2">
            <li>• চেয়ারম্যান ও সদস্য ১ বাংলায়, সদস্য ২ ইংরেজিতে প্রশ্ন করবেন।</li>
            <li>• প্রশ্ন শেষ হলেই বলা শুরু করুন; ২ সেকেন্ডের মতো থামলে উত্তর নিজে থেকে জমা হবে।</li>
            <li>• বোর্ড বলার মাঝেও কথা বললে তাঁরা থেমে আপনার কথা শুনবেন।</li>
            <li>• মোট ৬–৮টি প্রশ্ন; শেষে স্বয়ংক্রিয় স্কোরকার্ড।</li>
          </ul>
          <p className="mt-4 flex items-center gap-2 rounded-lg bg-[#e8f1fa] px-3 py-2 text-sm text-[#0a2f5b]">
            <Headphones className="h-4 w-4 shrink-0" />
            হেডফোন ব্যবহার করুন ও শান্ত জায়গায় বসুন — স্পিকারের শব্দ মাইকে গেলে বোর্ডের কথা ভুল করে থেমে যেতে পারে।
          </p>

          <Button size="lg" className="mt-6 w-full sm:w-auto" onClick={() => void startViva()}>
            <Play className="h-4 w-4" /> ভাইভা শুরু করুন
          </Button>
        </section>
      ) : (
        <>
          <section className="overflow-hidden rounded-3xl bg-gradient-to-b from-[#0a2f5b] to-[#0e3c71] shadow-[0_20px_50px_rgba(10,47,91,0.25)]">
            <div className="flex items-center justify-between gap-3 px-4 pt-4 text-xs font-semibold text-white/80 sm:px-8">
              <span className="rounded-full bg-white/10 px-3 py-1">{examLabel} ভাইভা বোর্ড</span>
              <span className="flex items-center gap-2 rounded-full bg-white/10 px-3 py-1">
                <span className="h-2 w-2 rounded-full bg-red-400 motion-safe:animate-pulse" />
                প্রশ্ন {toBanglaDigits(Math.max(1, boardTurns))}
              </span>
            </div>

            <div className="grid grid-cols-3 items-end gap-2 px-3 pt-6 sm:gap-6 sm:px-8">
              {SEATING.map((key) => (
                <BoardMemberCard
                  key={key}
                  name={BOARD[key].name}
                  designation={BOARD[key].designation}
                  avatarSvgType={BOARD[key].avatar}
                  isActiveSpeaker={activeSpeaker === key}
                  audioAnalyser={activeSpeaker === key ? audio.analyser : null}
                  className={key === 'chairman' ? 'sm:-translate-y-3' : undefined}
                />
              ))}
            </div>

            <div className="mx-2 mt-4 h-3 rounded-t-lg bg-gradient-to-b from-[#7a5536] to-[#553823] sm:mx-6" aria-hidden />

            <div className="min-h-[7.5rem] bg-black/45 px-5 py-4 sm:px-8">
              {lastAnswer ? (
                <p className="line-clamp-2 text-xs text-white/55 sm:text-sm">
                  <span className="font-semibold text-white/70">আপনি: </span>
                  {lastAnswer}
                </p>
              ) : null}
              {subtitle ? (
                <p className="mt-1.5 text-base leading-relaxed text-white sm:text-lg" aria-hidden>
                  <span className="mr-2 font-bold text-[#7fd6ec]">{BOARD[subtitle.speaker].subtitleLabel}:</span>
                  {subtitle.words.slice(0, revealed).join(' ')}{' '}
                  <span className="opacity-0">{subtitle.words.slice(revealed).join(' ')}</span>
                </p>
              ) : (
                <p className="mt-1.5 flex items-center gap-2 text-base text-white/70">
                  <Loader2 className="h-4 w-4 animate-spin" /> বোর্ড প্রস্তুত হচ্ছে…
                </p>
              )}
              <p className="sr-only" aria-live="polite">
                {subtitle ? `${BOARD[subtitle.speaker].subtitleLabel}: ${subtitle.words.join(' ')}` : ''}
              </p>
            </div>
          </section>

          <section className="flex flex-col items-center gap-3 rounded-2xl border border-[#e2ebf3] bg-white px-5 py-6 text-center">
            <StatusIndicator phase={phase} speaker={activeSpeaker} userSpeaking={userSpeaking} level={micLevel} />

            {phase === 'finished' ? (
              <div className="flex flex-wrap justify-center gap-2">
                {scorecard ? (
                  <Button className="rounded-full" onClick={() => setShowScorecard(true)}>
                    স্কোরকার্ড দেখুন
                  </Button>
                ) : (
                  <Button className="rounded-full" onClick={() => void evaluate(historyRef.current)}>
                    স্কোরকার্ড আবার চেষ্টা করুন
                  </Button>
                )}
                <Button variant="outline" className="rounded-full" onClick={resetToSetup}>
                  <RotateCcw className="h-4 w-4" /> নতুন ভাইভা
                </Button>
              </div>
            ) : phase === 'listening' || phase === 'paused' ? (
              <div className="flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-sm font-semibold">
                {phase === 'listening' && !userSpeaking && lastTurnRef.current ? (
                  <button
                    type="button"
                    onClick={() => void replayLast()}
                    className="inline-flex items-center gap-1.5 text-[#1566b8] hover:underline"
                  >
                    <Volume2 className="h-4 w-4" /> প্রশ্নটি আবার শুনুন
                  </button>
                ) : null}
                {!userSpeaking ? (
                  <button
                    type="button"
                    onClick={togglePause}
                    className="inline-flex items-center gap-1.5 text-slate-500 hover:text-[#0a2f5b]"
                  >
                    {phase === 'paused' ? (
                      <>
                        <Mic className="h-4 w-4" /> আবার শুরু করুন
                      </>
                    ) : (
                      <>
                        <Pause className="h-4 w-4" /> বিরতি
                      </>
                    )}
                  </button>
                ) : null}
              </div>
            ) : null}

            {notice ? <p className="text-sm font-medium text-amber-700">{notice}</p> : null}
          </section>
        </>
      )}

      {phase === 'evaluating' ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#0a2f5b]/70 p-4 backdrop-blur-sm">
          <div
            role="status"
            aria-live="assertive"
            className="w-full max-w-sm rounded-2xl bg-white px-6 py-8 text-center shadow-2xl"
          >
            <div className="relative mx-auto h-16 w-16">
              <span className="absolute inset-0 rounded-full border-4 border-[#e8f1fa]" />
              <span className="absolute inset-0 animate-spin rounded-full border-4 border-transparent border-t-[#1566b8]" />
            </div>
            <p className="mt-5 text-lg font-bold text-[#0a2f5b]">আপনার ভাইভা মূল্যায়ন স্কোরকার্ড তৈরি হচ্ছে…</p>
            <p className="mt-1 text-sm text-slate-500">Generating your Viva Evaluation Scorecard...</p>
            <p className="mt-4 text-xs text-slate-400">বিপিএসসি মানদণ্ডে উত্তরগুলো যাচাই করা হচ্ছে — কয়েক সেকেন্ড লাগতে পারে।</p>
          </div>
        </div>
      ) : null}

      {scorecard && showScorecard ? (
        <ScorecardModal
          scorecard={scorecard}
          examLabel={examLabel}
          onClose={() => setShowScorecard(false)}
          onRestart={resetToSetup}
        />
      ) : null}
    </div>
  );
}
