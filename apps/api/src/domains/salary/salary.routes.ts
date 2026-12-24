import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import { authenticate } from '../../middleware/auth.js';
import { requireAdmin } from '../../middleware/requireAdmin.js';
import { requireSuperAdmin } from '../../middleware/requireSuperAdmin.js';
import { asyncHandler } from '../../shared/asyncHandler.js';
import {
  adminRenameStaffOfficeHandler,
  adminResetSalaryOfficeHandler,
  adminSetOfficeNameEditableHandler,
  adminSetAccountingOfficeHandler,
  adminSetOfficeAdminHandler,
  adminPrintDayHandler,
  adminPrintReportHandler,
  adminUserPrintReportHandler,
  myPrintReportHandler,
  listMyBillDownloadsHandler,
  searchBillPassingOfficesHandler,
  setMyAccountingOfficeHandler,
  saveMyBillOfficeNameHandler,
  saveMyOperationCodeHandler,
  getSalaryFreeCalcsHandler,
  updateSalaryFreeCalcsHandler,
  adminUpdateOtherOfficeHandler,
  calculateAllPhasesHandler,
  consumeBillHandler,
  listSalaryUserOfficesHandler,
  consumeStaffBillHandler,
  createMyStaffHandler,
  createMyStaffOfficeHandler,
  deleteMyStaffHandler,
  deleteMyStaffOfficeHandler,
  listMyStaffOfficesHandler,
  updateMyStaffOfficeHandler,
  getMyBillAccessHandler,
  listMyStaffHandler,
  updateMyStaffHandler,
  getMySalaryOfficeHandler,
  getSalaryBulkSizeHandler,
  getSalaryContactsHandler,
  getSalaryFreeTrFormHandler,
  getSalaryOfficeSettingsHandler,
  getSalaryStatsHandler,
  listBillAccessHandler,
  listBillUsageHandler,
  recordArrearsCalcHandler,
  salaryJoinedOfficesHandler,
  rejectBillRequestHandler,
  requestBillsHandler,
  saveMySalaryOfficeHandler,
  searchOtherOfficesHandler,
  trackSalaryPdfHandler,
  recordSalaryPaymentHandler,
  updateSalaryBillingHandler,
  updateBillAccessHandler,
  updateBillAccessNoteHandler,
  getBillAccessStatsHandler,
  updateSalaryBulkSizeHandler,
  getSalaryPayConfirmHandler,
  getSalaryPayPricesHandler,
  updateSalaryPayConfirmHandler,
  updateSalaryPayPricesHandler,
  updateSalaryContactsHandler,
  updateSalaryFreeTrFormHandler,
  updateSalaryOfficeSettingsHandler,
} from './salary.controller.js';
import {
  adminCreateSalaryCircularHandler,
  adminCreateSalaryFaqHandler,
  adminDeleteSalaryCircularHandler,
  adminDeleteSalaryFaqHandler,
  adminListSalaryCircularsHandler,
  adminListSalaryFaqsHandler,
  adminUpdateSalaryCircularHandler,
  adminUpdateSalaryFaqHandler,
  adminUpdateSalaryCalcGuideHandler,
  adminSetSalaryTrNoticeShownHandler,
  adminUpdateSalaryTrNoticeHandler,
  askSalaryQuestionHandler,
  getSalaryCalcGuideHandler,
  getSalaryHelpHandler,
  getSalaryTrNoticeHandler,
} from './salary-help.controller.js';

export const salaryRouter = Router();

const publicLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 120,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json({
      error: { code: 'RATE_LIMITED', message: 'Too many requests. Please wait a few minutes and try again.' },
    });
  },
});

salaryRouter.post('/calculate-all-phases', publicLimit, asyncHandler(calculateAllPhasesHandler));
salaryRouter.post('/pdf', publicLimit, asyncHandler(trackSalaryPdfHandler));
salaryRouter.get('/public/joined-offices', publicLimit, asyncHandler(salaryJoinedOfficesHandler));

const askLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  max: 20,
  standardHeaders: true,
  legacyHeaders: false,
  handler: (_req, res, _next, options) => {
    res.status(options.statusCode).json({
      error: { code: 'RATE_LIMITED', message: 'Too many questions. Please wait and try again.' },
    });
  },
});

salaryRouter.get('/help', authenticate, asyncHandler(getSalaryHelpHandler));
salaryRouter.get('/help/guide', authenticate, asyncHandler(getSalaryCalcGuideHandler));
salaryRouter.get('/help/tr-notice', authenticate, asyncHandler(getSalaryTrNoticeHandler));
salaryRouter.post('/help/questions', authenticate, askLimit, asyncHandler(askSalaryQuestionHandler));

salaryRouter.get('/admin/stats', authenticate, requireSuperAdmin, asyncHandler(getSalaryStatsHandler));

salaryRouter.get('/office', authenticate, asyncHandler(getMySalaryOfficeHandler));
salaryRouter.get('/office/settings', authenticate, asyncHandler(getSalaryOfficeSettingsHandler));
salaryRouter.get('/office/others', authenticate, asyncHandler(searchOtherOfficesHandler));
salaryRouter.put('/office', authenticate, publicLimit, asyncHandler(saveMySalaryOfficeHandler));
salaryRouter.get('/office/bill-passing', authenticate, asyncHandler(searchBillPassingOfficesHandler));
salaryRouter.put('/office/accounting', authenticate, publicLimit, asyncHandler(setMyAccountingOfficeHandler));
salaryRouter.put('/office/bill-name', authenticate, publicLimit, asyncHandler(saveMyBillOfficeNameHandler));
salaryRouter.put('/office/operation-code', authenticate, publicLimit, asyncHandler(saveMyOperationCodeHandler));
salaryRouter.get('/access', authenticate, asyncHandler(getMyBillAccessHandler));
salaryRouter.get('/my-downloads', authenticate, asyncHandler(myPrintReportHandler));
salaryRouter.get('/bill-downloads', authenticate, asyncHandler(listMyBillDownloadsHandler));
salaryRouter.post('/access/request', authenticate, publicLimit, asyncHandler(requestBillsHandler));
salaryRouter.post('/bills', authenticate, publicLimit, asyncHandler(consumeBillHandler));
salaryRouter.post('/arrears-calc', authenticate, publicLimit, asyncHandler(recordArrearsCalcHandler));
salaryRouter.get('/staff', authenticate, asyncHandler(listMyStaffHandler));
salaryRouter.post('/staff', authenticate, publicLimit, asyncHandler(createMyStaffHandler));
salaryRouter.post('/staff/bill', authenticate, publicLimit, asyncHandler(consumeStaffBillHandler));
salaryRouter.get('/staff/offices', authenticate, asyncHandler(listMyStaffOfficesHandler));
salaryRouter.post('/staff/offices', authenticate, publicLimit, asyncHandler(createMyStaffOfficeHandler));
salaryRouter.put('/staff/offices/:officeId', authenticate, publicLimit, asyncHandler(updateMyStaffOfficeHandler));
salaryRouter.delete('/staff/offices/:officeId', authenticate, publicLimit, asyncHandler(deleteMyStaffOfficeHandler));
salaryRouter.put('/staff/:staffId', authenticate, publicLimit, asyncHandler(updateMyStaffHandler));
salaryRouter.delete('/staff/:staffId', authenticate, publicLimit, asyncHandler(deleteMyStaffHandler));

salaryRouter.get('/admin/access', authenticate, requireSuperAdmin, asyncHandler(listBillAccessHandler));
salaryRouter.get('/admin/access-stats', authenticate, requireSuperAdmin, asyncHandler(getBillAccessStatsHandler));
salaryRouter.get('/admin/print-report', authenticate, requireSuperAdmin, asyncHandler(adminPrintReportHandler));
salaryRouter.get('/admin/print-report/day', authenticate, requireSuperAdmin, asyncHandler(adminPrintDayHandler));
salaryRouter.get('/admin/print-report/users', authenticate, requireSuperAdmin, asyncHandler(adminUserPrintReportHandler));
salaryRouter.put('/admin/access/:userId', authenticate, requireSuperAdmin, asyncHandler(updateBillAccessHandler));
salaryRouter.put('/admin/access/:userId/note', authenticate, requireSuperAdmin, asyncHandler(updateBillAccessNoteHandler));
salaryRouter.post('/admin/access/:userId/payment', authenticate, requireSuperAdmin, asyncHandler(recordSalaryPaymentHandler));
salaryRouter.put('/admin/access/:userId/billing', authenticate, requireSuperAdmin, asyncHandler(updateSalaryBillingHandler));
salaryRouter.post('/admin/access/:userId/reject', authenticate, requireSuperAdmin, asyncHandler(rejectBillRequestHandler));
salaryRouter.get('/admin/access/:userId/usage', authenticate, requireSuperAdmin, asyncHandler(listBillUsageHandler));
salaryRouter.get('/admin/contacts', authenticate, requireSuperAdmin, asyncHandler(getSalaryContactsHandler));
salaryRouter.put('/admin/contacts', authenticate, requireSuperAdmin, asyncHandler(updateSalaryContactsHandler));
salaryRouter.get('/admin/bulk-size', authenticate, requireSuperAdmin, asyncHandler(getSalaryBulkSizeHandler));
salaryRouter.put('/admin/bulk-size', authenticate, requireSuperAdmin, asyncHandler(updateSalaryBulkSizeHandler));
salaryRouter.get('/admin/pay-prices', authenticate, requireSuperAdmin, asyncHandler(getSalaryPayPricesHandler));
salaryRouter.put('/admin/pay-prices', authenticate, requireSuperAdmin, asyncHandler(updateSalaryPayPricesHandler));
salaryRouter.get('/admin/pay-confirm', authenticate, requireSuperAdmin, asyncHandler(getSalaryPayConfirmHandler));
salaryRouter.put('/admin/pay-confirm', authenticate, requireSuperAdmin, asyncHandler(updateSalaryPayConfirmHandler));
salaryRouter.put('/admin/office-settings', authenticate, requireSuperAdmin, asyncHandler(updateSalaryOfficeSettingsHandler));
salaryRouter.get('/admin/free-tr-form', authenticate, requireSuperAdmin, asyncHandler(getSalaryFreeTrFormHandler));
salaryRouter.put('/admin/free-tr-form', authenticate, requireSuperAdmin, asyncHandler(updateSalaryFreeTrFormHandler));
salaryRouter.get('/admin/free-calcs', authenticate, requireSuperAdmin, asyncHandler(getSalaryFreeCalcsHandler));
salaryRouter.put('/admin/free-calcs', authenticate, requireSuperAdmin, asyncHandler(updateSalaryFreeCalcsHandler));
salaryRouter.put('/admin/staff-offices/:officeId', authenticate, requireSuperAdmin, asyncHandler(adminRenameStaffOfficeHandler));
salaryRouter.get('/admin/offices', authenticate, requireSuperAdmin, asyncHandler(listSalaryUserOfficesHandler));
salaryRouter.put('/admin/offices/:userId', authenticate, requireSuperAdmin, asyncHandler(adminUpdateOtherOfficeHandler));
salaryRouter.put(
  '/admin/offices/:userId/office-name-editable',
  authenticate,
  requireSuperAdmin,
  asyncHandler(adminSetOfficeNameEditableHandler),
);
salaryRouter.put('/admin/offices/:userId/office-admin', authenticate, requireSuperAdmin, asyncHandler(adminSetOfficeAdminHandler));
salaryRouter.put(
  '/admin/offices/:userId/accounting-office',
  authenticate,
  requireSuperAdmin,
  asyncHandler(adminSetAccountingOfficeHandler),
);
salaryRouter.delete('/admin/offices/:userId', authenticate, requireSuperAdmin, asyncHandler(adminResetSalaryOfficeHandler));

salaryRouter.get('/admin/help/guide', authenticate, requireAdmin, asyncHandler(getSalaryCalcGuideHandler));
salaryRouter.put('/admin/help/guide', authenticate, requireAdmin, asyncHandler(adminUpdateSalaryCalcGuideHandler));
salaryRouter.get('/admin/help/tr-notice', authenticate, requireAdmin, asyncHandler(getSalaryTrNoticeHandler));
salaryRouter.put('/admin/help/tr-notice', authenticate, requireAdmin, asyncHandler(adminUpdateSalaryTrNoticeHandler));
salaryRouter.put(
  '/admin/help/tr-notice/visibility',
  authenticate,
  requireAdmin,
  asyncHandler(adminSetSalaryTrNoticeShownHandler),
);
salaryRouter.get('/admin/help/questions', authenticate, requireAdmin, asyncHandler(adminListSalaryFaqsHandler));
salaryRouter.post('/admin/help/questions', authenticate, requireAdmin, asyncHandler(adminCreateSalaryFaqHandler));
salaryRouter.put('/admin/help/questions/:id', authenticate, requireAdmin, asyncHandler(adminUpdateSalaryFaqHandler));
salaryRouter.delete('/admin/help/questions/:id', authenticate, requireAdmin, asyncHandler(adminDeleteSalaryFaqHandler));
salaryRouter.get('/admin/help/circulars', authenticate, requireAdmin, asyncHandler(adminListSalaryCircularsHandler));
salaryRouter.post('/admin/help/circulars', authenticate, requireAdmin, asyncHandler(adminCreateSalaryCircularHandler));
salaryRouter.put('/admin/help/circulars/:id', authenticate, requireAdmin, asyncHandler(adminUpdateSalaryCircularHandler));
salaryRouter.delete(
  '/admin/help/circulars/:id',
  authenticate,
  requireAdmin,
  asyncHandler(adminDeleteSalaryCircularHandler),
);
