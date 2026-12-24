import { z } from 'zod';
import { SALARY_PRINT_KINDS } from './salary-access.js';

/** What a gateway payment was for. Packages map by kind: exam_prep → EXAM_PREP, basic → COURSE, live → LIVE_CLASS. */
export const PAYMENT_SERVICE_TYPES = [
  'ARREAR_BILL',
  'ARREAR_BILL_PACK',
  'STAFF_ARREAR_BILL',
  'COURSE',
  'EXAM_PREP',
  'LIVE_CLASS',
] as const;
export type PaymentServiceType = (typeof PAYMENT_SERVICE_TYPES)[number];
export const PAYMENT_SERVICE_LABELS: Record<PaymentServiceType, string> = {
  ARREAR_BILL: 'Arrear Bill PDF',
  ARREAR_BILL_PACK: 'Arrear Bill download pack',
  STAFF_ARREAR_BILL: 'Staff Arrear Bill employees',
  COURSE: 'Course (Basic module)',
  EXAM_PREP: 'Exam Prep',
  LIVE_CLASS: 'Live Class',
};

export const PAYMENT_TRANSACTION_STATUSES = ['PENDING', 'VALID', 'FAILED', 'CANCELLED'] as const;
export type PaymentTransactionStatus = (typeof PAYMENT_TRANSACTION_STATUSES)[number];

/** Normalised from SSLCommerz `card_type` / `card_issuer` for reporting. */
export const PAYMENT_CHANNELS = ['bkash', 'nagad', 'rocket', 'upay', 'card', 'internet_banking', 'other'] as const;
export type PaymentChannel = (typeof PAYMENT_CHANNELS)[number];
export const PAYMENT_CHANNEL_LABELS: Record<PaymentChannel, string> = {
  bkash: 'bKash',
  nagad: 'Nagad',
  rocket: 'Rocket',
  upay: 'Upay',
  card: 'Card',
  internet_banking: 'Internet banking',
  other: 'Other',
};

/** Maps SSLCommerz `card_type` (e.g. "BKASH-BKash", "VISA-Dutch Bangla") and `card_issuer` to a channel. */
export function paymentChannelOf(cardType?: string | null, cardIssuer?: string | null): PaymentChannel | null {
  const text = `${cardType ?? ''} ${cardIssuer ?? ''}`.toUpperCase();
  if (!text.trim()) return null;
  if (text.includes('BKASH')) return 'bkash';
  if (text.includes('NAGAD')) return 'nagad';
  if (text.includes('ROCKET') || text.includes('DBBLMOBILEB')) return 'rocket';
  if (text.includes('UPAY')) return 'upay';
  if (/VISA|MASTER|AMEX|UNIONPAY|CARD|DINERS|DISCOVER|JCB|NEXUS/.test(text)) return 'card';
  if (/IB|INTERNET|BANK/.test(text)) return 'internet_banking';
  return 'other';
}

const returnPathSchema = z
  .string()
  .trim()
  .max(300)
  .regex(/^\/(?!\/)[\w\-./?=&%]*$/, 'Return path must be a path on this site')
  .optional();

const clientSchema = z.enum(['web', 'mobile']).default('web');

/** One arrear bill PDF / T.R. Form download, priced by the admin's salary settings. */
export const salaryBillPaymentSchema = z.object({
  kind: z.enum(SALARY_PRINT_KINDS),
  grade: z.number().int().min(1).max(20),
  old_pay: z.number().int().min(1),
  months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).min(1).max(60),
  net_total: z.number().finite(),
  stamp_duty: z.number().min(0).max(100).optional(),
  /** Calculator and print fields kept so this payment can rebuild its own PDF later. */
  housing_status: z.enum(['hra_eligible', 'govt_accommodation']).optional(),
  hra_area: z.enum(['dhaka', 'major_city', 'other']).optional(),
  substantive_grade: z.number().int().min(1).max(20).nullable().optional(),
  joining_date: z.string().trim().max(10).optional(),
  employee: z.string().trim().max(120).optional(),
  designation: z.string().trim().max(120).optional(),
  office: z.string().trim().max(200).optional(),
  nid: z.string().trim().max(20).optional(),
  operation_code: z.string().trim().max(7).optional(),
});
export type SalaryBillPaymentDto = z.infer<typeof salaryBillPaymentSchema>;

export const sslcommerzInitSchema = z.discriminatedUnion('purpose', [
  z.object({
    purpose: z.literal('salary_bill'),
    bill: salaryBillPaymentSchema,
    return_path: returnPathSchema,
    client: clientSchema,
  }),
  z.object({
    purpose: z.literal('salary_staff'),
    /** Selected staff range. One purchase bills up to `range_to` staff. */
    range_from: z.number().int().min(1).max(1000),
    range_to: z.number().int().min(1).max(1000),
    /** Repeat the same range purchase. 2 packs of a range ending at 100 credits 200 staff. */
    packs: z.number().int().min(1, 'Buy the range at least once').max(20).default(1),
    return_path: returnPathSchema,
    client: clientSchema,
  }),
  z.object({
    purpose: z.literal('salary_bill_pack'),
    /** General arrear / T.R. Form download credits; priced by bill_price_ranges. */
    bills: z.number().int().min(1, 'Buy at least 1 bill').max(1000),
    return_path: returnPathSchema,
    client: clientSchema,
  }),
  z.object({
    purpose: z.literal('package_order'),
    order_id: z.string().regex(/^[a-f\d]{24}$/i, 'Invalid order'),
    return_path: returnPathSchema,
    client: clientSchema,
  }),
  z.object({
    purpose: z.literal('package_cart'),
    cart_id: z.string().uuid('Invalid checkout'),
    return_path: returnPathSchema,
    client: clientSchema,
  }),
]);
export type SslcommerzInitDto = z.infer<typeof sslcommerzInitSchema>;

export interface SslcommerzInitResult {
  tran_id: string;
  /** Hosted SSLCommerz checkout; send the browser here. */
  gateway_url: string;
  amount: number;
  sandbox: boolean;
}

/** Query keys the gateway return redirect adds to `return_path`. */
export const PAYMENT_RETURN_PARAMS = { tranId: 'tran_id', status: 'payment' } as const;
export type PaymentReturnStatus = 'success' | 'failed' | 'cancelled';

export interface PaymentsConfig {
  enabled: boolean;
  sandbox: boolean;
}

export interface PaymentTransactionUser {
  id: string;
  full_name_en: string;
  full_name_bn?: string;
  phone: string;
  email: string;
}

export interface PaymentTransactionRecord {
  id: string;
  tran_id: string;
  invoice_no: string;
  service_type: PaymentServiceType;
  reference_id: string;
  description: string;
  amount: number;
  /** Net settlement after the gateway fee; null until SSLCommerz validates the payment. */
  store_amount: number | null;
  /** amount − store_amount. */
  gateway_fee: number | null;
  currency: 'BDT';
  status: PaymentTransactionStatus;
  channel: PaymentChannel | null;
  card_type: string | null;
  card_issuer: string | null;
  card_brand: string | null;
  bank_tran_id: string | null;
  val_id: string | null;
  tran_date: string | null;
  failure_reason: string | null;
  sandbox: boolean;
  created_at: string;
  validated_at: string | null;
  /** Salary bill inputs for ARREAR_BILL payments. */
  salary_bill: SalaryBillPaymentDto | null;
  /** First time this paid bill was downloaded. Later downloads of the same payment stay allowed. */
  consumed_at: string | null;
  /** Staff bill employee places bought by a STAFF_ARREAR_BILL payment. */
  staff_employees: number | null;
  /** General arrear download credits bought by an ARREAR_BILL_PACK payment. */
  bill_credits: number | null;
  /** Package order ids paid by this transaction. */
  order_ids: string[];
  user?: PaymentTransactionUser;
}

/** Admin-only: the raw gateway payloads kept for audit. */
export interface PaymentTransactionDetail extends PaymentTransactionRecord {
  gateway_init_response: Record<string, unknown> | null;
  gateway_callback: Record<string, unknown> | null;
  gateway_validation: Record<string, unknown> | null;
  ipn_payload: Record<string, unknown> | null;
}

/* ------------------------------ admin accounts ------------------------------ */

const isoDay = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD');

export const accountsQuerySchema = z.object({
  from: isoDay.optional(),
  to: isoDay.optional(),
  service_type: z.enum(PAYMENT_SERVICE_TYPES).optional(),
  channel: z.enum(PAYMENT_CHANNELS).optional(),
  status: z.enum(PAYMENT_TRANSACTION_STATUSES).optional(),
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).default(1),
  limit: z.coerce.number().int().min(1).max(5000).default(25),
});
export type AccountsQuery = z.infer<typeof accountsQuerySchema>;

export interface AccountsBreakdownRow<K extends string> {
  key: K;
  count: number;
  gross: number;
  fees: number;
  net: number;
}

export interface AccountsSummary {
  /** Valid collections since midnight, Bangladesh time (ignores the date filter). */
  today_collection: number;
  today_count: number;
  /** Valid collections this calendar month, Bangladesh time (ignores the date filter). */
  month_revenue: number;
  month_count: number;
  /** The rest follow the filters. */
  gross_revenue: number;
  gateway_charges: number;
  net_settlement: number;
  successful: number;
  failed: number;
  cancelled: number;
  pending: number;
  paid_downloads: number;
  by_service: AccountsBreakdownRow<PaymentServiceType>[];
  by_channel: AccountsBreakdownRow<PaymentChannel>[];
  sandbox: boolean;
}

export interface AccountsLedger {
  rows: PaymentTransactionRecord[];
  total: number;
  page: number;
  limit: number;
}
