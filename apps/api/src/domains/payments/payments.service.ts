import crypto from 'node:crypto';
import mongoose from 'mongoose';
import {
  PAYMENT_CHANNEL_LABELS,
  PAYMENT_RETURN_PARAMS,
  paymentChannelOf,
  salaryBillPackPrice,
  salaryStaffRangePack,
  sslcommerzInitSchema,
  type PaymentReturnStatus,
  type PaymentServiceType,
  type PaymentTransactionDetail,
  type PaymentTransactionRecord,
  type PaymentTransactionUser,
  type SslcommerzInitResult,
} from '@ibas/shared-types';
import type { AccessPackageKind } from '@ibas/shared-constants';
import { env } from '../../config/env.js';
import type { AuthUser } from '../../middleware/auth.js';
import { AppError, badRequest, forbidden, notFound } from '../../shared/errors/AppError.js';
import { logger } from '../../shared/logger.js';
import { gatewayCheckoutFor, isAdminUser, payOrdersByGateway } from '../billing/billing.service.js';
import { creditBillSlots, creditStaffSlots, getSalaryPayPrices } from '../salary/salary-access.service.js';
import { assertSalaryOfficeChosen, isPlatformAdmin } from '../salary/salary-office.service.js';
import { User } from '../users/models/User.model.js';
import { PaymentTransaction, type IPaymentTransaction } from './models/PaymentTransaction.model.js';
import {
  createSession,
  queryByTranId,
  sslcommerzIsLive,
  validatePayment,
  type GatewayPayload,
} from './sslcommerz.client.js';

const SERVICE_BY_KIND: Record<AccessPackageKind, PaymentServiceType> = {
  exam_prep: 'EXAM_PREP',
  basic: 'COURSE',
  live: 'LIVE_CLASS',
};

const SALARY_KIND_LABEL: Record<string, string> = {
  arrears_pdf: 'Arrear Bill PDF',
  tr_form_13: 'Arrear Bill T.R. Form 13',
  tr_form_15: 'Arrear Bill T.R. Form 15',
};

/** A pending transaction is re-checked with SSLCommerz at most this often. */
const RECHECK_MS = 2_500;

function dhakaStamp(now = new Date()): string {
  return new Date(now.getTime() + 6 * 3600_000).toISOString().slice(2, 10).replace(/-/g, '');
}

function newTranId(): string {
  // SSLCommerz accepts at most 30 characters. 8 random bytes keep consecutive attempts unique.
  return `PA${dhakaStamp()}${crypto.randomBytes(8).toString('hex').toUpperCase()}`;
}

function newInvoiceNo(): string {
  return `INV${dhakaStamp()}-${crypto.randomBytes(4).toString('hex').toUpperCase()}`;
}

function isDuplicateKey(err: unknown): boolean {
  return Boolean(err && typeof err === 'object' && 'code' in err && (err as { code?: number }).code === 11000);
}

function str(v: unknown): string | null {
  if (v == null) return null;
  const s = String(v).trim();
  return s ? s : null;
}

function num(v: unknown): number | null {
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
}

/** Gateway lists (payment options, logos) are noise in an audit log. */
function slimInitResponse(raw: GatewayPayload): GatewayPayload {
  const { desc: _desc, gw: _gw, ...rest } = raw;
  return rest;
}

function cleanPayload(raw: unknown): GatewayPayload {
  if (!raw || typeof raw !== 'object') return {};
  const out: GatewayPayload = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (/passw/i.test(k)) continue;
    out[k] = typeof v === 'string' ? v.slice(0, 2000) : v;
  }
  return out;
}

/** "2026-12-02 17:10:05" is Bangladesh time. */
function gatewayDate(v: unknown): Date | null {
  const s = str(v);
  if (!s) return null;
  const d = new Date(`${s.replace(' ', 'T')}+06:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

function webOrigin(): string {
  return (env.WEB_PUBLIC_URL ?? env.CORS_ORIGIN.split(',')[0]!.trim()).replace(/\/+$/, '');
}

function defaultReturnPath(tran: Pick<IPaymentTransaction, 'service_type' | 'reference_id' | 'order_ids'>): string {
  if (tran.service_type === 'ARREAR_BILL' || tran.service_type === 'STAFF_ARREAR_BILL') return '/salary';
  if (/^[a-f\d-]{36}$/i.test(tran.reference_id)) return `/checkout/cart/${tran.reference_id}`;
  return `/checkout/${tran.reference_id}`;
}

/** Where the payer's browser goes after the gateway: the web page (or the mobile deep link) with the result. */
export function returnUrlFor(tran: IPaymentTransaction | null, status: PaymentReturnStatus): string {
  const params = new URLSearchParams({ [PAYMENT_RETURN_PARAMS.status]: status });
  if (tran) params.set(PAYMENT_RETURN_PARAMS.tranId, tran.tran_id);
  if (tran?.client === 'mobile') {
    const sep = env.MOBILE_PAYMENT_RETURN_URL.includes('?') ? '&' : '?';
    return `${env.MOBILE_PAYMENT_RETURN_URL}${sep}${params}`;
  }
  const url = new URL(tran ? tran.return_path || defaultReturnPath(tran) : '/settings/payments', `${webOrigin()}/`);
  for (const [k, v] of params) url.searchParams.set(k, v);
  return url.toString();
}

export function toTransactionRecord(
  t: IPaymentTransaction,
  user?: { _id: unknown; full_name_en?: string; full_name_bn?: string; phone?: string; email?: string } | null,
): PaymentTransactionRecord {
  const owner: PaymentTransactionUser | undefined = user
    ? {
        id: String(user._id),
        full_name_en: user.full_name_en ?? '',
        ...(user.full_name_bn ? { full_name_bn: user.full_name_bn } : {}),
        phone: user.phone ?? '',
        email: user.email ?? '',
      }
    : undefined;
  return {
    id: String(t._id),
    tran_id: t.tran_id,
    invoice_no: t.invoice_no,
    service_type: t.service_type,
    reference_id: t.reference_id,
    description: t.description,
    amount: t.amount,
    store_amount: t.store_amount,
    gateway_fee: t.store_amount != null ? Math.round((t.amount - t.store_amount) * 100) / 100 : null,
    currency: 'BDT',
    status: t.status,
    channel: t.channel,
    card_type: t.card_type,
    card_issuer: t.card_issuer,
    card_brand: t.card_brand,
    bank_tran_id: t.bank_tran_id,
    val_id: t.val_id,
    tran_date: t.tran_date?.toISOString() ?? null,
    failure_reason: t.failure_reason,
    sandbox: t.sandbox,
    created_at: t.created_at.toISOString(),
    validated_at: t.validated_at?.toISOString() ?? null,
    salary_bill: t.salary_bill ?? null,
    consumed_at: t.consumed_at?.toISOString() ?? null,
    staff_employees: t.staff_employees ?? null,
    bill_credits: t.bill_credits ?? null,
    order_ids: t.order_ids.map(String),
    ...(owner ? { user: owner } : {}),
  };
}

export function toTransactionDetail(
  t: IPaymentTransaction,
  user?: Parameters<typeof toTransactionRecord>[1],
): PaymentTransactionDetail {
  return {
    ...toTransactionRecord(t, user),
    gateway_init_response: t.gateway_init_response,
    gateway_callback: t.gateway_callback,
    gateway_validation: t.gateway_validation,
    ipn_payload: t.ipn_payload,
  };
}

/* --------------------------------- initiate --------------------------------- */

interface PreparedPayment {
  service_type: PaymentServiceType;
  reference_id: string;
  description: string;
  category: string;
  amount: number;
  order_ids: mongoose.Types.ObjectId[];
  salary_bill: IPaymentTransaction['salary_bill'];
  staff_employees: number | null;
  bill_credits: number | null;
}

async function preparePayment(user: AuthUser, dto: ReturnType<typeof sslcommerzInitSchema.parse>): Promise<PreparedPayment> {
  if (dto.purpose === 'salary_bill') {
    if (user.status !== 'active') throw forbidden('Account is not active');
    if (!isPlatformAdmin(user)) await assertSalaryOfficeChosen(user.id);
    const { pdf_price } = await getSalaryPayPrices();
    return {
      service_type: 'ARREAR_BILL',
      reference_id: dto.bill.kind,
      description: `${SALARY_KIND_LABEL[dto.bill.kind] ?? 'Arrear Bill'} · Grade ${dto.bill.grade} · ${dto.bill.months.length} month(s)`,
      category: 'Arrear Bill',
      amount: pdf_price,
      order_ids: [],
      salary_bill: dto.bill,
      staff_employees: null,
      bill_credits: null,
    };
  }
  if (dto.purpose === 'salary_staff') {
    if (user.status !== 'active') throw forbidden('Account is not active');
    if (isPlatformAdmin(user)) throw badRequest('Admins can add staff employees without paying.');
    await assertSalaryOfficeChosen(user.id);
    const { staff_price_ranges } = await getSalaryPayPrices();
    const quote = salaryStaffRangePack(staff_price_ranges, dto.range_from, dto.range_to, dto.packs);
    if (!quote) {
      throw badRequest('Select a staff range the admin has set. Ask the admin to set range & value pricing.');
    }
    return {
      service_type: 'STAFF_ARREAR_BILL',
      reference_id: 'staff',
      description: `Staff Arrear Bill · ${quote.from}–${quote.to} · ${quote.packs}× · up to ${quote.employees} staff`,
      category: 'Arrear Bill',
      amount: quote.price,
      order_ids: [],
      salary_bill: null,
      staff_employees: quote.employees,
      bill_credits: null,
    };
  }
  if (dto.purpose === 'salary_bill_pack') {
    if (user.status !== 'active') throw forbidden('Account is not active');
    if (isPlatformAdmin(user)) throw badRequest('Admins can download bills without paying.');
    await assertSalaryOfficeChosen(user.id);
    const { bill_price_ranges } = await getSalaryPayPrices();
    const amount = salaryBillPackPrice(bill_price_ranges, dto.bills);
    if (amount == null) {
      throw badRequest('Bill price ranges are not configured. Ask the admin to set range & value pricing.');
    }
    return {
      service_type: 'ARREAR_BILL_PACK',
      reference_id: 'bill_pack',
      description: `Arrear Bill downloads · ${dto.bills} bill(s)`,
      category: 'Arrear Bill',
      amount,
      order_ids: [],
      salary_bill: null,
      staff_employees: null,
      bill_credits: dto.bills,
    };
  }
  const checkout = await gatewayCheckoutFor(
    dto.purpose === 'package_cart' ? { cartId: dto.cart_id } : { orderId: dto.order_id },
    user,
  );
  const service = checkout.kinds.length === 1 ? SERVICE_BY_KIND[checkout.kinds[0]!] : 'COURSE';
  return {
    service_type: service,
    reference_id: dto.purpose === 'package_cart' ? dto.cart_id : dto.order_id,
    description: checkout.description,
    category: service === 'LIVE_CLASS' ? 'Live Class' : service === 'EXAM_PREP' ? 'Exam Prep' : 'Course',
    amount: checkout.amount,
    order_ids: checkout.orders.map((o) => o._id as mongoose.Types.ObjectId),
    salary_bill: null,
    staff_employees: null,
    bill_credits: null,
  };
}

export async function initiateSslcommerz(user: AuthUser, body: unknown): Promise<SslcommerzInitResult> {
  const parsed = sslcommerzInitSchema.safeParse(body);
  if (!parsed.success) throw badRequest(parsed.error.issues.map((i) => i.message).join('; '));
  const dto = parsed.data;
  const prepared = await preparePayment(user, dto);
  const amount = Math.round(prepared.amount * 100) / 100;
  if (amount < 10) throw badRequest('Online payments must be at least ৳10.');
  const owner = await User.findById(user.id).select('full_name_en phone email').lean();
  if (!owner) throw notFound('User not found');

  let tran: IPaymentTransaction | null = null;
  for (let attempt = 0; attempt < 4; attempt++) {
    try {
      tran = await PaymentTransaction.create({
        tran_id: newTranId(),
        invoice_no: newInvoiceNo(),
        user_id: new mongoose.Types.ObjectId(user.id),
        service_type: prepared.service_type,
        reference_id: prepared.reference_id,
        description: prepared.description,
        amount,
        currency: 'BDT',
        status: 'PENDING',
        sandbox: !sslcommerzIsLive(),
        client: dto.client,
        return_path: dto.return_path ?? null,
        order_ids: prepared.order_ids,
        salary_bill: prepared.salary_bill,
        staff_employees: prepared.staff_employees,
        bill_credits: prepared.bill_credits,
      });
      break;
    } catch (err) {
      if (!isDuplicateKey(err) || attempt === 3) throw err;
    }
  }
  if (!tran) throw badRequest('Could not start a unique payment. Try again.');

  let session: GatewayPayload;
  try {
    session = await createSession({
      total_amount: amount,
      tran_id: tran.tran_id,
      product_name: prepared.description,
      product_category: prepared.category,
      cus_name: owner.full_name_en,
      cus_email: owner.email,
      cus_phone: owner.phone,
      value_a: String(tran._id),
      value_b: prepared.service_type,
    });
  } catch (err) {
    tran.status = 'FAILED';
    tran.failure_reason = err instanceof Error ? err.message : 'Gateway error';
    await tran.save();
    throw err;
  }
  tran.gateway_init_response = slimInitResponse(session);
  const gatewayUrl = str(session.GatewayPageURL);
  if (str(session.status) !== 'SUCCESS' || !gatewayUrl) {
    tran.status = 'FAILED';
    tran.failure_reason = str(session.failedreason) ?? 'Could not start the payment session';
    await tran.save();
    throw new AppError(502, 'GATEWAY_ERROR', `SSLCommerz: ${tran.failure_reason}`);
  }
  tran.sessionkey = str(session.sessionkey);
  await tran.save();
  return { tran_id: tran.tran_id, gateway_url: gatewayUrl, amount: tran.amount, sandbox: tran.sandbox };
}

/* ------------------------------ settle / fulfil ------------------------------ */

async function fulfil(tran: IPaymentTransaction): Promise<void> {
  const claimed = await PaymentTransaction.findOneAndUpdate(
    { _id: tran._id, status: 'VALID', fulfilled_at: null },
    { $set: { fulfilled_at: new Date() } },
    { new: true },
  );
  if (!claimed) return;
  try {
    if (claimed.order_ids.length > 0) {
      await payOrdersByGateway(claimed.order_ids.map(String), {
        tranId: claimed.tran_id,
        bankTranId: claimed.bank_tran_id,
        channelLabel: claimed.channel ? PAYMENT_CHANNEL_LABELS[claimed.channel] : claimed.card_type,
      });
    }
    if (claimed.service_type === 'STAFF_ARREAR_BILL' && claimed.staff_employees) {
      await creditStaffSlots(String(claimed.user_id), claimed.staff_employees);
    }
    if (claimed.service_type === 'ARREAR_BILL_PACK' && claimed.bill_credits) {
      await creditBillSlots(String(claimed.user_id), claimed.bill_credits);
    }
    // ARREAR_BILL is consumed when the PDF is downloaded (POST /salary/bills with payment_tran_id).
  } catch (err) {
    await PaymentTransaction.updateOne({ _id: claimed._id }, { $set: { fulfilled_at: null } });
    logger.error({ err, tran_id: claimed.tran_id }, 'Payment fulfilment failed');
    throw err;
  }
}

/** Validates `val_id` server-to-server and marks the transaction VALID (idempotent), then fulfils it. */
async function validateAndSettle(tran: IPaymentTransaction, valId: string): Promise<IPaymentTransaction> {
  if (tran.status === 'VALID') {
    await fulfil(tran);
    return tran;
  }
  const v = await validatePayment(valId);
  const status = str(v.status);
  const amount = num(v.amount) ?? num(v.currency_amount);
  const problems: string[] = [];
  if (status !== 'VALID' && status !== 'VALIDATED') problems.push(`gateway status ${status ?? 'unknown'}`);
  if (str(v.tran_id) !== tran.tran_id) problems.push('transaction id mismatch');
  if (amount == null || Math.abs(amount - tran.amount) > 0.5) problems.push('amount mismatch');
  if ((str(v.currency_type) ?? str(v.currency) ?? 'BDT') !== 'BDT') problems.push('currency mismatch');

  if (problems.length > 0) {
    const failed = await PaymentTransaction.findOneAndUpdate(
      { _id: tran._id, status: { $ne: 'VALID' } },
      { $set: { status: 'FAILED', failure_reason: `Validation failed: ${problems.join(', ')}`, gateway_validation: cleanPayload(v) } },
      { new: true },
    );
    logger.warn({ tran_id: tran.tran_id, problems }, 'SSLCommerz validation rejected');
    return failed ?? tran;
  }

  const cardType = str(v.card_type);
  const cardIssuer = str(v.card_issuer);
  const settled = await PaymentTransaction.findOneAndUpdate(
    { _id: tran._id, status: { $ne: 'VALID' } },
    {
      $set: {
        status: 'VALID',
        val_id: valId,
        store_amount: num(v.store_amount),
        card_type: cardType,
        card_issuer: cardIssuer,
        card_brand: str(v.card_brand),
        card_no: str(v.card_no),
        bank_tran_id: str(v.bank_tran_id),
        tran_date: gatewayDate(v.tran_date),
        risk_level: num(v.risk_level),
        risk_title: str(v.risk_title),
        channel: paymentChannelOf(cardType, cardIssuer),
        failure_reason: null,
        validated_at: new Date(),
        gateway_validation: cleanPayload(v),
      },
    },
    { new: true },
  );
  const current = settled ?? (await PaymentTransaction.findById(tran._id))!;
  await fulfil(current);
  return current;
}

async function markClosed(tran: IPaymentTransaction, status: 'FAILED' | 'CANCELLED', reason: string): Promise<IPaymentTransaction> {
  const updated = await PaymentTransaction.findOneAndUpdate(
    { _id: tran._id, status: 'PENDING' },
    { $set: { status, failure_reason: reason } },
    { new: true },
  );
  return updated ?? tran;
}

/** Browser return from SSLCommerz (success / fail / cancel). Returns the redirect target. */
export async function handleGatewayReturn(kind: 'success' | 'fail' | 'cancel', body: unknown): Promise<string> {
  const payload = cleanPayload(body);
  const tranId = str(payload.tran_id);
  const tran = tranId ? await PaymentTransaction.findOne({ tran_id: tranId }) : null;
  if (!tran) return returnUrlFor(null, kind === 'success' ? 'failed' : kind === 'cancel' ? 'cancelled' : 'failed');
  await PaymentTransaction.updateOne({ _id: tran._id }, { $set: { gateway_callback: payload } });

  if (kind === 'success') {
    const valId = str(payload.val_id);
    if (!valId) {
      const t = await markClosed(tran, 'FAILED', 'Gateway returned no validation id');
      return returnUrlFor(t, t.status === 'VALID' ? 'success' : 'failed');
    }
    try {
      const t = await validateAndSettle(tran, valId);
      return returnUrlFor(t, t.status === 'VALID' ? 'success' : 'failed');
    } catch (err) {
      logger.error({ err, tran_id: tran.tran_id }, 'SSLCommerz success handling failed');
      // Payment may still be good; the result page re-checks with the gateway.
      return returnUrlFor(tran, 'success');
    }
  }
  if (kind === 'cancel') {
    const t = await markClosed(tran, 'CANCELLED', 'Cancelled by the payer');
    return returnUrlFor(t, t.status === 'VALID' ? 'success' : 'cancelled');
  }
  const t = await markClosed(tran, 'FAILED', str(payload.error) ?? str(payload.failedreason) ?? 'Payment failed');
  return returnUrlFor(t, t.status === 'VALID' ? 'success' : 'failed');
}

/** Server-to-server Instant Payment Notification. */
export async function handleIpn(body: unknown): Promise<void> {
  const payload = cleanPayload(body);
  const tranId = str(payload.tran_id);
  if (!tranId) return;
  const tran = await PaymentTransaction.findOne({ tran_id: tranId });
  if (!tran) {
    logger.warn({ tran_id: tranId }, 'IPN for an unknown transaction');
    return;
  }
  await PaymentTransaction.updateOne({ _id: tran._id }, { $set: { ipn_payload: payload } });
  const status = str(payload.status);
  const valId = str(payload.val_id);
  if ((status === 'VALID' || status === 'VALIDATED') && valId) {
    await validateAndSettle(tran, valId);
  } else if (status === 'FAILED') {
    await markClosed(tran, 'FAILED', str(payload.error) ?? 'Payment failed (IPN)');
  } else if (status === 'CANCELLED') {
    await markClosed(tran, 'CANCELLED', 'Cancelled (IPN)');
  }
}

/** Asks SSLCommerz about a pending payment (the browser may never have returned and IPN may not reach us). */
async function reconcile(tran: IPaymentTransaction): Promise<IPaymentTransaction> {
  if (tran.status !== 'PENDING') {
    if (tran.status === 'VALID' && !tran.fulfilled_at) await fulfil(tran).catch(() => undefined);
    return tran;
  }
  if (tran.last_checked_at && Date.now() - tran.last_checked_at.getTime() < RECHECK_MS) return tran;
  await PaymentTransaction.updateOne({ _id: tran._id }, { $set: { last_checked_at: new Date() } });
  try {
    const res = await queryByTranId(tran.tran_id);
    const elements = Array.isArray(res.element) ? (res.element as GatewayPayload[]) : [];
    const paid = elements.find((e) => ['VALID', 'VALIDATED'].includes(String(e.status)) && str(e.val_id));
    if (paid) return validateAndSettle(tran, str(paid.val_id)!);
    const last = elements[0];
    const status = last ? str(last.status) : null;
    if (status === 'FAILED') return markClosed(tran, 'FAILED', str(last?.error) ?? 'Payment failed');
    if (status === 'CANCELLED') return markClosed(tran, 'CANCELLED', 'Cancelled by the payer');
  } catch (err) {
    logger.warn({ err: err instanceof Error ? err.message : err, tran_id: tran.tran_id }, 'SSLCommerz reconcile failed');
  }
  return (await PaymentTransaction.findById(tran._id)) ?? tran;
}

/* ---------------------------------- queries ---------------------------------- */

export async function getTransactionForUser(user: AuthUser, tranId: string): Promise<PaymentTransactionRecord> {
  const tran = await PaymentTransaction.findOne({ tran_id: tranId });
  if (!tran) throw notFound('Payment not found');
  if (String(tran.user_id) !== user.id && !isAdminUser(user)) throw forbidden('This payment belongs to another user');
  return toTransactionRecord(await reconcile(tran));
}

export async function listMyTransactions(user: AuthUser): Promise<PaymentTransactionRecord[]> {
  const rows = await PaymentTransaction.find({ user_id: user.id }).sort({ created_at: -1 }).limit(200);
  return rows.map((t) => toTransactionRecord(t));
}
