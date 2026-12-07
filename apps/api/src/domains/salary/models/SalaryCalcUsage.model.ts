import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISalaryCalcUsage extends Document {
  user_id: Types.ObjectId;
  /** Free arrears calculations used, up to SALARY_FREE_ARREARS_CALCS. */
  free_used: number;
  /** Paid-phase calculations not yet downloaded; one bill is charged when it reaches SALARY_CALCS_PER_BILL. */
  unprinted: number;
  total: number;
  /** Set by the first free T.R. Form download, before free_tr_count existed. */
  free_tr_used: boolean;
  /** Free single T.R. Form downloads used; missing on older records. */
  free_tr_count: number;
  /** Staff bill employee places bought through SSLCommerz, and how many employees used them. */
  staff_slots: number;
  staff_slots_used: number;
  /** General arrear / T.R. Form download credits bought online, and how many were used. */
  bill_slots: number;
  bill_slots_used: number;
  updated_at: Date;
}

const schema = new Schema<ISalaryCalcUsage>(
  {
    user_id: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    free_used: { type: Number, default: 0, min: 0 },
    unprinted: { type: Number, default: 0, min: 0 },
    total: { type: Number, default: 0, min: 0 },
    free_tr_used: { type: Boolean, default: false },
    free_tr_count: { type: Number, default: 0, min: 0 },
    staff_slots: { type: Number, default: 0, min: 0 },
    staff_slots_used: { type: Number, default: 0, min: 0 },
    bill_slots: { type: Number, default: 0, min: 0 },
    bill_slots_used: { type: Number, default: 0, min: 0 },
    updated_at: { type: Date, default: Date.now },
  },
  { timestamps: false },
);

export const SalaryCalcUsage = mongoose.model<ISalaryCalcUsage>('SalaryCalcUsage', schema, 'salary_calc_usage');
