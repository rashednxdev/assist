import type { Request, Response } from 'express';
import type { z } from 'zod';
import {
  SALARY_ACCESS_LIST_FILTERS,
  adminSalaryAccountingOfficeSchema,
  adminSalaryOfficeAdminSchema,
  adminSalaryOfficeEditableSchema,
  adminSalaryOtherOfficeSchema,
  consumeSalaryBillSchema,
  consumeSalaryStaffBillSchema,
  recordArrearsCalcSchema,
  rejectSalaryBillRequestSchema,
  requestSalaryBillsSchema,
  salaryStaffOfficeSchema,
  salaryStaffSchema,
  saveSalaryBillOfficeNameSchema,
  saveSalaryOfficeSchema,
  setSalaryAccountingOfficeSchema,
  recordSalaryPaymentSchema,
  updateSalaryBillingSchema,
  updateSalaryAdminNoteSchema,
  updateSalaryBillAccessSchema,
  updateSalaryBulkSizeSchema,
  updateSalaryPayConfirmSchema,
  updateSalaryPayPricesSchema,
  updateSalaryContactsSchema,
  updateSalaryFreeCalcsSchema,
  updateSalaryFreeTrFormSchema,
  updateSalaryOfficeSettingsSchema,
  updateSalaryOperationCodeSchema,
} from '@ibas/shared-types';
import type { AuthRequest } from '../../middleware/auth.js';
import { parsePagination } from '../../shared/pagination.js';
import { badRequest, unauthorized } from '../../shared/errors/AppError.js';
import * as salaryService from './salary.service.js';
import * as accessService from './salary-access.service.js';
import * as officeService from './salary-office.service.js';
import * as staffService from './salary-staff.service.js';
import * as freeTrService from './salary-free-tr.service.js';

function parseBody<S extends z.ZodTypeAny>(schema: S, body: unknown): z.output<S> {
  const parsed = schema.safeParse(body);
  if (!parsed.success) throw badRequest(parsed.error.issues.map((i) => i.message).join('; '));
  return parsed.data;
}

function authUser(req: AuthRequest) {
  if (!req.user) throw unauthorized();
  return req.user;
}

export async function calculateAllPhasesHandler(req: Request, res: Response): Promise<void> {
  const results = await salaryService.calculateAllPhasesWithTracking(req.body);
  res.json({ data: { results } });
}

/** Tracks PDF/print usage — PDF is generated in the browser from the live page. */
export async function trackSalaryPdfHandler(_req: Request, res: Response): Promise<void> {
  try {
    await salaryService.trackPdfDownload();
  } catch {
    /* stats must not block the client */
  }
  res.json({ data: { ok: true } });
}

export async function getSalaryStatsHandler(_req: AuthRequest, res: Response): Promise<void> {
  const data = await salaryService.getSalaryUsageStats();
  res.json({ data });
}

export async function salaryJoinedOfficesHandler(_req: Request, res: Response): Promise<void> {
  res.set('Cache-Control', 'public, max-age=60');
  res.json({ data: await officeService.salaryJoinedOffices() });
}

export async function getMyBillAccessHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.getMyBillAccess(authUser(req)) });
}

export async function getMySalaryOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await officeService.getMySalaryOffice(authUser(req).id) });
}

export async function saveMySalaryOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(saveSalaryOfficeSchema, req.body);
  res.json({ data: await officeService.saveMySalaryOffice(authUser(req), dto) });
}

export async function setMyAccountingOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(setSalaryAccountingOfficeSchema, req.body);
  res.json({ data: await officeService.setMyAccountingOffice(authUser(req), dto) });
}

export async function saveMyBillOfficeNameHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(saveSalaryBillOfficeNameSchema, req.body);
  res.json({ data: await officeService.saveMyBillOfficeName(authUser(req).id, dto) });
}

export async function saveMyOperationCodeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryOperationCodeSchema, req.body);
  res.json({ data: await officeService.saveMyOperationCode(authUser(req), dto) });
}

export async function searchBillPassingOfficesHandler(req: AuthRequest, res: Response): Promise<void> {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 100) : '';
  res.json({ data: await officeService.searchBillPassingOffices(q) });
}

export async function adminSetOfficeAdminHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(adminSalaryOfficeAdminSchema, req.body);
  await officeService.adminSetOfficeAdmin(String(req.params.userId), dto);
  res.json({ data: { ok: true } });
}

export async function adminSetAccountingOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(adminSalaryAccountingOfficeSchema, req.body);
  await officeService.adminSetAccountingOffice(String(req.params.userId), dto);
  res.json({ data: { ok: true } });
}

export async function searchOtherOfficesHandler(req: AuthRequest, res: Response): Promise<void> {
  const q = typeof req.query.q === 'string' ? req.query.q.slice(0, 200) : '';
  res.json({ data: await officeService.searchOtherOffices(q) });
}

export async function listSalaryUserOfficesHandler(req: AuthRequest, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req);
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const othersOnly = req.query.others === '1';
  const officeAdminsOnly = req.query.admins === '1';
  const { items, total } = await officeService.listSalaryUserOffices({ q, othersOnly, officeAdminsOnly, skip, limit });
  res.json({ data: items, meta: { page, limit, total } });
}

export async function adminUpdateOtherOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(adminSalaryOtherOfficeSchema, req.body);
  await officeService.adminUpdateOtherOffice(String(req.params.userId), dto);
  res.json({ data: { ok: true } });
}

export async function adminSetOfficeNameEditableHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(adminSalaryOfficeEditableSchema, req.body);
  await officeService.adminSetOfficeNameEditable(String(req.params.userId), dto);
  res.json({ data: { ok: true } });
}

export async function adminRenameStaffOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(salaryStaffOfficeSchema, req.body);
  await officeService.adminRenameStaffOffice(String(req.params.officeId), dto);
  res.json({ data: { ok: true } });
}

export async function getSalaryFreeCalcsHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await officeService.getSalaryFreeCalcs() });
}

export async function updateSalaryFreeCalcsHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryFreeCalcsSchema, req.body);
  res.json({ data: await officeService.updateSalaryFreeCalcs(dto, authUser(req).id) });
}

export async function adminResetSalaryOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  await officeService.adminResetSalaryOffice(String(req.params.userId));
  res.json({ data: { ok: true } });
}

export async function getSalaryOfficeSettingsHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await officeService.getSalaryOfficeSettings() });
}

export async function updateSalaryOfficeSettingsHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryOfficeSettingsSchema, req.body);
  res.json({ data: await officeService.updateSalaryOfficeSettings(dto, authUser(req).id) });
}

export async function getSalaryFreeTrFormHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await freeTrService.getSalaryFreeTrForm() });
}

export async function updateSalaryFreeTrFormHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryFreeTrFormSchema, req.body);
  res.json({ data: await freeTrService.updateSalaryFreeTrForm(dto, authUser(req).id) });
}

export async function requestBillsHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(requestSalaryBillsSchema, req.body);
  res.json({ data: await accessService.requestBills(authUser(req), dto) });
}

export async function consumeBillHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(consumeSalaryBillSchema, req.body);
  res.json({ data: await accessService.consumeBill(authUser(req), dto) });
}

export async function listMyStaffHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await staffService.listMyStaff(authUser(req).id) });
}

export async function createMyStaffHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(salaryStaffSchema, req.body);
  res.status(201).json({ data: await staffService.createMyStaff(authUser(req), dto) });
}

export async function updateMyStaffHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(salaryStaffSchema, req.body);
  res.json({ data: await staffService.updateMyStaff(authUser(req), String(req.params.staffId), dto) });
}

export async function deleteMyStaffHandler(req: AuthRequest, res: Response): Promise<void> {
  await staffService.deleteMyStaff(authUser(req).id, String(req.params.staffId));
  res.json({ data: { ok: true } });
}

export async function listMyStaffOfficesHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await staffService.listMyStaffOffices(authUser(req).id) });
}

export async function createMyStaffOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(salaryStaffOfficeSchema, req.body);
  res.status(201).json({ data: await staffService.createMyStaffOffice(authUser(req).id, dto) });
}

export async function updateMyStaffOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(salaryStaffOfficeSchema, req.body);
  res.json({ data: await staffService.updateMyStaffOffice(authUser(req), String(req.params.officeId), dto) });
}

export async function deleteMyStaffOfficeHandler(req: AuthRequest, res: Response): Promise<void> {
  await staffService.deleteMyStaffOffice(authUser(req).id, String(req.params.officeId));
  res.json({ data: { ok: true } });
}

export async function consumeStaffBillHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(consumeSalaryStaffBillSchema, req.body);
  res.json({ data: await accessService.consumeStaffBill(authUser(req), dto) });
}

export async function recordArrearsCalcHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(recordArrearsCalcSchema, req.body);
  res.json({ data: await accessService.recordArrearsCalc(authUser(req), dto) });
}

export async function listBillAccessHandler(req: AuthRequest, res: Response): Promise<void> {
  const { page, limit, skip } = parsePagination(req);
  const statusRaw = typeof req.query.status === 'string' ? req.query.status : undefined;
  const status = (SALARY_ACCESS_LIST_FILTERS as readonly string[]).includes(statusRaw ?? '') ? statusRaw : undefined;
  const q = typeof req.query.q === 'string' ? req.query.q : undefined;
  const { items, total } = await accessService.listBillAccess({ status, q, skip, limit });
  res.json({ data: items, meta: { page, limit, total } });
}

export async function updateBillAccessHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryBillAccessSchema, req.body);
  const data = await accessService.updateBillAccess(String(req.params.userId), dto, authUser(req).id);
  res.json({ data });
}

export async function rejectBillRequestHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(rejectSalaryBillRequestSchema, req.body);
  const data = await accessService.rejectBillRequest(String(req.params.userId), dto, authUser(req).id);
  res.json({ data });
}

export async function updateBillAccessNoteHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryAdminNoteSchema, req.body);
  res.json({ data: await accessService.updateBillAccessNote(String(req.params.userId), dto) });
}

export async function recordSalaryPaymentHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(recordSalaryPaymentSchema, req.body);
  res.json({ data: await accessService.recordSalaryPayment(String(req.params.userId), dto) });
}

export async function updateSalaryBillingHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryBillingSchema, req.body);
  res.json({ data: await accessService.updateSalaryBilling(String(req.params.userId), dto) });
}

export async function getBillAccessStatsHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.getBillAccessStats() });
}

export async function listBillUsageHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.listBillUsage(String(req.params.userId)) });
}

export async function getSalaryContactsHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.getSalaryContacts() });
}

export async function updateSalaryContactsHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryContactsSchema, req.body);
  res.json({ data: await accessService.updateSalaryContacts(dto, authUser(req).id) });
}

export async function myPrintReportHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.myPrintReport(authUser(req), req.query) });
}

export async function listMyBillDownloadsHandler(req: AuthRequest, res: Response): Promise<void> {
  res.set('Cache-Control', 'private, no-store');
  res.json({ data: await accessService.listMyBillDownloads(authUser(req).id) });
}

export async function adminPrintReportHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.salaryPrintReport(req.query) });
}

export async function adminPrintDayHandler(req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.salaryPrintDayDetail(req.query) });
}

export async function adminUserPrintReportHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.salaryUserPrintReport() });
}

export async function getSalaryBulkSizeHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.getSalaryBulkSize() });
}

export async function updateSalaryBulkSizeHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryBulkSizeSchema, req.body);
  res.json({ data: await accessService.updateSalaryBulkSize(dto, authUser(req).id) });
}

export async function getSalaryPayPricesHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.getSalaryPayPrices() });
}

export async function updateSalaryPayPricesHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryPayPricesSchema, req.body);
  res.json({ data: await accessService.updateSalaryPayPrices(dto, authUser(req).id) });
}

export async function getSalaryPayConfirmHandler(_req: AuthRequest, res: Response): Promise<void> {
  res.json({ data: await accessService.getSalaryPayConfirm() });
}

export async function updateSalaryPayConfirmHandler(req: AuthRequest, res: Response): Promise<void> {
  const dto = parseBody(updateSalaryPayConfirmSchema, req.body);
  res.json({ data: await accessService.updateSalaryPayConfirm(dto, authUser(req).id) });
}
