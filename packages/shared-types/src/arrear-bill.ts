/**
 * Dynamic arrear / recovery bill (বকেয়া বিল / অতিরিক্ত গৃহীত).
 *
 * Matches the office Excel statement:
 * - Fiscal-year rows (to 30 June, then 01 July–30 June)
 * - Columns: period, months, days, basic / house rent / special benefit
 *   each with entitled, drawn, monthly difference, period arrear
 * - Period arrear = monthly difference × (months + days/30)
 *
 * Reuses NPS 2015 / 2026 tables, 3-phase 2026 fixation, and 2015 HRA rates.
 */

import {
  NPS_2015,
  NPS_2026,
  PAY_GRADES,
  calculateHouseRentAllowance,
  calculateSalary2026,
  isIsoDate,
  isPayGrade,
  salaryPhaseForDate,
  specialAllowanceAmount,
  specialAllowanceRate,
  type HraArea,
  type HousingStatus,
  type PayGrade,
  type SalaryPhase,
} from './salary-2026.js';

export const ARREAR_BILL_NPS_2026_START = '2026-07-01';
export const ARREAR_BILL_PHASE2_START = '2027-01-01';
export const ARREAR_BILL_PHASE3_START = '2027-07-01';
/** Special benefit starts on this date. Earlier periods pay none. */
export const ARREAR_BILL_SPECIAL_START = '2023-07-01';
/** Through this date, every grade gets 5% with a ৳1000 monthly minimum. */
export const ARREAR_BILL_SPECIAL_FLAT_END = '2025-06-30';
/** From this date, grade 1–9 get 10% and grade 10–20 get 15%. */
export const ARREAR_BILL_SPECIAL_GRADE_START = '2025-07-01';
export const ARREAR_BILL_SPECIAL_FLAT_RATE = 0.05;
export const ARREAR_BILL_SPECIAL_FLAT_MINIMUM = 1000;
/** Default মন্তব্য for a row that starts on 01 July. The user can still change it. */
export const ARREAR_BILL_JULY_REMARK = 'বার্ষিক ইনক্রিমেন্ট';

export type ArrearBillScale = '2015' | '2026';
export type ArrearBillRowSource = 'auto' | 'split' | 'hra';

export interface ArrearBillDuration {
  months: number;
  days: number;
}

export interface ArrearBillPeriod {
  from: string;
  to: string;
}

export interface ArrearBillEmployee {
  name: string;
  designation: string;
  office: string;
  subject: string;
  nid?: string;
}

export interface ArrearBillSetup {
  start_date: string;
  end_date: string;
  entitled_grade: PayGrade;
  drawn_grade: PayGrade;
  entitled_basic: number;
  drawn_basic: number;
  housing_status: HousingStatus;
  hra_area: HraArea;
  /** Kept for older callers. Special benefit now follows the statutory date windows. */
  special_rate_percent?: number | null;
  increment_exempt?: boolean;
  joining_date?: string | null;
  /**
   * NPS 2015 entitled / drawn basic on 30-06-2026.
   * Required when the bill starts on or after 01-07-2026.
   */
  entitled_basic_30_06_2026?: number | null;
  drawn_basic_30_06_2026?: number | null;
}

export interface ArrearBillDraftRow {
  id: string;
  from: string;
  to: string;
  source: ArrearBillRowSource;
  parent_id?: string | null;
  entitled_grade?: PayGrade | null;
  drawn_grade?: PayGrade | null;
  entitled_basic?: number | null;
  drawn_basic?: number | null;
  /** When true, cascade keeps this row’s basics and continues from them. */
  pay_locked?: boolean;
  hra_area?: HraArea | null;
  housing_status?: HousingStatus | null;
  /** When true, later default-area changes leave this row’s location alone. */
  hra_area_locked?: boolean;
  remarks?: string;
  /** When true, a 01 July auto remark is left as the user set it. */
  remarks_locked?: boolean;
}

export interface ArrearBillMoneyBlock {
  entitled: number;
  drawn: number;
  difference: number;
  arrear: number;
}

export interface ArrearBillComputedRow {
  id: string;
  from: string;
  to: string;
  source: ArrearBillRowSource;
  parent_id: string | null;
  period_label: string;
  months: number;
  days: number;
  duration_factor: number;
  entitled_grade: PayGrade;
  drawn_grade: PayGrade;
  entitled_scale: ArrearBillScale;
  drawn_scale: ArrearBillScale;
  entitled_basic: number;
  drawn_basic: number;
  phase: SalaryPhase | null;
  housing_status: HousingStatus;
  hra_area: HraArea;
  hra_rate_percent_entitled: number;
  hra_rate_percent_drawn: number;
  special_rate_percent: number;
  basic: ArrearBillMoneyBlock;
  house_rent: ArrearBillMoneyBlock;
  special: ArrearBillMoneyBlock;
  row_total: number;
  remarks: string;
  pay_locked: boolean;
}

export interface ArrearBillResult {
  employee: ArrearBillEmployee;
  setup: ArrearBillSetup;
  rows: ArrearBillComputedRow[];
  total_basic_arrear: number;
  total_house_rent_arrear: number;
  total_special_arrear: number;
  net_amount: number;
  /** Positive = arrear payable; negative = recovery. */
  settlement: 'arrear' | 'recovery' | 'nil';
}

const ISO_DATE_RE = /^(\d{4})-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function parseIso(iso: string): { y: number; m: number; d: number } {
  const match = ISO_DATE_RE.exec(iso);
  if (!match) throw new Error(`Invalid date ${iso}`);
  return { y: Number(match[1]), m: Number(match[2]), d: Number(match[3]) };
}

function toIso(y: number, m: number, d: number): string {
  return `${y}-${pad2(m)}-${pad2(d)}`;
}

export function arrearBillDaysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

export function isArrearBillIsoDate(value: string | null | undefined): value is string {
  if (!value || !isIsoDate(value)) return false;
  const { y, m, d } = parseIso(value);
  return d <= arrearBillDaysInMonth(y, m);
}

export function addArrearBillDays(iso: string, days: number): string {
  const { y, m, d } = parseIso(iso);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  return toIso(dt.getUTCFullYear(), dt.getUTCMonth() + 1, dt.getUTCDate());
}

export function compareArrearBillDates(a: string, b: string): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

function lastDayOfMonth(iso: string): string {
  const { y, m } = parseIso(iso);
  return toIso(y, m, arrearBillDaysInMonth(y, m));
}

function fiscalYearEndOnOrAfter(iso: string): string {
  const { y, m } = parseIso(iso);
  const year = m <= 6 ? y : y + 1;
  return `${year}-06-30`;
}

function roundMoney(amount: number): number {
  return Math.round(amount * 100) / 100;
}

function formatPeriodLabel(from: string, to: string): string {
  const a = parseIso(from);
  const b = parseIso(to);
  const left = `${pad2(a.d)}-${pad2(a.m)}-${String(a.y).slice(2)}`;
  const right = `${pad2(b.d)}-${pad2(b.m)}-${String(b.y).slice(2)}`;
  return `${left} থেকে ${right}`;
}

/**
 * Inclusive months + leftover calendar days.
 * Full months run from the 1st through the last day of that month.
 * Example: 30-10-2023 → 30-06-2024 = 8 months 2 days.
 */
export function arrearBillDuration(from: string, to: string): ArrearBillDuration {
  if (!isArrearBillIsoDate(from) || !isArrearBillIsoDate(to) || from > to) {
    throw new Error('Enter a valid start and end date');
  }
  let months = 0;
  let days = 0;
  let cursor = from;
  while (cursor <= to) {
    const monthEnd = lastDayOfMonth(cursor);
    const pieceEnd = monthEnd < to ? monthEnd : to;
    const startDay = parseIso(cursor).d;
    const endDay = parseIso(pieceEnd).d;
    const dim = parseIso(monthEnd).d;
    if (startDay === 1 && endDay === dim && pieceEnd === monthEnd) {
      months += 1;
    } else {
      days += endDay - startDay + 1;
    }
    cursor = addArrearBillDays(pieceEnd, 1);
  }
  return { months, days };
}

export function arrearBillDurationFactor(duration: ArrearBillDuration): number {
  return duration.months + duration.days / 30;
}

/** Next 30 June on or after `iso`, used as the first fiscal cut. */
export function nearestFiscalYearEnd(iso: string): string {
  return fiscalYearEndOnOrAfter(iso);
}

function phaseCutsInside(from: string, to: string): string[] {
  const cuts: string[] = [];
  for (const cut of [
    ARREAR_BILL_SPECIAL_START,
    ARREAR_BILL_SPECIAL_GRADE_START,
    ARREAR_BILL_NPS_2026_START,
    ARREAR_BILL_PHASE2_START,
    ARREAR_BILL_PHASE3_START,
  ]) {
    if (cut > from && cut <= to) cuts.push(cut);
  }
  return cuts;
}

type SpecialWindow = 'none' | 'flat5' | 'grade';

function specialWindow(iso: string): SpecialWindow {
  if (iso < ARREAR_BILL_SPECIAL_START) return 'none';
  if (iso <= ARREAR_BILL_SPECIAL_FLAT_END) return 'flat5';
  return 'grade';
}

/**
 * Special-benefit rate on `iso`.
 * Before 01-07-2023: none. 01-07-2023 to 30-06-2025: 5% for every grade.
 * From 01-07-2025: 10% for grades 1–9 and 15% for grades 10–20, including after NPS 2026 starts.
 */
export function arrearBillSpecialRate(iso: string, grade: PayGrade): number {
  if (!isArrearBillIsoDate(iso)) throw new Error('Enter a valid date');
  if (!isPayGrade(grade)) throw new Error('Grade must be between 1 and 20');
  const window = specialWindow(iso);
  if (window === 'none') return 0;
  if (window === 'flat5') return ARREAR_BILL_SPECIAL_FLAT_RATE;
  return specialAllowanceRate(grade);
}

/** Monthly special benefit. The 5% band is at least ৳1000; 15% keeps the existing ৳1500 floor. */
export function arrearBillSpecialAmount(basic: number, rate: number): number {
  if (!Number.isFinite(basic) || rate <= 0) return 0;
  const amount = Math.round(basic * rate);
  if (Math.round(rate * 100) === 5 && amount < ARREAR_BILL_SPECIAL_FLAT_MINIMUM) {
    return ARREAR_BILL_SPECIAL_FLAT_MINIMUM;
  }
  return specialAllowanceAmount(basic, rate);
}

/**
 * Split [start, end] into fiscal-year rows, then split again at
 * 01-07-2026, 01-01-2027 and 01-07-2027 when those dates fall inside a row.
 */
export function generateArrearBillPeriods(start: string, end: string): ArrearBillPeriod[] {
  if (!isArrearBillIsoDate(start) || !isArrearBillIsoDate(end) || start > end) {
    throw new Error('Enter a valid start and end date');
  }
  const periods: ArrearBillPeriod[] = [];
  let cursor = start;
  while (cursor <= end) {
    const fyEnd = fiscalYearEndOnOrAfter(cursor);
    let periodEnd = fyEnd < end ? fyEnd : end;
    const cuts = phaseCutsInside(cursor, periodEnd);
    if (cuts.length > 0) {
      periodEnd = addArrearBillDays(cuts[0]!, -1);
    }
    periods.push({ from: cursor, to: periodEnd });
    cursor = addArrearBillDays(periodEnd, 1);
  }
  return periods;
}

export function gradesForNps2015Basic(basic: number): PayGrade[] {
  const amount = Math.round(Number(basic));
  return PAY_GRADES.filter((grade) => NPS_2015[grade].includes(amount));
}

export function isNps2015Step(grade: PayGrade, basic: number): boolean {
  return NPS_2015[grade].includes(Math.round(Number(basic)));
}

export function nextNps2015Step(grade: PayGrade, basic: number, incrementExempt = false): number {
  const scale = NPS_2015[grade];
  const amount = Math.round(Number(basic));
  const index = scale.indexOf(amount);
  if (index < 0) throw new Error(`Basic ${amount} is not a stage on Grade ${grade} of NPS 2015`);
  if (incrementExempt || index >= scale.length - 1) return amount;
  return scale[index + 1]!;
}

export function nextNps2026Step(grade: PayGrade, basic: number, incrementExempt = false): number {
  const scale = NPS_2026[grade];
  const amount = Math.round(Number(basic));
  if (incrementExempt) return amount;
  const index = scale.indexOf(amount);
  if (index >= 0) return index >= scale.length - 1 ? amount : scale[index + 1]!;
  for (const step of scale) {
    if (step > amount) return step;
  }
  return scale[scale.length - 1]!;
}

export function arrearBillPhaseForDate(iso: string): SalaryPhase | null {
  if (iso < ARREAR_BILL_NPS_2026_START) return null;
  return salaryPhaseForDate(iso);
}

export function convertToNps2026Basic(input: {
  grade: PayGrade;
  basic_30_06_2026: number;
  phase: SalaryPhase;
  joining_date?: string | null;
  increment_exempt?: boolean;
}): number {
  return calculateSalary2026({
    grade: input.grade,
    old_pay: input.basic_30_06_2026,
    phase: input.phase,
    joining_date: input.joining_date,
    increment_exempt: input.increment_exempt,
  }).new_pay;
}

function moneyBlock(entitled: number, drawn: number, factor: number): ArrearBillMoneyBlock {
  const difference = roundMoney(entitled - drawn);
  return {
    entitled: roundMoney(entitled),
    drawn: roundMoney(drawn),
    difference,
    arrear: roundMoney(difference * factor),
  };
}

function hraAmount(basic: number, housing: HousingStatus, area: HraArea): { amount: number; rate: number } {
  if (housing === 'govt_accommodation') return { amount: 0, rate: 0 };
  const hra = calculateHouseRentAllowance(basic, area);
  return { amount: hra.amount, rate: hra.rate_percent };
}

function assertSpecialWindow(row: ArrearBillDraftRow): void {
  if (specialWindow(row.from) !== specialWindow(row.to)) {
    throw new Error('Split the row where the special-benefit rate changes');
  }
}

function assertSetup(setup: ArrearBillSetup): void {
  if (!isArrearBillIsoDate(setup.start_date) || !isArrearBillIsoDate(setup.end_date)) {
    throw new Error('Enter a valid start and end date');
  }
  if (setup.start_date > setup.end_date) throw new Error('Start date must be on or before the end date');
  if (!isPayGrade(setup.entitled_grade) || !isPayGrade(setup.drawn_grade)) {
    throw new Error('Grade must be between 1 and 20');
  }
  if (setup.start_date < ARREAR_BILL_NPS_2026_START) {
    if (!isNps2015Step(setup.entitled_grade, setup.entitled_basic)) {
      throw new Error(`Entitled basic ${setup.entitled_basic} is not a stage on Grade ${setup.entitled_grade} of NPS 2015`);
    }
    if (!isNps2015Step(setup.drawn_grade, setup.drawn_basic)) {
      throw new Error(`Drawn basic ${setup.drawn_basic} is not a stage on Grade ${setup.drawn_grade} of NPS 2015`);
    }
  } else {
    const entitled30 = setup.entitled_basic_30_06_2026 ?? setup.entitled_basic;
    const drawn30 = setup.drawn_basic_30_06_2026 ?? setup.drawn_basic;
    if (!isNps2015Step(setup.entitled_grade, entitled30)) {
      throw new Error('Enter the NPS 2015 entitled basic as on 30-06-2026');
    }
    if (!isNps2015Step(setup.drawn_grade, drawn30)) {
      throw new Error('Enter the NPS 2015 drawn basic as on 30-06-2026');
    }
  }
}

export function draftRowsFromPeriods(
  periods: ArrearBillPeriod[],
  setup: ArrearBillSetup,
): ArrearBillDraftRow[] {
  return applyArrearBillJulyRemarks(
    periods.map((period, index) => ({
      id: `auto-${index + 1}-${period.from}`,
      from: period.from,
      to: period.to,
      source: 'auto' as const,
      hra_area: setup.hra_area,
      housing_status: setup.housing_status,
    })),
  );
}

/** Rows that start on 01 July get বার্ষিক ইনক্রিমেন্ট until the user changes মন্তব্য. */
export function applyArrearBillJulyRemarks(rows: ArrearBillDraftRow[]): ArrearBillDraftRow[] {
  return rows.map((row) => {
    if (row.remarks_locked) return row;
    if (row.from.slice(5) === '07-01') {
      return row.remarks === ARREAR_BILL_JULY_REMARK ? row : { ...row, remarks: ARREAR_BILL_JULY_REMARK };
    }
    if (row.remarks === ARREAR_BILL_JULY_REMARK) return { ...row, remarks: '' };
    return row;
  });
}

function rowCovers(row: ArrearBillDraftRow, iso: string): boolean {
  return row.from <= iso && iso <= row.to;
}

function previousRow(rows: ArrearBillDraftRow[], index: number): ArrearBillDraftRow | null {
  return index > 0 ? rows[index - 1]! : null;
}

/**
 * Fill entitled / drawn basics in cascade, then compute Excel-style amounts.
 * User-locked or overridden basics become the new cascade origin.
 */
export function calculateArrearBill(
  employee: ArrearBillEmployee,
  setup: ArrearBillSetup,
  draftRows?: ArrearBillDraftRow[] | null,
): ArrearBillResult {
  assertSetup(setup);
  const rows = (draftRows && draftRows.length > 0
    ? [...draftRows]
    : draftRowsFromPeriods(generateArrearBillPeriods(setup.start_date, setup.end_date), setup)
  ).sort((a, b) => compareArrearBillDates(a.from, b.from) || compareArrearBillDates(a.to, b.to));

  if (rows.length === 0) throw new Error('Add at least one period row');
  if (rows[0]!.from !== setup.start_date || rows[rows.length - 1]!.to !== setup.end_date) {
    throw new Error('Period rows must cover the selected start and end dates');
  }
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    if (!isArrearBillIsoDate(row.from) || !isArrearBillIsoDate(row.to) || row.from > row.to) {
      throw new Error('Each row needs a valid date range');
    }
    if (i > 0 && row.from !== addArrearBillDays(rows[i - 1]!.to, 1)) {
      throw new Error('Period rows must be consecutive with no gaps or overlaps');
    }
  }

  const incrementExempt = Boolean(setup.increment_exempt);
  let entitledGrade = setup.entitled_grade;
  let drawnGrade = setup.drawn_grade;
  let entitledScale: ArrearBillScale = setup.start_date < ARREAR_BILL_NPS_2026_START ? '2015' : '2026';
  let drawnScale: ArrearBillScale = '2015';
  let entitledBasic =
    setup.start_date < ARREAR_BILL_NPS_2026_START
      ? Math.round(setup.entitled_basic)
      : Math.round(setup.entitled_basic_30_06_2026 ?? setup.entitled_basic);
  let drawnBasic =
    setup.start_date < ARREAR_BILL_NPS_2026_START
      ? Math.round(setup.drawn_basic)
      : Math.round(setup.drawn_basic_30_06_2026 ?? setup.drawn_basic);

  let entitled2015On30Jun = setup.start_date > '2026-06-30'
    ? Math.round(setup.entitled_basic_30_06_2026 ?? setup.entitled_basic)
    : entitledBasic;
  let drawn2015On30Jun = setup.start_date > '2026-06-30'
    ? Math.round(setup.drawn_basic_30_06_2026 ?? setup.drawn_basic)
    : drawnBasic;

  const computed: ArrearBillComputedRow[] = [];

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i]!;
    const prev = previousRow(rows, i);
    if (row.entitled_grade && isPayGrade(row.entitled_grade)) entitledGrade = row.entitled_grade;
    if (row.drawn_grade && isPayGrade(row.drawn_grade)) drawnGrade = row.drawn_grade;

    const startsFiscalYear = row.from.endsWith('-07-01');
    const startsPhase2 = row.from === ARREAR_BILL_PHASE2_START;
    const startsNps2026 = row.from === ARREAR_BILL_NPS_2026_START;
    const phase = arrearBillPhaseForDate(row.from);

    if (i === 0 && setup.start_date >= ARREAR_BILL_NPS_2026_START) {
      entitledScale = '2026';
      entitledBasic = convertToNps2026Basic({
        grade: entitledGrade,
        basic_30_06_2026: entitled2015On30Jun,
        phase: phase ?? '2026-07-01',
        joining_date: setup.joining_date,
        increment_exempt: incrementExempt,
      });
      drawnScale = '2015';
      drawnBasic = nextNps2015Step(drawnGrade, drawn2015On30Jun, incrementExempt);
    } else if (i > 0 && prev) {
      const samePayContinuation = row.source === 'hra' || (!startsFiscalYear && !startsPhase2 && !startsNps2026);
      if (!samePayContinuation) {
        if (startsNps2026) {
          entitled2015On30Jun = entitledScale === '2015' ? entitledBasic : entitled2015On30Jun;
          drawn2015On30Jun = drawnScale === '2015' ? drawnBasic : drawn2015On30Jun;
          entitledScale = '2026';
          entitledBasic = convertToNps2026Basic({
            grade: entitledGrade,
            basic_30_06_2026: entitled2015On30Jun,
            phase: '2026-07-01',
            joining_date: setup.joining_date,
            increment_exempt: incrementExempt,
          });
          drawnBasic = nextNps2015Step(drawnGrade, drawn2015On30Jun, incrementExempt);
        } else if (startsPhase2 && entitledScale === '2026') {
          entitledBasic = convertToNps2026Basic({
            grade: entitledGrade,
            basic_30_06_2026: entitled2015On30Jun,
            phase: '2027-01-01',
            joining_date: setup.joining_date,
            increment_exempt: incrementExempt,
          });
        } else if (startsFiscalYear) {
          if (row.from === ARREAR_BILL_PHASE3_START && entitledScale === '2026') {
            entitledBasic = convertToNps2026Basic({
              grade: entitledGrade,
              basic_30_06_2026: entitled2015On30Jun,
              phase: '2027-07-01',
              joining_date: setup.joining_date,
              increment_exempt: incrementExempt,
            });
          } else if (entitledScale === '2026') {
            entitledBasic = nextNps2026Step(entitledGrade, entitledBasic, incrementExempt);
          } else {
            entitledBasic = nextNps2015Step(entitledGrade, entitledBasic, incrementExempt);
          }
          if (drawnScale === '2026') {
            drawnBasic = nextNps2026Step(drawnGrade, drawnBasic, incrementExempt);
          } else {
            drawnBasic = nextNps2015Step(drawnGrade, drawnBasic, incrementExempt);
          }
        }
      }
    }

    if (row.to === '2026-06-30' || rowCovers(row, '2026-06-30')) {
      if (row.entitled_basic == null) entitled2015On30Jun = entitledBasic;
      if (row.drawn_basic == null) drawn2015On30Jun = drawnBasic;
    }

    if (row.entitled_basic != null && Number.isFinite(row.entitled_basic)) {
      entitledBasic = Math.round(row.entitled_basic);
      if (row.from < ARREAR_BILL_NPS_2026_START) {
        if (!isNps2015Step(entitledGrade, entitledBasic)) {
          throw new Error(`Entitled basic ${entitledBasic} is not a stage on Grade ${entitledGrade} of NPS 2015`);
        }
        entitledScale = '2015';
      }
    }
    if (row.drawn_basic != null && Number.isFinite(row.drawn_basic)) {
      drawnBasic = Math.round(row.drawn_basic);
      if (row.from < ARREAR_BILL_NPS_2026_START && !isNps2015Step(drawnGrade, drawnBasic)) {
        throw new Error(`Drawn basic ${drawnBasic} is not a stage on Grade ${drawnGrade} of NPS 2015`);
      }
      if (row.from >= ARREAR_BILL_NPS_2026_START && NPS_2026[drawnGrade].includes(drawnBasic)) {
        drawnScale = '2026';
      } else if (isNps2015Step(drawnGrade, drawnBasic)) {
        drawnScale = '2015';
      }
    }

    if (row.to === '2026-06-30' || (row.from <= '2026-06-30' && row.to >= '2026-06-30')) {
      entitled2015On30Jun = entitledScale === '2015' ? entitledBasic : entitled2015On30Jun;
      drawn2015On30Jun = drawnScale === '2015' ? drawnBasic : drawn2015On30Jun;
    }

    assertSpecialWindow(row);
    const housing = row.housing_status ?? setup.housing_status;
    const area = row.hra_area ?? setup.hra_area;
    const duration = arrearBillDuration(row.from, row.to);
    const factor = arrearBillDurationFactor(duration);
    const hraEntitled = hraAmount(entitledBasic, housing, area);
    const hraDrawn = hraAmount(drawnBasic, housing, area);
    const entitledRate = arrearBillSpecialRate(row.from, entitledGrade);
    const drawnRate = arrearBillSpecialRate(row.from, drawnGrade);
    const specialEntitled = arrearBillSpecialAmount(entitledBasic, entitledRate);
    const specialDrawn = arrearBillSpecialAmount(drawnBasic, drawnRate);
    const basic = moneyBlock(entitledBasic, drawnBasic, factor);
    const houseRent = moneyBlock(hraEntitled.amount, hraDrawn.amount, factor);
    const special = moneyBlock(specialEntitled, specialDrawn, factor);

    computed.push({
      id: row.id,
      from: row.from,
      to: row.to,
      source: row.source,
      parent_id: row.parent_id ?? null,
      period_label: formatPeriodLabel(row.from, row.to),
      months: duration.months,
      days: duration.days,
      duration_factor: factor,
      entitled_grade: entitledGrade,
      drawn_grade: drawnGrade,
      entitled_scale: entitledScale,
      drawn_scale: drawnScale,
      entitled_basic: entitledBasic,
      drawn_basic: drawnBasic,
      phase,
      housing_status: housing,
      hra_area: area,
      hra_rate_percent_entitled: hraEntitled.rate,
      hra_rate_percent_drawn: hraDrawn.rate,
      special_rate_percent: Math.round(entitledRate * 100),
      basic,
      house_rent: houseRent,
      special,
      row_total: roundMoney(basic.arrear + houseRent.arrear + special.arrear),
      remarks: row.remarks ?? '',
      pay_locked: Boolean(row.pay_locked || row.entitled_basic != null || row.drawn_basic != null),
    });
  }

  const totalBasic = roundMoney(computed.reduce((sum, row) => sum + row.basic.arrear, 0));
  const totalHra = roundMoney(computed.reduce((sum, row) => sum + row.house_rent.arrear, 0));
  const totalSpecial = roundMoney(computed.reduce((sum, row) => sum + row.special.arrear, 0));
  const net = roundMoney(totalBasic + totalHra + totalSpecial);

  return {
    employee,
    setup,
    rows: computed,
    total_basic_arrear: totalBasic,
    total_house_rent_arrear: totalHra,
    total_special_arrear: totalSpecial,
    net_amount: net,
    settlement: net > 0 ? 'arrear' : net < 0 ? 'recovery' : 'nil',
  };
}

export function splitArrearBillRow(
  rows: ArrearBillDraftRow[],
  rowId: string,
  splitFrom: string,
  patch?: Partial<ArrearBillDraftRow>,
): ArrearBillDraftRow[] {
  const index = rows.findIndex((row) => row.id === rowId);
  if (index < 0) throw new Error('Row not found');
  const row = rows[index]!;
  if (!isArrearBillIsoDate(splitFrom) || splitFrom <= row.from || splitFrom > row.to) {
    throw new Error('Split date must fall inside the selected row, after its start date');
  }
  const left: ArrearBillDraftRow = { ...row, to: addArrearBillDays(splitFrom, -1) };
  const right: ArrearBillDraftRow = {
    ...row,
    id: `${row.id}-split-${splitFrom}`,
    from: splitFrom,
    source: patch?.source ?? 'split',
    parent_id: row.id,
    entitled_basic: patch?.entitled_basic ?? null,
    drawn_basic: patch?.drawn_basic ?? null,
    entitled_grade: patch?.entitled_grade ?? row.entitled_grade ?? null,
    drawn_grade: patch?.drawn_grade ?? row.drawn_grade ?? null,
    pay_locked: patch?.pay_locked ?? false,
    hra_area: patch?.hra_area ?? row.hra_area ?? null,
    housing_status: patch?.housing_status ?? row.housing_status ?? null,
    hra_area_locked: patch?.source === 'hra' ? true : (patch?.hra_area_locked ?? row.hra_area_locked ?? false),
    remarks: patch?.remarks ?? '',
    remarks_locked: patch?.remarks_locked ?? false,
  };
  return [...rows.slice(0, index), left, right, ...rows.slice(index + 1)];
}

export function mergeArrearBillRow(rows: ArrearBillDraftRow[], rowId: string): ArrearBillDraftRow[] {
  const index = rows.findIndex((row) => row.id === rowId);
  if (index <= 0) throw new Error('The first row cannot be removed');
  const row = rows[index]!;
  if (row.source === 'auto') throw new Error('Only a split or house-rent sub-row can be removed');
  const prev = rows[index - 1]!;
  const merged: ArrearBillDraftRow = { ...prev, to: row.to };
  return [...rows.slice(0, index - 1), merged, ...rows.slice(index + 1)];
}

function defaultSplitDate(row: ArrearBillDraftRow): string {
  if (row.from >= row.to) throw new Error('This row is only one day, so it cannot be split');
  for (const cut of phaseCutsInside(row.from, row.to)) {
    if (cut > row.from && cut <= row.to) return cut;
  }
  const { y, m } = parseIso(row.from);
  const july = m < 7 ? `${y}-07-01` : `${y + 1}-07-01`;
  if (july > row.from && july <= row.to) return july;
  return addArrearBillDays(row.from, 1);
}

/** Split any row that crosses a special-benefit, fiscal, or NPS 2026 phase date. */
export function ensureArrearBillRowCuts(rows: ArrearBillDraftRow[]): ArrearBillDraftRow[] {
  let next = rows.map((row) => ({ ...row }));
  let guard = 0;
  while (guard < 80) {
    guard += 1;
    const row = next.find((item) => {
      const julyCuts: string[] = [];
      const startYear = Number(item.from.slice(0, 4));
      const endYear = Number(item.to.slice(0, 4));
      for (let year = startYear; year <= endYear; year++) julyCuts.push(`${year}-07-01`);
      return [...phaseCutsInside(item.from, item.to), ...julyCuts].some((cut) => cut > item.from && cut <= item.to);
    });
    if (!row) return next;
    const julyCuts: string[] = [];
    const startYear = Number(row.from.slice(0, 4));
    const endYear = Number(row.to.slice(0, 4));
    for (let year = startYear; year <= endYear; year++) julyCuts.push(`${year}-07-01`);
    const cut = [...phaseCutsInside(row.from, row.to), ...julyCuts]
      .filter((item) => item > row.from && item <= row.to)
      .sort()[0];
    if (!cut) return next;
    next = splitArrearBillRow(next, row.id, cut, {
      source: row.source,
      hra_area: row.hra_area,
      housing_status: row.housing_status,
      hra_area_locked: row.hra_area_locked,
    });
  }
  throw new Error('Could not split the period rows');
}

/** Insert a change row or a house-rent sub-row under `rowId`. Dates stay consecutive. */
export function insertArrearBillRow(
  rows: ArrearBillDraftRow[],
  rowId: string,
  source: 'split' | 'hra' = 'split',
  splitFrom?: string,
): ArrearBillDraftRow[] {
  const row = rows.find((item) => item.id === rowId);
  if (!row) throw new Error('Row not found');
  const cut = splitFrom ?? defaultSplitDate(row);
  return splitArrearBillRow(rows, rowId, cut, {
    source,
    hra_area: source === 'hra' ? (row.hra_area === 'dhaka' ? 'other' : 'dhaka') : row.hra_area,
    housing_status: row.housing_status,
    hra_area_locked: source === 'hra' ? true : row.hra_area_locked,
  });
}

/**
 * Change one row’s start or end date and keep neighbouring rows consecutive.
 * The first start and the last end are the bill’s overall date range.
 */
export function changeArrearBillRowDate(
  rows: ArrearBillDraftRow[],
  rowId: string,
  field: 'from' | 'to',
  iso: string,
): ArrearBillDraftRow[] {
  if (!isArrearBillIsoDate(iso)) throw new Error('Enter a valid date');
  const index = rows.findIndex((row) => row.id === rowId);
  if (index < 0) throw new Error('Row not found');
  const next = rows.map((row) => ({ ...row }));
  const row = next[index]!;

  if (field === 'from') {
    if (iso > row.to) throw new Error('Start date must be on or before the row end date');
    if (index === 0) {
      row.from = iso;
      return next;
    }
    const prev = next[index - 1]!;
    if (iso <= prev.from) throw new Error('This start date must be after the previous row start');
    prev.to = addArrearBillDays(iso, -1);
    row.from = iso;
    return next;
  }

  if (iso < row.from) throw new Error('End date must be on or after the row start date');
  if (index === next.length - 1) {
    row.to = iso;
    return next;
  }
  const following = next[index + 1]!;
  if (iso >= following.to) throw new Error('This end date must be before the next row end');
  const previousTo = row.to;
  row.to = iso;
  // Shortening the end leaves a gap before the next row. Keep that next row
  // in place and open a new row for the uncovered days.
  if (iso < previousTo && iso < addArrearBillDays(following.from, -1)) {
    const gapFrom = addArrearBillDays(iso, 1);
    const gapTo = addArrearBillDays(following.from, -1);
    const gap: ArrearBillDraftRow = {
      ...row,
      id: `${row.id}-gap-${gapFrom}`,
      from: gapFrom,
      to: gapTo,
      source: 'split',
      parent_id: row.id,
      entitled_basic: null,
      drawn_basic: null,
      pay_locked: false,
      remarks: '',
    };
    return [...next.slice(0, index + 1), gap, ...next.slice(index + 1)];
  }
  following.from = addArrearBillDays(iso, 1);
  return next;
}

/** First-row salary is the cascade origin. Later rows drop manual pay so they follow it. */
export function applyFirstRowSalary(
  rows: ArrearBillDraftRow[],
  patch: Partial<Pick<ArrearBillDraftRow, 'entitled_grade' | 'drawn_grade' | 'entitled_basic' | 'drawn_basic'>>,
): ArrearBillDraftRow[] {
  if (rows.length === 0) return rows;
  return rows.map((row, index) => {
    if (index === 0) {
      return {
        ...row,
        ...patch,
        pay_locked: true,
      };
    }
    return {
      ...row,
      entitled_grade: null,
      drawn_grade: null,
      entitled_basic: null,
      drawn_basic: null,
      pay_locked: false,
    };
  });
}

export function applyDefaultHraArea(
  rows: ArrearBillDraftRow[],
  area: HraArea,
  housing: HousingStatus,
): ArrearBillDraftRow[] {
  return rows.map((row) => {
    if (row.source === 'hra' || row.hra_area_locked) return row;
    return {
      ...row,
      hra_area: area,
      housing_status: housing,
    };
  });
}

/**
 * Change house-rent area on one row.
 * The first row fills other rows that have not been changed on their own.
 * Any later row or house-rent sub-row keeps the change local.
 */
export function applyRowHraArea(
  rows: ArrearBillDraftRow[],
  rowId: string,
  area: HraArea,
): ArrearBillDraftRow[] {
  return applyRowHousing(rows, rowId, 'hra_eligible', area);
}

/**
 * Change housing and house-rent area on one row.
 * Selecting the first row copies that housing to later rows that are still unlocked.
 * A later row stays editable and keeps its own value after that.
 */
export function applyRowHousing(
  rows: ArrearBillDraftRow[],
  rowId: string,
  housing: HousingStatus,
  area?: HraArea | null,
): ArrearBillDraftRow[] {
  const index = rows.findIndex((row) => row.id === rowId);
  if (index < 0) throw new Error('Row not found');
  const row = rows[index]!;
  const nextArea = area ?? row.hra_area ?? null;
  const patch = { housing_status: housing, hra_area: nextArea };
  const propagate = index === 0 && row.source !== 'hra';
  if (!propagate) {
    return rows.map((item) =>
      item.id === rowId ? { ...item, ...patch, hra_area_locked: true } : item,
    );
  }
  return rows.map((item) => {
    if (item.id === rowId) return { ...item, ...patch, hra_area_locked: false };
    if (item.source === 'hra' || item.hra_area_locked) return item;
    return { ...item, ...patch };
  });
}
