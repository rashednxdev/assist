import mongoose, { Schema, type Document, type Types } from 'mongoose';

export interface IForm21BillRow {
  subhead_id?: Types.ObjectId;
  subhead_name_bn: string;
  vat_tag: 'applicable' | 'not_applicable';
  description_bn: string;
  row_date?: string;
  quantity?: string;
  amount_paisa: number;
}

export interface IForm21BillDeduction {
  rule_id: Types.ObjectId;
  code: string;
  name_bn: string;
  calc_basis: string;
  vat_mode: string;
  rate_num: number;
  rate_den: number;
  base_paisa: number;
  amount_paisa: number;
  unverified: boolean;
  source_ref?: string;
}

export interface IForm21Bill extends Document {
  /** @deprecated legacy ObjectId link; prefer operational_code string */
  operational_code_id?: Types.ObjectId;
  economic_code_id: Types.ObjectId;
  bill_no: string;
  bill_date: string;
  voucher_no?: string;
  token_no?: string;
  tin?: string;
  bin?: string;
  purpose_bn?: string;
  office_name_bn?: string;
  office_address_bn?: string;
  ministry_bn?: string;
  project_name_bn?: string;
  ddo_name_bn?: string;
  ddo_designation_bn?: string;
  cheque_payee_bn?: string;
  controlling_officer_designation_bn?: string;
  receiving_officer_designation_bn?: string;
  economic_code: string;
  economic_name_bn: string;
  operational_code: string;
  rows: IForm21BillRow[];
  clause_ticks: Map<string, boolean> | Record<string, boolean>;
  gross_paisa: number;
  exclusive_vat_paisa: number;
  payable_paisa: number;
  total_deductions_paisa: number;
  net_payable_paisa: number;
  deductions: IForm21BillDeduction[];
  previous_cumulative_paisa: number;
  new_cumulative_paisa: number;
  remaining_paisa: number;
  allocation_paisa: number;
  amount_words_bn: string;
  status: 'draft' | 'final' | 'amended';
  version: number;
  amends_bill_id?: Types.ObjectId;
  created_by?: Types.ObjectId;
  updated_by?: Types.ObjectId;
  finalized_at?: Date;
  created_at: Date;
  updated_at: Date;
}

const rowSchema = new Schema<IForm21BillRow>(
  {
    subhead_id: { type: Schema.Types.ObjectId, required: false },
    subhead_name_bn: { type: String, default: '' },
    vat_tag: { type: String, enum: ['applicable', 'not_applicable'], default: 'not_applicable' },
    description_bn: { type: String, default: '' },
    row_date: { type: String, default: '' },
    quantity: { type: String, default: '' },
    amount_paisa: { type: Number, required: true },
  },
  { _id: false },
);

const deductionSchema = new Schema<IForm21BillDeduction>(
  {
    rule_id: { type: Schema.Types.ObjectId, required: true },
    code: String,
    name_bn: String,
    calc_basis: String,
    vat_mode: String,
    rate_num: Number,
    rate_den: Number,
    base_paisa: Number,
    amount_paisa: Number,
    unverified: { type: Boolean, default: false },
    source_ref: String,
  },
  { _id: false },
);

const schema = new Schema<IForm21Bill>(
  {
    operational_code_id: { type: Schema.Types.ObjectId, ref: 'Form21OperationalCode' },
    economic_code_id: { type: Schema.Types.ObjectId, ref: 'Form21EconomicCode', required: true },
    bill_no: { type: String, required: true, trim: true },
    bill_date: { type: String, required: true },
    voucher_no: String,
    token_no: String,
    tin: String,
    bin: String,
    purpose_bn: String,
    office_name_bn: String,
    office_address_bn: String,
    ministry_bn: String,
    project_name_bn: String,
    ddo_name_bn: String,
    ddo_designation_bn: String,
    cheque_payee_bn: String,
    controlling_officer_designation_bn: String,
    receiving_officer_designation_bn: String,
    economic_code: String,
    economic_name_bn: String,
    operational_code: { type: String, required: true, trim: true },
    rows: { type: [rowSchema], default: [] },
    clause_ticks: { type: Map, of: Boolean, default: {} },
    gross_paisa: { type: Number, default: 0 },
    exclusive_vat_paisa: { type: Number, default: 0 },
    payable_paisa: { type: Number, default: 0 },
    total_deductions_paisa: { type: Number, default: 0 },
    net_payable_paisa: { type: Number, default: 0 },
    deductions: { type: [deductionSchema], default: [] },
    previous_cumulative_paisa: { type: Number, default: 0 },
    new_cumulative_paisa: { type: Number, default: 0 },
    remaining_paisa: { type: Number, default: 0 },
    allocation_paisa: { type: Number, default: 0 },
    amount_words_bn: { type: String, default: '' },
    status: { type: String, enum: ['draft', 'final', 'amended'], default: 'draft' },
    version: { type: Number, default: 1 },
    amends_bill_id: { type: Schema.Types.ObjectId, ref: 'Form21Bill' },
    created_by: { type: Schema.Types.ObjectId, ref: 'User' },
    updated_by: { type: Schema.Types.ObjectId, ref: 'User' },
    finalized_at: Date,
  },
  { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } },
);

schema.index({ economic_code_id: 1, status: 1, bill_date: 1 });
schema.index({ operational_code_id: 1, created_at: -1 });
schema.index({ bill_no: 1, version: 1 });

export const Form21Bill = mongoose.model<IForm21Bill>('Form21Bill', schema, 'form21_bills');
