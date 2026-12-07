import mongoose, { Schema, type Document, type Types } from 'mongoose';
import {
  PAYMENT_CHANNELS,
  PAYMENT_SERVICE_TYPES,
  PAYMENT_TRANSACTION_STATUSES,
  type PaymentChannel,
  type PaymentServiceType,
  type PaymentTransactionStatus,
  type SalaryBillPaymentDto,
} from '@ibas/shared-types';

export interface IPaymentTransaction extends Document {
  /** Our id sent to SSLCommerz; unique per payment attempt. */
  tran_id: string;
  invoice_no: string;
  user_id: Types.ObjectId;
  service_type: PaymentServiceType;
  /** Package order id, cart id, or the salary bill kind. */
  reference_id: string;
  description: string;
  amount: number;
  /** Net settlement after the gateway fee, from the validation API. */
  store_amount: number | null;
  currency: 'BDT';
  status: PaymentTransactionStatus;
  channel: PaymentChannel | null;
  card_type: string | null;
  card_issuer: string | null;
  card_brand: string | null;
  card_no: string | null;
  bank_tran_id: string | null;
  val_id: string | null;
  sessionkey: string | null;
  tran_date: Date | null;
  risk_level: number | null;
  risk_title: string | null;
  failure_reason: string | null;
  sandbox: boolean;
  client: 'web' | 'mobile';
  return_path: string | null;
  order_ids: Types.ObjectId[];
  salary_bill: SalaryBillPaymentDto | null;
  staff_employees: number | null;
  /** General arrear download credits bought by ARREAR_BILL_PACK. */
  bill_credits: number | null;
  /** First download of the paid salary bill. */
  consumed_at: Date | null;
  validated_at: Date | null;
  fulfilled_at: Date | null;
  last_checked_at: Date | null;
  gateway_init_response: Record<string, unknown> | null;
  gateway_callback: Record<string, unknown> | null;
  gateway_validation: Record<string, unknown> | null;
  ipn_payload: Record<string, unknown> | null;
  created_at: Date;
  updated_at: Date;
}

const schema = new Schema<IPaymentTransaction>(
  {
    tran_id: { type: String, required: true, unique: true },
    invoice_no: { type: String, required: true, unique: true },
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    service_type: { type: String, enum: PAYMENT_SERVICE_TYPES, required: true },
    reference_id: { type: String, required: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true, min: 0 },
    store_amount: { type: Number, default: null },
    currency: { type: String, default: 'BDT' },
    status: { type: String, enum: PAYMENT_TRANSACTION_STATUSES, default: 'PENDING' },
    channel: { type: String, enum: [...PAYMENT_CHANNELS, null], default: null },
    card_type: { type: String, default: null },
    card_issuer: { type: String, default: null },
    card_brand: { type: String, default: null },
    card_no: { type: String, default: null },
    bank_tran_id: { type: String, default: null },
    val_id: { type: String, default: null },
    sessionkey: { type: String, default: null },
    tran_date: { type: Date, default: null },
    risk_level: { type: Number, default: null },
    risk_title: { type: String, default: null },
    failure_reason: { type: String, default: null },
    sandbox: { type: Boolean, required: true },
    client: { type: String, enum: ['web', 'mobile'], default: 'web' },
    return_path: { type: String, default: null },
    order_ids: { type: [{ type: Schema.Types.ObjectId, ref: 'PaymentOrder' }], default: [] },
    salary_bill: { type: Schema.Types.Mixed, default: null },
    staff_employees: { type: Number, default: null, min: 1 },
    bill_credits: { type: Number, default: null, min: 1 },
    consumed_at: { type: Date, default: null },
    validated_at: { type: Date, default: null },
    fulfilled_at: { type: Date, default: null },
    last_checked_at: { type: Date, default: null },
    gateway_init_response: { type: Schema.Types.Mixed, default: null },
    gateway_callback: { type: Schema.Types.Mixed, default: null },
    gateway_validation: { type: Schema.Types.Mixed, default: null },
    ipn_payload: { type: Schema.Types.Mixed, default: null },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' }, minimize: false },
);

schema.index({ user_id: 1, created_at: -1 });
schema.index({ status: 1, created_at: -1 });
schema.index({ service_type: 1, status: 1, created_at: -1 });
schema.index({ channel: 1, created_at: -1 });
schema.index({ created_at: -1 });
schema.index({ bank_tran_id: 1 }, { sparse: true });

export const PaymentTransaction = mongoose.model<IPaymentTransaction>(
  'PaymentTransaction',
  schema,
  'payment_transactions',
);
