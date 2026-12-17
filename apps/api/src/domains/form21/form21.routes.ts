import { Router, type Response } from 'express';
import { authenticate, type AuthRequest } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import * as form21 from './form21.service.js';

export const form21Router = Router();

form21Router.use(authenticate);

const adminAll = (req: AuthRequest) =>
  !!req.user && (req.user.is_super_admin || req.user.user_type === 'system_admin' || req.user.user_type === 'admin');

form21Router.get(
  '/operational-codes',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.listOperationalCodes(adminAll(req) && req.query.all === 'true') });
  }),
);

form21Router.post(
  '/operational-codes',
  requireAdmin,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await form21.createOperationalCode(req.body, req.user!.id) });
  }),
);

form21Router.patch(
  '/operational-codes/:id',
  requireAdmin,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.updateOperationalCode(String(req.params.id), req.body, req.user!.id) });
  }),
);

form21Router.get(
  '/operational-codes/:id/suggestions',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.billsForOperationalCode(String(req.params.id)) });
  }),
);

form21Router.get(
  '/user-setup',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.getUserSetup(req.user!.id) });
  }),
);

form21Router.put(
  '/user-setup',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.saveUserSetup(req.body, req.user!.id) });
  }),
);

form21Router.get(
  '/economic-codes',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({
      data: await form21.listEconomicCodes(
        adminAll(req) && req.query.all === 'true',
        req.user!.id,
      ),
    });
  }),
);

form21Router.post(
  '/economic-codes',
  requireAdmin,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await form21.createEconomicCode(req.body, req.user!.id) });
  }),
);

form21Router.patch(
  '/economic-codes/:id',
  requireAdmin,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.updateEconomicCode(String(req.params.id), req.body, req.user!.id) });
  }),
);

form21Router.patch(
  '/economic-codes/:id/budget-memory',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.updateBudgetMemory(String(req.params.id), req.body, req.user!.id) });
  }),
);

form21Router.get(
  '/clauses',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.listClauses(adminAll(req) && req.query.all === 'true') });
  }),
);

form21Router.post(
  '/clauses',
  requireAdmin,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await form21.upsertClause(req.body, req.user!.id) });
  }),
);

form21Router.get(
  '/bills/next-number',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json({ data: { bill_no: await form21.nextBillNo() } });
  }),
);

form21Router.get(
  '/bills',
  asyncHandler(async (_req: AuthRequest, res: Response) => {
    res.json({ data: await form21.listBills() });
  }),
);

form21Router.get(
  '/bills/:id',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.getBill(String(req.params.id)) });
  }),
);

form21Router.post(
  '/bills/preview',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.json({ data: await form21.previewBill(req.body, req.user!.id) });
  }),
);

form21Router.post(
  '/bills/draft',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await form21.saveBill(req.body, req.user!.id, false) });
  }),
);

form21Router.post(
  '/bills/finalize',
  asyncHandler(async (req: AuthRequest, res: Response) => {
    res.status(201).json({ data: await form21.saveBill(req.body, req.user!.id, true) });
  }),
);

form21Router.get(
  '/audit',
  requireAdmin,
  asyncHandler(async (req: AuthRequest, res: Response) => {
    const entity = typeof req.query.entity === 'string' ? req.query.entity : undefined;
    res.json({ data: await form21.listAudit(entity) });
  }),
);
