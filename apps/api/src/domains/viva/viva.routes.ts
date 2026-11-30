import { Router } from 'express';
import multer from 'multer';
import rateLimit from 'express-rate-limit';
import { env } from '../../config/env.js';
import { authenticate, type AuthRequest } from '../../middleware/auth.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { vivaEvaluateHandler, vivaTurnHandler } from './viva.controller.js';

export const VIVA_AUDIO_FIELD = 'audio';
export const INVALID_AUDIO_MESSAGE = 'Only audio recordings are allowed';

const AUDIO_MIME = /^(audio\/|video\/(webm|mp4|3gpp)$|application\/octet-stream$)/;

const audioUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: env.VIVA_MAX_AUDIO_MB * 1024 * 1024, files: 1 },
  fileFilter: (_req, file, cb) => {
    if (!AUDIO_MIME.test(file.mimetype)) {
      cb(new Error(INVALID_AUDIO_MESSAGE));
      return;
    }
    cb(null, true);
  },
});

// Each request spends paid speech/AI calls, so cap it per user rather than per IP.
const vivaLimiter = rateLimit({
  windowMs: 10 * 60 * 1000,
  max: 40,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => (req as AuthRequest).user?.id ?? req.ip ?? 'anonymous',
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json({
      error: { code: 'RATE_LIMITED', message: 'Too many viva requests. Please wait a few minutes and try again.' },
    });
  },
});

export const vivaRouter = Router();

vivaRouter.use(authenticate, vivaLimiter);

vivaRouter.post('/turn', audioUpload.single(VIVA_AUDIO_FIELD), asyncHandler(vivaTurnHandler));
vivaRouter.post('/evaluate', asyncHandler(vivaEvaluateHandler));
