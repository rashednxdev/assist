import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IForm21Subhead {
  _id: Types.ObjectId;
  name_bn: string;
  vat_tag: 'applicable' | 'not_applicable';
  sort_order: number;
  is_active: boolean;
}

export interface IForm21DeductionRule {
  _id: Types.ObjectId;
  code: string;
  name_bn: string;
  rate_num: number;
  rate_den: number;
  calc_basis: 'FULL_TOTAL' | 'SELECTED_SUBHEADS' | 'AFTER_VAT';
  vat_mode: 'INCLUSIVE' | 'EXCLUSIVE' | 'NONE';
  calc_order: number;
  linked_subhead_ids: Types.ObjectId[];
  user_editable: boolean;
  unverified: boolean;
  effective_from?: string;
  effective_to?: string | null;
  source_ref?: string;
  is_active: boolean;
}

export interface IForm21EconomicCode extends Document {
  code: string;
  name_bn: string;
  head_type_bn?: string;
  /** Legacy; budget is per-user (Form21UserEcoBudget) */
  allocation_paisa: number;
  opening_spent_paisa: number;
  subheads: IForm21Subhead[];
  deduction_rules: IForm21DeductionRule[];
  is_active: boolean;
  created_by?: Types.ObjectId;
  updated_by?: Types.ObjectId;
  created_at: Date;
  updated_at: Date;
}

const subheadSchema = new Schema<IForm21Subhead>(
  {
    name_bn: { type: String, required: true, trim: true },
    vat_tag: { type: String, enum: ['applicable', 'not_applicable'], required: true },
    sort_order: { type: Number, default: 0 },
    is_active: { type: Boolean, default: true },
  },
  { _id: true },
);

const ruleSchema = new Schema<IForm21DeductionRule>(
  {
    code: { type: String, required: true, trim: true },
    name_bn: { type: String, required: true, trim: true },
    rate_num: { type: Number, required: true },
    rate_den: { type: Number, required: true, default: 100 },
    calc_basis: {
      type: String,
      enum: ['FULL_TOTAL', 'SELECTED_SUBHEADS', 'AFTER_VAT'],
      required: true,
    },
    vat_mode: { type: String, enum: ['INCLUSIVE', 'EXCLUSIVE', 'NONE'], default: 'NONE' },
    calc_order: { type: Number, default: 10 },
    linked_subhead_ids: [{ type: Schema.Types.ObjectId }],
    user_editable: { type: Boolean, default: false },
    unverified: { type: Boolean, default: false },
    effective_from: String,
    effective_to: { type: String, default: null },
    source_ref: String,
    is_active: { type: Boolean, default: true },
  },
  { _id: true },
);

const schema = new Schema<IForm21EconomicCode>(
  {
    code: { type: String, required: true, trim: true, unique: true },
    name_bn: { type: String, required: true, trim: true },
    head_type_bn: String,
    allocation_paisa: { type: Number, default: 0 },
    opening_spent_paisa: { type: Number, default: 0 },
    subheads: { type: [subheadSchema], default: [] },
    deduction_rules: { type: [ruleSchema], default: [] },
    is_active: { type: Boolean, default: true },
    created_by: { type: Schema.Types.ObjectId, ref: 'User' },
    updated_by: { type: Schema.Types.ObjectId, ref: 'User' },
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

schema.index({ is_active: 1, code: 1 });

export const Form21EconomicCode = mongoose.model<IForm21EconomicCode>(
  'Form21EconomicCode',
  schema,
  'form21_economic_codes',
);
