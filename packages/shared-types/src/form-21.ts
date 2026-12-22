import { z } from 'zod';
export type {
  Form21CalcBasis,
  Form21VatMode,
  Form21Rounding,
  Form21ExpenseRowInput,
  Form21DeductionRuleInput,
  Form21CalcConfig,
  Form21DeductionResult,
  Form21BudgetInput,
  Form21BudgetResult,
  Form21BillCalcResult,
} from './form-21-calc.js';
export {
  roundPaisa,
  percentOf,
  inclusiveVat,
  rateFromPercent,
  percentFromRate,
  ruleActiveOnDate,
  calculateForm21Bill,
  formatPaisaAscii,
  takaPaisaInWordsBn,
  FORM21_ACCEPTANCE,
  acceptanceBillInputs,
} from './form-21-calc.js';

const optText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

export const FORM21_CALC_BASES = ['FULL_TOTAL', 'SELECTED_SUBHEADS', 'AFTER_VAT'] as const;
export const FORM21_VAT_MODES = ['INCLUSIVE', 'EXCLUSIVE', 'NONE'] as const;
export const FORM21_VAT_TAGS = ['applicable', 'not_applicable'] as const;
export const FORM21_BILL_STATUSES = ['draft', 'final', 'amended'] as const;
export const FORM21_OP_CODE_KINDS = ['institution', 'special'] as const;

/** Admin op-code master: code + name + optional details (not used to autofill bills). */
export const form21OpCodeInputSchema = z.object({
  code: z.string().trim().min(4).max(12),
  kind: z.enum(FORM21_OP_CODE_KINDS).default('institution'),
  name_bn: z.string().trim().min(1).max(300),
  details_bn: optText(2000),
  is_active: z.boolean().default(true),
});
export type Form21OpCodeInput = z.infer<typeof form21OpCodeInputSchema>;

/** Per-user Form 21 setup — filled by the user (no admin op-code master). */
export const form21UserSetupSchema = z.object({
  /** ১৩ ডিজিট পর্যন্ত (ইংরেজি/বাংলা অঙ্ক) */
  operational_code: z.string().trim().min(4).max(13).optional(),
  office_name_bn: optText(300),
  office_address_bn: optText(500),
  ministry_bn: optText(300),
  project_name_bn: optText(300),
  ddo_name_bn: optText(200),
  ddo_designation_bn: optText(200),
  ddo_office_code: optText(40),
  /** Printed blank for handwriting — not collected in setup UI */
  cheque_payee_bn: optText(300),
  controlling_officer_designation_bn: optText(200),
  receiving_officer_designation_bn: optText(200),
  sanction_sender_bn: optText(300),
  sanction_sender_address_bn: optText(500),
  sanction_recipient_bn: optText(300),
  sanction_recipient_address_bn: optText(500),
  purpose_bn: optText(500),
});
export type Form21UserSetupInput = z.infer<typeof form21UserSetupSchema>;

export const form21SubheadInputSchema = z.object({
  name_bn: z.string().trim().min(1).max(200),
  vat_tag: z.enum(FORM21_VAT_TAGS),
  sort_order: z.coerce.number().int().min(0).max(9999).default(0),
  is_active: z.boolean().default(true),
});
export type Form21SubheadInput = z.infer<typeof form21SubheadInputSchema>;

export const form21DeductionRuleInputSchema = z.object({
  code: z.string().trim().min(1).max(40),
  name_bn: z.string().trim().min(1).max(200),
  rate_num: z.coerce.number().int().min(0),
  rate_den: z.coerce.number().int().positive().default(100),
  calc_basis: z.enum(FORM21_CALC_BASES),
  vat_mode: z.enum(FORM21_VAT_MODES).default('NONE'),
  calc_order: z.coerce.number().int().min(0).max(999).default(10),
  linked_subhead_indexes: z.array(z.coerce.number().int().min(0)).default([]),
  /** false = অ্যাডমিন হার লক; ইউজার বিলে পরিবর্তন করতে পারবে না */
  user_editable: z.boolean().default(false),
  unverified: z.boolean().default(false),
  effective_from: z.string().trim().min(8).max(10).optional(),
  effective_to: z.string().trim().min(8).max(10).nullable().optional(),
  source_ref: optText(300),
  is_active: z.boolean().default(true),
});
export type Form21DeductionRuleFormInput = z.infer<typeof form21DeductionRuleInputSchema>;

export const form21EconomicCodeInputSchema = z.object({
  code: z.string().trim().min(4).max(20),
  name_bn: z.string().trim().min(1).max(300),
  head_type_bn: optText(100),
  /** Admin master no longer owns budget; kept optional for legacy */
  allocation_paisa: z.coerce.number().int().min(0).default(0),
  opening_spent_paisa: z.coerce.number().int().min(0).default(0),
  subheads: z.array(form21SubheadInputSchema).default([]),
  deduction_rules: z.array(form21DeductionRuleInputSchema).default([]),
  is_active: z.boolean().default(true),
});
export type Form21EconomicCodeInput = z.infer<typeof form21EconomicCodeInputSchema>;

/** Per-user allocation + previous cost for one economic code */
export const form21BudgetMemorySchema = z.object({
  allocation_paisa: z.coerce.number().int().min(0).optional(),
  opening_spent_paisa: z.coerce.number().int().min(0).optional(),
});
export type Form21BudgetMemoryInput = z.infer<typeof form21BudgetMemorySchema>;

export const form21ClauseInputSchema = z.object({
  key: z.string().trim().min(1).max(60),
  text_bn: z.string().trim().min(1).max(2000),
  limit_paisa: z.coerce.number().int().min(0).optional(),
  sort_order: z.coerce.number().int().min(0).max(999).default(0),
  is_active: z.boolean().default(true),
});
export type Form21ClauseInput = z.infer<typeof form21ClauseInputSchema>;

export const form21ExpenseRowSchema = z.object({
  /** Optional — service table rows need no admin subhead */
  subhead_id: z.string().trim().optional().default(''),
  description_bn: z.string().trim().max(500).default(''),
  row_date: z.string().trim().max(20).optional(),
  quantity: z.string().trim().max(40).optional(),
  amount_paisa: z.coerce.number().int().positive(),
  /** Extra editable service-table columns */
  extras: z.record(z.string(), z.string()).optional(),
});
export type Form21ExpenseRow = z.infer<typeof form21ExpenseRowSchema>;

export const form21RateOverrideSchema = z.object({
  rule_id: z.string().trim().min(1),
  rate_num: z.coerce.number().int().min(0),
  rate_den: z.coerce.number().int().positive(),
});
export type Form21RateOverride = z.infer<typeof form21RateOverrideSchema>;

export const form21BillInputSchema = z.object({
  /** User-entered op code — up to 13 digits (ASCII or Bangla digits) */
  operational_code: z.string().trim().min(4).max(13),
  economic_code_id: z.string().trim().min(1),
  bill_no: z.string().trim().min(1).max(60),
  bill_date: z.string().trim().min(8).max(12),
  voucher_no: optText(60),
  token_no: optText(60),
  tin: optText(40),
  bin: optText(40),
  purpose_bn: optText(500),
  office_name_bn: optText(300),
  office_address_bn: optText(500),
  ministry_bn: optText(300),
  project_name_bn: optText(300),
  ddo_name_bn: optText(200),
  ddo_designation_bn: optText(200),
  cheque_payee_bn: optText(300),
  controlling_officer_designation_bn: optText(200),
  receiving_officer_designation_bn: optText(200),
  /** আগে মোট লিখলে সার্ভিস টেবিল যোগফল এটার সাথে মিলতে হবে */
  declared_gross_paisa: z.coerce.number().int().positive().optional(),
  /** শুধু user_editable নিয়মের হার ওভাররাইড */
  rate_overrides: z.array(form21RateOverrideSchema).max(40).default([]),
  /** এই বিলের জন্য বরাদ্দ/পূর্ববর্তী — খালি হলে কোড মেমোরি ব্যবহার */
  allocation_override_paisa: z.coerce.number().int().min(0).optional(),
  previous_cumulative_override_paisa: z.coerce.number().int().min(0).optional(),
  /** true হলে ফাইনালাইজে eco মেমোরি হালনাগাদ */
  remember_budget: z.boolean().default(true),
  rows: z.array(form21ExpenseRowSchema).min(1).max(200),
  clause_ticks: z.record(z.string(), z.boolean()).default({}),
  status: z.enum(FORM21_BILL_STATUSES).default('draft'),
});
export type Form21BillInput = z.infer<typeof form21BillInputSchema>;

export const FORM21_CONFIG_DEFAULTS = {
  rounding: 'HALF_UP' as const,
  /** Institutional / project op codes — up to 13 digits on Form 21 */
  op_code_length_institution: 13,
  op_code_length_special: 13,
  fiscal_year_label: '২০২৪-২৫',
};
