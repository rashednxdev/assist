import type { Response } from 'express';
import { vivaEvaluateSchema, vivaTurnFieldsSchema } from '@ibas/shared-types';
import type { AuthRequest } from '../../middleware/auth.js';
import { badRequest } from '../../shared/errors/AppError.js';
import * as vivaService from './viva.service.js';

function parseHistoryField(value: unknown): unknown {
  if (value === undefined || value === '') return [];
  if (typeof value !== 'string') return value;
  try {
    return JSON.parse(value);
  } catch {
    throw badRequest('history must be a JSON array of viva messages');
  }
}

export async function vivaTurnHandler(req: AuthRequest, res: Response): Promise<void> {
  const fields = vivaTurnFieldsSchema.parse({
    history: parseHistoryField(req.body?.history),
    examCategory: req.body?.examCategory,
  });
  const data = await vivaService.runVivaTurn({ ...fields, audio: req.file });
  res.json({ data });
}

export async function vivaEvaluateHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = vivaEvaluateSchema.parse(req.body);
  const data = await vivaService.evaluateViva(dto);
  res.json({ data });
}
