import { z } from 'zod';
import type { OfficeOption } from './org.js';
import {
  NPS_2015,
  asksJoiningDate,
  asksSubstantiveGrade,
  continuingDrawnBasic,
  isIsoDate,
  isNps2015Basic,
  isPayGrade,
  payChangeDrawnBasics,
  substantiveGradeOptions,
  type PayGrade,
} from './salary-2026.js';

/** Each T.R. Form download (or legacy arrears bill PDF) uses one approved bill. */
export const SALARY_PRINT_KINDS = ['arrears_pdf', 'tr_form_13', 'tr_form_15'] as const;
export type SalaryPrintKind = (typeof SALARY_PRINT_KINDS)[number];

/**
 * `arrears_calc` is one bill charged for a block of calculations that were not downloaded.
 * `staff_tr_form_15` is one bill per employee in an office staff T.R. Form 15.
 */
export const SALARY_BILL_KINDS = [...SALARY_PRINT_KINDS, 'arrears_calc', 'staff_tr_form_15'] as const;
export type SalaryBillKind = (typeof SALARY_BILL_KINDS)[number];

/** Free arrears calculations for the first user of a listed office. */
export const SALARY_FREE_ARREARS_CALCS = 5;

/**
 * After an office's first user, this many more users of an office of that type (by type short name)
 * may each calculate one single arrear bill without an approved bill. Later users need a bill.
 */
export const SALARY_OFFICE_TYPE_EXTRA_USERS: Readonly<Record<string, number>> = {
  CGA: 5,
  CAFO: 4,
  DCA: 4,
  DAFO: 3,
  UAO: 2,
};
/** Accounts office types (by type short name); users of other offices name the office that passes their bills. */
export const SALARY_ACCOUNTS_OFFICE_TYPES = ['CGA', 'CAFO', 'DCA', 'DAFO', 'UAO'] as const;
/** Office types that can be chosen as the bill-passing (accounting) office. */
export const SALARY_BILL_PASSING_OFFICE_TYPES = ['CAFO', 'DCA', 'DAFO', 'UAO'] as const;

function typeIn(list: readonly string[], officeType: string | null | undefined): boolean {
  return list.includes((officeType ?? '').trim().toUpperCase());
}

/** Others office nature: GOB or Statutory. Neither asks for a bill-passing office. */
export const SALARY_OTHER_OFFICE_KINDS = ['gob', 'autonomous'] as const;
export type SalaryOtherOfficeKind = (typeof SALARY_OTHER_OFFICE_KINDS)[number];

/**
 * A listed office that is not itself an accounts office must name a bill-passing office.
 * GOB and Statutory “Others” offices do not.
 */
export function salaryNeedsAccountingOffice(office: {
  is_other: boolean;
  office_type: string | null;
  other_office_kind?: SalaryOtherOfficeKind | null;
}): boolean {
  if (office.is_other) return false;
  return !typeIn(SALARY_ACCOUNTS_OFFICE_TYPES, office.office_type);
}

export function isSalaryBillPassingType(officeType: string | null | undefined): boolean {
  return typeIn(SALARY_BILL_PASSING_OFFICE_TYPES, officeType);
}

/** Free calculations for each of those extra users. */
export const SALARY_EXTRA_USER_FREE_CALCS = 1;
/** Free calculations for a user who typed an "Others" office. */
export const SALARY_OTHERS_FREE_CALCS = 1;

/**
 * Free arrears calculations for a user, by their office and their order among that office's users
 * (1 = the first user to choose the office).
 */
export function salaryFreeCalcsFor(office: { is_other: boolean; office_type: string | null; rank: number } | null): number {
  if (!office) return 0;
  if (office.is_other) return SALARY_OTHERS_FREE_CALCS;
  if (office.rank <= 1) return SALARY_FREE_ARREARS_CALCS;
  const extraUsers = SALARY_OFFICE_TYPE_EXTRA_USERS[(office.office_type ?? '').trim().toUpperCase()] ?? 0;
  return office.rank - 1 <= extraUsers ? SALARY_EXTRA_USER_FREE_CALCS : 0;
}
export const SALARY_MAX_FREE_CALCS = 1000;

/** `free_calcs` null means the office rules above; a number gives every user with an office that many. */
export const updateSalaryFreeCalcsSchema = z.object({
  free_calcs: z
    .number()
    .int()
    .min(0, 'Enter 0 or more')
    .max(SALARY_MAX_FREE_CALCS, `At most ${SALARY_MAX_FREE_CALCS} free calculations`)
    .nullable(),
});
export type UpdateSalaryFreeCalcsDto = z.infer<typeof updateSalaryFreeCalcsSchema>;

/** Free arrears calculations for users without an approved bill; staff bill employees count too. */
export interface SalaryFreeCalcsSettingsRecord {
  free_calcs: number | null;
  updated_at: string | null;
}

/** After the free ones, this many calculations without a download use one bill. */
export const SALARY_CALCS_PER_BILL = 5;
export const SALARY_CALC_LIMIT_CODE = 'SALARY_CALC_LIMIT';

/** T.R. Form 13 for grades 1–10, T.R. Form 15 for 11–20. */
export function salaryTrFormNo(grade: number): 13 | 15 {
  return grade >= 11 ? 15 : 13;
}

/**
 * T.R. Form grade for an arrears result: post-promotion substantive when a pay change
 * applies, otherwise the main (pre-promotion) substantive grade.
 */
export function salaryArrearTrGrade(result: {
  substantive_grade: number;
  bill_grade: number;
  pay_change: { grade: number; substantive_grade?: number | null } | null;
  substantive_grade_after?: number | null;
}): number {
  if (result.pay_change) {
    return result.substantive_grade_after ?? result.bill_grade;
  }
  return result.substantive_grade;
}

export const SALARY_ACCESS_STATUSES = ['none', 'pending', 'approved', 'rejected'] as const;
export type SalaryAccessStatus = (typeof SALARY_ACCESS_STATUSES)[number];

/** Admin list filters; `active` = pending requests and approved users. */
export const SALARY_ACCESS_LIST_FILTERS = ['active', 'pending', 'approved', 'rejected'] as const;
export type SalaryAccessListFilter = (typeof SALARY_ACCESS_LIST_FILTERS)[number];

export const SALARY_BILL_LIMIT_CODE = 'SALARY_BILL_LIMIT';
export const SALARY_OFFICE_REQUIRED_CODE = 'SALARY_OFFICE_REQUIRED';

const officeId = z.string().regex(/^[a-f\d]{24}$/i, 'Invalid office');

const BANGLA_SCRIPT = /[\u0980-\u09FF]/;
const LATIN_LETTER = /[A-Za-z]/;

const otherNameEn = z.string().trim().max(200, 'Office name is too long').default('');
const otherNameBn = z.string().trim().max(200, 'Office name is too long').default('');

function checkOtherNames(v: { other_office_name: string; other_office_name_bn: string }, ctx: z.RefinementCtx): void {
  if (v.other_office_name.length < 3 || !LATIN_LETTER.test(v.other_office_name)) {
    ctx.addIssue({ code: 'custom', path: ['other_office_name'], message: 'Type the full office name in English' });
  }
  if (v.other_office_name_bn.length < 3 || !BANGLA_SCRIPT.test(v.other_office_name_bn)) {
    ctx.addIssue({ code: 'custom', path: ['other_office_name_bn'], message: 'Type the full office name in Bangla' });
  }
}

/** A listed office inside its circle, or "Others" with the full office name typed in English and Bangla. */
export const saveSalaryOfficeSchema = z
  .object({
    circle_id: officeId.nullable().default(null),
    office_id: officeId.nullable().default(null),
    other_office_name: otherNameEn,
    other_office_name_bn: otherNameBn,
    /** Required for Others: সরকারি (GOB) or স্বায়ত্তশাসিত. */
    other_office_kind: z.enum(SALARY_OTHER_OFFICE_KINDS).nullable().default(null),
    /** Bill-passing office; required only for a listed office that is not an accounts office. */
    accounting_office_id: officeId.nullable().default(null),
  })
  .superRefine((v, ctx) => {
    if (v.office_id) {
      if (!v.circle_id) ctx.addIssue({ code: 'custom', path: ['circle_id'], message: 'Select your circle' });
      if (v.other_office_name || v.other_office_name_bn) {
        ctx.addIssue({ code: 'custom', path: ['other_office_name'], message: 'Choose a listed office or Others, not both' });
      }
      if (v.other_office_kind) {
        ctx.addIssue({ code: 'custom', path: ['other_office_kind'], message: 'Office kind applies only to Others' });
      }
    } else {
      checkOtherNames(v, ctx);
      if (!v.other_office_kind) {
        ctx.addIssue({
          code: 'custom',
          path: ['other_office_kind'],
          message: 'Choose whether the office is GOB or Statutory',
        });
      }
    }
  });
export type SaveSalaryOfficeDto = z.infer<typeof saveSalaryOfficeSchema>;

/** An "Others" office already added by another user, offered so the same office is not typed twice. */
export interface SalaryOtherOfficeSuggestion {
  other_office_name: string;
  other_office_name_bn: string;
  /** Users who joined with this office name. */
  users: number;
}

/** Shown on the sign-in screen; every user who saved a salary office counts as one office. */
export interface SalaryJoinedOfficesRecord {
  joined_offices: number;
}

/** Admin correction of a user's "Others" office name. */
export const adminSalaryOtherOfficeSchema = z
  .object({ other_office_name: otherNameEn, other_office_name_bn: otherNameBn })
  .superRefine(checkOtherNames);
export type AdminSalaryOtherOfficeDto = z.infer<typeof adminSalaryOtherOfficeSchema>;

export const adminSalaryOfficeEditableSchema = z.object({ editable: z.boolean() });
export type AdminSalaryOfficeEditableDto = z.infer<typeof adminSalaryOfficeEditableSchema>;

/** A user completing a saved office that has no bill-passing office yet. */
export const setSalaryAccountingOfficeSchema = z.object({ accounting_office_id: officeId });
export type SetSalaryAccountingOfficeDto = z.infer<typeof setSalaryAccountingOfficeSchema>;

/** Admin change of a user's bill-passing office; null clears it so the user chooses again. */
export const adminSalaryAccountingOfficeSchema = z.object({ accounting_office_id: officeId.nullable() });
export type AdminSalaryAccountingOfficeDto = z.infer<typeof adminSalaryAccountingOfficeSchema>;

/** Office admins of a bill-passing office are the contacts for the offices that chose it. */
export const adminSalaryOfficeAdminSchema = z.object({ office_admin: z.boolean() });
export type AdminSalaryOfficeAdminDto = z.infer<typeof adminSalaryOfficeAdminSchema>;

/** One user's saved salary office, for the admin list. */
export interface SalaryUserOfficeAdminRow {
  user: { id: string; full_name_en: string; email: string; phone: string };
  is_other: boolean;
  /** Listed office display name, or the English "Others" name. */
  label: string;
  other_office_name: string;
  other_office_name_bn: string;
  office_type: string | null;
  /** Order among the users of the same listed office (1 = first); null for Others. */
  office_rank: number | null;
  free_calcs: number;
  free_tr_form: SalaryFreeTrFormState;
  /** The user may edit the office name printed on the bill forms. */
  office_name_editable: boolean;
  /** Offices the user added to their staff arrear bill; only the admin can rename them. */
  staff_offices: Array<{ id: string; name: string }>;
  /** Bill-passing office chosen by the user; null when not needed or not chosen yet. */
  accounting_office: OfficeOption | null;
  needs_accounting_office: boolean;
  /** Contact person for the offices whose bills this user's office passes. */
  office_admin: boolean;
  /** Only users of a listed bill-passing office (CAFO, DCA, DAFO, UAO) can be office admins. */
  can_be_office_admin: boolean;
  updated_at: string;
}

export const updateSalaryOfficeSettingsSchema = z.object({
  others_allowed: z.boolean(),
});
export type UpdateSalaryOfficeSettingsDto = z.infer<typeof updateSalaryOfficeSettingsSchema>;

/** Whether users may choose "Others" and type an office name instead of a listed office. */
export interface SalaryOfficeSettingsRecord {
  others_allowed: boolean;
  updated_at: string | null;
}

export const SALARY_DEFAULT_FREE_TR_COUNT = 1;
export const SALARY_MAX_FREE_TR_COUNT = 100;
/** NID printed on a free T.R. Form download; users cannot change it. */
export const SALARY_FREE_TR_NID = '00011223344XXYYRR';

export const updateSalaryFreeTrFormSchema = z
  .object({
    enabled: z.boolean().optional(),
    free_count: z
      .number()
      .int()
      .min(1, 'Allow at least 1 free download')
      .max(SALARY_MAX_FREE_TR_COUNT, `At most ${SALARY_MAX_FREE_TR_COUNT} free downloads`)
      .optional(),
  })
  .refine((v) => v.enabled !== undefined || v.free_count !== undefined, 'Nothing to update');
export type UpdateSalaryFreeTrFormDto = z.infer<typeof updateSalaryFreeTrFormSchema>;

/**
 * While enabled, every user gets `free_count` free single T.R. Form 13/15 downloads; while disabled,
 * only users who registered while it was enabled keep them.
 */
export interface SalaryFreeTrFormSettingsRecord {
  enabled: boolean;
  /** Free downloads per eligible user. */
  free_count: number;
  /** When it was last turned on; null if never. */
  enabled_since: string | null;
  updated_at: string | null;
}

/** A user's free single T.R. Forms: `none` when not eligible. */
export type SalaryFreeTrFormState = 'none' | 'available' | 'used';

export interface SalaryOfficeRecord {
  circle: OfficeOption | null;
  /** Null when the user chose Others. */
  office: OfficeOption | null;
  other_office_name: string;
  other_office_name_bn: string;
  /** For Others: GOB or autonomous; null for listed offices. */
  other_office_kind: SalaryOtherOfficeKind | null;
  /** Display name: the listed office or the typed English name. */
  label: string;
  /** Default office name on the bill forms: the Bangla name for Others, otherwise empty. */
  bill_office_name: string;
  /** False while `bill_office_name` is fixed on the forms; the admin can allow the user to edit it. */
  bill_office_editable: boolean;
  /** Short name of the listed office's type (CGA, CAFO, …); null for Others. */
  office_type: string | null;
  /** The office that passes this office's bills; null for accounts offices or until chosen. */
  accounting_office: OfficeOption | null;
  /** The user must choose `accounting_office` before using /salary. */
  needs_accounting_office: boolean;
  /** The admin made this user a contact for the offices whose bills their office passes. */
  office_admin: boolean;
  /**
   * Institutional / operation code for T.R. forms. Others users keep the value they set once;
   * empty until entered.
   */
  operation_code: string;
  updated_at: string;
}

/** Optional institutional / operation code (up to 7 digits) printed on T.R. Form 13 / 15. */
/** Office name typed on the T.R. Form. Empty leaves the saved name unchanged. */
export const saveSalaryBillOfficeNameSchema = z.object({
  office_name: z.string().trim().max(200, 'Office name is too long').default(''),
});
export type SaveSalaryBillOfficeNameDto = z.infer<typeof saveSalaryBillOfficeNameSchema>;

export const updateSalaryOperationCodeSchema = z.object({
  operation_code: z
    .string()
    .trim()
    .max(7, 'At most 7 digits')
    .regex(/^\d*$/, 'Use digits only')
    .default(''),
});
export type UpdateSalaryOperationCodeDto = z.infer<typeof updateSalaryOperationCodeSchema>;

export const salaryContactSchema = z.object({
  label: z.string().trim().max(80).default(''),
  number: z
    .string()
    .trim()
    .min(5, 'Contact number is too short')
    .max(30, 'Contact number is too long')
    .regex(/^\+?[\d\s-]+$/, 'Contact number may contain digits, spaces, dashes and a leading +'),
  whatsapp: z.boolean().default(false),
});
export type SalaryContactNumber = z.infer<typeof salaryContactSchema>;

export const updateSalaryContactsSchema = z.object({
  contacts: z.array(salaryContactSchema).max(20),
});
export type UpdateSalaryContactsDto = z.infer<typeof updateSalaryContactsSchema>;

/** Bills are requested and approved in bulks set by the admin. */
export const SALARY_DEFAULT_BULK_SIZE = 50;
export const SALARY_MAX_BULKS_PER_REQUEST = 20;

/** Taka for one arrear bill PDF / T.R. Form paid online when no approved bill is left. */
export const SALARY_DEFAULT_PDF_PRICE = 20;
/** SSLCommerz does not accept payments below ৳10. */
export const SALARY_MIN_PDF_PRICE = 10;

/** Tick-box shown before SSLCommerz for PDF / staff-range payments (admin can edit or turn off). */
export const SALARY_DEFAULT_PAY_CONFIRM_EN =
  'I am using this system for personal convenience and am willing to pay the amount as a system processing fee.';
export const SALARY_DEFAULT_PAY_CONFIRM_BN =
  'আমি ব্যক্তিগত সুবিধার জন্য এই সিস্টেম ব্যবহার করছি এবং সিস্টেম প্রসেসিং ফি হিসেবে নির্ধারিত অর্থ পরিশোধ করতে রাজি।';
export const SALARY_PAY_CONFIRM_MAX = 500;

/**
 * Office staff bill range bought online.
 * Paying `rate` Taka once lets the user bill up to `to` staff (the range maximum).
 * Paying the same range again adds another `to` staff.
 */
export interface SalaryStaffPriceRange {
  from: number;
  to: number;
  /** Flat Taka price for one purchase of this range. */
  rate: number;
}

export const SALARY_DEFAULT_STAFF_PRICE_RANGES: readonly SalaryStaffPriceRange[] = [
  { from: 1, to: 10, rate: 200 },
  { from: 11, to: 50, rate: 750 },
  { from: 51, to: 1000, rate: 10000 },
];

/** How many times one checkout can buy the same staff range. */
export const SALARY_STAFF_RANGE_PACKS_MAX = 20;

/** General arrear / T.R. Form download credits — same range shape as staff (bills instead of employees). */
export type SalaryBillPriceRange = SalaryStaffPriceRange;

export const SALARY_DEFAULT_BILL_PRICE_RANGES: readonly SalaryBillPriceRange[] = [
  { from: 1, to: 10, rate: 20 },
  { from: 11, to: 50, rate: 15 },
  { from: 51, to: 300, rate: 10 },
];

/** Adding a staff employee needs a paid employee place; the user buys places through SSLCommerz. */
export const SALARY_STAFF_PAYMENT_CODE = 'SALARY_STAFF_PAYMENT_REQUIRED';

/** Downloading a general arrear bill needs a prepaid bill credit or admin-approved quota. */
export const SALARY_BILL_PAYMENT_CODE = 'SALARY_BILL_PAYMENT_REQUIRED';

/**
 * Taka per bill for a general-arrear pack of `bills`. Matching range wins; otherwise the nearest
 * range's rate is used. Staff-range purchases use `salaryStaffRangePack` instead.
 */
export function salaryStaffUnitRate(ranges: readonly SalaryStaffPriceRange[], employees: number): number | null {
  if (!Number.isInteger(employees) || employees < 1 || ranges.length === 0) return null;
  const sorted = [...ranges].sort((a, b) => a.from - b.from);
  const exact = sorted.find((r) => employees >= r.from && employees <= r.to);
  if (exact) return exact.rate;
  if (employees < sorted[0]!.from) return sorted[0]!.rate;
  for (let i = sorted.length - 1; i >= 0; i -= 1) {
    if (employees > sorted[i]!.to) return sorted[i]!.rate;
  }
  return sorted[0]!.rate;
}

/** Total Taka for a general-arrear pack, using the same per-unit range rule. */
export function salaryStaffPackPrice(ranges: readonly SalaryStaffPriceRange[], employees: number): number | null {
  const rate = salaryStaffUnitRate(ranges, employees);
  return rate == null ? null : employees * rate;
}

/**
 * One staff-range purchase: price is the range's set amount, capacity is the range maximum.
 * `packs` repeats that purchase (2 packs of 51–100 → 200 staff).
 */
export function salaryStaffRangePack(
  ranges: readonly SalaryStaffPriceRange[],
  from: number,
  to: number,
  packs: number,
): { from: number; to: number; rate: number; packs: number; employees: number; price: number } | null {
  if (!Number.isInteger(from) || !Number.isInteger(to) || !Number.isInteger(packs)) return null;
  if (packs < 1 || packs > SALARY_STAFF_RANGE_PACKS_MAX) return null;
  const range = ranges.find((r) => r.from === from && r.to === to);
  if (!range || range.rate < 1 || range.to < 1) return null;
  return {
    from: range.from,
    to: range.to,
    rate: range.rate,
    packs,
    employees: range.to * packs,
    price: range.rate * packs,
  };
}

/** Taka per bill for a pack of `bills` (same tier rules as staff). */
export function salaryBillUnitRate(ranges: readonly SalaryBillPriceRange[], bills: number): number | null {
  return salaryStaffUnitRate(ranges, bills);
}

/** Total Taka for buying `bills` general-arrear download credits. */
export function salaryBillPackPrice(ranges: readonly SalaryBillPriceRange[], bills: number): number | null {
  return salaryStaffPackPrice(ranges, bills);
}

const staffPriceRangeSchema = z.object({
  from: z.number().int().min(1, 'Ranges start at 1 employee'),
  to: z.number().int().min(1).max(1000, 'Ranges end at 1000 employees'),
  rate: z.number().int().min(1, 'Price must be at least ৳1').max(100_000, 'Price is too large'),
});

function refinePriceRanges(
  ranges: Array<{ from: number; to: number; rate: number }>,
  path: 'staff_price_ranges' | 'bill_price_ranges',
  ctx: z.RefinementCtx,
) {
  const sorted = [...ranges].sort((a, b) => a.from - b.from);
  sorted.forEach((r, i) => {
    if (r.to < r.from) {
      ctx.addIssue({ code: 'custom', path: [path, i], message: `Range ${r.from}–${r.to} ends before it starts` });
    }
    const prev = sorted[i - 1];
    if (prev && r.from <= prev.to) {
      ctx.addIssue({
        code: 'custom',
        path: [path, i],
        message: `Ranges ${prev.from}–${prev.to} and ${r.from}–${r.to} overlap`,
      });
    }
  });
}

/** Online prices: PDF fallback, staff employees by range, and general arrear bills by range. */
export const updateSalaryPayPricesSchema = z
  .object({
    pdf_price: z
      .number()
      .int()
      .min(SALARY_MIN_PDF_PRICE, `Price per PDF must be at least ৳${SALARY_MIN_PDF_PRICE}`)
      .max(100_000, 'Price is too large'),
    staff_price_ranges: z.array(staffPriceRangeSchema).min(1, 'Add at least one range').max(20),
    bill_price_ranges: z.array(staffPriceRangeSchema).min(1, 'Add at least one range').max(20),
  })
  .superRefine((v, ctx) => {
    refinePriceRanges(v.staff_price_ranges, 'staff_price_ranges', ctx);
    refinePriceRanges(v.bill_price_ranges, 'bill_price_ranges', ctx);
  });
export type UpdateSalaryPayPricesDto = z.infer<typeof updateSalaryPayPricesSchema>;

export interface SalaryPayPricesRecord {
  pdf_price: number;
  staff_price_ranges: SalaryStaffPriceRange[];
  bill_price_ranges: SalaryBillPriceRange[];
  updated_at: string | null;
}

/** Confirmation users must tick before paying a PDF charge or a staff price-range pack. */
export const updateSalaryPayConfirmSchema = z.object({
  enabled: z.boolean(),
  confirm_en: z.string().trim().max(SALARY_PAY_CONFIRM_MAX).default(''),
  confirm_bn: z.string().trim().max(SALARY_PAY_CONFIRM_MAX).default(''),
});
export type UpdateSalaryPayConfirmDto = z.infer<typeof updateSalaryPayConfirmSchema>;

export interface SalaryPayConfirmRecord {
  /** When false, payment dialogs skip the confirmation tick-box. */
  enabled: boolean;
  confirm_en: string;
  confirm_bn: string;
  updated_at: string | null;
}

export const updateSalaryBulkSizeSchema = z.object({
  bulk_size: z.number().int().min(1, 'A bulk needs at least 1 bill').max(1000, 'A bulk can have at most 1000 bills'),
  /** Suggested Taka price for one bulk; shown to admins on pending requests. */
  bulk_price: z.number().int().min(0, 'Price cannot be negative').max(10_000_000, 'Price is too large').optional(),
  pdf_price: z
    .number()
    .int()
    .min(SALARY_MIN_PDF_PRICE, `Online price must be at least ৳${SALARY_MIN_PDF_PRICE}`)
    .max(100_000, 'Price is too large')
    .optional(),
});
export type UpdateSalaryBulkSizeDto = z.infer<typeof updateSalaryBulkSizeSchema>;

export interface SalaryBulkSizeRecord {
  bulk_size: number;
  /** Default Taka price per bulk for admin suggestions (0 = no suggestion). */
  bulk_price: number;
  /** Taka per download paid through SSLCommerz. */
  pdf_price: number;
  updated_at: string | null;
}

export const requestSalaryBillsSchema = z.object({
  requested_bulks: z.number().int().min(1).max(SALARY_MAX_BULKS_PER_REQUEST),
  note: z.string().trim().max(500).default(''),
});
export type RequestSalaryBillsDto = z.infer<typeof requestSalaryBillsSchema>;

export const updateSalaryBillAccessSchema = z.object({
  bill_limit: z.number().int().min(0).max(100000),
  bills_used: z.number().int().min(0).max(100000).optional(),
  admin_note: z.string().trim().max(500).optional(),
  /** Taka charged for this approval; added to the user's charged total (admin-only). */
  charge_amount: z.number().int().min(0).max(10_000_000).optional(),
});
export type UpdateSalaryBillAccessDto = z.infer<typeof updateSalaryBillAccessSchema>;

export const rejectSalaryBillRequestSchema = z.object({
  admin_note: z.string().trim().max(500).optional(),
});
export type RejectSalaryBillRequestDto = z.infer<typeof rejectSalaryBillRequestSchema>;

/** Note seen only by admins; never sent to the user. */
export const updateSalaryAdminNoteSchema = z.object({
  admin_note: z.string().trim().max(500),
});
export type UpdateSalaryAdminNoteDto = z.infer<typeof updateSalaryAdminNoteSchema>;

const paymentDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date');

/** Record money received from a user for bill access (admin-only). */
export const recordSalaryPaymentSchema = z.object({
  amount: z.number().int().min(1, 'Enter at least 1').max(10_000_000, 'Amount is too large'),
  /** Bangladesh date the money was received; defaults to today. */
  received_at: paymentDate.optional(),
  note: z.string().trim().max(200).default(''),
});
export type RecordSalaryPaymentDto = z.infer<typeof recordSalaryPaymentSchema>;

/** Set the charged total and the received total for one user (admin-only). */
export const updateSalaryBillingSchema = z
  .object({
    charged_total: z.number().int().min(0).max(10_000_000).optional(),
    received_total: z.number().int().min(0).max(10_000_000).optional(),
  })
  .refine((value) => value.charged_total != null || value.received_total != null, {
    message: 'Enter a charged total or a received total',
  });
export type UpdateSalaryBillingDto = z.infer<typeof updateSalaryBillingSchema>;

export interface SalaryPaymentRecord {
  id: string;
  amount: number;
  /** YYYY-MM-DD (Bangladesh). */
  received_at: string;
  note: string;
}

/** Admin-only money summary for one user's bill access. */
export interface SalaryAccessBilling {
  charged_total: number;
  received_total: number;
  due: number;
  /** Suggested charge for the pending request (`requested_bulks × bulk_price`), or null. */
  suggested_charge: number | null;
  payments: SalaryPaymentRecord[];
}

/** T.R. Form 13 / 15, arrears PDF and office staff T.R. Form 15 downloads (one per employee). */
export interface SalaryPrintStats {
  total: number;
  free: number;
  approved: number;
}

const reportDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use a YYYY-MM-DD date');

/** Date range of a print report, Bangladesh dates; both ends included. Defaults to the last 30 days. */
export const salaryPrintReportQuerySchema = z.object({
  from: reportDate.optional(),
  to: reportDate.optional(),
});
export type SalaryPrintReportQuery = z.infer<typeof salaryPrintReportQuerySchema>;
export const SALARY_PRINT_REPORT_MAX_DAYS = 366;

/** Downloads on one Bangladesh date; a staff T.R. Form 15 counts once per employee. */
export interface SalaryPrintDayRow {
  date: string;
  total: number;
  /** Free single T.R. Form downloads that day. */
  free: number;
  /** Downloads charged to an approved allowance, or otherwise not free. */
  approved: number;
  tr_form_13: number;
  tr_form_15: number;
  staff_tr_form_15: number;
  arrears_pdf: number;
  /** Users who downloaded that day. */
  users: number;
}

export interface SalaryPrintReport {
  from: string;
  to: string;
  /** Downloads in the range. */
  total: number;
  free: number;
  approved: number;
  /** Distinct users who downloaded in the range. */
  users: number;
  /** The same number of days immediately before `from`. */
  previous_total: number;
  previous_free: number;
  previous_approved: number;
  /** Downloads since the start. */
  all_time: number;
  /** Dates with downloads, newest first. */
  days: SalaryPrintDayRow[];
}

/** One user's downloads on a single Bangladesh date. */
export interface SalaryPrintDayUserRow {
  user_id: string;
  name: string;
  phone: string;
  office: string;
  total: number;
  free: number;
  approved: number;
}

export interface SalaryPrintDayDetail {
  date: string;
  total: number;
  free: number;
  approved: number;
  users: SalaryPrintDayUserRow[];
}

export const salaryPrintDayQuerySchema = z.object({
  date: reportDate,
});
export type SalaryPrintDayQuery = z.infer<typeof salaryPrintDayQuerySchema>;

/** One user's prints: today, yesterday (Bangladesh dates), and every print since the start. */
export interface SalaryUserPrintRow {
  user_id: string;
  name: string;
  phone: string;
  office: string;
  today: number;
  yesterday: number;
  total: number;
  /** Prints made with a free T.R. Form. */
  free: number;
  /** Prints charged to an approved bill allowance. */
  approved: number;
}

export interface SalaryUserPrintReport {
  /** Bangladesh date for the Today column. */
  today: string;
  /** Bangladesh date for the Yesterday column. */
  yesterday: string;
  rows: SalaryUserPrintRow[];
  today_total: number;
  yesterday_total: number;
  all_time: number;
  free_total: number;
  approved_total: number;
}

export interface SalaryBillAccessStats {
  all_time: SalaryPrintStats;
  /** Since midnight, Bangladesh time. */
  today: SalaryPrintStats;
  pending_requests: number;
  approved_users: number;
}

export const recordArrearsCalcSchema = z.object({
  grade: z.number().int().min(1).max(20),
  old_pay: z.number().int().min(1),
  months: z.array(z.string().regex(/^\d{4}-\d{2}$/)).min(1).max(60),
  net_total: z.number().finite(),
});
export type RecordArrearsCalcDto = z.infer<typeof recordArrearsCalcSchema>;

export const consumeSalaryBillSchema = recordArrearsCalcSchema.extend({
  kind: z.enum(SALARY_PRINT_KINDS),
  /** Stamp duty taken off the net arrear on the T.R. Form. Omitted means the default ৳10. */
  stamp_duty: z.number().min(0).max(100).optional(),
  /** A validated SSLCommerz ARREAR_BILL payment that covers this download instead of an approved bill. */
  payment_tran_id: z.string().trim().min(6).max(64).optional(),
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
export type ConsumeSalaryBillDto = z.infer<typeof consumeSalaryBillSchema>;

export interface SalaryArrearsCalcInfo {
  free_limit: number;
  free_used: number;
  per_bill: number;
  /** Calculations counted toward the next bill (not downloaded). */
  unprinted: number;
}

export interface SalaryBillRequestInfo {
  pending: boolean;
  /** Null for requests sent before bulks existed. */
  requested_bulks: number | null;
  requested_bills: number | null;
  note: string;
  requested_at: string | null;
}

/** What the signed-in user sees on /salary. */
export interface SalaryBillAccessRecord {
  status: SalaryAccessStatus;
  /** Admins bill without a limit. */
  unlimited: boolean;
  bill_limit: number;
  bills_used: number;
  remaining: number;
  /** True when a bill is left or a free single T.R. Form is still available. */
  can_bill: boolean;
  free_tr_form: SalaryFreeTrFormState;
  /** Free single T.R. Form downloads left; used only when no approved bill is left. */
  free_tr_left: number;
  /** Bills in one bulk. */
  bulk_size: number;
  /** Taka for one download paid online (SSLCommerz) when no approved bill is left. */
  pdf_price: number;
  /** Prepaid bill credits bought online. */
  bill_slots: number;
  /** Prepaid bill credits already used. */
  bill_slots_used: number;
  /** Prepaid general-arrear download credits not used yet. */
  bill_slots_left: number;
  bill_price_ranges: SalaryBillPriceRange[];
  /** Paid staff bill employee places not used yet. */
  staff_slots_left: number;
  staff_price_ranges: SalaryStaffPriceRange[];
  /**
   * Confirmation for online PDF / staff-range payments. `text` is empty when the admin turned the
   * tick-box off; the client then skips the confirm step.
   */
  pay_confirm: { enabled: boolean; text_en: string; text_bn: string };
  calc: SalaryArrearsCalcInfo;
  /** Whether the next arrears calculation is allowed. */
  can_calculate: boolean;
  request: SalaryBillRequestInfo;
  /** The office admins of the user's bill-passing office, or the admin's numbers when it has none. */
  contacts: SalaryContactNumber[];
  contacts_source: 'office' | 'admin';
  /** Bill-passing office whose admins are listed in `contacts`. */
  contact_office: string | null;
}

/** Admins and users the admin has granted bills to; status alone turns `pending` on a new request. */
export function salaryCanSeeDownloads(access: Pick<SalaryBillAccessRecord, 'unlimited' | 'bill_limit'>): boolean {
  return access.unlimited || access.bill_limit > 0;
}

export interface SalaryBillAccessAdminRow {
  user: { id: string; full_name_en: string; email: string; phone: string };
  /** Office chosen on /salary; empty until the user picks one. */
  office_label: string;
  status: SalaryAccessStatus;
  bill_limit: number;
  bills_used: number;
  remaining: number;
  calc: SalaryArrearsCalcInfo;
  free_tr_form: SalaryFreeTrFormState;
  request: SalaryBillRequestInfo;
  /** Seen only by admins. */
  admin_note: string;
  /** Charged / received / due — never sent to the user. */
  billing: SalaryAccessBilling;
  approved_at: string | null;
  last_used_at: string | null;
  updated_at: string;
}

export interface SalaryBillUsageRecord {
  id: string;
  kind: SalaryBillKind;
  grade: number;
  old_pay: number;
  months: string[];
  net_total: number;
  created_at: string;
  /** How this download was covered the first time. */
  source?: 'paid' | 'approved' | 'free' | 'admin';
  payment_tran_id?: string | null;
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
}

export interface SalaryContactsRecord {
  contacts: SalaryContactNumber[];
  updated_at: string | null;
}

/** Employees one user can keep in the office staff arrear bill (active and trashed). */
export const SALARY_MAX_STAFF = 1000;
/** Offices a user prepares staff arrear bills for besides their own; not their registered office. */
export const SALARY_MAX_STAFF_OFFICES = 20;

/**
 * True when editing would change more than 90% of the employee name; the user should trash and add
 * a new employee instead.
 */
export function salaryStaffNameChangeTooLarge(prev: string, next: string): boolean {
  const a = prev.trim().toLowerCase();
  const b = next.trim().toLowerCase();
  if (a === b) return false;
  const maxLen = Math.max(a.length, b.length);
  if (maxLen === 0) return false;
  const dist = levenshtein(a, b);
  return dist / maxLen > 0.9;
}

function levenshtein(a: string, b: string): number {
  const m = a.length;
  const n = b.length;
  const dp = Array.from({ length: m + 1 }, () => new Array<number>(n + 1).fill(0));
  for (let i = 0; i <= m; i++) dp[i]![0] = i;
  for (let j = 0; j <= n; j++) dp[0]![j] = j;
  for (let i = 1; i <= m; i++) {
    for (let j = 1; j <= n; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      dp[i]![j] = Math.min(dp[i - 1]![j]! + 1, dp[i]![j - 1]! + 1, dp[i - 1]![j - 1]! + cost);
    }
  }
  return dp[m]![n]!;
}

const arrearMonth = z.string().regex(/^\d{4}-\d{2}$/);

const staffPayChangeSchema = z
  .object({
    effective_date: z.string(),
    grade: z.number().int().min(1).max(20),
    old_pay: z.number().int().min(1),
    substantive_grade: z.number().int().min(1).max(20).nullable().optional(),
    /**
     * True = re-fixed on NPS 2015 of the new grade; false = continuing benefits.
     * Missing on older records is treated as true.
     */
    nps_2015_fixed: z.boolean().optional(),
  })
  .nullable()
  .default(null);

/** Exceptional fixation / arrears overrides for one staff employee (admin of their own bill). */
export const salaryStaffExceptionalSchema = z
  .object({
    increment_exempt: z.boolean().default(false),
    pay_change: staffPayChangeSchema,
    arrear_start_date: z.string().nullable().default(null),
  })
  .default({ increment_exempt: false, pay_change: null, arrear_start_date: null });

/** One office staff employee; only these details are stored, the arrears are always recalculated. */
export const salaryStaffSchema = z
  .object({
    name: z.string().trim().min(2, 'Enter the employee name').max(120, 'Name is too long'),
    post: z.string().trim().min(2, 'Enter the post').max(120, 'Post is too long'),
    nid: z
      .string()
      .trim()
      .regex(/^(\d{10}|\d{13}|\d{17})?$/, 'NID must be 10, 13 or 17 digits')
      .default(''),
    grade: z.number().int().min(1).max(20),
    old_pay: z.number().int().min(1),
    housing_status: z.enum(['hra_eligible', 'govt_accommodation']),
    hra_area: z.enum(['dhaka', 'major_city', 'other']),
    excess_rr: z.boolean().default(false),
    excess_puja: z.boolean().default(false),
    /** Office added only for the staff arrear bill; null = the user's own office. */
    staff_office_id: officeId.nullable().default(null),
    /**
     * YYYY-MM-DD; required for the initial basic of Grade 7–20. On or after 02-01-2026 there is no
     * 01-07-2026 increment; after 01-07-2026 the arrears start from it.
     */
    joining_date: z.string().nullable().default(null),
    exceptional: salaryStaffExceptionalSchema,
  })
  .superRefine((v, ctx) => {
    if (!NPS_2015[v.grade as PayGrade]?.includes(v.old_pay)) {
      ctx.addIssue({ code: 'custom', path: ['old_pay'], message: 'Choose a basic from the grade scale' });
    }
    if (asksJoiningDate(v.grade, v.old_pay) && !isIsoDate(v.joining_date)) {
      ctx.addIssue({ code: 'custom', path: ['joining_date'], message: 'Enter the joining date of service' });
    }
    const ex = v.exceptional;
    if (ex.arrear_start_date != null && ex.arrear_start_date !== '') {
      if (!isIsoDate(ex.arrear_start_date)) {
        ctx.addIssue({ code: 'custom', path: ['exceptional', 'arrear_start_date'], message: 'Enter a valid arrears start date' });
      } else if (ex.arrear_start_date <= '2026-07-01') {
        ctx.addIssue({
          code: 'custom',
          path: ['exceptional', 'arrear_start_date'],
          message: 'Custom arrears start must be after 01-07-2026',
        });
      }
    }
    if (ex.pay_change) {
      if (!isIsoDate(ex.pay_change.effective_date)) {
        ctx.addIssue({
          code: 'custom',
          path: ['exceptional', 'pay_change', 'effective_date'],
          message: 'Enter the pay-change effective date',
        });
      } else if (ex.pay_change.effective_date < '2026-07-01') {
        ctx.addIssue({
          code: 'custom',
          path: ['exceptional', 'pay_change', 'effective_date'],
          message: 'Pay change must be on or after 01-07-2026',
        });
      }
      const promoGrade = ex.pay_change.grade as PayGrade;
      const fromGrade = v.grade as PayGrade;
      if (!isPayGrade(promoGrade) || promoGrade >= fromGrade) {
        ctx.addIssue({
          code: 'custom',
          path: ['exceptional', 'pay_change', 'grade'],
          message: 'Promotion / higher scale must be an upper grade of the previous grade',
        });
      }
      const fixedOn2015 = ex.pay_change.nps_2015_fixed !== false;
      if (fixedOn2015) {
        const previousBasic = continuingDrawnBasic(
          fromGrade,
          v.old_pay,
          v.joining_date,
          Boolean(ex.increment_exempt),
        );
        const allowed = payChangeDrawnBasics(promoGrade, previousBasic, true);
        if (!allowed.includes(ex.pay_change.old_pay)) {
          ctx.addIssue({
            code: 'custom',
            path: ['exceptional', 'pay_change', 'old_pay'],
            message: 'Choose a basic equal or next higher than the previous basic on the new grade scale',
          });
        }
      }
      // Fixation No: drawn basic is continuing benefits — calculated from the main grade/basic.
      const postSub = ex.pay_change.substantive_grade;
      if (
        asksSubstantiveGrade(promoGrade) &&
        (postSub == null || !substantiveGradeOptions(promoGrade).includes(postSub as PayGrade))
      ) {
        ctx.addIssue({
          code: 'custom',
          path: ['exceptional', 'pay_change', 'substantive_grade'],
          message: 'Select the substantive grade after promotion / higher scale',
        });
      }
    }
  });
export type SalaryStaffDto = z.infer<typeof salaryStaffSchema>;

export interface SalaryStaffRecord extends SalaryStaffDto {
  id: string;
  /** Soft-removed; still counts toward the employee and approved-bill limits. */
  trashed: boolean;
  created_at: string;
  updated_at: string;
}

const staffOfficeKey = officeId.nullable();

export const consumeSalaryStaffBillSchema = z
  .object({
    months: z.array(arrearMonth).min(1).max(60),
    /** Inclusive arrears window. Both dates, or neither. */
    bill_from: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    bill_to: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).optional(),
    /** One office (null = the user's own office). Ignored when `staff_office_ids` is set. */
    staff_office_id: staffOfficeKey.optional(),
    /** Consolidated print: one dedicated T.R. Form 15 per checked office. */
    staff_office_ids: z.array(staffOfficeKey).min(1).max(SALARY_MAX_STAFF_OFFICES + 1).optional(),
  })
  .superRefine((v, ctx) => {
    if (v.staff_office_ids == null && v.staff_office_id === undefined) {
      ctx.addIssue({ code: 'custom', path: ['staff_office_id'], message: 'Choose an office' });
    }
    if ((v.bill_from == null) !== (v.bill_to == null)) {
      ctx.addIssue({ code: 'custom', path: ['bill_from'], message: 'Enter both the from date and the to date' });
    }
  });
export type ConsumeSalaryStaffBillDto = z.infer<typeof consumeSalaryStaffBillSchema>;

export const salaryStaffOfficeSchema = z.object({
  name: z.string().trim().min(3, 'Enter the full office name').max(200, 'Office name is too long'),
});
export type SalaryStaffOfficeDto = z.infer<typeof salaryStaffOfficeSchema>;

export interface SalaryStaffOfficeRecord {
  id: string;
  name: string;
  created_at: string;
  updated_at: string;
}
