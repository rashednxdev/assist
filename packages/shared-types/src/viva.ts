import { z } from 'zod';

/** Mock viva board — one chairman and two members take turns questioning the candidate. */
export const VIVA_BOARD_SPEAKERS = ['chairman', 'member1', 'member2'] as const;

export type BoardSpeaker = (typeof VIVA_BOARD_SPEAKERS)[number];

export interface VivaMessage {
  role: 'user' | 'board';
  /** Set only when `role` is `'board'`. */
  speaker?: BoardSpeaker;
  text: string;
  /** Epoch milliseconds. */
  timestamp: number;
}

export interface VivaTurnResponse {
  userTranscript: string;
  speaker: BoardSpeaker;
  replyText: string;
  audioBase64: string;
  isFinished: boolean;
}

/** All scores are out of 100; `totalScore` is a weighted blend of the four criteria. */
export interface VivaScorecard {
  totalScore: number;
  accuracyScore: number;
  /** Bangla and English fluency. */
  fluencyScore: number;
  /** Presence of mind — composure and quick, direct handling of follow-ups and pressure. */
  confidenceScore: number;
  analyticalScore: number;
  strengths: string[];
  improvements: string[];
  detailedFeedback: string;
}

export const vivaMessageSchema: z.ZodType<VivaMessage> = z.object({
  role: z.enum(['user', 'board']),
  speaker: z.enum(VIVA_BOARD_SPEAKERS).optional(),
  text: z.string().max(4000),
  timestamp: z.number(),
});

export const vivaHistorySchema = z.array(vivaMessageSchema).max(40);

export const vivaExamCategorySchema = z.string().trim().min(1).max(60).default('BCS');

/** Multipart fields for POST /viva/turn — `history` arrives as a JSON string. */
export const vivaTurnFieldsSchema = z.object({
  history: vivaHistorySchema,
  examCategory: vivaExamCategorySchema,
});

export const vivaEvaluateSchema = z.object({
  history: vivaHistorySchema.min(1),
  examCategory: vivaExamCategorySchema,
});

export type VivaTurnFieldsDto = z.infer<typeof vivaTurnFieldsSchema>;
export type VivaEvaluateDto = z.infer<typeof vivaEvaluateSchema>;
