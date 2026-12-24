import mongoose, { Schema, type Document, type Types } from 'mongoose';
import { SALARY_BILL_KINDS, type SalaryBillKind } from '@ibas/shared-types';

export interface ISalaryBillUsage extends Document {
  user_id: Types.ObjectId;
  kind: SalaryBillKind;
  grade: number;
  old_pay: number;
  months: string[];
  net_total: number;
  /** Paid by a free single T.R. Form; missing on records made before this was stored. */
  free?: boolean;
  /** SSLCommerz transaction that paid for this download. */
  payment_tran_id?: string | null;
  source?: 'paid' | 'approved' | 'free' | 'admin';
  stamp_duty?: number;
  housing_status?: 'hra_eligible' | 'govt_accommodation';
  hra_area?: 'dhaka' | 'major_city' | 'other';
  substantive_grade?: number | null;
  joining_date?: string;
  employee?: string;
  designation?: string;
  office?: string;
  nid?: string;
  operation_code?: string;
  created_at: Date;
}

const schema = new Schema<ISalaryBillUsage>(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    kind: { type: String, enum: SALARY_BILL_KINDS, required: true },
    grade: { type: Number, required: true },
    old_pay: { type: Number, required: true },
    months: { type: [String], default: [] },
    net_total: { type: Number, required: true },
    free: { type: Boolean, default: false },
    payment_tran_id: { type: String, default: null },
    source: { type: String, enum: ['paid', 'approved', 'free', 'admin'] },
    stamp_duty: { type: Number },
    housing_status: { type: String, enum: ['hra_eligible', 'govt_accommodation'] },
    hra_area: { type: String, enum: ['dhaka', 'major_city', 'other'] },
    substantive_grade: { type: Number, default: null },
    joining_date: { type: String },
    employee: { type: String },
    designation: { type: String },
    office: { type: String },
    nid: { type: String },
    operation_code: { type: String },
    created_at: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

schema.index({ user_id: 1, created_at: -1 });
schema.index({ created_at: -1 });

export const SalaryBillUsage = mongoose.model<ISalaryBillUsage>('SalaryBillUsage', schema, 'salary_bill_usage');
