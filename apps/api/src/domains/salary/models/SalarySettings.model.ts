import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface ISalarySettings extends Document {
  key: 'global';
  contacts: Array<{ label: string; number: string; whatsapp: boolean }>;
  /** Null means the default bulk size. */
  bulk_size: number | null;
  /** Null means 0 (no suggested price). Taka per bulk for admin suggestions. */
  bulk_price: number | null;
  /** Null means SALARY_DEFAULT_PDF_PRICE. Taka per download paid through SSLCommerz. */
  pdf_price: number | null;
  /** Null means SALARY_DEFAULT_STAFF_PRICE_RANGES. Flat Taka price for one purchase of each staff range. */
  staff_price_ranges: Array<{ from: number; to: number; rate: number }> | null;
  /** Null means SALARY_DEFAULT_BILL_PRICE_RANGES. Taka per general arrear download, by range. */
  bill_price_ranges: Array<{ from: number; to: number; rate: number }> | null;
  /**
   * Null means on. When false, PDF / staff-range payment dialogs skip the confirmation tick-box.
   */
  pay_confirm_enabled: boolean | null;
  /** Null means SALARY_DEFAULT_PAY_CONFIRM_EN / _BN. */
  pay_confirm_en: string | null;
  pay_confirm_bn: string | null;
  /** Null means "Others" is allowed. */
  others_allowed: boolean | null;
  /** Periods the free single T.R. Form was on; users registered inside one get it. `to` null = still on. */
  free_tr_periods: Array<{ from: Date; to: Date | null }>;
  /** Null means SALARY_DEFAULT_FREE_TR_COUNT. */
  free_tr_count: number | null;
  /** Null means the office-based free calculation rules. */
  free_calcs: number | null;
  updated_by: Types.ObjectId | null;
  updated_at: Date | null;
}

const schema = new Schema<ISalarySettings>(
  {
    key: { type: String, required: true, unique: true, default: 'global' },
    contacts: {
      type: [
        {
          _id: false,
          label: { type: String, default: '' },
          number: { type: String, required: true },
          whatsapp: { type: Boolean, default: false },
        },
      ],
      default: [],
    },
    bulk_size: { type: Number, default: null, min: 1 },
    bulk_price: { type: Number, default: null, min: 0 },
    pdf_price: { type: Number, default: null, min: 10 },
    staff_price_ranges: {
      type: [
        {
          _id: false,
          from: { type: Number, required: true, min: 1 },
          to: { type: Number, required: true, min: 1 },
          rate: { type: Number, required: true, min: 1 },
        },
      ],
      default: null,
    },
    bill_price_ranges: {
      type: [
        {
          _id: false,
          from: { type: Number, required: true, min: 1 },
          to: { type: Number, required: true, min: 1 },
          rate: { type: Number, required: true, min: 1 },
        },
      ],
      default: null,
    },
    pay_confirm_enabled: { type: Boolean, default: null },
    pay_confirm_en: { type: String, default: null, maxlength: 500 },
    pay_confirm_bn: { type: String, default: null, maxlength: 500 },
    others_allowed: { type: Boolean, default: null },
    free_tr_periods: {
      type: [{ _id: false, from: { type: Date, required: true }, to: { type: Date, default: null } }],
      default: [],
    },
    free_tr_count: { type: Number, default: null, min: 1 },
    free_calcs: { type: Number, default: null, min: 0 },
    updated_by: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    updated_at: { type: Date, default: null },
  },
  { timestamps: false },
);

export const SalarySettings = mongoose.model<ISalarySettings>('SalarySettings', schema, 'salary_settings');
