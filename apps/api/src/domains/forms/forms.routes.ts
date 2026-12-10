import { Router, type Request, type Response } from 'express';
import jwt from 'jsonwebtoken';
import { env } from '../../config/env.js';
import { authenticate } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { getLpcDownloadReport, recordLpcDownload } from './forms.service.js';

export const formsRouter = Router();

function optionalUserId(req: Request): string | null {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.slice(7) : undefined;
  if (!token) return null;
  try {
    const payload = jwt.verify(token, env.JWT_SECRET) as jwt.JwtPayload;
    if (payload.type === 'access' && typeof payload.sub === 'string') {
      return payload.sub;
    }
  } catch {
    // Expired or invalid token — still count the download as guest.
  }
  return null;
}

formsRouter.post(
  '/last-pay-certificate/download',
  asyncHandler(async (req: Request, res: Response) => {
    await recordLpcDownload(optionalUserId(req));
    res.json({ data: { ok: true } });
  }),
);

formsRouter.get(
  '/admin/last-pay-certificate/report',
  authenticate,
  requireAdmin,
  asyncHandler(async (_req: Request, res: Response) => {
    const report = await getLpcDownloadReport();
    res.json({ data: report });
  }),
);
