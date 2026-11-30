'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

type AudioContextCtor = typeof AudioContext;

/** Plays board replies through a single AnalyserNode so the speaking avatar can lip-sync to them. */
export function useBoardAudio() {
  const ctxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<AudioBufferSourceNode | null>(null);
  const [analyser, setAnalyser] = useState<AnalyserNode | null>(null);

  /** Must first run inside a user gesture (e.g. the Start click) or browsers keep the context suspended. */
  const unlock = useCallback(async (): Promise<AudioContext> => {
    if (!ctxRef.current) {
      const Ctor: AudioContextCtor =
        window.AudioContext ?? (window as unknown as { webkitAudioContext: AudioContextCtor }).webkitAudioContext;
      const ctx = new Ctor();
      const node = ctx.createAnalyser();
      node.fftSize = 1024;
      // Less smoothing than the default 0.8 so syllable gaps survive into the lip-sync.
      node.smoothingTimeConstant = 0.5;
      node.connect(ctx.destination);
      ctxRef.current = ctx;
      analyserRef.current = node;
      setAnalyser(node);
    }
    if (ctxRef.current.state === 'suspended') await ctxRef.current.resume();
    return ctxRef.current;
  }, []);

  const stop = useCallback(() => {
    const src = sourceRef.current;
    sourceRef.current = null;
    try {
      src?.stop();
    } catch {
      /* already stopped */
    }
  }, []);

  /**
   * Resolves when playback ends or is stopped. `onStart` receives the clip length in seconds; `isCancelled`
   * is checked after decoding so an interruption during decode doesn't start the clip anyway.
   */
  const play = useCallback(
    async (base64: string, onStart?: (seconds: number) => void, isCancelled?: () => boolean) => {
      const ctx = await unlock();
      stop();
      const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
      const buffer = await ctx.decodeAudioData(bytes.buffer);
      if (isCancelled?.()) return;
      await new Promise<void>((resolve) => {
        const src = ctx.createBufferSource();
        src.buffer = buffer;
        src.connect(analyserRef.current!);
        src.onended = () => {
          if (sourceRef.current === src) sourceRef.current = null;
          resolve();
        };
        sourceRef.current = src;
        src.start();
        onStart?.(buffer.duration);
      });
    },
    [stop, unlock],
  );

  useEffect(
    () => () => {
      stop();
      void ctxRef.current?.close();
    },
    [stop],
  );

  return { analyser, unlock, play, stop };
}

const RECORDER_MIME_TYPES = ['audio/webm;codecs=opus', 'audio/webm', 'audio/mp4', 'audio/ogg;codecs=opus'];

export interface RecordedAnswer {
  blob: Blob;
  durationMs: number;
  fileName: string;
}

function extensionFor(mime: string): string {
  if (mime.includes('mp4')) return 'm4a';
  if (mime.includes('ogg')) return 'ogg';
  return 'webm';
}

/** off: mic open but ignored · listening: waiting for / recording an answer · barge: board speaking, watching for interruption. */
export type MicMode = 'off' | 'listening' | 'barge';

export interface HandsFreeMicEvents {
  /** The candidate started talking during `listening`. */
  onSpeechStart: () => void;
  /** Speech followed by the trailing silence window — ready to submit. */
  onUtterance: (answer: RecordedAnswer) => void;
  /** The candidate spoke over the board; the hook has already switched to recording. */
  onBargeIn: () => void;
  /** Long stretch of listening with no speech. Fires once per `listen()`. */
  onIdle: () => void;
  /** ~10 times a second: 0-1 mic level and whether speech is currently detected. */
  onLevel: (level: number, speaking: boolean) => void;
}

const TICK_MS = 30;
const SPEECH_ONSET_MS = 150;
export const END_OF_SPEECH_SILENCE_MS = 1800;
const MAX_ANSWER_MS = 120_000;
/** Recorder restarts after this much pre-speech silence so a slow start doesn't upload minutes of nothing. */
const IDLE_RESTART_MS = 20_000;
const IDLE_NOTICE_MS = 30_000;
/** Barge-in needs sustained, louder speech so the board's own voice leaking from the speakers doesn't trigger it. */
const BARGE_IN_MS = 320;
const BARGE_IN_FACTOR = 2.4;
const MIN_START_RMS = 0.015;
const NOISE_FLOOR_MIN = 0.002;
const LEVEL_EMIT_MS = 100;

/**
 * Voice-activity detection on a Web Audio AnalyserNode: RMS against an adaptive noise floor, with hysteresis
 * between the speech-start and silence thresholds.
 */
export function useHandsFreeMic(events: HandsFreeMicEvents) {
  const eventsRef = useRef(events);
  eventsRef.current = events;

  const streamRef = useRef<MediaStream | null>(null);
  const sourceRef = useRef<MediaStreamAudioSourceNode | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const timerRef = useRef<number | undefined>(undefined);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const chunksRef = useRef<Blob[]>([]);

  const modeRef = useRef<MicMode>('off');
  const vad = useRef({
    noise: 0.006,
    speaking: false,
    aboveMs: 0,
    silenceMs: 0,
    speechMs: 0,
    idleMs: 0,
    idleNotified: false,
    lastLevelAt: 0,
    lastTickAt: 0,
  });

  const discardRecorder = useCallback(() => {
    const recorder = recorderRef.current;
    recorderRef.current = null;
    if (recorder && recorder.state !== 'inactive') {
      recorder.ondataavailable = null;
      recorder.onstop = null;
      recorder.stop();
    }
    chunksRef.current = [];
  }, []);

  const startRecorder = useCallback(() => {
    discardRecorder();
    const stream = streamRef.current;
    if (!stream) return;
    const mimeType = RECORDER_MIME_TYPES.find((m) => MediaRecorder.isTypeSupported(m));
    const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
    const chunks: Blob[] = [];
    chunksRef.current = chunks;
    recorder.ondataavailable = (e) => {
      if (e.data.size) chunks.push(e.data);
    };
    recorderRef.current = recorder;
    recorder.start(250);
  }, [discardRecorder]);

  const resetVad = useCallback((speaking: boolean) => {
    Object.assign(vad.current, { speaking, aboveMs: 0, silenceMs: 0, speechMs: 0, idleMs: 0, idleNotified: false });
  }, []);

  const finishUtterance = useCallback(() => {
    modeRef.current = 'off';
    const recorder = recorderRef.current;
    recorderRef.current = null;
    const durationMs = vad.current.speechMs;
    resetVad(false);
    if (!recorder || recorder.state === 'inactive') return;
    const chunks = chunksRef.current;
    recorder.onstop = () => {
      const type = recorder.mimeType || 'audio/webm';
      eventsRef.current.onUtterance({
        blob: new Blob(chunks, { type }),
        durationMs,
        fileName: `answer.${extensionFor(type)}`,
      });
    };
    recorder.stop();
  }, [resetVad]);

  const tick = useCallback(
    (buf: Float32Array<ArrayBuffer>) => {
      const analyser = analyserRef.current;
      if (!analyser) return;
      const now = performance.now();
      const s = vad.current;
      // Background tabs throttle timers to ~1s; cap dt so one late tick doesn't count as a long silence.
      const dt = Math.min(250, s.lastTickAt ? now - s.lastTickAt : TICK_MS);
      s.lastTickAt = now;

      analyser.getFloatTimeDomainData(buf);
      let sum = 0;
      for (let i = 0; i < buf.length; i++) sum += buf[i]! * buf[i]!;
      const rms = Math.sqrt(sum / buf.length);

      const mode = modeRef.current;
      const startThreshold = Math.max(MIN_START_RMS, s.noise * 3.5);
      const stopThreshold = startThreshold * 0.6;

      if (mode === 'listening' && !s.speaking) {
        // Track the room's noise floor only while nobody (board or candidate) is talking.
        s.noise =
          rms < s.noise ? Math.max(NOISE_FLOOR_MIN, s.noise * 0.9 + rms * 0.1) : s.noise + (rms - s.noise) * 0.003;
      }

      if (mode === 'listening') {
        if (!s.speaking) {
          s.aboveMs = rms > startThreshold ? s.aboveMs + dt : 0;
          s.idleMs += dt;
          if (s.aboveMs >= SPEECH_ONSET_MS) {
            s.speaking = true;
            s.speechMs = s.aboveMs;
            s.silenceMs = 0;
            eventsRef.current.onSpeechStart();
          } else if (s.idleMs >= IDLE_RESTART_MS && s.idleMs - dt < IDLE_RESTART_MS) {
            startRecorder();
          }
          if (!s.idleNotified && s.idleMs >= IDLE_NOTICE_MS) {
            s.idleNotified = true;
            eventsRef.current.onIdle();
          }
        } else {
          s.speechMs += dt;
          s.silenceMs = rms < stopThreshold ? s.silenceMs + dt : 0;
          if (s.silenceMs >= END_OF_SPEECH_SILENCE_MS || s.speechMs >= MAX_ANSWER_MS) finishUtterance();
        }
      } else if (mode === 'barge') {
        const bargeThreshold = Math.max(MIN_START_RMS * 2, startThreshold * BARGE_IN_FACTOR);
        s.aboveMs = rms > bargeThreshold ? s.aboveMs + dt : Math.max(0, s.aboveMs - dt);
        if (s.aboveMs >= BARGE_IN_MS) {
          modeRef.current = 'listening';
          resetVad(true);
          s.speechMs = BARGE_IN_MS;
          startRecorder();
          eventsRef.current.onBargeIn();
        }
      }

      if (mode !== 'off' && now - s.lastLevelAt >= LEVEL_EMIT_MS) {
        s.lastLevelAt = now;
        eventsRef.current.onLevel(Math.min(1, rms / (startThreshold * 3)), s.speaking);
      }
    },
    [finishUtterance, resetVad, startRecorder],
  );

  /** Opens the microphone. Call from the Start click so the permission prompt is tied to a user gesture. */
  const open = useCallback(
    async (ctx: AudioContext) => {
      if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
        throw new Error('UNSUPPORTED');
      }
      if (streamRef.current?.getAudioTracks().some((t) => t.readyState === 'live')) return;
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true },
      });
      streamRef.current = stream;
      const source = ctx.createMediaStreamSource(stream);
      const analyser = ctx.createAnalyser();
      analyser.fftSize = 1024;
      // Analysis only — never routed to the speakers.
      source.connect(analyser);
      sourceRef.current = source;
      analyserRef.current = analyser;
      const buf = new Float32Array(analyser.fftSize);
      vad.current.lastTickAt = 0;
      window.clearInterval(timerRef.current);
      timerRef.current = window.setInterval(() => tick(buf), TICK_MS);
    },
    [tick],
  );

  /** Waits for the candidate to answer; submits automatically after the trailing silence. */
  const listen = useCallback(() => {
    modeRef.current = 'listening';
    resetVad(false);
    startRecorder();
  }, [resetVad, startRecorder]);

  /** While the board speaks: record nothing, but switch to recording if the candidate talks over it. */
  const watchForBargeIn = useCallback(() => {
    discardRecorder();
    resetVad(false);
    modeRef.current = 'barge';
  }, [discardRecorder, resetVad]);

  const pause = useCallback(() => {
    modeRef.current = 'off';
    discardRecorder();
    resetVad(false);
  }, [discardRecorder, resetVad]);

  /** Releases the microphone entirely (clears the browser's recording indicator). */
  const close = useCallback(() => {
    pause();
    window.clearInterval(timerRef.current);
    sourceRef.current?.disconnect();
    sourceRef.current = null;
    analyserRef.current = null;
    streamRef.current?.getTracks().forEach((t) => t.stop());
    streamRef.current = null;
  }, [pause]);

  useEffect(() => close, [close]);

  return { open, listen, watchForBargeIn, pause, close };
}
