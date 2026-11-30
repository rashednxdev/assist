import { GoogleGenerativeAI, SchemaType, type GenerationConfig, type ResponseSchema } from '@google/generative-ai';
import Groq, { toFile } from 'groq-sdk';
import { EdgeTTS } from 'node-edge-tts';
import { z } from 'zod';
import {
  VIVA_BOARD_SPEAKERS,
  type BoardSpeaker,
  type VivaMessage,
  type VivaScorecard,
  type VivaTurnResponse,
} from '@ibas/shared-types';
import { env } from '../../config/env.js';
import { AppError, badRequest } from '../../shared/errors/AppError.js';
import { logger } from '../../shared/logger.js';

/**
 * Substantive questions after the opening greeting; the chairman closes somewhere in this range
 * (the model picks), or earlier if the candidate asks to stop.
 */
const MIN_QUESTIONS = 6;
const MAX_QUESTIONS = 8;
/** Opening greeting + questions + closing remarks. */
const MAX_BOARD_TURNS = MAX_QUESTIONS + 2;
const MAX_REPLY_SENTENCES = 3;

const CLOSING_LINE = 'ধন্যবাদ, আপনার ভাইভা এখানেই শেষ হলো। আপনি এখন আসতে পারেন।';

const VOICES: Record<BoardSpeaker, { voice: string; lang: string }> = {
  chairman: { voice: 'bn-BD-PradeepNeural', lang: 'bn-BD' },
  member1: { voice: 'bn-BD-NabanitaNeural', lang: 'bn-BD' },
  member2: { voice: 'en-US-AndrewNeural', lang: 'en-US' },
};

const SPEAKER_LABEL: Record<BoardSpeaker, string> = {
  chairman: 'Chairman',
  member1: 'Member 1',
  member2: 'Member 2',
};

let groqClient: Groq | null = null;
let geminiClient: GoogleGenerativeAI | null = null;

function notConfigured(what: string): AppError {
  return new AppError(503, 'VIVA_NOT_CONFIGURED', `Mock viva is not available right now (${what} is not configured).`);
}

function groq(): Groq {
  if (!env.GROQ_API_KEY) throw notConfigured('speech recognition');
  groqClient ??= new Groq({ apiKey: env.GROQ_API_KEY, timeout: 30_000, maxRetries: 1 });
  return groqClient;
}

function gemini(): GoogleGenerativeAI {
  if (!env.GEMINI_API_KEY) throw notConfigured('AI board');
  geminiClient ??= new GoogleGenerativeAI(env.GEMINI_API_KEY);
  return geminiClient;
}

/** Short per-model timeout so an overloaded model falls through to the next instead of stalling the turn. */
const MODEL_TIMEOUT_MS = 25_000;

function vivaModels(primary: string): string[] {
  const names = [primary, env.GEMINI_VIVA_MODEL, ...env.GEMINI_VIVA_FALLBACK_MODELS.split(',')].map((m) => m.trim());
  return [...new Set(names.filter(Boolean))];
}

function isRetryableGeminiError(err: unknown): boolean {
  const status = (err as { status?: number }).status;
  if (status === 429 || status === 500 || status === 503 || status === 504) return true;
  // Timeouts surface as an AbortError without a status.
  return err instanceof Error && /abort/i.test(`${err.name} ${err.message}`);
}

async function generateJson<T>(opts: {
  model: string;
  systemInstruction: string;
  prompt: string;
  schema: ResponseSchema;
  parse: z.ZodType<T>;
  temperature: number;
}): Promise<T> {
  const generationConfig: GenerationConfig & { thinkingConfig?: { thinkingLevel: string } } = {
    responseMimeType: 'application/json',
    responseSchema: opts.schema,
    temperature: opts.temperature,
    ...(env.GEMINI_VIVA_THINKING === 'default' ? {} : { thinkingConfig: { thinkingLevel: env.GEMINI_VIVA_THINKING } }),
  };
  let raw: string | undefined;
  for (const modelName of vivaModels(opts.model)) {
    const model = gemini().getGenerativeModel(
      { model: modelName, systemInstruction: opts.systemInstruction, generationConfig },
      { timeout: MODEL_TIMEOUT_MS },
    );
    try {
      raw = (await model.generateContent(opts.prompt)).response.text();
      break;
    } catch (err) {
      const retryable = isRetryableGeminiError(err);
      logger.warn({ err, model: modelName, retryable }, 'Viva Gemini request failed');
      if (!retryable) break;
    }
  }
  if (raw === undefined) {
    throw new AppError(502, 'VIVA_AI_ERROR', 'The viva board could not respond. Please try again.');
  }

  try {
    return opts.parse.parse(JSON.parse(raw));
  } catch (err) {
    logger.error({ err, raw: raw.slice(0, 500) }, 'Viva Gemini returned an unexpected shape');
    throw new AppError(502, 'VIVA_AI_ERROR', 'The viva board gave an unclear reply. Please try again.');
  }
}

export async function transcribeAnswer(audio: Express.Multer.File): Promise<string> {
  try {
    const result = await groq().audio.transcriptions.create({
      file: await toFile(audio.buffer, audio.originalname || 'answer.webm', { type: audio.mimetype }),
      model: 'whisper-large-v3',
      response_format: 'json',
      temperature: 0,
      // Biases Whisper toward the Bangla/English mix a viva candidate actually speaks.
      prompt: 'বাংলাদেশ ভাইভা বোর্ড সাক্ষাৎকার। Bangladesh viva board interview, Bangla and English.',
    });
    return result.text.trim();
  } catch (err) {
    if (err instanceof AppError) throw err;
    logger.error({ err }, 'Viva transcription failed');
    throw new AppError(502, 'VIVA_STT_ERROR', 'Could not process your recording. Please try again.');
  }
}

export async function synthesizeSpeech(text: string, speaker: BoardSpeaker): Promise<string> {
  const { voice, lang } = VOICES[speaker];
  const tts = new EdgeTTS({ voice, lang, outputFormat: 'audio-24khz-48kbitrate-mono-mp3', timeout: 20_000 });
  const chunks: Buffer[] = [];
  try {
    // Streamed straight into memory, so no temporary audio file ever touches disk.
    for await (const chunk of tts.streamAudio(text)) {
      if (Buffer.isBuffer(chunk)) chunks.push(chunk);
    }
  } catch (err) {
    logger.error({ err, voice }, 'Viva speech synthesis failed');
    return '';
  }
  return Buffer.concat(chunks).toString('base64');
}

function formatTranscript(history: VivaMessage[]): string {
  return history
    .filter((m) => m.text.trim())
    .map((m) =>
      m.role === 'board' ? `[${SPEAKER_LABEL[m.speaker ?? 'chairman']}]: ${m.text}` : `[Candidate]: ${m.text}`,
    )
    .join('\n');
}

function boardSystemPrompt(examCategory: string): string {
  return `You are a strict yet realistic 3-member Bangladesh viva voce board conducting a "${examCategory}" viva.

Board members and their fixed roles:
- chairman: Opens the viva (greeting, asks the candidate to introduce themselves), asks introductory, personal-background and general-knowledge questions (Bangladesh history, Liberation War, constitution, current affairs, geography). Speaks ONLY in Bangla. Also closes the viva.
- member1: Asks subject-specific and rules-based cross-questions relevant to ${examCategory} (service rules, acts, regulations, financial/administrative rules, the candidate's academic subject). Often follows up on gaps in the candidate's previous answer. Speaks ONLY in Bangla.
- member2: Asks analytical and situational questions ("What would you do if...", policy analysis, ethics, problem solving). Speaks ONLY in English.

This is a live spoken conversation — every reply is read aloud by a voice, and the candidate answers by voice.

Conduct:
- Behave like a real Bangladeshi board: formal, brief, sometimes cutting short a weak answer, occasionally pressing with a follow-up; never lecture or give the correct answer.
- Keep every replyText to 1-${MAX_REPLY_SENTENCES} short sentences (ideally under 35 words). Optionally react to the last answer in a few words ("ঠিক আছে।", "আংশিক সঠিক।", "Fair enough."), then ask exactly ONE question. No preamble, no repeating the candidate's answer back, no multi-part questions.
- Plain spoken text only: no markdown, lists, emoji, quotation marks around the question, or stage directions.
- Rotate speakers naturally; do not let the same member speak more than twice in a row.
- If the candidate's answer is empty, inaudible or off-topic, the same member briefly asks them to answer properly.
- Use Bangla script for Bangla replies.

Ending the viva (you decide, within the limits given each turn):
- The viva has ${MIN_QUESTIONS}-${MAX_QUESTIONS} substantive questions after the opening greeting, spread across all three members. Close once the board has covered enough ground, and always by the limit.
- If the candidate explicitly asks to stop or end the viva (e.g. "ভাইভা শেষ করতে চাই", "আমি আর পারছি না, শেষ করুন", "Please end the viva", "I want to stop"), set candidateRequestedEnd true and close immediately. Simply not knowing an answer ("জানি না", "I don't know") is NOT a request to end.
- The closing turn is always the chairman, in Bangla, 1-2 sentences, with NO question — e.g. "${CLOSING_LINE}"

Return JSON: { "speaker": "chairman" | "member1" | "member2", "replyText": string, "isFinished": boolean, "candidateRequestedEnd": boolean }.
isFinished is true only for the closing turn.`;
}

function turnInstruction(boardTurn: number): string {
  if (boardTurn === 1) {
    return 'This is the opening turn: the chairman greets the candidate in one sentence and asks them to introduce themselves. isFinished must be false.';
  }
  const asked = boardTurn - 2;
  const progress = `Substantive questions asked so far (after the opening): ${asked}.`;
  const endOnRequest = 'If the candidate just asked to end the viva, close it now instead (isFinished true).';
  if (asked >= MAX_QUESTIONS) {
    return `${progress} That is the limit: the chairman must close the viva now with no question. isFinished must be true.`;
  }
  if (asked < MIN_QUESTIONS) {
    return `${progress} Ask question ${asked + 1}. ${endOnRequest} Otherwise isFinished must be false.`;
  }
  return `${progress} Either ask question ${asked + 1} (isFinished false) or, if the board has covered enough, have the chairman close the viva (isFinished true). ${endOnRequest}`;
}

const boardReplyParser = z.object({
  speaker: z.enum(VIVA_BOARD_SPEAKERS),
  replyText: z.string().trim().min(1).max(1500),
  isFinished: z.boolean(),
  candidateRequestedEnd: z.boolean().default(false),
});

const boardReplySchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    speaker: { type: SchemaType.STRING, format: 'enum', enum: [...VIVA_BOARD_SPEAKERS] },
    replyText: { type: SchemaType.STRING },
    isFinished: { type: SchemaType.BOOLEAN },
    candidateRequestedEnd: { type: SchemaType.BOOLEAN },
  },
  required: ['speaker', 'replyText', 'isFinished', 'candidateRequestedEnd'],
};

const ABBREVIATION = /\b(?:Mr|Mrs|Ms|Dr|Prof|Sr|Jr|St|vs|etc|e\.g|i\.e|No)\.$/i;

/** Keeps the reply speakable: at most the last few sentences, where the question usually sits. */
function conciseReply(text: string): string {
  const flat = text.replace(/\s+/g, ' ').trim();
  const sentences: string[] = [];
  let current = '';
  for (const part of flat.split(/(?<=[।?!.])\s+/)) {
    current = current ? `${current} ${part}` : part;
    if (!ABBREVIATION.test(current)) {
      sentences.push(current);
      current = '';
    }
  }
  if (current) sentences.push(current);
  return sentences.length > MAX_REPLY_SENTENCES ? sentences.slice(-MAX_REPLY_SENTENCES).join(' ') : flat;
}

/** A closing turn must be a Bangla farewell without a new question, or the candidate is left hanging. */
function isProperClosing(text: string): boolean {
  return /[\u0980-\u09FF]/.test(text) && !/[?？]/.test(text);
}

export async function runVivaTurn(input: {
  audio?: Express.Multer.File;
  history: VivaMessage[];
  examCategory: string;
}): Promise<VivaTurnResponse> {
  const boardTurn = input.history.filter((m) => m.role === 'board').length + 1;
  if (boardTurn > MAX_BOARD_TURNS) throw badRequest('This viva has already finished.');

  let userTranscript = '';
  if (input.audio) {
    userTranscript = await transcribeAnswer(input.audio);
    if (!userTranscript) {
      throw new AppError(422, 'EMPTY_TRANSCRIPT', 'We could not hear your answer. Please speak again.');
    }
  } else if (boardTurn > 1) {
    throw badRequest('Record your answer in the "audio" field.');
  }

  const conversation = formatTranscript(
    userTranscript ? [...input.history, { role: 'user', text: userTranscript, timestamp: Date.now() }] : input.history,
  );

  const askBoard = (extra = '') =>
    generateJson({
      model: env.GEMINI_VIVA_TURN_MODEL,
      systemInstruction: boardSystemPrompt(input.examCategory),
      prompt: `${conversation ? `Viva so far:\n${conversation}\n\n` : ''}${turnInstruction(boardTurn)}${extra}\nGive the board's next reply.`,
      schema: boardReplySchema,
      parse: boardReplyParser,
      temperature: 0.8,
    });

  const asked = boardTurn - 2;
  let reply = await askBoard();
  if (boardTurn > 1 && asked < MIN_QUESTIONS && reply.isFinished && !reply.candidateRequestedEnd) {
    // A farewell here would be overridden to "not finished", leaving the candidate with nothing to answer.
    reply = await askBoard(`\nIt is too early to close: do NOT end the viva. Ask question ${asked + 1} now.`);
  }

  // Limits are enforced here so the model cannot end too early (unless asked to) or run past the maximum.
  const candidateEnded = boardTurn > 1 && reply.candidateRequestedEnd;
  const isFinished =
    boardTurn === 1 ? false : asked >= MAX_QUESTIONS || candidateEnded ? true : asked < MIN_QUESTIONS ? false : reply.isFinished;
  const speaker: BoardSpeaker = boardTurn === 1 || isFinished ? 'chairman' : reply.speaker;
  const replyText = isFinished && !isProperClosing(reply.replyText) ? CLOSING_LINE : conciseReply(reply.replyText);

  return {
    userTranscript,
    speaker,
    replyText,
    audioBase64: await synthesizeSpeech(replyText, speaker),
    isFinished,
  };
}

const score = z.coerce.number().min(0).max(100).transform(Math.round);

/** Accuracy carries the most weight, as subject knowledge does on a real BPSC board. */
const SCORE_WEIGHTS = { accuracyScore: 0.35, analyticalScore: 0.25, confidenceScore: 0.2, fluencyScore: 0.2 } as const;

const scorecardParser = z.object({
  accuracyScore: score,
  fluencyScore: score,
  confidenceScore: score,
  analyticalScore: score,
  strengths: z.array(z.string().trim().min(1)).min(1).max(5),
  improvements: z.array(z.string().trim().min(1)).min(1).max(5),
  detailedFeedback: z.string().trim().min(1),
});

const scorecardSchema: ResponseSchema = {
  type: SchemaType.OBJECT,
  properties: {
    accuracyScore: { type: SchemaType.INTEGER },
    fluencyScore: { type: SchemaType.INTEGER },
    confidenceScore: { type: SchemaType.INTEGER },
    analyticalScore: { type: SchemaType.INTEGER },
    strengths: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    improvements: { type: SchemaType.ARRAY, items: { type: SchemaType.STRING } },
    detailedFeedback: { type: SchemaType.STRING },
  },
  required: [
    'accuracyScore',
    'fluencyScore',
    'confidenceScore',
    'analyticalScore',
    'strengths',
    'improvements',
    'detailedFeedback',
  ],
};

function evaluatorSystemPrompt(examCategory: string): string {
  return `You are the chairman of a Bangladesh "${examCategory}" viva board, writing the candidate's confidential assessment after the viva. Apply the standards of the Bangladesh Public Service Commission (BPSC) viva voce and other government recruitment/promotion boards, adapted to ${examCategory}.

Score four criteria, each an integer from 0 to 100, strictly — the way a real BPSC board marks, not a coach encouraging a student:
- accuracyScore: factual correctness, relevance and completeness of answers (Bangladesh affairs, Liberation War, constitution, current affairs, rules/acts, the candidate's own subject). Wrong facts, vague or evasive answers, and "I don't know" lower this sharply.
- fluencyScore: clarity, structure and correctness of spoken Bangla and English. Answer the English questions in English; switching to Bangla for an English question, or heavy mixing, lowers this. Ignore obvious speech-to-text spelling errors.
- confidenceScore: presence of mind — composure, answering directly without long hesitation, handling cross-questions and pressure, admitting gaps honestly instead of bluffing.
- analyticalScore: depth of reasoning on situational and analytical questions — weighing options, practical and lawful solutions, administrative judgement, giving reasons and examples rather than slogans.

Calibration (BPSC viva pass mark is 50%):
- 80-100: outstanding, would rank near the top of a real board.
- 65-79: good, comfortably passes.
- 50-64: borderline pass, clear weaknesses.
- below 50: would likely fail this viva.
Most real candidates fall between 45 and 70. Do not inflate. Base every score only on evidence in the transcript; if the candidate answered only one or two questions, or gave very short answers, keep scores low and say the evidence was limited.
Judge only questions the candidate had a chance to answer — ignore a final board question that has no candidate reply after it.

Feedback, all written in Bangla (Bangla script):
- strengths: 2-4 items, each one short sentence naming something specific the candidate actually said or did.
- improvements: 2-4 items, each one short, actionable sentence: what was weak, and exactly what to study or practise (e.g. a constitution article, a rule, a way to structure situational answers).
- detailedFeedback: one paragraph of 5-7 sentences summarising the performance against BPSC viva expectations, the most serious gap, and a concrete preparation plan for the real viva.`;
}

export async function evaluateViva(input: { history: VivaMessage[]; examCategory: string }): Promise<VivaScorecard> {
  if (!input.history.some((m) => m.role === 'user' && m.text.trim())) {
    throw badRequest('Answer at least one question before requesting a scorecard.');
  }

  const card = await generateJson({
    model: env.GEMINI_VIVA_MODEL,
    systemInstruction: evaluatorSystemPrompt(input.examCategory),
    prompt: `Viva transcript:\n${formatTranscript(input.history)}\n\nWrite the assessment.`,
    schema: scorecardSchema,
    parse: scorecardParser,
    temperature: 0.2,
  });

  const totalScore = Math.round(
    (Object.keys(SCORE_WEIGHTS) as Array<keyof typeof SCORE_WEIGHTS>).reduce(
      (sum, key) => sum + card[key] * SCORE_WEIGHTS[key],
      0,
    ),
  );

  return { totalScore, ...card };
}
