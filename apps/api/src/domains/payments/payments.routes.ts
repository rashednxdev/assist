import express, { Router, type Response } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate, type AuthRequest } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import { unauthorized } from '../../shared/errors/AppError.js';
import { logger } from '../../shared/logger.js';
import { getAccountsSummary, getAccountsTransaction, listAccountsTransactions } from './accounts.service.js';
import {
  getTransactionForUser,
  handleGatewayReturn,
  handleIpn,
  initiateSslcommerz,
  listMyTransactions,
  returnUrlFor,
} from './payments.service.js';
import { sslcommerzConfigured, sslcommerzIsLive } from './sslcommerz.client.js';

function authUser(req: AuthRequest) {
  if (!req.user) throw unauthorized();
  return req.user;
}

const initLimit = rateLimit({ windowMs: 60_000, max: 20, standardHeaders: true, legacyHeaders: false });
/** SSLCommerz posts application/x-www-form-urlencoded to the callback URLs. */
const gatewayBody = express.urlencoded({ extended: false, limit: '200kb' });

export const paymentsRouter = Router();

paymentsRouter.get('/config', (_req, res: Response) => {
  res.json({ data: { enabled: sslcommerzConfigured(), sandbox: !sslcommerzIsLive() } });
});

paymentsRouter.post(
  '/sslcommerz/init',
  authenticate,
  initLimit,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await initiateSslcommerz(authUser(req), req.body) });
  }),
);

for (const kind of ['success', 'fail', 'cancel'] as const) {
  paymentsRouter.post(
    `/sslcommerz/${kind}`,
    gatewayBody,
    asyncHandler(async (req, res: Response) => {
      res.redirect(303, await handleGatewayReturn(kind, req.body));
    }),
  );
  // A refreshed or bookmarked return page arrives as GET without a payload.
  paymentsRouter.get(`/sslcommerz/${kind}`, (_req, res) => {
    res.redirect(303, returnUrlFor(null, kind === 'success' ? 'success' : kind === 'cancel' ? 'cancelled' : 'failed'));
  });
}

paymentsRouter.post(
  '/sslcommerz/ipn',
  gatewayBody,
  async (req, res: Response) => {
    try {
      await handleIpn(req.body);
    } catch (err) {
      logger.error({ err }, 'SSLCommerz IPN handling failed');
    }
    res.status(200).send('OK');
  },
);

paymentsRouter.get(
  '/my',
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.set('Cache-Control', 'private, no-store');
    res.json({ data: await listMyTransactions(authUser(req)) });
  }),
);

paymentsRouter.get(
  '/transactions/:tranId',
  authenticate,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.set('Cache-Control', 'private, no-store');
    res.json({ data: await getTransactionForUser(authUser(req), String(req.params.tranId)) });

  }),
);

export const accountsRouter = Router();
accountsRouter.use(authenticate, requireAdmin);

accountsRouter.get(
  '/summary',
  asyncHandler(async (req, res: Response) => {
    res.json({ data: await getAccountsSummary(req.query) });
  }),
);

accountsRouter.get(
  '/transactions',
  asyncHandler(async (req, res: Response) => {
    res.json({ data: await listAccountsTransactions(req.query) });
  }),
);

accountsRouter.get(
  '/transactions/:id',
  asyncHandler(async (req, res: Response) => {
    res.json({ data: await getAccountsTransaction(String(req.params.id)) });
  }),
);
