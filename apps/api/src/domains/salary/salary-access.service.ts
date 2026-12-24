import mongoose from 'mongoose';
import {
  SALARY_BILL_LIMIT_CODE,
  SALARY_CALCS_PER_BILL,
  SALARY_CALC_LIMIT_CODE,
  SALARY_DEFAULT_BULK_SIZE,
  SALARY_DEFAULT_PAY_CONFIRM_BN,
  SALARY_DEFAULT_PAY_CONFIRM_EN,
  SALARY_DEFAULT_PDF_PRICE,
  SALARY_DEFAULT_BILL_PRICE_RANGES,
  SALARY_DEFAULT_STAFF_PRICE_RANGES,
  SALARY_BILL_PAYMENT_CODE,
  SALARY_STAFF_PAYMENT_CODE,
  SALARY_FREE_ARREARS_CALCS,
  SALARY_PRINT_REPORT_MAX_DAYS,
  calculateStaffArrears,
  salaryCanSeeDownloads,
  salaryPrintDayQuerySchema,
  salaryPrintReportQuerySchema,
  type SalaryPrintDayDetail,
  type SalaryPrintDayRow,
  type SalaryPrintReport,
  type SalaryUserPrintReport,
  type ConsumeSalaryBillDto,
  type ConsumeSalaryStaffBillDto,
  type RecordArrearsCalcDto,
  type SalaryArrearsCalcInfo,
  type RejectSalaryBillRequestDto,
  type RequestSalaryBillsDto,
  type SalaryAccessStatus,
  type SalaryBillAccessAdminRow,
  type SalaryBillAccessRecord,
  type SalaryBillAccessStats,
  type SalaryBillKind,
  type SalaryBillRequestInfo,
  type SalaryPrintStats,
  type UpdateSalaryAdminNoteDto,
  type RecordSalaryPaymentDto,
  type UpdateSalaryBillingDto,
  type SalaryAccessBilling,
  type SalaryBillUsageRecord,
  type SalaryBulkSizeRecord,
  type SalaryContactsRecord,
  type UpdateSalaryBillAccessDto,
  type UpdateSalaryBulkSizeDto,
  type UpdateSalaryContactsDto,
  type SalaryPayConfirmRecord,
  type SalaryPayPricesRecord,
  type UpdateSalaryPayConfirmDto,
  type UpdateSalaryPayPricesDto,
} from '@ibas/shared-types';
import type { AuthUser } from '../../middleware/auth.js';
import { AppError, badRequest, forbidden, notFound } from '../../shared/errors/AppError.js';
import { logger } from '../../shared/logger.js';
import { formatSmsTaka, PROASSIST_SUPPORT_PHONE, sendSms } from '../../shared/sms.js';
import { User } from '../users/models/User.model.js';
import { SalaryBillAccess, type ISalaryBillAccess, type ISalaryPayment } from './models/SalaryBillAccess.model.js';
import { SalaryBillUsage } from './models/SalaryBillUsage.model.js';
import { SalaryCalcUsage, type ISalaryCalcUsage } from './models/SalaryCalcUsage.model.js';
import { SalarySettings } from './models/SalarySettings.model.js';
import { SalaryStaff } from './models/SalaryStaff.model.js';
import { SalaryStaffOffice } from './models/SalaryStaffOffice.model.js';
import {
  assertSalaryOfficeChosen,
  isPlatformAdmin,
  salaryFreeCalcLimit,
  salaryFreeCalcLimits,
  salaryOfficeContacts,
  salaryOfficeLabels,
} from './salary-office.service.js';
import { claimSalaryFreeTrForm, salaryFreeTrStates, salaryFreeTrUsage } from './salary-free-tr.service.js';
import { PaymentTransaction } from '../payments/models/PaymentTransaction.model.js';

const SETTINGS_KEY = 'global';

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function requestInfo(doc: ISalaryBillAccess | null): SalaryBillRequestInfo {
  return {
    pending: Boolean(doc?.request_pending),
    requested_bulks: doc?.requested_bulks ?? null,
    requested_bills: doc?.requested_bills ?? null,
    note: doc?.request_note ?? '',
    requested_at: doc?.requested_at?.toISOString() ?? null,
  };
}

function remainingOf(doc: ISalaryBillAccess | null): number {
  return doc ? Math.max(0, doc.bill_limit - doc.bills_used) : 0;
}

function calcInfo(doc: Pick<ISalaryCalcUsage, 'free_used' | 'unprinted'> | null, freeLimit: number): SalaryArrearsCalcInfo {
  return {
    free_limit: freeLimit,
    free_used: Math.min(doc?.free_used ?? 0, freeLimit),
    per_bill: SALARY_CALCS_PER_BILL,
    unprinted: doc?.unprinted ?? 0,
  };
}

function calcLimitError(freeLimit: number): AppError {
  return new AppError(
    403,
    SALARY_CALC_LIMIT_CODE,
    freeLimit > 0
      ? `You have used your ${freeLimit} free arrears calculations. Request a bulk from the admin to continue.`
      : 'Your office has no free arrears calculations left. Request a bulk from the admin to calculate.',
  );
}

export async function getSalaryContacts(): Promise<SalaryContactsRecord> {
  const doc = await SalarySettings.findOne({ key: SETTINGS_KEY }).lean();
  return {
    contacts: (doc?.contacts ?? []).map((c) => ({ label: c.label ?? '', number: c.number, whatsapp: Boolean(c.whatsapp) })),
    updated_at: doc?.updated_at?.toISOString() ?? null,
  };
}

export async function updateSalaryContacts(
  dto: UpdateSalaryContactsDto,
  updatedBy: string,
): Promise<SalaryContactsRecord> {
  await SalarySettings.findOneAndUpdate(
    { key: SETTINGS_KEY },
    {
      contacts: dto.contacts,
      updated_by: new mongoose.Types.ObjectId(updatedBy),
      updated_at: new Date(),
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return getSalaryContacts();
}

export async function getSalaryBulkSize(): Promise<SalaryBulkSizeRecord> {
  const doc = await SalarySettings.findOne({ key: SETTINGS_KEY }).select('bulk_size bulk_price pdf_price updated_at').lean();
  return {
    bulk_size: doc?.bulk_size ?? SALARY_DEFAULT_BULK_SIZE,
    bulk_price: doc?.bulk_price ?? 0,
    pdf_price: doc?.pdf_price ?? SALARY_DEFAULT_PDF_PRICE,
    updated_at: doc?.updated_at?.toISOString() ?? null,
  };
}

export async function updateSalaryBulkSize(dto: UpdateSalaryBulkSizeDto, updatedBy: string): Promise<SalaryBulkSizeRecord> {
  const set: Record<string, unknown> = {
    bulk_size: dto.bulk_size,
    updated_by: new mongoose.Types.ObjectId(updatedBy),
    updated_at: new Date(),
  };
  if (dto.bulk_price != null) set.bulk_price = dto.bulk_price;
  if (dto.pdf_price != null) set.pdf_price = dto.pdf_price;
  await SalarySettings.findOneAndUpdate({ key: SETTINGS_KEY }, { $set: set }, { upsert: true, setDefaultsOnInsert: true });
  return getSalaryBulkSize();
}

export async function getSalaryPayPrices(): Promise<SalaryPayPricesRecord> {
  const doc = await SalarySettings.findOne({ key: SETTINGS_KEY })
    .select('pdf_price staff_price_ranges bill_price_ranges updated_at')
    .lean();
  const staffRanges = doc?.staff_price_ranges?.length ? doc.staff_price_ranges : SALARY_DEFAULT_STAFF_PRICE_RANGES;
  const billRanges = doc?.bill_price_ranges?.length ? doc.bill_price_ranges : SALARY_DEFAULT_BILL_PRICE_RANGES;
  return {
    pdf_price: doc?.pdf_price ?? SALARY_DEFAULT_PDF_PRICE,
    staff_price_ranges: staffRanges.map((r) => ({ from: r.from, to: r.to, rate: r.rate })),
    bill_price_ranges: billRanges.map((r) => ({ from: r.from, to: r.to, rate: r.rate })),
    updated_at: doc?.updated_at?.toISOString() ?? null,
  };
}

export async function updateSalaryPayPrices(dto: UpdateSalaryPayPricesDto, updatedBy: string): Promise<SalaryPayPricesRecord> {
  await SalarySettings.findOneAndUpdate(
    { key: SETTINGS_KEY },
    {
      $set: {
        pdf_price: dto.pdf_price,
        staff_price_ranges: [...dto.staff_price_ranges].sort((a, b) => a.from - b.from),
        bill_price_ranges: [...dto.bill_price_ranges].sort((a, b) => a.from - b.from),
        updated_by: new mongoose.Types.ObjectId(updatedBy),
        updated_at: new Date(),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return getSalaryPayPrices();
}

function payConfirmText(raw: string | null | undefined, fallback: string): string {
  const trimmed = (raw ?? '').trim();
  return trimmed || fallback;
}

export async function getSalaryPayConfirm(): Promise<SalaryPayConfirmRecord> {
  const doc = await SalarySettings.findOne({ key: SETTINGS_KEY })
    .select('pay_confirm_enabled pay_confirm_en pay_confirm_bn updated_at')
    .lean();
  return {
    enabled: doc?.pay_confirm_enabled !== false,
    confirm_en: payConfirmText(doc?.pay_confirm_en, SALARY_DEFAULT_PAY_CONFIRM_EN),
    confirm_bn: payConfirmText(doc?.pay_confirm_bn, SALARY_DEFAULT_PAY_CONFIRM_BN),
    updated_at: doc?.updated_at?.toISOString() ?? null,
  };
}

export async function updateSalaryPayConfirm(dto: UpdateSalaryPayConfirmDto, updatedBy: string): Promise<SalaryPayConfirmRecord> {
  const en = dto.confirm_en.trim() || SALARY_DEFAULT_PAY_CONFIRM_EN;
  const bn = dto.confirm_bn.trim() || SALARY_DEFAULT_PAY_CONFIRM_BN;
  await SalarySettings.findOneAndUpdate(
    { key: SETTINGS_KEY },
    {
      $set: {
        pay_confirm_enabled: dto.enabled,
        pay_confirm_en: en,
        pay_confirm_bn: bn,
        updated_by: new mongoose.Types.ObjectId(updatedBy),
        updated_at: new Date(),
      },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return getSalaryPayConfirm();
}

export async function getMyBillAccess(user: AuthUser): Promise<SalaryBillAccessRecord> {
  const [doc, { contacts }, officeContacts, { bulk_size }, payPrices, payConfirm, calcDoc, freeLimit, freeTr] =
    await Promise.all([
      SalaryBillAccess.findOne({ user_id: user.id }),
      getSalaryContacts(),
      salaryOfficeContacts(user.id),
      getSalaryBulkSize(),
      getSalaryPayPrices(),
      getSalaryPayConfirm(),
      SalaryCalcUsage.findOne({ user_id: user.id })
        .select('free_used unprinted staff_slots staff_slots_used bill_slots bill_slots_used')
        .lean(),
      salaryFreeCalcLimit(user.id),
      salaryFreeTrUsage(user.id),
    ]);
  const { pdf_price, staff_price_ranges, bill_price_ranges } = payPrices;
  const byOffice = officeContacts.contacts.length > 0;
  const unlimited = isPlatformAdmin(user);
  const remaining = remainingOf(doc);
  const billSlots = calcDoc?.bill_slots ?? 0;
  const billSlotsUsed = calcDoc?.bill_slots_used ?? 0;
  const billSlotsLeft = Math.max(0, billSlots - billSlotsUsed);
  const calc = calcInfo(calcDoc, freeLimit);
  const status: SalaryAccessStatus = unlimited ? 'approved' : (doc?.status ?? 'none');
  return {
    status,
    unlimited,
    bill_limit: doc?.bill_limit ?? 0,
    bills_used: doc?.bills_used ?? 0,
    remaining,
    can_bill:
      user.status === 'active' && (unlimited || remaining > 0 || billSlotsLeft > 0 || freeTr.state === 'available'),
    free_tr_form: freeTr.state,
    free_tr_left: freeTr.left,
    bulk_size,
    pdf_price,
    bill_slots: billSlots,
    bill_slots_used: billSlotsUsed,
    bill_slots_left: billSlotsLeft,
    bill_price_ranges,
    staff_slots_left: Math.max(0, (calcDoc?.staff_slots ?? 0) - (calcDoc?.staff_slots_used ?? 0)),
    staff_price_ranges,
    pay_confirm: {
      enabled: payConfirm.enabled,
      text_en: payConfirm.confirm_en,
      text_bn: payConfirm.confirm_bn,
    },
    calc,
    can_calculate:
      user.status === 'active' &&
      (unlimited ||
        calc.free_used < calc.free_limit ||
        remaining > 0 ||
        billSlotsLeft > 0 ||
        freeTr.state === 'available'),
    request: requestInfo(doc),
    contacts: byOffice ? officeContacts.contacts : contacts,
    contacts_source: byOffice ? 'office' : 'admin',
    contact_office: byOffice ? officeContacts.office : null,
  };
}

export async function requestBills(user: AuthUser, dto: RequestSalaryBillsDto): Promise<SalaryBillAccessRecord> {
  if (isPlatformAdmin(user)) throw badRequest('Admins can bill without approval.');
  if (user.status !== 'active') throw forbidden('Account is not active');
  await assertSalaryOfficeChosen(user.id);
  const { bulk_size } = await getSalaryBulkSize();
  await SalaryBillAccess.findOneAndUpdate(
    { user_id: user.id },
    {
      $set: {
        status: 'pending',
        request_pending: true,
        requested_bulks: dto.requested_bulks,
        requested_bills: dto.requested_bulks * bulk_size,
        request_note: dto.note,
        requested_at: new Date(),
        updated_at: new Date(),
      },
      $setOnInsert: { user_id: new mongoose.Types.ObjectId(user.id) },
    },
    { upsert: true, setDefaultsOnInsert: true },
  );
  return getMyBillAccess(user);
}

/**
 * Uses one approved bill, or a free single T.R. Form for a T.R. Form download when no
 * approved bill is left; admins are unlimited but still logged.
 */
function usageRestoreFields(dto: ConsumeSalaryBillDto) {
  return {
    ...(dto.stamp_duty != null ? { stamp_duty: dto.stamp_duty } : {}),
    ...(dto.housing_status ? { housing_status: dto.housing_status } : {}),
    ...(dto.hra_area ? { hra_area: dto.hra_area } : {}),
    ...(dto.substantive_grade !== undefined ? { substantive_grade: dto.substantive_grade } : {}),
    ...(dto.joining_date ? { joining_date: dto.joining_date } : {}),
    ...(dto.employee ? { employee: dto.employee } : {}),
    ...(dto.designation ? { designation: dto.designation } : {}),
    ...(dto.office ? { office: dto.office } : {}),
    ...(dto.nid ? { nid: dto.nid } : {}),
    ...(dto.operation_code ? { operation_code: dto.operation_code } : {}),
  };
}

function sameBill(
  saved: { kind: string; grade: number; old_pay: number; months: readonly string[] },
  dto: ConsumeSalaryBillDto,
): boolean {
  return (
    saved.kind === dto.kind &&
    saved.grade === dto.grade &&
    saved.old_pay === dto.old_pay &&
    sameMonths(saved.months, dto.months)
  );
}

export async function consumeBill(user: AuthUser, dto: ConsumeSalaryBillDto): Promise<SalaryBillAccessRecord> {
  if (user.status !== 'active') throw forbidden('Account is not active');
  let paymentError: unknown = null;
  if (dto.payment_tran_id) {
    try {
      return await consumePaidBill(user, dto, dto.payment_tran_id);
    } catch (err) {
      // A leftover or unfinished payment id must not block an approved or prepaid download.
      const stalePayment =
        err instanceof AppError && (err.statusCode === 404 || err.code === 'PAYMENT_REQUIRED');
      if (!stalePayment) throw err;
      paymentError = err;
    }
  }
  const now = new Date();
  let free = false;
  if (!isPlatformAdmin(user)) {
    await assertSalaryOfficeChosen(user.id);
    const isTrForm = dto.kind === 'tr_form_13' || dto.kind === 'tr_form_15';
    // Prepaid pack credits first, then admin-approved quota, then free T.R.
    const paidSlot = await SalaryCalcUsage.findOneAndUpdate(
      {
        user_id: user.id,
        $expr: { $lt: [{ $ifNull: ['$bill_slots_used', 0] }, { $ifNull: ['$bill_slots', 0] }] },
      },
      { $inc: { bill_slots_used: 1 }, $set: { updated_at: now } },
      { new: true },
    );
    const approved = paidSlot
      ? null
      : await SalaryBillAccess.findOneAndUpdate(
          { user_id: user.id, $expr: { $lt: ['$bills_used', '$bill_limit'] } },
          { $inc: { bills_used: 1 }, $set: { last_used_at: now, updated_at: now } },
          { new: true },
        );
    free = !paidSlot && !approved && isTrForm && (await claimSalaryFreeTrForm(user.id));
    if (!paidSlot && !approved && !free) {
      if (paymentError) throw paymentError;
      throw new AppError(
        402,
        SALARY_BILL_PAYMENT_CODE,
        'No bill downloads left. Buy a download pack online, or ask the admin for approval.',
      );
    }
  }
  await SalaryBillUsage.create({
    user_id: new mongoose.Types.ObjectId(user.id),
    kind: dto.kind,
    grade: dto.grade,
    old_pay: dto.old_pay,
    months: dto.months,
    net_total: dto.net_total,
    free,
    source: free ? 'free' : isPlatformAdmin(user) ? 'admin' : 'approved',
    ...usageRestoreFields(dto),
    created_at: now,
  });
  if (!isPlatformAdmin(user)) {
    await SalaryCalcUsage.updateOne({ user_id: user.id, unprinted: { $gt: 0 } }, { $inc: { unprinted: -1 } });
  }
  if (free) {
    const stamp = dto.stamp_duty ?? 10;
    const payable = Math.max(0, dto.net_total - stamp);
    await notifyFreeTrDownload(user.id, dto.old_pay, payable);
  }
  return getMyBillAccess(user);
}

function sameMonths(a: readonly string[], b: readonly string[]): boolean {
  return [...a].sort().join(',') === [...b].sort().join(',');
}

/**
 * A download covered by a validated SSLCommerz payment for this exact bill.
 * Each payment covers one download. A later download needs another payment or an approved bill.
 * The same payment can be posted again only to finish the PDF after that payment was already consumed.
 */
async function consumePaidBill(user: AuthUser, dto: ConsumeSalaryBillDto, tranId: string): Promise<SalaryBillAccessRecord> {
  const tran = await PaymentTransaction.findOne({ tran_id: tranId });
  if (!tran || String(tran.user_id) !== user.id) throw notFound('Payment not found');
  if (tran.service_type !== 'ARREAR_BILL' || tran.status !== 'VALID') {
    throw new AppError(402, 'PAYMENT_REQUIRED', 'This payment is not complete yet.');
  }
  const paid = tran.salary_bill;
  if (!paid || !sameBill(paid, dto)) {
    throw badRequest('This payment was for a different bill. Choose the same grade, basic and months to download it again.');
  }
  const now = new Date();
  const first = await PaymentTransaction.findOneAndUpdate(
    { _id: tran._id, consumed_at: null },
    { $set: { consumed_at: now } },
  );
  if (first) {
    await SalaryBillUsage.create({
      user_id: new mongoose.Types.ObjectId(user.id),
      kind: dto.kind,
      grade: dto.grade,
      old_pay: dto.old_pay,
      months: dto.months,
      net_total: dto.net_total,
      free: false,
      source: 'paid',
      payment_tran_id: tran.tran_id,
      ...usageRestoreFields(dto),
      created_at: now,
    });
    await SalaryCalcUsage.updateOne({ user_id: user.id, unprinted: { $gt: 0 } }, { $inc: { unprinted: -1 } });
  }
  return getMyBillAccess(user);
}

/** Texts the 30 June 2026 basic and the net arrear after stamp duty. A failed SMS does not undo the download. */
async function notifyFreeTrDownload(userId: string, basic: number, netTotal: number): Promise<void> {
  try {
    const owner = await User.findById(userId).select('phone').lean();
    const phone = owner?.phone;
    if (!phone || !/^01[3-9]\d{8}$/.test(phone)) return;
    await sendSms(
      phone,
      `Dear ProAssist User, your arrear bill based on Basic Pay of ${formatSmsTaka(basic)} BDT (as of 30.06.2026) is ${formatSmsTaka(netTotal)} BDT (Verify). Thank you for using ProAssist! Support: ${PROASSIST_SUPPORT_PHONE}.`,
    );
  } catch (err) {
    logger.error({ err: err instanceof Error ? err.message : 'sms failed', userId }, 'Free T.R. Form SMS failed');
  }
}

/**
 * Logs a staff T.R. Form 15 download. Bills are charged when employees are added, so printing is
 * allowed any time.
 */
export async function consumeStaffBill(user: AuthUser, dto: ConsumeSalaryStaffBillDto): Promise<SalaryBillAccessRecord> {
  if (user.status !== 'active') throw forbidden('Account is not active');
  if (!isPlatformAdmin(user)) await assertSalaryOfficeChosen(user.id);
  const officeIds =
    dto.staff_office_ids ??
    (dto.staff_office_id !== undefined ? [dto.staff_office_id] : [null]);
  const unique = [...new Set(officeIds.map((id) => id ?? null))];
  for (const id of unique) {
    if (id) {
      const exists = await SalaryStaffOffice.exists({ _id: id, user_id: user.id });
      if (!exists) throw badRequest('Choose offices from your staff bill list.');
    }
  }
  const officeFilter = unique.map((id) => (id ? new mongoose.Types.ObjectId(id) : null));
  const staff = await SalaryStaff.find({
    user_id: user.id,
    trashed_at: null,
    staff_office_id: { $in: officeFilter },
  })
    .sort({ created_at: 1, _id: 1 })
    .lean();
  if (staff.length === 0) throw badRequest('Add at least one employee first.');
  const results = staff.map((s) => {
    try {
      return calculateStaffArrears(
        s,
        dto.months,
        dto.bill_from && dto.bill_to ? { from: dto.bill_from, to: dto.bill_to } : null,
      );
    } catch (err) {
      throw badRequest(`${s.name}: ${err instanceof Error ? err.message : 'Invalid details'}`);
    }
  });

  const now = new Date();
  await SalaryBillUsage.insertMany(
    staff.map((s, i) => ({
      user_id: new mongoose.Types.ObjectId(user.id),
      kind: 'staff_tr_form_15',
      grade: s.grade,
      old_pay: s.old_pay,
      months: results[i]!.rows.map((r) => r.month),
      net_total: results[i]!.total_net_arrear,
      created_at: now,
    })),
  );
  await SalaryBillAccess.updateOne(
    { user_id: user.id },
    { $set: { last_used_at: now, updated_at: now } },
  );
  return getMyBillAccess(user);
}

function staffPaymentRequired(): AppError {
  return new AppError(
    402,
    SALARY_STAFF_PAYMENT_CODE,
    'No employee places left on your staff arrear bill. Buy employee places to add more.',
  );
}

/**
 * Uses one paid staff place, else one prepaid bill credit, else one approved bill, else a free
 * calculation when adding a staff employee. Print permission already covers those bill credits,
 * so the user is sent to pay only when none of them are left.
 */
export async function claimBillForStaffAdd(user: AuthUser): Promise<void> {
  if (isPlatformAdmin(user)) return;
  await assertSalaryOfficeChosen(user.id);
  const now = new Date();
  const paidSlot = await SalaryCalcUsage.findOneAndUpdate(
    { user_id: user.id, $expr: { $lt: [{ $ifNull: ['$staff_slots_used', 0] }, { $ifNull: ['$staff_slots', 0] }] } },
    { $inc: { staff_slots_used: 1 }, $set: { updated_at: now } },
    { new: true },
  );
  if (paidSlot) return;
  const paidBill = await SalaryCalcUsage.findOneAndUpdate(
    { user_id: user.id, $expr: { $lt: [{ $ifNull: ['$bill_slots_used', 0] }, { $ifNull: ['$bill_slots', 0] }] } },
    { $inc: { bill_slots_used: 1 }, $set: { updated_at: now } },
    { new: true },
  );
  if (paidBill) return;
  const access = await SalaryBillAccess.findOne({ user_id: user.id });
  if (!access || access.bill_limit <= 0) {
    try {
      await recordStaffCalc(user);
    } catch (err) {
      if (err instanceof AppError && err.code === SALARY_CALC_LIMIT_CODE) throw staffPaymentRequired();
      throw err;
    }
    return;
  }
  const updated = await SalaryBillAccess.findOneAndUpdate(
    { user_id: user.id, $expr: { $lt: ['$bills_used', '$bill_limit'] } },
    { $inc: { bills_used: 1 }, $set: { updated_at: now } },
    { new: true },
  );
  if (!updated) throw staffPaymentRequired();
}

/** Credits staff bill employee places bought through SSLCommerz. */
export async function creditStaffSlots(userId: string, employees: number): Promise<void> {
  await SalaryCalcUsage.updateOne(
    { user_id: userId },
    {
      $inc: { staff_slots: employees },
      $set: { updated_at: new Date() },
      $setOnInsert: { user_id: new mongoose.Types.ObjectId(userId) },
    },
    { upsert: true },
  );
}

/** Credits general arrear / T.R. Form download slots bought through SSLCommerz. */
export async function creditBillSlots(userId: string, bills: number): Promise<void> {
  await SalaryCalcUsage.updateOne(
    { user_id: userId },
    {
      $inc: { bill_slots: bills },
      $set: { updated_at: new Date() },
      $setOnInsert: { user_id: new mongoose.Types.ObjectId(userId) },
    },
    { upsert: true },
  );
}

/**
 * Counts one "Calculate arrears bill". The first free calculations cost nothing; after that a bill
 * must be available, and every block of not-downloaded calculations uses one bill.
 */
export async function recordArrearsCalc(user: AuthUser, dto: RecordArrearsCalcDto): Promise<SalaryBillAccessRecord> {
  if (user.status !== 'active') throw forbidden('Account is not active');
  if (isPlatformAdmin(user)) return getMyBillAccess(user);
  await assertSalaryOfficeChosen(user.id);

  const userId = new mongoose.Types.ObjectId(user.id);
  const now = new Date();
  const freeLimit = await salaryFreeCalcLimit(user.id);
  await SalaryCalcUsage.updateOne({ user_id: userId }, { $setOnInsert: { user_id: userId } }, { upsert: true });

  const free = await SalaryCalcUsage.findOneAndUpdate(
    { user_id: userId, free_used: { $lt: freeLimit } },
    { $inc: { free_used: 1, total: 1 }, $set: { updated_at: now } },
    { new: true },
  );
  if (free) return getMyBillAccess(user);

  const access = await SalaryBillAccess.findOne({ user_id: userId });
  const calcUsage = await SalaryCalcUsage.findOne({ user_id: userId }).select('bill_slots bill_slots_used').lean();
  const billSlotsLeft = Math.max(0, (calcUsage?.bill_slots ?? 0) - (calcUsage?.bill_slots_used ?? 0));
  const hasBills = remainingOf(access) > 0 || billSlotsLeft > 0;
  if (!hasBills && (await salaryFreeTrUsage(user.id)).state !== 'available') throw calcLimitError(freeLimit);

  await SalaryCalcUsage.updateOne({ user_id: userId }, { $inc: { unprinted: 1, total: 1 }, $set: { updated_at: now } });
  const claimed = await SalaryCalcUsage.findOneAndUpdate(
    { user_id: userId, unprinted: { $gte: SALARY_CALCS_PER_BILL } },
    { $inc: { unprinted: -SALARY_CALCS_PER_BILL } },
    { new: true },
  );
  if (claimed) {
    let charged: unknown =
      billSlotsLeft > 0
        ? await SalaryCalcUsage.findOneAndUpdate(
            {
              user_id: userId,
              $expr: { $lt: [{ $ifNull: ['$bill_slots_used', 0] }, { $ifNull: ['$bill_slots', 0] }] },
            },
            { $inc: { bill_slots_used: 1 }, $set: { updated_at: now } },
            { new: true },
          )
        : null;
    if (!charged && remainingOf(access) > 0) {
      charged = await SalaryBillAccess.findOneAndUpdate(
        { user_id: userId, $expr: { $lt: ['$bills_used', '$bill_limit'] } },
        { $inc: { bills_used: 1 }, $set: { last_used_at: now, updated_at: now } },
        { new: true },
      );
    }
    if (!charged) charged = await claimSalaryFreeTrForm(user.id);
    if (!charged) {
      await SalaryCalcUsage.updateOne({ user_id: userId }, { $inc: { unprinted: SALARY_CALCS_PER_BILL - 1, total: -1 } });
      throw calcLimitError(freeLimit);
    }
    if (!hasBills) return getMyBillAccess(user);
    await SalaryBillUsage.create({
      user_id: userId,
      kind: 'arrears_calc',
      grade: dto.grade,
      old_pay: dto.old_pay,
      months: dto.months,
      net_total: dto.net_total,
      created_at: now,
    });
  }
  return getMyBillAccess(user);
}

/**
 * Adding a staff bill employee, or changing their pay details, counts as one arrears calculation:
 * a free one first, otherwise the user needs an approved bill left.
 */
export async function recordStaffCalc(user: AuthUser): Promise<void> {
  if (user.status !== 'active') throw forbidden('Account is not active');
  if (isPlatformAdmin(user)) return;
  await assertSalaryOfficeChosen(user.id);

  const userId = new mongoose.Types.ObjectId(user.id);
  const now = new Date();
  const freeLimit = await salaryFreeCalcLimit(user.id);
  await SalaryCalcUsage.updateOne({ user_id: userId }, { $setOnInsert: { user_id: userId } }, { upsert: true });
  const free = await SalaryCalcUsage.findOneAndUpdate(
    { user_id: userId, free_used: { $lt: freeLimit } },
    { $inc: { free_used: 1, total: 1 }, $set: { updated_at: now } },
  );
  if (free) return;
  if (remainingOf(await SalaryBillAccess.findOne({ user_id: userId })) <= 0) throw calcLimitError(freeLimit);
  await SalaryCalcUsage.updateOne({ user_id: userId }, { $inc: { total: 1 }, $set: { updated_at: now } });
}

function billingOf(doc: ISalaryBillAccess, bulkPrice: number): SalaryAccessBilling {
  const charged = Math.max(0, doc.charged_total ?? 0);
  const payments = [...(doc.payments ?? [])]
    .map((p) => ({
      id: String(p._id),
      amount: p.amount,
      received_at: p.received_at,
      note: p.note ?? '',
    }))
    .sort((a, b) => b.received_at.localeCompare(a.received_at) || b.id.localeCompare(a.id));
  const received = payments.reduce((sum, p) => sum + p.amount, 0);
  const bulks = doc.request_pending ? (doc.requested_bulks ?? 0) : 0;
  const suggested = doc.request_pending && bulkPrice > 0 && bulks > 0 ? bulks * bulkPrice : null;
  return {
    charged_total: charged,
    received_total: received,
    due: Math.max(0, charged - received),
    suggested_charge: suggested,
    payments,
  };
}

async function toAdminRows(docs: ISalaryBillAccess[]): Promise<SalaryBillAccessAdminRow[]> {
  const userIds = docs.map((d) => String(d.user_id));
  const [users, offices, calcs, freeLimits, freeTr, { bulk_price }] = await Promise.all([
    User.find({ _id: { $in: userIds } }).select('full_name_en email phone'),
    salaryOfficeLabels(userIds),
    SalaryCalcUsage.find({ user_id: { $in: userIds } }).select('user_id free_used unprinted').lean(),
    salaryFreeCalcLimits(userIds),
    salaryFreeTrStates(userIds),
    getSalaryBulkSize(),
  ]);
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const calcById = new Map(calcs.map((c) => [String(c.user_id), c]));
  return docs.map((doc) => {
    const u = byId.get(String(doc.user_id));
    return {
      user: {
        id: String(doc.user_id),
        full_name_en: u?.full_name_en ?? '(deleted user)',
        email: u?.email ?? '',
        phone: u?.phone ?? '',
      },
      office_label: offices.get(String(doc.user_id)) ?? '',
      status: doc.status,
      bill_limit: doc.bill_limit,
      bills_used: doc.bills_used,
      remaining: remainingOf(doc),
      calc: calcInfo(calcById.get(String(doc.user_id)) ?? null, freeLimits.get(String(doc.user_id)) ?? SALARY_FREE_ARREARS_CALCS),
      free_tr_form: freeTr.get(String(doc.user_id)) ?? 'none',
      request: requestInfo(doc),
      admin_note: doc.admin_note ?? '',
      billing: billingOf(doc, bulk_price),
      approved_at: doc.approved_at?.toISOString() ?? null,
      last_used_at: doc.last_used_at?.toISOString() ?? null,
      updated_at: doc.updated_at.toISOString(),
    };
  });
}

export async function listBillAccess(filters: {
  status?: string;
  q?: string;
  skip: number;
  limit: number;
}): Promise<{ items: SalaryBillAccessAdminRow[]; total: number }> {
  const query: Record<string, unknown> = {};
  if (filters.status === 'active') query.$or = [{ request_pending: true }, { status: 'approved' }];
  else if (filters.status === 'pending') query.request_pending = true;
  else if (filters.status === 'approved' || filters.status === 'rejected') query.status = filters.status;

  const q = filters.q?.trim();
  if (q) {
    const pattern = { $regex: escapeRegex(q), $options: 'i' };
    const matches = await User.find({
      $or: [{ full_name_en: pattern }, { full_name_bn: pattern }, { email: pattern }, { phone: pattern }],
    })
      .select('_id')
      .limit(500);
    query.user_id = { $in: matches.map((u) => u._id) };
  }

  const [docs, total] = await Promise.all([
    SalaryBillAccess.find(query)
      .sort({ request_pending: -1, requested_at: -1, updated_at: -1 })
      .skip(filters.skip)
      .limit(filters.limit),
    SalaryBillAccess.countDocuments(query),
  ]);
  return { items: await toAdminRows(docs), total };
}

export async function updateBillAccess(
  userId: string,
  dto: UpdateSalaryBillAccessDto,
  adminId: string,
): Promise<SalaryBillAccessAdminRow> {
  if (!mongoose.isValidObjectId(userId)) throw notFound('User not found');
  const user = await User.findById(userId).select('_id');
  if (!user) throw notFound('User not found');

  const now = new Date();
  const userObjectId = new mongoose.Types.ObjectId(userId);
  let doc = await SalaryBillAccess.findOne({ user_id: userObjectId });
  if (!doc) {
    doc = new SalaryBillAccess({
      user_id: userObjectId,
      bills_used: 0,
      charged_total: 0,
      payments: [],
    });
  }
  doc.bill_limit = dto.bill_limit;
  doc.status = dto.bill_limit > 0 ? 'approved' : 'rejected';
  doc.request_pending = false;
  doc.approved_by = new mongoose.Types.ObjectId(adminId);
  doc.approved_at = now;
  doc.updated_at = now;
  // More approval only raises the allowance. Bills already used stay as they are.
  if (dto.admin_note != null) doc.admin_note = dto.admin_note;
  if (dto.charge_amount != null && dto.charge_amount > 0) {
    doc.charged_total = Math.max(0, doc.charged_total ?? 0) + dto.charge_amount;
  }
  await doc.save();
  const [row] = await toAdminRows([doc]);
  return row!;
}

function dhakaTodayKey(): string {
  return new Date(Date.now() + 6 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/** Adds a received payment for a user (admin-only money ledger). */
export async function recordSalaryPayment(
  userId: string,
  dto: RecordSalaryPaymentDto,
): Promise<SalaryBillAccessAdminRow> {
  if (!mongoose.isValidObjectId(userId)) throw notFound('User not found');
  const receivedAt = dto.received_at ?? dhakaTodayKey();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(receivedAt)) throw badRequest('Use a YYYY-MM-DD date');
  const doc = await SalaryBillAccess.findOneAndUpdate(
    { user_id: userId },
    {
      $push: { payments: { amount: dto.amount, received_at: receivedAt, note: dto.note } },
      $set: { updated_at: new Date() },
    },
    { new: true },
  );
  if (!doc) throw notFound('No bill access record for this user. Approve bills first.');
  const [row] = await toAdminRows([doc]);
  return row!;
}

/** Sets the charged total and, when received changes, the received total. Bill allowance is left as it is. */
export async function updateSalaryBilling(userId: string, dto: UpdateSalaryBillingDto): Promise<SalaryBillAccessAdminRow> {
  if (!mongoose.isValidObjectId(userId)) throw notFound('User not found');
  const doc = await SalaryBillAccess.findOne({ user_id: userId });
  if (!doc) throw notFound('No bill access record for this user. Approve bills first.');

  if (dto.charged_total != null) doc.charged_total = dto.charged_total;
  if (dto.received_total != null) {
    const current = (doc.payments ?? []).reduce((sum, payment) => sum + payment.amount, 0);
    const next = dto.received_total;
    if (next !== current) {
      if (next > current) {
        doc.payments.push({
          amount: next - current,
          received_at: dhakaTodayKey(),
          note: 'Added',
        } as ISalaryPayment);
      } else if (next === 0) {
        doc.payments = [];
      } else {
        doc.payments = [
          {
            amount: next,
            received_at: dhakaTodayKey(),
            note: 'Updated received total',
          } as ISalaryPayment,
        ];
      }
    }
  }
  doc.updated_at = new Date();
  await doc.save();
  const [row] = await toAdminRows([doc]);
  return row!;
}

export async function rejectBillRequest(
  userId: string,
  dto: RejectSalaryBillRequestDto,
  adminId: string,
): Promise<SalaryBillAccessAdminRow> {
  if (!mongoose.isValidObjectId(userId)) throw notFound('Request not found');
  const doc = await SalaryBillAccess.findOne({ user_id: userId });
  if (!doc || !doc.request_pending) throw notFound('No pending request for this user');
  doc.request_pending = false;
  doc.status = remainingOf(doc) > 0 ? 'approved' : 'rejected';
  if (dto.admin_note !== undefined) doc.admin_note = dto.admin_note;
  doc.approved_by = new mongoose.Types.ObjectId(adminId);
  doc.updated_at = new Date();
  await doc.save();
  const [row] = await toAdminRows([doc]);
  return row!;
}

export async function updateBillAccessNote(userId: string, dto: UpdateSalaryAdminNoteDto): Promise<SalaryBillAccessAdminRow> {
  if (!mongoose.isValidObjectId(userId)) throw notFound('User not found');
  const doc = await SalaryBillAccess.findOneAndUpdate(
    { user_id: userId },
    { $set: { admin_note: dto.admin_note } },
    { new: true },
  );
  if (!doc) throw notFound('No bill access record for this user');
  const [row] = await toAdminRows([doc]);
  return row!;
}

const PRINT_KINDS: SalaryBillKind[] = ['tr_form_13', 'tr_form_15', 'arrears_pdf', 'staff_tr_form_15'];
const DHAKA_OFFSET_MS = 6 * 60 * 60 * 1000;
const DAY_MS = 24 * 60 * 60 * 1000;

function dhakaDayStart(now: Date): Date {
  return new Date(Math.floor((now.getTime() + DHAKA_OFFSET_MS) / DAY_MS) * DAY_MS - DHAKA_OFFSET_MS);
}

function printStats(total: number, free: number): SalaryPrintStats {
  return { total, free, approved: Math.max(0, total - free) };
}

/**
 * Print counts split into free and approved. Records made before `free` was stored are matched to
 * each user's free downloads used: the earliest T.R. Form downloads of that user count as free.
 */
export async function getBillAccessStats(): Promise<SalaryBillAccessStats> {
  const today = dhakaDayStart(new Date());
  const [counts, flaggedFree, freeUsers, pending, approvedUsers] = await Promise.all([
    SalaryBillUsage.aggregate<{ total: number; today: number }>([
      { $match: { kind: { $in: PRINT_KINDS } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          today: { $sum: { $cond: [{ $gte: ['$created_at', today] }, 1, 0] } },
        },
      },
    ]),
    SalaryBillUsage.find({ free: true }).select('user_id created_at').lean(),
    SalaryCalcUsage.find({ $or: [{ free_tr_used: true }, { free_tr_count: { $gt: 0 } }] })
      .select('user_id free_tr_used free_tr_count')
      .lean(),
    SalaryBillAccess.countDocuments({ request_pending: true }),
    SalaryBillAccess.countDocuments({ status: 'approved' }),
  ]);

  let freeTotal = flaggedFree.length;
  let freeToday = flaggedFree.filter((d) => d.created_at >= today).length;
  const flaggedBy = new Map<string, number>();
  for (const d of flaggedFree) flaggedBy.set(String(d.user_id), (flaggedBy.get(String(d.user_id)) ?? 0) + 1);
  const legacyLeft = new Map<string, number>();
  for (const u of freeUsers) {
    const used = Math.max(u.free_tr_count ?? 0, u.free_tr_used ? 1 : 0) - (flaggedBy.get(String(u.user_id)) ?? 0);
    if (used > 0) legacyLeft.set(String(u.user_id), used);
  }
  if (legacyLeft.size > 0) {
    const legacy = await SalaryBillUsage.find({
      user_id: { $in: [...legacyLeft.keys()].map((id) => new mongoose.Types.ObjectId(id)) },
      kind: { $in: ['tr_form_13', 'tr_form_15'] },
      free: { $exists: false },
    })
      .sort({ created_at: 1 })
      .select('user_id created_at')
      .lean();
    for (const d of legacy) {
      const id = String(d.user_id);
      const left = legacyLeft.get(id) ?? 0;
      if (left <= 0) continue;
      legacyLeft.set(id, left - 1);
      freeTotal += 1;
      if (d.created_at >= today) freeToday += 1;
    }
  }

  const c = counts[0] ?? { total: 0, today: 0 };
  return {
    all_time: printStats(c.total, freeTotal),
    today: printStats(c.today, freeToday),
    pending_requests: pending,
    approved_users: approvedUsers,
  };
}

function dhakaDateKey(at: Date): string {
  return new Date(at.getTime() + DHAKA_OFFSET_MS).toISOString().slice(0, 10);
}

function dhakaDateStart(key: string): Date {
  return new Date(Date.parse(`${key}T00:00:00Z`) - DHAKA_OFFSET_MS);
}

/** Downloads per Bangladesh date in the range, for one user or (without `userId`) everyone. */
export async function salaryPrintReport(query: unknown, userId?: string): Promise<SalaryPrintReport> {
  const parsed = salaryPrintReportQuerySchema.safeParse(query);
  if (!parsed.success) throw badRequest(parsed.error.issues.map((i) => i.message).join('; '));
  const to = parsed.data.to ?? dhakaDateKey(new Date());
  const from = parsed.data.from ?? dhakaDateKey(new Date(dhakaDateStart(to).getTime() - 29 * DAY_MS));
  const start = dhakaDateStart(from);
  const end = new Date(dhakaDateStart(to).getTime() + DAY_MS);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) throw badRequest('Invalid date');
  if (start >= end) throw badRequest('The start date must not be after the end date');
  if ((end.getTime() - start.getTime()) / DAY_MS > SALARY_PRINT_REPORT_MAX_DAYS) {
    throw badRequest(`Choose at most ${SALARY_PRINT_REPORT_MAX_DAYS} days`);
  }

  const base: Record<string, unknown> = { kind: { $in: PRINT_KINDS } };
  if (userId) base.user_id = new mongoose.Types.ObjectId(userId);
  const span = end.getTime() - start.getTime();
  const [groups, allTime, previousRows] = await Promise.all([
    SalaryBillUsage.aggregate<{
      _id: { day: string; kind: SalaryBillKind };
      n: number;
      free: number;
      users: mongoose.Types.ObjectId[];
    }>([
      { $match: { ...base, created_at: { $gte: start, $lt: end } } },
      {
        $group: {
          _id: { day: { $dateToString: { format: '%Y-%m-%d', date: '$created_at', timezone: '+06:00' } }, kind: '$kind' },
          n: { $sum: 1 },
          free: { $sum: { $cond: [{ $eq: ['$free', true] }, 1, 0] } },
          users: { $addToSet: '$user_id' },
        },
      },
    ]),
    SalaryBillUsage.countDocuments(base),
    SalaryBillUsage.aggregate<{ total: number; free: number }>([
      { $match: { ...base, created_at: { $gte: new Date(start.getTime() - span), $lt: start } } },
      {
        $group: {
          _id: null,
          total: { $sum: 1 },
          free: { $sum: { $cond: [{ $eq: ['$free', true] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const byDay = new Map<string, { row: SalaryPrintDayRow; users: Set<string> }>();
  const rangeUsers = new Set<string>();
  for (const g of groups) {
    let day = byDay.get(g._id.day);
    if (!day) {
      day = {
        row: {
          date: g._id.day,
          total: 0,
          free: 0,
          approved: 0,
          tr_form_13: 0,
          tr_form_15: 0,
          staff_tr_form_15: 0,
          arrears_pdf: 0,
          users: 0,
        },
        users: new Set(),
      };
      byDay.set(g._id.day, day);
    }
    day.row.total += g.n;
    day.row.free += g.free;
    day.row.approved += g.n - g.free;
    if (g._id.kind === 'tr_form_13' || g._id.kind === 'tr_form_15' || g._id.kind === 'staff_tr_form_15' || g._id.kind === 'arrears_pdf') {
      day.row[g._id.kind] += g.n;
    }
    for (const u of g.users) {
      const id = String(u);
      day.users.add(id);
      rangeUsers.add(id);
    }
  }
  const days = [...byDay.values()]
    .map(({ row, users }) => ({ ...row, users: users.size }))
    .sort((a, b) => b.date.localeCompare(a.date));
  const previous = previousRows[0] ?? { total: 0, free: 0 };
  const total = days.reduce((sum, d) => sum + d.total, 0);
  const free = days.reduce((sum, d) => sum + d.free, 0);
  return {
    from,
    to,
    total,
    free,
    approved: total - free,
    users: rangeUsers.size,
    previous_total: previous.total,
    previous_free: previous.free,
    previous_approved: previous.total - previous.free,
    all_time: allTime,
    days,
  };
}

/** Users who downloaded on one Bangladesh date, with free and other counts. */
export async function salaryPrintDayDetail(query: unknown): Promise<SalaryPrintDayDetail> {
  const parsed = salaryPrintDayQuerySchema.safeParse(query);
  if (!parsed.success) throw badRequest(parsed.error.issues.map((i) => i.message).join('; '));
  const date = parsed.data.date;
  const start = dhakaDateStart(date);
  const end = new Date(start.getTime() + DAY_MS);
  const groups = await SalaryBillUsage.aggregate<{ _id: mongoose.Types.ObjectId; total: number; free: number }>([
    { $match: { kind: { $in: PRINT_KINDS }, created_at: { $gte: start, $lt: end } } },
    {
      $group: {
        _id: '$user_id',
        total: { $sum: 1 },
        free: { $sum: { $cond: [{ $eq: ['$free', true] }, 1, 0] } },
      },
    },
    { $sort: { total: -1 } },
  ]);
  const ids = groups.map((g) => String(g._id));
  const [users, offices] = await Promise.all([
    User.find({ _id: { $in: ids } }).select('full_name_en phone'),
    salaryOfficeLabels(ids),
  ]);
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const rows = groups.map((g) => {
    const id = String(g._id);
    const user = byId.get(id);
    return {
      user_id: id,
      name: user?.full_name_en ?? '(deleted user)',
      phone: user?.phone ?? '',
      office: offices.get(id) ?? '',
      total: g.total,
      free: g.free,
      approved: g.total - g.free,
    };
  });
  const total = rows.reduce((sum, row) => sum + row.total, 0);
  const free = rows.reduce((sum, row) => sum + row.free, 0);
  return { date, total, free, approved: total - free, users: rows };
}

/** Every user who has printed, with today, yesterday, and all-time counts (Bangladesh dates). */
export async function salaryUserPrintReport(): Promise<SalaryUserPrintReport> {
  const today = dhakaDateKey(new Date());
  const yesterday = dhakaDateKey(new Date(Date.now() - DAY_MS));
  const todayStart = dhakaDateStart(today);
  const tomorrowStart = new Date(todayStart.getTime() + DAY_MS);
  const yesterdayStart = dhakaDateStart(yesterday);
  const groups = await SalaryBillUsage.aggregate<{
    _id: mongoose.Types.ObjectId;
    total: number;
    today: number;
    yesterday: number;
    free: number;
    approved: number;
  }>([
    { $match: { kind: { $in: PRINT_KINDS } } },
    {
      $group: {
        _id: '$user_id',
        total: { $sum: 1 },
        today: {
          $sum: {
            $cond: [{ $and: [{ $gte: ['$created_at', todayStart] }, { $lt: ['$created_at', tomorrowStart] }] }, 1, 0],
          },
        },
        yesterday: {
          $sum: {
            $cond: [{ $and: [{ $gte: ['$created_at', yesterdayStart] }, { $lt: ['$created_at', todayStart] }] }, 1, 0],
          },
        },
        free: { $sum: { $cond: [{ $eq: ['$free', true] }, 1, 0] } },
        approved: { $sum: { $cond: [{ $eq: ['$free', true] }, 0, 1] } },
      },
    },
    { $sort: { today: -1, yesterday: -1, total: -1 } },
  ]);
  const ids = groups.map((g) => String(g._id));
  const [users, offices] = await Promise.all([
    User.find({ _id: { $in: ids } }).select('full_name_en phone'),
    salaryOfficeLabels(ids),
  ]);
  const byId = new Map(users.map((u) => [String(u._id), u]));
  const rows = groups.map((g) => {
    const id = String(g._id);
    const user = byId.get(id);
    return {
      user_id: id,
      name: user?.full_name_en ?? '(deleted user)',
      phone: user?.phone ?? '',
      office: offices.get(id) ?? '',
      today: g.today,
      yesterday: g.yesterday,
      total: g.total,
      free: g.free,
      approved: g.approved,
    };
  });
  return {
    today,
    yesterday,
    rows,
    today_total: rows.reduce((sum, row) => sum + row.today, 0),
    yesterday_total: rows.reduce((sum, row) => sum + row.yesterday, 0),
    all_time: rows.reduce((sum, row) => sum + row.total, 0),
    free_total: rows.reduce((sum, row) => sum + row.free, 0),
    approved_total: rows.reduce((sum, row) => sum + row.approved, 0),
  };
}

export async function myPrintReport(user: AuthUser, query: unknown): Promise<SalaryPrintReport> {
  if (!isPlatformAdmin(user)) {
    const doc = await SalaryBillAccess.findOne({ user_id: user.id }).select('bill_limit').lean();
    if (!salaryCanSeeDownloads({ unlimited: false, bill_limit: doc?.bill_limit ?? 0 })) {
      throw forbidden('The download report is available after the admin approves your bills.');
    }
  }
  return salaryPrintReport(query, user.id);
}

export async function listBillUsage(userId: string, limit = 30): Promise<SalaryBillUsageRecord[]> {
  if (!mongoose.isValidObjectId(userId)) return [];
  const docs = await SalaryBillUsage.find({ user_id: userId }).sort({ created_at: -1 }).limit(limit);
  return docs.map(toUsageRecord);
}

function toUsageRecord(d: {
  _id: unknown;
  kind: SalaryBillUsageRecord['kind'];
  grade: number;
  old_pay: number;
  months: string[];
  net_total: number;
  created_at: Date;
  free?: boolean;
  source?: SalaryBillUsageRecord['source'];
  payment_tran_id?: string | null;
  stamp_duty?: number;
  housing_status?: SalaryBillUsageRecord['housing_status'];
  hra_area?: SalaryBillUsageRecord['hra_area'];
  substantive_grade?: number | null;
  joining_date?: string;
  employee?: string;
  designation?: string;
  office?: string;
  nid?: string;
  operation_code?: string;
}): SalaryBillUsageRecord {
  const source = d.source ?? (d.payment_tran_id ? 'paid' : d.free ? 'free' : 'approved');
  return {
    id: String(d._id),
    kind: d.kind,
    grade: d.grade,
    old_pay: d.old_pay,
    months: d.months,
    net_total: d.net_total,
    created_at: d.created_at.toISOString(),
    source,
    payment_tran_id: d.payment_tran_id ?? null,
    ...(d.stamp_duty != null ? { stamp_duty: d.stamp_duty } : {}),
    ...(d.housing_status ? { housing_status: d.housing_status } : {}),
    ...(d.hra_area ? { hra_area: d.hra_area } : {}),
    ...(d.substantive_grade !== undefined ? { substantive_grade: d.substantive_grade } : {}),
    ...(d.joining_date ? { joining_date: d.joining_date } : {}),
    ...(d.employee ? { employee: d.employee } : {}),
    ...(d.designation ? { designation: d.designation } : {}),
    ...(d.office ? { office: d.office } : {}),
    ...(d.nid ? { nid: d.nid } : {}),
    ...(d.operation_code ? { operation_code: d.operation_code } : {}),
  };
}

/** The signed-in user's own arrear-bill downloads, paid or approved. */
export async function listMyBillDownloads(userId: string, limit = 50): Promise<SalaryBillUsageRecord[]> {
  const docs = await SalaryBillUsage.find({
    user_id: userId,
    kind: { $in: ['tr_form_13', 'tr_form_15', 'arrears_pdf'] },
  })
    .sort({ created_at: -1 })
    .limit(limit);
  const rows = docs.map(toUsageRecord);
  const usedTranIds = new Set(rows.map((row) => row.payment_tran_id).filter((id): id is string => Boolean(id)));
  const unpaid = await PaymentTransaction.find({
    user_id: userId,
    service_type: 'ARREAR_BILL',
    status: 'VALID',
    consumed_at: null,
    tran_id: { $nin: [...usedTranIds] },
  })
    .sort({ validated_at: -1, created_at: -1 })
    .limit(limit);
  const pending: SalaryBillUsageRecord[] = [];
  for (const tran of unpaid) {
    const bill = tran.salary_bill;
    if (!bill) continue;
    pending.push({
      id: `pay-${tran.tran_id}`,
      kind: bill.kind,
      grade: bill.grade,
      old_pay: bill.old_pay,
      months: bill.months,
      net_total: bill.net_total,
      created_at: (tran.validated_at ?? tran.created_at).toISOString(),
      source: 'paid',
      payment_tran_id: tran.tran_id,
      ...(bill.stamp_duty != null ? { stamp_duty: bill.stamp_duty } : {}),
      ...(bill.housing_status ? { housing_status: bill.housing_status } : {}),
      ...(bill.hra_area ? { hra_area: bill.hra_area } : {}),
      ...(bill.substantive_grade !== undefined ? { substantive_grade: bill.substantive_grade } : {}),
      ...(bill.joining_date ? { joining_date: bill.joining_date } : {}),
      ...(bill.employee ? { employee: bill.employee } : {}),
      ...(bill.designation ? { designation: bill.designation } : {}),
      ...(bill.office ? { office: bill.office } : {}),
      ...(bill.nid ? { nid: bill.nid } : {}),
      ...(bill.operation_code ? { operation_code: bill.operation_code } : {}),
    });
  }
  return [...pending, ...rows].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
}
