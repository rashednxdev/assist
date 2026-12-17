/**
 * Form 21 (TR) expense-bill calculation — all money in integer paisa.
 * Rates are rational rateNum/rateDen (15% → 15/100 or 150000/1000000).
 */

export type Form21CalcBasis = 'FULL_TOTAL' | 'SELECTED_SUBHEADS' | 'AFTER_VAT';
export type Form21VatMode = 'INCLUSIVE' | 'EXCLUSIVE' | 'NONE';
export type Form21Rounding = 'HALF_UP' | 'FLOOR' | 'CEIL';

export interface Form21ExpenseRowInput {
  subheadId: string;
  amountPaisa: number;
  vatApplicable: boolean;
}

export interface Form21DeductionRuleInput {
  id: string;
  code: string;
  nameBn: string;
  /** Exclusive: amount = round(base * rateNum / rateDen). Inclusive VAT: round(base * rateNum / (rateDen + rateNum)). */
  rateNum: number;
  rateDen: number;
  calcBasis: Form21CalcBasis;
  vatMode: Form21VatMode;
  calcOrder: number;
  linkedSubheadIds: string[];
  unverified?: boolean;
  effectiveFrom?: string;
  effectiveTo?: string | null;
  sourceRef?: string;
}

export interface Form21CalcConfig {
  rounding: Form21Rounding;
}

export interface Form21DeductionResult {
  ruleId: string;
  code: string;
  nameBn: string;
  calcBasis: Form21CalcBasis;
  vatMode: Form21VatMode;
  rateNum: number;
  rateDen: number;
  basePaisa: number;
  amountPaisa: number;
  unverified: boolean;
  sourceRef?: string;
}

export interface Form21BudgetInput {
  allocationPaisa: number;
  previousCumulativePaisa: number;
}

export interface Form21BudgetResult {
  previousCumulativePaisa: number;
  thisBillPayablePaisa: number;
  newCumulativePaisa: number;
  remainingPaisa: number;
  overflow: boolean;
}

export interface Form21BillCalcResult {
  grossTotalPaisa: number;
  deductions: Form21DeductionResult[];
  exclusiveVatPaisa: number;
  payableTotalPaisa: number;
  totalDeductionsPaisa: number;
  netPayablePaisa: number;
  budget: Form21BudgetResult;
}

const DEFAULT_CONFIG: Form21CalcConfig = { rounding: 'HALF_UP' };

export function roundPaisa(numerator: bigint, denominator: bigint, mode: Form21Rounding): number {
  if (denominator === 0n) throw new Error('Division by zero in paisa rounding');
  const neg = numerator < 0n;
  const n = neg ? -numerator : numerator;
  const q = n / denominator;
  const r = n % denominator;
  let out = q;
  if (mode === 'CEIL') out = r === 0n ? q : q + 1n;
  else if (mode === 'HALF_UP') out = r * 2n >= denominator ? q + 1n : q;
  const signed = neg ? -out : out;
  if (signed > BigInt(Number.MAX_SAFE_INTEGER) || signed < BigInt(Number.MIN_SAFE_INTEGER)) {
    throw new Error('Paisa amount exceeds safe integer range');
  }
  return Number(signed);
}

export function percentOf(basePaisa: number, rateNum: number, rateDen: number, rounding: Form21Rounding): number {
  if (basePaisa === 0 || rateNum === 0) return 0;
  if (rateDen <= 0) throw new Error('rateDen must be positive');
  return roundPaisa(BigInt(basePaisa) * BigInt(rateNum), BigInt(rateDen), rounding);
}

export function inclusiveVat(basePaisa: number, rateNum: number, rateDen: number, rounding: Form21Rounding): number {
  if (basePaisa === 0 || rateNum === 0) return 0;
  if (rateDen <= 0) throw new Error('rateDen must be positive');
  return roundPaisa(BigInt(basePaisa) * BigInt(rateNum), BigInt(rateDen) + BigInt(rateNum), rounding);
}

/** Convert a percent (e.g. 15 or 8.0275) to rateNum/rateDen with 4 decimal places. */
export function rateFromPercent(percent: number): { rateNum: number; rateDen: number } {
  return { rateNum: Math.round(percent * 10_000), rateDen: 1_000_000 };
}

export function percentFromRate(rateNum: number, rateDen: number): number {
  if (rateDen === 0) return 0;
  return (rateNum / rateDen) * 100;
}

export function ruleActiveOnDate(rule: Form21DeductionRuleInput, billDateIso: string): boolean {
  if (rule.effectiveFrom && billDateIso < rule.effectiveFrom) return false;
  if (rule.effectiveTo && billDateIso > rule.effectiveTo) return false;
  return true;
}

function sumRows(rows: Form21ExpenseRowInput[]): number {
  return rows.reduce((s, r) => s + r.amountPaisa, 0);
}

function selectedBase(rows: Form21ExpenseRowInput[], linked: string[]): number {
  if (linked.length === 0) return 0;
  const set = new Set(linked);
  return rows.filter((r) => set.has(r.subheadId)).reduce((s, r) => s + r.amountPaisa, 0);
}

function resolveBase(
  basis: Form21CalcBasis,
  gross: number,
  rows: Form21ExpenseRowInput[],
  rule: Form21DeductionRuleInput,
  vatSoFar: number,
): number {
  if (basis === 'FULL_TOTAL') return gross;
  if (basis === 'SELECTED_SUBHEADS') return selectedBase(rows, rule.linkedSubheadIds);
  return Math.max(0, gross - vatSoFar);
}

export function calculateForm21Bill(
  rows: Form21ExpenseRowInput[],
  rules: Form21DeductionRuleInput[],
  budget: Form21BudgetInput,
  billDateIso: string,
  config: Form21CalcConfig = DEFAULT_CONFIG,
): Form21BillCalcResult {
  const grossTotalPaisa = sumRows(rows);
  const active = rules
    .filter((r) => ruleActiveOnDate(r, billDateIso))
    .slice()
    .sort((a, b) => a.calcOrder - b.calcOrder || a.id.localeCompare(b.id));

  const deductions: Form21DeductionResult[] = [];
  let vatSoFar = 0;
  let exclusiveVatPaisa = 0;

  for (const rule of active) {
    const basePaisa = resolveBase(rule.calcBasis, grossTotalPaisa, rows, rule, vatSoFar);
    let amountPaisa = 0;
    if (rule.vatMode === 'INCLUSIVE') {
      amountPaisa = inclusiveVat(basePaisa, rule.rateNum, rule.rateDen, config.rounding);
      vatSoFar += amountPaisa;
    } else if (rule.vatMode === 'EXCLUSIVE') {
      amountPaisa = percentOf(basePaisa, rule.rateNum, rule.rateDen, config.rounding);
      exclusiveVatPaisa += amountPaisa;
      vatSoFar += amountPaisa;
    } else {
      amountPaisa = percentOf(basePaisa, rule.rateNum, rule.rateDen, config.rounding);
    }
    deductions.push({
      ruleId: rule.id,
      code: rule.code,
      nameBn: rule.nameBn,
      calcBasis: rule.calcBasis,
      vatMode: rule.vatMode,
      rateNum: rule.rateNum,
      rateDen: rule.rateDen,
      basePaisa,
      amountPaisa,
      unverified: Boolean(rule.unverified),
      sourceRef: rule.sourceRef,
    });
  }

  const payableTotalPaisa = grossTotalPaisa + exclusiveVatPaisa;
  const totalDeductionsPaisa = deductions.reduce((s, d) => s + d.amountPaisa, 0);
  const netPayablePaisa = payableTotalPaisa - totalDeductionsPaisa;
  const newCumulativePaisa = budget.previousCumulativePaisa + payableTotalPaisa;
  const remainingPaisa = budget.allocationPaisa - newCumulativePaisa;

  return {
    grossTotalPaisa,
    deductions,
    exclusiveVatPaisa,
    payableTotalPaisa,
    totalDeductionsPaisa,
    netPayablePaisa,
    budget: {
      previousCumulativePaisa: budget.previousCumulativePaisa,
      thisBillPayablePaisa: payableTotalPaisa,
      newCumulativePaisa,
      remainingPaisa,
      overflow: remainingPaisa < 0,
    },
  };
}

export function formatPaisaAscii(paisa: number): string {
  const neg = paisa < 0;
  const n = Math.abs(paisa);
  const taka = Math.floor(n / 100);
  const p = n % 100;
  return `${neg ? '-' : ''}${taka}.${String(p).padStart(2, '0')}`;
}

const BN_0_99 = [
  'শূন্য', 'এক', 'দুই', 'তিন', 'চার', 'পাঁচ', 'ছয়', 'সাত', 'আট', 'নয়',
  'দশ', 'এগারো', 'বারো', 'তেরো', 'চৌদ্দ', 'পনেরো', 'ষোলো', 'সতেরো', 'আঠারো', 'উনিশ',
  'বিশ', 'একুশ', 'বাইশ', 'তেইশ', 'চব্বিশ', 'পঁচিশ', 'ছাব্বিশ', 'সাতাশ', 'আটাশ', 'ঊনত্রিশ',
  'ত্রিশ', 'একত্রিশ', 'বত্রিশ', 'তেত্রিশ', 'চৌত্রিশ', 'পঁয়ত্রিশ', 'ছত্রিশ', 'সাঁইত্রিশ', 'আটত্রিশ', 'ঊনচল্লিশ',
  'চল্লিশ', 'একচল্লিশ', 'বিয়াল্লিশ', 'তেতাল্লিশ', 'চুয়াল্লিশ', 'পঁয়তাল্লিশ', 'ছেচল্লিশ', 'সাতচল্লিশ', 'আটচল্লিশ', 'ঊনপঞ্চাশ',
  'পঞ্চাশ', 'একান্ন', 'বাহান্ন', 'তিপ্পান্ন', 'চুয়ান্ন', 'পঞ্চান্ন', 'ছাপ্পান্ন', 'সাতান্ন', 'আটান্ন', 'ঊনষাট',
  'ষাট', 'একষট্টি', 'বাষট্টি', 'তেষট্টি', 'চৌষট্টি', 'পঁয়ষট্টি', 'ছেষট্টি', 'সাতষট্টি', 'আটষট্টি', 'ঊনসত্তর',
  'সত্তর', 'একাত্তর', 'বাহাত্তর', 'তিয়াত্তর', 'চুয়াত্তর', 'পঁচাত্তর', 'ছিয়াত্তর', 'সাতাত্তর', 'আটাত্তর', 'ঊনআশি',
  'আশি', 'একাশি', 'বিরাশি', 'তিরাশি', 'চুরাশি', 'পঁচাশি', 'ছিয়াশি', 'সাতাশি', 'আটাশি', 'ঊননব্বই',
  'নব্বই', 'একানব্বই', 'বিরানব্বই', 'তিরানব্বই', 'চুরানব্বই', 'পঁচানব্বই', 'ছিয়ানব্বই', 'সাতানব্বই', 'আটানব্বই', 'নিরানব্বই',
] as const;

function bnBelow1000(n: number): string {
  const hundreds = Math.floor(n / 100);
  const rest = n % 100;
  const parts: string[] = [];
  if (hundreds) parts.push(`${BN_0_99[hundreds]}শত`);
  if (rest) parts.push(BN_0_99[rest]!);
  return parts.join(' ');
}

function bnGroup(n: number): string {
  if (n === 0) return '';
  const parts: string[] = [];
  const crores = Math.floor(n / 10_000_000);
  const lakhs = Math.floor((n % 10_000_000) / 100_000);
  const thousands = Math.floor((n % 100_000) / 1000);
  const rest = n % 1000;
  if (crores) parts.push(`${bnGroup(crores)} কোটি`);
  if (lakhs) parts.push(`${bnBelow1000(lakhs)} লক্ষ`);
  if (thousands) parts.push(`${bnBelow1000(thousands)} হাজার`);
  if (rest) parts.push(bnBelow1000(rest));
  return parts.join(' ');
}

export function takaPaisaInWordsBn(paisa: number): string {
  const neg = paisa < 0;
  const n = Math.abs(paisa);
  const taka = Math.floor(n / 100);
  const p = n % 100;
  const words = taka === 0 ? BN_0_99[0] : bnGroup(taka);
  const paisaText = p ? ` ${BN_0_99[p]} পয়সা` : '';
  return `${neg ? 'ঋণাত্মক ' : ''}${words} টাকা${paisaText} মাত্র`;
}

export const FORM21_ACCEPTANCE = {
  grossPaisa: 9_250_000,
  vatPaisa: 502_174,
  totalDeductionsPaisa: 1_204_416,
  netPayablePaisa: 8_045_584,
  previousCumulativePaisa: 101_769_500,
  newCumulativePaisa: 111_019_500,
  remainingPaisa: 1_488_898_0500,
  allocationPaisa: 1_500_000_0000,
} as const;

/**
 * Seed inputs that reproduce FORM21_ACCEPTANCE.
 * Income-tax uses exact fraction 702242/8747826 of AFTER_VAT (≈ 8.027512%) — marked unverified.
 */
export function acceptanceBillInputs(): {
  rows: Form21ExpenseRowInput[];
  rules: Form21DeductionRuleInput[];
  budget: Form21BudgetInput;
  billDateIso: string;
} {
  const shVatA = 'sh-vat-a';
  const shVatB = 'sh-vat-b';
  const shNoVat = 'sh-novat';
  return {
    rows: [
      { subheadId: shVatA, amountPaisa: 2_000_000, vatApplicable: true },
      { subheadId: shVatB, amountPaisa: 1_850_000, vatApplicable: true },
      { subheadId: shNoVat, amountPaisa: 5_400_000, vatApplicable: false },
    ],
    rules: [
      {
        id: 'rule-vat',
        code: 'VAT',
        nameBn: 'দেশজ পণ্য ও সেবার ওপর ভ্যাট',
        rateNum: 15,
        rateDen: 100,
        calcBasis: 'SELECTED_SUBHEADS',
        vatMode: 'INCLUSIVE',
        calcOrder: 1,
        linkedSubheadIds: [shVatA, shVatB],
        sourceRef: 'মূসক আইন',
      },
      {
        id: 'rule-it',
        code: 'IT',
        nameBn: 'ব্যক্তি কর্তৃক দেয় আয়কর',
        rateNum: 702_242,
        rateDen: 8_747_826,
        calcBasis: 'AFTER_VAT',
        vatMode: 'NONE',
        calcOrder: 2,
        linkedSubheadIds: [],
        unverified: true,
        sourceRef: 'আয়কর অধ্যাদেশ (যাচাই করা হয়নি)',
      },
    ],
    budget: {
      allocationPaisa: FORM21_ACCEPTANCE.allocationPaisa,
      previousCumulativePaisa: FORM21_ACCEPTANCE.previousCumulativePaisa,
    },
    billDateIso: '2025-06-15',
  };
}
