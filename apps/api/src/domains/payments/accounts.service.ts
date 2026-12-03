import mongoose, { type FilterQuery } from 'mongoose';
import {
  PAYMENT_CHANNELS,
  PAYMENT_SERVICE_TYPES,
  accountsQuerySchema,
  type AccountsBreakdownRow,
  type AccountsLedger,
  type AccountsQuery,
  type AccountsSummary,
  type PaymentChannel,
  type PaymentServiceType,
  type PaymentTransactionDetail,
} from '@ibas/shared-types';
import { badRequest, notFound } from '../../shared/errors/AppError.js';
import { User } from '../users/models/User.model.js';
import { PaymentTransaction, type IPaymentTransaction } from './models/PaymentTransaction.model.js';
import { toTransactionDetail, toTransactionRecord } from './payments.service.js';
import { sslcommerzIsLive } from './sslcommerz.client.js';

const DHAKA_OFFSET_MS = 6 * 3600_000;
const USER_FIELDS = 'full_name_en full_name_bn phone email';

export function parseAccountsQuery(raw: unknown): AccountsQuery {
  const parsed = accountsQuerySchema.safeParse(raw);
  if (!parsed.success) throw badRequest(parsed.error.issues.map((i) => i.message).join('; '));
  if (parsed.data.from && parsed.data.to && parsed.data.from > parsed.data.to) {
    throw badRequest('The start date must be on or before the end date.');
  }
  return parsed.data;
}

function escapeRegex(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

function dhakaDayStart(now = new Date()): Date {
  const local = new Date(now.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), local.getUTCDate()) - DHAKA_OFFSET_MS);
}

function dhakaMonthStart(now = new Date()): Date {
  const local = new Date(now.getTime() + DHAKA_OFFSET_MS);
  return new Date(Date.UTC(local.getUTCFullYear(), local.getUTCMonth(), 1) - DHAKA_OFFSET_MS);
}

/** Date range, service, channel and free-text filters; `status` is applied by callers that need it. */
async function baseMatch(q: AccountsQuery): Promise<FilterQuery<IPaymentTransaction>> {
  const match: FilterQuery<IPaymentTransaction> = {};
  if (q.from || q.to) {
    match.created_at = {
      ...(q.from ? { $gte: new Date(`${q.from}T00:00:00.000+06:00`) } : {}),
      ...(q.to ? { $lte: new Date(`${q.to}T23:59:59.999+06:00`) } : {}),
    };
  }
  if (q.service_type) match.service_type = q.service_type;
  if (q.channel) match.channel = q.channel;
  if (q.q) {
    const rx = new RegExp(escapeRegex(q.q), 'i');
    const users = await User.find({ $or: [{ full_name_en: rx }, { full_name_bn: rx }, { phone: rx }, { email: rx }] })
      .select('_id')
      .limit(500)
      .lean();
    match.$or = [
      { tran_id: rx },
      { invoice_no: rx },
      { bank_tran_id: rx },
      { val_id: rx },
      { description: rx },
      ...(users.length ? [{ user_id: { $in: users.map((u) => u._id) } }] : []),
    ];
  }
  return match;
}

const round2 = (n: number) => Math.round(n * 100) / 100;

interface GroupRow {
  _id: string | null;
  count: number;
  gross: number;
  net: number;
}

function breakdown<K extends string>(keys: readonly K[], rows: GroupRow[]): AccountsBreakdownRow<K>[] {
  const by = new Map(rows.map((r) => [r._id ?? 'other', r]));
  return keys
    .map((key) => {
      const r = by.get(key);
      const gross = round2(r?.gross ?? 0);
      const net = round2(r?.net ?? 0);
      return { key, count: r?.count ?? 0, gross, fees: round2(gross - net), net };
    })
    .filter((r) => r.count > 0);
}

/** For VALID rows a missing store_amount (never validated) counts as the full amount. */
const NET_EXPR = { $ifNull: ['$store_amount', '$amount'] };

export async function getAccountsSummary(raw: unknown): Promise<AccountsSummary> {
  const q = parseAccountsQuery(raw);
  const match = await baseMatch(q);
  const statusMatch = q.status ? { ...match, status: q.status } : match;
  const validMatch = { ...match, status: 'VALID' as const };
  const includeValid = !q.status || q.status === 'VALID';

  const [statusRows, serviceRows, channelRows, periodRows] = await Promise.all([
    PaymentTransaction.aggregate<GroupRow>([
      { $match: statusMatch },
      { $group: { _id: '$status', count: { $sum: 1 }, gross: { $sum: '$amount' }, net: { $sum: NET_EXPR } } },
    ]),
    includeValid
      ? PaymentTransaction.aggregate<GroupRow>([
          { $match: validMatch },
          { $group: { _id: '$service_type', count: { $sum: 1 }, gross: { $sum: '$amount' }, net: { $sum: NET_EXPR } } },
        ])
      : Promise.resolve([]),
    includeValid
      ? PaymentTransaction.aggregate<GroupRow>([
          { $match: validMatch },
          { $group: { _id: '$channel', count: { $sum: 1 }, gross: { $sum: '$amount' }, net: { $sum: NET_EXPR } } },
        ])
      : Promise.resolve([]),
    PaymentTransaction.aggregate<{ _id: null; today: number; today_count: number; month: number; month_count: number }>([
      { $match: { status: 'VALID', created_at: { $gte: dhakaMonthStart() } } },
      {
        $group: {
          _id: null,
          month: { $sum: '$amount' },
          month_count: { $sum: 1 },
          today: { $sum: { $cond: [{ $gte: ['$created_at', dhakaDayStart()] }, '$amount', 0] } },
          today_count: { $sum: { $cond: [{ $gte: ['$created_at', dhakaDayStart()] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const byStatus = new Map(statusRows.map((r) => [r._id, r]));
  const valid = byStatus.get('VALID');
  const gross = round2(valid?.gross ?? 0);
  const net = round2(valid?.net ?? 0);
  const period = periodRows[0];
  const byService = breakdown<PaymentServiceType>(PAYMENT_SERVICE_TYPES, serviceRows);
  return {
    today_collection: round2(period?.today ?? 0),
    today_count: period?.today_count ?? 0,
    month_revenue: round2(period?.month ?? 0),
    month_count: period?.month_count ?? 0,
    gross_revenue: gross,
    gateway_charges: round2(gross - net),
    net_settlement: net,
    successful: valid?.count ?? 0,
    failed: byStatus.get('FAILED')?.count ?? 0,
    cancelled: byStatus.get('CANCELLED')?.count ?? 0,
    pending: byStatus.get('PENDING')?.count ?? 0,
    paid_downloads: byService.find((r) => r.key === 'ARREAR_BILL')?.count ?? 0,
    by_service: byService,
    by_channel: breakdown<PaymentChannel>(PAYMENT_CHANNELS, channelRows),
    sandbox: !sslcommerzIsLive(),
  };
}

export async function listAccountsTransactions(raw: unknown): Promise<AccountsLedger> {
  const q = parseAccountsQuery(raw);
  const match = await baseMatch(q);
  if (q.status) match.status = q.status;
  const [rows, total] = await Promise.all([
    PaymentTransaction.find(match)
      .sort({ created_at: -1, _id: -1 })
      .skip((q.page - 1) * q.limit)
      .limit(q.limit),
    PaymentTransaction.countDocuments(match),
  ]);
  const users = await User.find({ _id: { $in: [...new Set(rows.map((t) => String(t.user_id)))] } })
    .select(USER_FIELDS)
    .lean();
  const userById = new Map(users.map((u) => [String(u._id), u]));
  return {
    rows: rows.map((t) => toTransactionRecord(t, userById.get(String(t.user_id)) ?? null)),
    total,
    page: q.page,
    limit: q.limit,
  };
}

export async function getAccountsTransaction(idOrTranId: string): Promise<PaymentTransactionDetail> {
  const tran = mongoose.isValidObjectId(idOrTranId)
    ? await PaymentTransaction.findById(idOrTranId)
    : await PaymentTransaction.findOne({ tran_id: idOrTranId });
  if (!tran) throw notFound('Transaction not found');
  const user = await User.findById(tran.user_id).select(USER_FIELDS).lean();
  return toTransactionDetail(tran, user);
}
