'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  ChevronDown,
  Download,
  HeartHandshake,
  CircleHelp,
  History,
  ReceiptText,
  Share2,
  Users,
} from 'lucide-react';
import { useSalaryUser } from '@/components/salary/salary-auth-gate';
import { SalaryHelpRail } from '@/components/salary/salary-help-rail';
import { SalaryLocaleToggle } from '@/components/salary/salary-locale-toggle';
import { SalaryTrNoticeDialog, trNoticeIsActive } from '@/components/salary/salary-tr-notice-dialog';
import { readSalaryLocale, writeSalaryLocale } from '@/lib/salary-locale';
import { isPlatformAdmin } from '@/lib/capabilities';
import { useSalaryOffice } from '@/components/salary/salary-office-gate';
import {
  NPS_2015,
  NPS_2026,
  calculateSalary2026AllPhases,
  calculateEmployeeGross,
  calculateSalaryArrears,
  openingArrearMonths,
  formatTaka,
  PAY_GRADES,
  isFixedPayGrade,
  arrearPeriodStart,
  arrearMonthOptions,
  asksJoiningDate,
  isPayGrade,
  asksSubstantiveGrade,
  continuingDrawnBasic,
  isIsoDate,
  substantiveGradeOptions,
  type EducationChildren,
  type EmployeeGrossResult,
  type HousingStatus,
  type HraArea,
  type ChargeType,
  type SubstantiveGrade,
  type PayGrade,
  type Salary2026Result,
  type SalaryBillAccessRecord,
  type SalaryBillDuration,
  type SalaryOfficeRecord,
  type SalaryBillKind,
  SALARY_BILL_LIMIT_CODE,
  SALARY_BILL_PAYMENT_CODE,
  type SalaryTrNotice,
  type PaymentTransactionRecord,
  type PaymentsConfig,
  type SslcommerzInitResult,
  PAYMENT_RETURN_PARAMS,
  salaryArrearTrGrade,
  salaryTrFormNo,
} from '@ibas/shared-types';
import { downloadFormPdf, pdfFileName } from '@/lib/salary-pdf';
import { SalaryPaySummaryDialog } from '@/components/salary/salary-pay-summary-dialog';
import {
  SALARY_BILL_PACK_PAY_KEY,
  SalaryBillPackPayDialog,
} from '@/components/salary/salary-bill-pack-pay-dialog';
import { preparedStampBn } from '@/lib/bangla-format';
import { isChosenSubstantive, nextSubstantive } from '@/components/salary/salary-arrears-dialog';
import { SalaryJoiningDateField } from '@/components/salary/salary-joining-date';
import {
  EMPTY_EXCEPTIONAL_DRAFT,
  SalaryExceptionalIssuesField,
  exceptionalToIssues,
  type ExceptionalDraft,
} from '@/components/salary/salary-exceptional-issues';
import { TrForm15 } from '@/components/salary/tr-form-15';
import { ApiError, apiFetch } from '@/lib/api-client';
import { SalaryBillAccessPanel } from '@/components/salary/salary-bill-access';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Label } from '@/components/ui/label';
import { Input } from '@/components/ui/input';
import { Alert } from '@/components/ui/alert';
import { ArrearMonthCountField, SalaryArrearsBill } from '@/components/salary/salary-arrears-bill';
import { STAMP_DUTY } from '@/components/salary/tr-form-parts';
import { SALARY_STAFF_PAY_KEY, SalaryStaffBill } from '@/components/salary/salary-staff-bill';
import { TrForm13 } from '@/components/salary/tr-form-13';
import {
  EMPTY_PRINT_INFO,
  SalaryPrintDialog,
  SalaryPrintMeta,
  type SalaryPrintInfo,
} from '@/components/salary/salary-print-dialog';
import {
  HRA_AREAS,
  allowanceText,
  housingText,
  hraAreaText,
  localNum,
  localTaka,
  monthText,
  salaryCopy,
  stepText,
  type SalaryCopy,
  type SalaryLocale,
  type Segments,
} from '@/lib/salary-i18n';

type PrintTarget = 'salary' | 'arrears' | 'trform';

/** A validated SSLCommerz payment for one bill; `key` is that bill's billKey(). */
interface PaidBill {
  tran_id: string;
  kind: SalaryBillKind;
  key: string;
}

/** Calculator inputs saved across the redirect to the payment gateway. */
interface PayReturnState {
  bill: PaidBill;
  grade: PayGrade;
  oldPay: number;
  housingStatus: HousingStatus;
  hraArea: HraArea | '';
  substantiveGrade: SubstantiveGrade | null;
  joiningDateInput: string;
  exceptional: ExceptionalDraft;
  arrearMonths: string[];
  billDuration: SalaryBillDuration | null;
  deductStamp: boolean;
  printInfo: SalaryPrintInfo;
}

const PAY_RETURN_KEY = 'salary-pay-return-v1';
const PAID_BILL_KEY = 'salary-paid-bill-v1';
const PAY_SNAPSHOT_PREFIX = 'salary-pay-snap-v1:';
const DOWNLOAD_TRAN_PARAM = 'download_tran';

function readSession<T>(key: string): T | null {
  try {
    const raw = sessionStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeSession(key: string, value: unknown) {
  try {
    if (value == null) sessionStorage.removeItem(key);
    else sessionStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Private mode: the bill still downloads, it just cannot be restored after a refresh.
  }
}

function snapshotKey(tranId: string) {
  return `${PAY_SNAPSHOT_PREFIX}${tranId}`;
}

function readSnapshot(tranId: string): PayReturnState | null {
  try {
    const raw = localStorage.getItem(snapshotKey(tranId));
    return raw ? (JSON.parse(raw) as PayReturnState) : null;
  } catch {
    return null;
  }
}

function writeSnapshot(tranId: string, value: PayReturnState | null) {
  try {
    if (value == null) localStorage.removeItem(snapshotKey(tranId));
    else localStorage.setItem(snapshotKey(tranId), JSON.stringify(value));
  } catch {
    // History download can still rebuild from the payment record.
  }
}

function clearPaidDownloadState() {
  writeSession(PAID_BILL_KEY, null);
  writeSession(PAY_RETURN_KEY, null);
}

const SHOW_ALLOWANCES = false;

/** Accept ASCII + Bangla digits from any keyboard; strip other characters. */
function parseAmountInput(raw: string): number {
  const bangla: Record<string, string> = {
    '০': '0',
    '১': '1',
    '২': '2',
    '৩': '3',
    '৪': '4',
    '৫': '5',
    '৬': '6',
    '৭': '7',
    '৮': '8',
    '৯': '9',
  };
  const normalized = String(raw)
    .split('')
    .map((ch) => bangla[ch] ?? ch)
    .join('')
    .replace(/,/g, '')
    .replace(/[^\d.]/g, '');
  const n = Number(normalized);
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

interface Ctx {
  t: SalaryCopy;
  locale: SalaryLocale;
}

const STAGE_HEADER: Record<Salary2026Result['phase'], { bar: string; n: number }> = {
  '2026-07-01': { bar: 'bg-[#1566b8]', n: 1 },
  '2027-01-01': { bar: 'bg-amber-600', n: 2 },
  '2027-07-01': { bar: 'bg-violet-600', n: 3 },
};

function RichText({ segments }: { segments: Segments }) {
  return (
    <>
      {segments.map(([text, bold], i) => (bold ? <strong key={i}>{text}</strong> : <span key={i}>{text}</span>))}
    </>
  );
}

function StageHeader({ ctx, result }: { ctx: Ctx; result: Salary2026Result }) {
  const { t, locale } = ctx;
  const { bar, n } = STAGE_HEADER[result.phase];
  return (
    <div className={`${bar} salary-print-stage-header px-4 py-2.5 text-white sm:px-5`}>
      <div className="flex flex-wrap items-center gap-2">
        <span className="text-sm font-bold">{t.stageTitle(n, localNum(locale, result.phase_label))}</span>
        {result.phase !== '2027-07-01' ? (
          <>
            <span className="text-white/50">|</span>
            <span className="text-sm text-white/90">{t.step5Rate(localNum(locale, result.rate_percent))}</span>
          </>
        ) : null}
      </div>
    </div>
  );
}

function ResultStat({
  label,
  value,
  emphasize,
}: {
  label: string;
  value: string;
  emphasize?: boolean;
}) {
  return (
    <div
      className={`salary-print-stat rounded-xl border p-4 ${
        emphasize ? 'salary-print-stat-emphasis border-[#c5dff6] bg-[#f4f9fd]' : 'border-border bg-slate-50/80'
      }`}
    >
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <div className={`mt-1 font-semibold ${emphasize ? 'text-2xl text-[#0a2f5b]' : 'text-lg'}`}>
        {value}
      </div>
    </div>
  );
}

/** Stage summary only — fixed allowances from 30 June 2026 (same every stage). */
function StageTotalAllowanceSummary({
  ctx,
  stageBasic,
  fixedAllowancesTotal,
  gpfDeduction,
}: {
  ctx: Ctx;
  stageBasic: number;
  fixedAllowancesTotal: number;
  gpfDeduction: number;
}) {
  const { t, locale } = ctx;
  const tk = (n: number) => localTaka(locale, n);
  const gpf = Number.isFinite(gpfDeduction) && gpfDeduction > 0 ? Math.round(gpfDeduction) : 0;
  const basicPlusAllowances = stageBasic + fixedAllowancesTotal;
  const netPayable = basicPlusAllowances - gpf;

  return (
    <div className="rounded-xl border border-[#d7e4ee] bg-[#f4f9fd]/50 p-3 sm:p-4">
      <div className="grid gap-2 sm:grid-cols-2">
        <div className="rounded-lg border border-border bg-white px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">{t.basic}</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-slate-900">{tk(stageBasic)}</p>
          <p className="text-[11px] text-muted">{t.basicNote}</p>
        </div>
        <div className="rounded-lg border border-[#c5dff6] bg-[#eaf4fc]/80 px-3 py-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-[#0a2f5b]">{t.totalAllowance}</p>
          <p className="mt-0.5 font-mono text-lg font-bold text-[#0a2f5b]">{tk(fixedAllowancesTotal)}</p>
          <p className="text-[11px] text-[#0a2f5b]/80">{t.fixedOnBasic}</p>
        </div>
      </div>
      <div className="mt-2 rounded-lg border border-[#c5dff6] bg-[#eaf4fc]/80 px-3 py-2">
        <p className="text-xs font-semibold uppercase tracking-wide text-[#0a2f5b]">{t.basicPlusAllowance}</p>
        <p className="mt-0.5 font-mono text-lg font-bold text-[#0a2f5b]">{tk(basicPlusAllowances)}</p>
        <p className="text-[11px] text-[#0a2f5b]/80">
          {tk(stageBasic)} + {tk(fixedAllowancesTotal)}
        </p>
      </div>
      {gpf > 0 ? (
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-rose-800">{t.gpfDeduction}</p>
            <p className="mt-0.5 font-mono text-lg font-bold text-rose-900">− {tk(gpf)}</p>
          </div>
          <div className="rounded-lg border border-slate-300 bg-slate-100 px-3 py-2">
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-700">{t.netPayable}</p>
            <p className="mt-0.5 font-mono text-lg font-bold text-slate-900">{tk(netPayable)}</p>
            <p className="text-[11px] text-muted">{t.netFormula}</p>
          </div>
        </div>
      ) : null}
    </div>
  );
}

const CALC_SELECT =
  'flex h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base font-semibold text-slate-900 shadow-sm focus:border-[#1566b8] focus:outline-none focus:ring-2 focus:ring-[#c5dff6] disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-400';

function CalcSection({
  n,
  title,
  locale,
  children,
}: {
  /** Omit `n` and `title` for a section that has no heading. */
  n?: number;
  title?: string;
  locale: SalaryLocale;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 px-5 py-5 sm:px-6">
      {n != null && title ? (
        <div className="flex items-center gap-2.5">
          <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-[#0a2f5b] text-xs font-bold text-white">
            {localNum(locale, n)}
          </span>
          <h3 className="text-xs font-bold uppercase tracking-[0.12em] text-[#0a2f5b]">{title}</h3>
        </div>
      ) : null}
      <div className="space-y-3">{children}</div>
    </section>
  );
}

function payChangeDmy(iso: string, locale: SalaryLocale): string {
  const dmy = iso.split('-').reverse().join('-');
  return locale === 'bn' ? localNum(locale, dmy) : dmy;
}

function PhaseResultCard({
  ctx,
  result,
  stageClass,
  fixedAllowancesTotal,
  gpfDeduction,
}: {
  ctx: Ctx;
  result: Salary2026Result;
  stageClass?: string;
  fixedAllowancesTotal: number;
  gpfDeduction: number;
}) {
  const { t, locale } = ctx;
  const tk = (n: number) => localTaka(locale, n);

  const stage3 = result.phase === '2027-07-01';
  const payChangeDate = result.pay_change_effective_date
    ? payChangeDmy(result.pay_change_effective_date, locale)
    : null;
  const beforePayChange = result.new_pay_before_pay_change;
  const basic2026 = result.basic_on_2026_07 ?? result.matched_new_stage ?? result.new_pay;
  const basic2027 = result.basic_on_2027_07 ?? result.new_pay;
  const basic2026Before = result.basic_on_2026_07_before_pay_change;
  const basic2027Before = result.basic_on_2027_07_before_pay_change;
  const moved = basic2027 !== basic2026;
  const delta = basic2027 - basic2026;
  const stageBasic = stage3 ? basic2027 : result.new_pay;

  return (
    <Card
      className={`salary-print-stage overflow-hidden border border-border shadow-sm${stageClass ? ` ${stageClass}` : ''}`}
    >
      <StageHeader ctx={ctx} result={result} />
      <CardContent className="space-y-4 p-4 sm:p-5">
        {payChangeDate && beforePayChange != null ? (
          <p className="text-xs font-medium text-slate-700">{t.payChangeBasicsHint(payChangeDate)}</p>
        ) : payChangeDate && result.pay_change_increase > 0 ? (
          <p className="text-xs font-medium text-slate-700">{t.payChangeRevisedHint(payChangeDate)}</p>
        ) : null}
        {stage3 ? (
          <div className="space-y-3">
            {payChangeDate && basic2026Before != null && basic2027Before != null ? (
              <div className="grid gap-3 sm:grid-cols-2">
                <div className="rounded-lg border border-border bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-muted">{t.basicBeforePayChange(payChangeDate)}</p>
                  <p className="mt-1 text-xs text-muted">{t.basic2026}</p>
                  <p className="font-mono text-base font-bold text-slate-900">{tk(basic2026Before)}</p>
                  <p className="mt-2 text-xs text-muted">{t.basic2027}</p>
                  <p className="font-mono text-base font-bold text-slate-900">{tk(basic2027Before)}</p>
                </div>
                <div className="rounded-lg border border-border bg-slate-50 p-3">
                  <p className="text-xs font-semibold text-slate-800">{t.basicAfterPayChange(payChangeDate)}</p>
                  <p className="mt-1 text-xs text-muted">{t.basic2026}</p>
                  <p className="font-mono text-base font-bold text-slate-900">{tk(basic2026)}</p>
                  <p className="mt-2 text-xs text-muted">{t.basic2027}</p>
                  <p className="font-mono text-base font-bold text-slate-900">{tk(basic2027)}</p>
                </div>
              </div>
            ) : (
              <div className="grid gap-3 sm:grid-cols-[1fr_auto_1fr] sm:items-center">
                <div className="rounded-lg border border-border bg-slate-50 salary-print-stage3-box p-3">
                  <p className="text-xs text-muted">{t.basic2026}</p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900">{tk(basic2026)}</p>
                </div>
                <ArrowRight className="salary-print-hide mx-auto h-5 w-5 text-violet-500" aria-hidden />
                <div
                  className={`salary-print-stage3-box rounded-lg border p-3 ${
                    moved ? 'border-violet-200 bg-violet-50' : 'border-amber-200 bg-amber-50'
                  }`}
                >
                  <p className="text-xs text-muted">
                    {payChangeDate && result.pay_change_increase > 0 ? t.revisedBasicAfterPayChange : t.basic2027}
                  </p>
                  <p className="mt-1 font-mono text-lg font-bold text-slate-900">{tk(basic2027)}</p>
                  <p className="mt-1 text-xs font-medium text-muted">
                    {moved ? t.nextStage(tk(delta)) : t.lastStage}
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : payChangeDate && beforePayChange != null ? (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
            <ResultStat label={t.oldBasic} value={tk(result.old_pay)} />
            <ResultStat
              label={t.matched}
              value={result.matched_new_stage != null ? tk(result.matched_new_stage) : '—'}
            />
            <ResultStat label={t.basicBeforePayChange(payChangeDate)} value={tk(beforePayChange)} />
            <ResultStat label={t.basicAfterPayChange(payChangeDate)} value={tk(result.new_pay)} emphasize />
          </div>
        ) : (
          <div className="grid gap-3 sm:grid-cols-3">
            <ResultStat label={t.oldBasic} value={tk(result.old_pay)} />
            <ResultStat
              label={t.matched}
              value={result.matched_new_stage != null ? tk(result.matched_new_stage) : '—'}
            />
            <ResultStat
              label={
                payChangeDate && result.pay_change_increase > 0
                  ? t.revisedBasicAfterPayChange
                  : t.newBasic(localNum(locale, result.phase_label))
              }
              value={tk(result.new_pay)}
              emphasize
            />
          </div>
        )}

        {result.steps.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-border">
            <table className="w-full min-w-[640px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2 font-semibold">{t.stepCol}</th>
                  <th className="px-3 py-2 font-semibold">{t.descCol}</th>
                  <th className="px-3 py-2 font-semibold">{t.calcCol}</th>
                  <th className="px-3 py-2 text-right font-semibold">{t.amount}</th>
                </tr>
              </thead>
              <tbody>
                {result.steps.map((row) => {
                  const text = stepText(locale, result, row);
                  return (
                    <tr key={`${result.phase}-${row.step}-${row.label}`} className="border-t border-border">
                      <td className="px-3 py-2 font-semibold text-slate-700">{localNum(locale, row.step)}</td>
                      <td className="px-3 py-2">
                        <div>{text.label}</div>
                        {text.note ? <div className="text-xs text-muted">{text.note}</div> : null}
                      </td>
                      <td className="px-3 py-2 font-mono text-xs text-slate-600">
                        {text.calculation?.trim() ? text.calculation : '—'}
                      </td>
                      <td className="px-3 py-2 text-right font-mono font-semibold">
                        {localNum(locale, formatTaka(row.value))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : null}

        {SHOW_ALLOWANCES ? (
          <StageTotalAllowanceSummary
            ctx={ctx}
            stageBasic={stageBasic}
            fixedAllowancesTotal={fixedAllowancesTotal}
            gpfDeduction={gpfDeduction}
          />
        ) : null}

        {result.increment_skipped && !result.fixed ? (
          <p className="text-xs text-amber-800">
            {result.increment_withheld
              ? result.increment_exempt
                ? t.exemptWarn
                : t.withheldWarn
              : t.lastStageWarn}
          </p>
        ) : null}
      </CardContent>
    </Card>
  );
}

function GrossResultCard({ ctx, gross }: { ctx: Ctx; gross: EmployeeGrossResult }) {
  const { t, locale } = ctx;
  const num = (v: string | number) => localNum(locale, v);
  const allowanceLines = gross.monthly_lines.filter((row) => row.code !== 'basic');
  const allowanceOnlyTotal = allowanceLines.reduce((sum, row) => sum + row.amount, 0);

  return (
    <Card className="salary-print-avoid-break overflow-hidden border border-[#d7e4ee] shadow-sm">
      <div className="bg-[#0a2f5b] px-4 py-2.5 text-white sm:px-5">
        <div className="text-sm font-bold">{t.totalAllowance}</div>
        <p className="mt-0.5 text-xs text-[#c5dff6]/90">{t.grossSub(num(gross.grade), housingText(locale, gross))}</p>
      </div>
      <CardContent className="space-y-4 p-4 sm:p-5">
        <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-medium text-amber-900">
          {t.allowanceInputNote}
        </p>
        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">{t.component}</th>
                <th className="px-3 py-2 font-semibold">{t.note}</th>
                <th className="px-3 py-2 text-right font-semibold">{t.amount}</th>
              </tr>
            </thead>
            <tbody>
              <tr className="border-t border-border bg-slate-50/80">
                <td className="px-3 py-2 font-medium text-slate-800">{t.basicShown}</td>
                <td className="px-3 py-2 text-xs text-muted">{t.basicRef}</td>
                <td className="px-3 py-2 text-right font-mono font-semibold">{num(formatTaka(gross.basic))}</td>
              </tr>
              {allowanceLines.map((row) => {
                const text = allowanceText(locale, row, gross);
                return (
                  <tr key={row.code} className="border-t border-border">
                    <td className="px-3 py-2 font-medium text-slate-800">{text.label}</td>
                    <td className="px-3 py-2 text-xs text-muted">{text.note ?? '—'}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{num(formatTaka(row.amount))}</td>
                  </tr>
                );
              })}
              <tr className="border-t-2 border-[#d7e4ee] bg-[#f4f9fd]">
                <td className="px-3 py-2.5 font-bold text-[#0a2f5b]" colSpan={2}>
                  {t.totalAllowance}
                </td>
                <td className="px-3 py-2.5 text-right font-mono text-lg font-bold text-[#0a2f5b]">
                  {num(formatTaka(allowanceOnlyTotal))}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        <div className="overflow-x-auto rounded-xl border border-border">
          <table className="w-full min-w-[480px] text-sm">
            <thead className="bg-amber-50 text-left text-xs uppercase tracking-wide text-muted">
              <tr>
                <th className="px-3 py-2 font-semibold">{t.annualHead}</th>
                <th className="px-3 py-2 font-semibold">{t.note}</th>
                <th className="px-3 py-2 text-right font-semibold">{t.amount}</th>
              </tr>
            </thead>
            <tbody>
              {gross.annual_lines.map((row) => {
                const text = allowanceText(locale, row, gross);
                return (
                  <tr key={row.code} className="border-t border-border">
                    <td className="px-3 py-2 font-medium text-slate-800">{text.label}</td>
                    <td className="px-3 py-2 text-xs text-muted">{text.note ?? '—'}</td>
                    <td className="px-3 py-2 text-right font-mono font-semibold">{num(formatTaka(row.amount))}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </CardContent>
    </Card>
  );
}

function SalarySummaryCard({
  ctx,
  grade,
  oldPay,
  results,
  allowancesTotal,
  onPdf,
}: {
  ctx: Ctx;
  grade: PayGrade;
  oldPay: number;
  results: Salary2026Result[];
  allowancesTotal: number;
  onPdf: () => void;
}) {
  const { t, locale } = ctx;
  const tk = (n: number) => localTaka(locale, n);
  const stageBasic = (r: Salary2026Result) => (r.phase === '2027-07-01' ? r.basic_on_2027_07 ?? r.new_pay : r.new_pay);
  const hasPayChange = results.some((r) => r.pay_change_effective_date && r.new_pay_before_pay_change != null);

  return (
    <Card className="salary-print-avoid-break overflow-hidden border border-slate-200 shadow-sm">
      <div className="bg-[#0a2f5b] px-4 py-3 text-white sm:px-5">
        <div className="text-sm font-semibold tracking-tight">{t.summaryTitle}</div>
        <p className="mt-0.5 text-xs text-[#c5dff6]">{t.summarySub(localNum(locale, grade), tk(oldPay))}</p>
      </div>
      <CardContent className="space-y-3 p-4 sm:p-5">
        <div className={`grid gap-3 ${hasPayChange ? 'sm:grid-cols-1' : 'sm:grid-cols-3'}`}>
          {results.map((r) => {
            const date = r.pay_change_effective_date ? payChangeDmy(r.pay_change_effective_date, locale) : null;
            const before = r.new_pay_before_pay_change;
            if (date && before != null) {
              return (
                <div key={r.phase} className="grid gap-2 rounded-xl border border-border p-3 sm:grid-cols-2">
                  <p className="text-xs font-semibold text-slate-800 sm:col-span-2">
                    {t.stageTitle(STAGE_HEADER[r.phase].n, localNum(locale, r.phase_label))}
                  </p>
                  <ResultStat label={t.basicBeforePayChange(date)} value={tk(before)} />
                  <ResultStat label={t.basicAfterPayChange(date)} value={tk(stageBasic(r))} emphasize />
                </div>
              );
            }
            return (
              <ResultStat
                key={r.phase}
                label={
                  date && r.pay_change_increase > 0
                    ? `${t.stageTitle(STAGE_HEADER[r.phase].n, localNum(locale, r.phase_label))} · ${t.revisedBasicAfterPayChange}`
                    : t.stageTitle(STAGE_HEADER[r.phase].n, localNum(locale, r.phase_label))
                }
                value={tk(stageBasic(r))}
                emphasize={r.phase === '2026-07-01'}
              />
            );
          })}
        </div>
        {SHOW_ALLOWANCES ? (
          <div className="rounded-lg border border-[#d7e4ee] bg-[#f4f9fd] px-3 py-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold text-[#0a2f5b]">{t.summaryAllowance}</span>
              <span className="font-mono text-lg font-bold text-[#0a2f5b]">{tk(allowancesTotal)}</span>
            </div>
            <p className="mt-1 text-xs font-medium text-amber-800">{t.allowanceInputNote}</p>
          </div>
        ) : null}
        <div className="flex flex-wrap justify-center gap-2 print:hidden">
          <Button type="button" onClick={onPdf} className="gap-2 bg-[#0a2f5b] hover:bg-[#1566b8]">
            <Download className="h-4 w-4" />
            {t.pdf}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

export default function SalaryOn2026Page() {
  const [locale, setLocale] = useState<SalaryLocale>('bn');
  const { office: salaryOffice, setOffice: setSalaryOffice } = useSalaryOffice();
  const billOfficeName = salaryOffice?.bill_office_name ?? '';
  const lockedOfficeName = salaryOffice?.bill_office_editable ? '' : billOfficeName;
  const [grade, setGrade] = useState<PayGrade | null>(null);
  const [oldPay, setOldPay] = useState(0);
  const [housingStatus, setHousingStatus] = useState<HousingStatus>('hra_eligible');
  const [hraArea, setHraArea] = useState<HraArea | ''>('');
  const [hraMissing, setHraMissing] = useState(false);
  const [educationChildren, setEducationChildren] = useState<EducationChildren>(0);
  const [washingAllowance, setWashingAllowance] = useState(false);
  const [chargeType, setChargeType] = useState<ChargeType>('regular');
  const [substantiveGrade, setSubstantiveGrade] = useState<SubstantiveGrade | null>(null);
  const [joiningDateInput, setJoiningDateInput] = useState('');
  const [gpfDeductionInput, setGpfDeductionInput] = useState('');
  const [moreOpen, setMoreOpen] = useState(false);
  const [error, setError] = useState('');
  const [results, setResults] = useState<Salary2026Result[] | null>(null);
  const [gross, setGross] = useState<EmployeeGrossResult | null>(null);
  const [showArrears, setShowArrears] = useState(false);
  const [showStaff, setShowStaff] = useState(false);
  const [arrearMonths, setArrearMonths] = useState<string[]>([]);
  const [billDuration, setBillDuration] = useState<SalaryBillDuration | null>(null);
  const [exceptional, setExceptional] = useState<ExceptionalDraft>(EMPTY_EXCEPTIONAL_DRAFT);
  const [printDialog, setPrintDialog] = useState<PrintTarget | null>(null);
  const [trNotice, setTrNotice] = useState<SalaryTrNotice | null>(null);
  const [trNoticeOpen, setTrNoticeOpen] = useState(false);
  const [printMode, setPrintMode] = useState<PrintTarget | null>(null);
  const [printInfo, setPrintInfo] = useState<SalaryPrintInfo>(EMPTY_PRINT_INFO);
  const [shareNote, setShareNote] = useState('');
  const [billAccess, setBillAccess] = useState<SalaryBillAccessRecord | null>(null);
  const [billAccessError, setBillAccessError] = useState(false);
  const [billError, setBillError] = useState('');
  const [deductStamp, setDeductStamp] = useState(true);
  const [downloading, setDownloading] = useState(false);
  const [paying, setPaying] = useState(false);
  const [billPackOpen, setBillPackOpen] = useState(false);
  const [billPackError, setBillPackError] = useState('');
  const [paySummary, setPaySummary] = useState<{ kind: SalaryBillKind; info: SalaryPrintInfo } | null>(null);
  const [paidBill, setPaidBill] = useState<PaidBill | null>(null);
  const [pendingPaid, setPendingPaid] = useState<PaidBill | null>(null);
  const consumedPendingPdf = useRef<string | null>(null);
  const [payNotice, setPayNotice] = useState<{ tone: 'info' | 'success' | 'error'; text: string } | null>(null);
  const [payConfig, setPayConfig] = useState<PaymentsConfig | null>(null);
  const [staffPayReturn, setStaffPayReturn] = useState<{ tran_id: string; status: string } | null>(null);
  const resultsRef = useRef<HTMLDivElement>(null);
  const arrearsRef = useRef<HTMLDivElement>(null);
  const staffRef = useRef<HTMLDivElement>(null);
  const [scrollRequest, setScrollRequest] = useState<{ ref: React.RefObject<HTMLDivElement | null> } | null>(null);

  const me = useSalaryUser();
  const t = salaryCopy(locale);
  const ctx: Ctx = { t, locale };
  const num = (v: string | number) => localNum(locale, v);
  const tk = (n: number) => localTaka(locale, n);

  const gpfDeduction = useMemo(() => parseAmountInput(gpfDeductionInput), [gpfDeductionInput]);
  const stepNo = grade && oldPay > 0 ? NPS_2015[grade].indexOf(oldPay) + 1 : 0;
  const askJoining = grade != null && asksJoiningDate(grade, oldPay);
  const joiningDate = askJoining ? joiningDateInput : '';
  const continuingBasicForEx =
    grade && oldPay > 0
      ? continuingDrawnBasic(grade, oldPay, joiningDate, Boolean(exceptional.incrementExempt))
      : 0;
  const exceptionalIssues = useMemo(
    () => exceptionalToIssues(exceptional, continuingBasicForEx),
    [exceptional, continuingBasicForEx],
  );
  const arrearExtras = useMemo(
    () => ({ excess_rr: false, excess_puja: exceptional.excessPuja }),
    [exceptional.excessPuja],
  );
  /** The calculators read the area only for house rent, which cannot run until an area is chosen. */
  const calcHraArea: HraArea = hraArea || 'other';
  const allowancesTotal = gross
    ? gross.monthly_lines.filter((row) => row.code !== 'basic').reduce((sum, row) => sum + row.amount, 0)
    : 0;
  const arrearResult = useMemo(() => {
    if (!showArrears || !grade || stepNo <= 0 || arrearMonths.length === 0) return null;
    try {
      return calculateSalaryArrears({
        grade,
        old_pay: oldPay,
        substantive_grade: substantiveGrade,
        housing_status: housingStatus,
        hra_area: calcHraArea,
        months: arrearMonths,
        duration: billDuration,
        joining_date: joiningDate,
        exceptional: exceptionalIssues,
        ...arrearExtras,
      });
    } catch {
      return null;
    }
  }, [
    showArrears,
    grade,
    stepNo,
    oldPay,
    substantiveGrade,
    housingStatus,
    calcHraArea,
    arrearMonths,
    billDuration,
    joiningDate,
    exceptionalIssues,
    arrearExtras,
  ]);
  const trFormNo = arrearResult ? salaryTrFormNo(salaryArrearTrGrade(arrearResult)) : 13;
  const arrearFromMonth =
    grade && stepNo > 0
      ? arrearPeriodStart(grade, oldPay, joiningDate, exceptionalIssues?.arrear_start_date)?.month
      : undefined;
  const billMonths = useMemo(
    () => (arrearResult ? [...new Set(arrearResult.rows.map((r) => r.month))] : []),
    [arrearResult],
  );
  const trKind: SalaryBillKind = trFormNo === 15 ? 'tr_form_15' : 'tr_form_13';

  function billKey(kind: SalaryBillKind): string {
    return `${kind}|${grade ?? ''}|${oldPay}|${[...billMonths].sort().join(',')}`;
  }

  /** Approved bills, prepaid pack credits, admin access or (for a T.R. Form) a free download. */
  function coveredByAccess(kind: SalaryBillKind): boolean {
    if (!billAccess) return false;
    return (
      billAccess.unlimited ||
      billAccess.remaining > 0 ||
      billAccess.bill_slots_left > 0 ||
      (kind !== 'arrears_pdf' && billAccess.free_tr_form === 'available')
    );
  }

  function paidFor(kind: SalaryBillKind): PaidBill | null {
    return paidBill && paidBill.kind === kind && paidBill.key === billKey(kind) ? paidBill : null;
  }

  function resetResults() {
    setResults(null);
    setGross(null);
    setShowArrears(false);
    setError('');
  }

  function requireGrade(): PayGrade | null {
    if (!grade) setError(t.gradeRequired);
    else if (stepNo <= 0) setError(t.basicRequired);
    else if (askJoining && !isIsoDate(joiningDate)) setError(t.joiningDateRequired);
    else if (housingStatus === 'hra_eligible' && !hraArea) {
      setError(t.hraAreaRequired);
      setHraMissing(true);
      document.getElementById('hraArea')?.focus();
    } else {
      setError('');
      return grade;
    }
    return null;
  }

  function scrollTo(ref: React.RefObject<HTMLDivElement | null>) {
    setScrollRequest({ ref });
  }

  function changeLocale(next: SalaryLocale) {
    setLocale(next);
    writeSalaryLocale(next);
  }

  useEffect(() => {
    setLocale(readSalaryLocale());
  }, []);

  useEffect(() => {
    apiFetch<{ data: SalaryTrNotice }>('/salary/help/tr-notice')
      .then((res) => setTrNotice(res.data))
      .catch(() => setTrNotice(null));
  }, []);

  useEffect(() => {
    if (!scrollRequest) return;
    const frame = requestAnimationFrame(() => {
      const el = scrollRequest.ref.current;
      if (!el) return;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.scrollY - 8, behavior: 'smooth' });
    });
    return () => cancelAnimationFrame(frame);
  }, [scrollRequest]);

  function handleCalculate() {
    const g = requireGrade();
    if (!g) return;
    setShowArrears(false);
    setShowStaff(false);
    try {
      // Always compute on the client so Step 5–7 rules match the shipped web bundle.
      // Remote API images can lag after deploy; do not use their results for display.
      const payChange = exceptionalIssues?.pay_change ?? null;
      setResults(
        calculateSalary2026AllPhases({
          grade: g,
          old_pay: oldPay,
          joining_date: joiningDate,
          increment_exempt: Boolean(exceptionalIssues?.increment_exempt),
          pay_change: payChange,
          substantive_grade: substantiveGrade,
        }),
      );
      setGross(
        calculateEmployeeGross({
          grade: (payChange?.grade as PayGrade | undefined) ?? g,
          basic: payChange?.old_pay ?? oldPay,
          housing_status: housingStatus,
          hra_area: calcHraArea,
          education_children: educationChildren,
          washing_allowance: washingAllowance,
          charge_type: chargeType,
          substantive_grade: substantiveGrade,
        }),
      );
      scrollTo(resultsRef);

      // Usage tracking only (ignore response body)
      void fetch('/api/proxy/v1/salary/calculate-all-phases', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ grade: g, old_pay: oldPay }),
      }).catch(() => {});
    } catch (err) {
      setError(err instanceof Error ? err.message : t.calcError);
    }
  }

  function handleArrears() {
    const g = requireGrade();
    if (!g) return;
    const substantive = asksSubstantiveGrade(g)
      ? isChosenSubstantive(g, substantiveGrade)
        ? substantiveGrade
        : null
      : (g as SubstantiveGrade);
    if (!substantive) {
      setError(t.substantiveRequired);
      document.getElementById('substantiveGrade')?.focus();
      return;
    }
    if (arrearMonths.length === 0) {
      setError(t.arrMonthCountRequired);
      document.getElementById('arrear-month-count')?.focus();
      return;
    }
    let months = arrearMonths;
    if (arrearFromMonth) {
      months = arrearMonths.filter((m) => m >= arrearFromMonth);
      if (months.length === 0) months = arrearMonthOptions().filter((m) => m >= arrearFromMonth);
      if (months.length === 0) {
        setError(t.joiningFuture);
        return;
      }
    }
    let netTotal: number;
    try {
      netTotal = calculateSalaryArrears({
        grade: g,
        old_pay: oldPay,
        substantive_grade: substantive,
        housing_status: housingStatus,
        hra_area: calcHraArea,
        months,
        duration: billDuration,
        joining_date: joiningDate,
        exceptional: exceptionalIssues,
        ...arrearExtras,
      }).total_net_arrear;
    } catch (err) {
      setError(err instanceof Error ? err.message : t.calcError);
      return;
    }
    setError('');
    setSubstantiveGrade(substantive);
    setArrearMonths(months);
    setShowStaff(false);
    setShowArrears(true);
    setPayNotice(null);
    scrollTo(arrearsRef);
    // Usage record only; downloads are paid separately, so the calculation quota no longer hides the bill.
    apiFetch<{ data: SalaryBillAccessRecord }>('/salary/arrears-calc', {
      method: 'POST',
      body: JSON.stringify({ grade: g, old_pay: oldPay, months, net_total: netTotal }),
    })
      .then((res) => setBillAccess(res.data))
      .catch(() => undefined);
  }

  function openStaff() {
    setError('');
    if (arrearMonths.length === 0) setArrearMonths(openingArrearMonths());
    setShowArrears(false);
    setShowStaff(true);
    scrollTo(staffRef);
  }

  function updatePrintPageBreaks() {
    const stage2 = document.querySelector('.salary-print-stage-2');
    if (!stage2) return;

    const printRoot = document.querySelector('.salary-print-root');
    if (!printRoot) return;

    // A4 printable height: 297mm − 16mm margins ≈ 281mm
    const printableHeightPx = 281 * 3.7795275591;
    const rootTop = printRoot.getBoundingClientRect().top;
    const stage2Bottom = stage2.getBoundingClientRect().bottom - rootTop;

    // Only force page 2 when Stage 2 fully ends on page 1; otherwise Stage 3 follows immediately
    stage2.classList.toggle('salary-print-break-after', stage2Bottom <= printableHeightPx + 4);
  }

  useEffect(() => {
    if (!printMode) return;
    const prevTitle = document.title;
    document.title =
      printMode === 'trform'
        ? `TR Form ${trFormNo} — Arrears — Grade ${grade ?? ''}`
        : printMode === 'arrears'
          ? `ProAssist Arrears Bill — Grade ${grade ?? ''}`
          : `ProAssist Salary 2026 — Grade ${grade ?? ''}`;
    if (printMode === 'salary') {
      void fetch('/api/proxy/v1/salary/pdf', { method: 'POST' }).catch(() => {});
    }

    let done = false;
    const onBeforePrint = () => {
      if (printMode === 'salary') updatePrintPageBreaks();
    };
    const finish = () => {
      if (done) return;
      done = true;
      document.title = prevTitle;
      document.querySelector('.salary-print-stage-2')?.classList.remove('salary-print-break-after');
      window.removeEventListener('beforeprint', onBeforePrint);
      window.removeEventListener('afterprint', finish);
      setPrintMode(null);
    };

    window.addEventListener('beforeprint', onBeforePrint);
    window.addEventListener('afterprint', finish);
    const timer = window.setTimeout(() => {
      onBeforePrint();
      window.print();
      window.setTimeout(finish, 1500);
    }, 60);
    return () => window.clearTimeout(timer);
  }, [printMode, grade, trFormNo]);

  async function downloadTrForm(employee: string, tranId?: string): Promise<boolean> {
    setDownloading(true);
    try {
      let root: HTMLElement | null = null;
      for (let attempt = 0; attempt < 10; attempt++) {
        await new Promise((resolve) => requestAnimationFrame(resolve));
        root = document.querySelector<HTMLElement>('.salary-tr-form');
        if (root?.querySelector('.tr-page')) break;
        root = null;
        await new Promise((resolve) => setTimeout(resolve, 120));
      }
      if (!root) throw new Error('Form not ready');
      await downloadFormPdf(
        root,
        pdfFileName(`TR Form ${trFormNo}`, 'Arrears', employee, `Grade ${grade ?? ''}`, tranId ?? ''),
      );
      return true;
    } catch {
      setBillError(t.downloadFailed);
      setPrintMode('trform');
      return false;
    } finally {
      setDownloading(false);
    }
  }

  async function loadBillAccess() {
    setBillAccessError(false);
    try {
      const res = await apiFetch<{ data: SalaryBillAccessRecord }>('/salary/access');
      setBillAccess(res.data);
    } catch {
      setBillAccessError(true);
    }
  }

  useEffect(() => {
    void loadBillAccess();
    const onVisible = () => {
      if (document.visibilityState === 'visible') void loadBillAccess();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  useEffect(() => {
    const code = salaryOffice?.operation_code?.trim() ?? '';
    if (!code) return;
    setPrintInfo((prev) => (prev.operationCode ? prev : { ...prev, operationCode: code }));
  }, [salaryOffice?.operation_code]);

  function isFreeTrDownload(): boolean {
    return Boolean(
      billAccess &&
        !billAccess.unlimited &&
        billAccess.remaining <= 0 &&
        billAccess.bill_slots_left <= 0 &&
        billAccess.free_tr_form === 'available',
    );
  }

  /** Buy prepaid general-arrear download credits (range pricing). Download uses them afterwards. */
  async function startBillPackPay(bills: number) {
    setPaying(true);
    setBillPackError('');
    try {
      const res = await apiFetch<{ data: SslcommerzInitResult }>('/payments/sslcommerz/init', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'salary_bill_pack',
          bills,
          return_path: '/salary',
          client: 'web',
        }),
      });
      writeSession(SALARY_BILL_PACK_PAY_KEY, res.data.tran_id);
      setBillPackOpen(false);
      window.location.assign(res.data.gateway_url);
    } catch (err) {
      setPaying(false);
      setBillPackError(err instanceof Error ? err.message : t.payFailed);
    }
  }

  /** One bill through the normal SSLCommerz payment; inputs are kept so the page can rebuild on return. */
  async function startPayment(kind: SalaryBillKind, info: SalaryPrintInfo) {
    if (!arrearResult || !grade) return;
    setPaying(true);
    setPayNotice({ tone: 'info', text: t.payRedirecting });
    try {
      const res = await apiFetch<{ data: SslcommerzInitResult }>('/payments/sslcommerz/init', {
        method: 'POST',
        body: JSON.stringify({
          purpose: 'salary_bill',
          bill: {
            kind,
            grade,
            old_pay: oldPay,
            months: billMonths,
            net_total: arrearResult.total_net_arrear,
            stamp_duty: kind !== 'arrears_pdf' && deductStamp ? STAMP_DUTY : 0,
            housing_status: housingStatus,
            ...(hraArea ? { hra_area: hraArea } : {}),
            substantive_grade: substantiveGrade,
            ...(joiningDate ? { joining_date: joiningDate } : {}),
            employee: info.employee,
            designation: info.designation,
            office: info.office,
            nid: info.nid,
            operation_code: info.operationCode,
          },
          return_path: '/salary',
          client: 'web',
        }),
      });
      const saved: PayReturnState = {
        bill: { tran_id: res.data.tran_id, kind, key: billKey(kind) },
        grade,
        oldPay,
        housingStatus,
        hraArea,
        substantiveGrade,
        joiningDateInput,
        exceptional,
        arrearMonths,
        billDuration,
        deductStamp,
        printInfo: info,
      };
      clearPaidDownloadState();
      setPaidBill(null);
      setPendingPaid(null);
      writeSession(PAY_RETURN_KEY, saved);
      writeSnapshot(res.data.tran_id, saved);
      window.location.assign(res.data.gateway_url);
    } catch (err) {
      setPaying(false);
      setPaySummary(null);
      setPayNotice({ tone: 'error', text: err instanceof Error ? err.message : t.payFailed });
    }
  }

  /**
   * Records the download (approved quota, prepaid range credits, free T.R. Form, or a single paid
   * transaction) and saves the PDF. Without any of those, the single-bill payment opens.
   */
  function billRestoreBody(kind: SalaryBillKind, info: SalaryPrintInfo) {
    return {
      kind,
      grade: grade!,
      old_pay: oldPay,
      months: billMonths,
      net_total: arrearResult?.total_net_arrear ?? 0,
      stamp_duty: kind !== 'arrears_pdf' && deductStamp ? STAMP_DUTY : 0,
      housing_status: housingStatus,
      ...(hraArea ? { hra_area: hraArea } : {}),
      substantive_grade: substantiveGrade,
      ...(joiningDate ? { joining_date: joiningDate } : {}),
      employee: info.employee,
      designation: info.designation,
      office: info.office,
      nid: info.nid,
      operation_code: info.operationCode,
    };
  }

  async function downloadBill(kind: SalaryBillKind, info: SalaryPrintInfo, paidTranId?: string) {
    if (!arrearResult || !grade) return;
    const tranId = paidTranId ?? paidFor(kind)?.tran_id;
    setBillError('');
    // A failed PDF after the bill was already charged can be saved again without using another bill.
    const pendingKey = billKey(kind);
    if (consumedPendingPdf.current !== pendingKey) {
      try {
        const res = await apiFetch<{ data: SalaryBillAccessRecord }>('/salary/bills', {
          method: 'POST',
          body: JSON.stringify({
            ...billRestoreBody(kind, info),
            ...(tranId ? { payment_tran_id: tranId } : {}),
          }),
        });
        setBillAccess(res.data);
        consumedPendingPdf.current = pendingKey;
      } catch (err) {
        if (tranId && err instanceof ApiError && /not found/i.test(err.message)) {
          setPaidBill(null);
          writeSession(PAID_BILL_KEY, null);
          try {
            const res = await apiFetch<{ data: SalaryBillAccessRecord }>('/salary/bills', {
              method: 'POST',
              body: JSON.stringify(billRestoreBody(kind, info)),
            });
            setBillAccess(res.data);
            consumedPendingPdf.current = pendingKey;
          } catch (retryErr) {
            if (
              retryErr instanceof ApiError &&
              (retryErr.code === SALARY_BILL_LIMIT_CODE || retryErr.code === SALARY_BILL_PAYMENT_CODE)
            ) {
              await loadBillAccess();
              setPaySummary({ kind, info });
              return;
            }
            setBillError(retryErr instanceof Error ? retryErr.message : t.calcError);
            return;
          }
        } else if (
          err instanceof ApiError &&
          (err.code === SALARY_BILL_LIMIT_CODE || err.code === SALARY_BILL_PAYMENT_CODE)
        ) {
          await loadBillAccess();
          setPaySummary({ kind, info });
          return;
        } else {
          setBillError(err instanceof Error ? err.message : t.calcError);
          return;
        }
      }
    }
    if (kind === 'arrears_pdf') {
      setPrintMode('arrears');
      consumedPendingPdf.current = null;
      if (tranId) {
        setPaidBill(null);
        writeSession(PAID_BILL_KEY, null);
      }
      return;
    }
    const saved = await downloadTrForm(info.employee, tranId);
    if (saved) {
      consumedPendingPdf.current = null;
      if (tranId) {
        setPaidBill(null);
        writeSession(PAID_BILL_KEY, null);
      }
    }
  }

  async function pollPayment(tranId: string): Promise<PaymentTransactionRecord | null> {
    for (let attempt = 0; attempt < 12; attempt++) {
      try {
        const res = await apiFetch<{ data: PaymentTransactionRecord }>(
          `/payments/transactions/${encodeURIComponent(tranId)}`,
        );
        if (res.data.status !== 'PENDING') return res.data;
      } catch (err) {
        if (err instanceof ApiError && /not found/i.test(err.message)) return null;
        // Keep polling; the gateway can take a few seconds to settle.
      }
      await new Promise((resolve) => setTimeout(resolve, 2500));
    }
    return null;
  }

  function applyPayReturn(saved: PayReturnState) {
    setGrade(saved.grade);
    setOldPay(saved.oldPay);
    setHousingStatus(saved.housingStatus);
    setHraArea(saved.hraArea);
    setSubstantiveGrade(saved.substantiveGrade);
    setJoiningDateInput(saved.joiningDateInput);
    setExceptional(saved.exceptional);
    setArrearMonths(saved.arrearMonths);
    setBillDuration(saved.billDuration);
    setDeductStamp(saved.deductStamp);
    setPrintInfo(saved.printInfo);
    setShowArrears(true);
    scrollTo(arrearsRef);
  }

  function restoreFromPayment(tran: PaymentTransactionRecord): PaidBill | null {
    const bill = tran.salary_bill;
    if (!bill || !isPayGrade(bill.grade)) return null;
    const paid: PaidBill = {
      tran_id: tran.tran_id,
      kind: bill.kind,
      key: `${bill.kind}|${bill.grade}|${bill.old_pay}|${[...bill.months].sort().join(',')}`,
    };
    setGrade(bill.grade);
    setOldPay(bill.old_pay);
    if (bill.housing_status) setHousingStatus(bill.housing_status);
    if (bill.hra_area) setHraArea(bill.hra_area);
    if (bill.substantive_grade !== undefined) {
      setSubstantiveGrade(
        bill.substantive_grade != null && isPayGrade(bill.substantive_grade) ? bill.substantive_grade : null,
      );
    }
    if (bill.joining_date) setJoiningDateInput(bill.joining_date);
    setArrearMonths(bill.months);
    setDeductStamp((bill.stamp_duty ?? 0) > 0);
    setPrintInfo((prev) => ({
      ...prev,
      employee: bill.employee || prev.employee,
      designation: bill.designation || prev.designation,
      office: bill.office || prev.office,
      nid: bill.nid || prev.nid,
      operationCode: bill.operation_code || prev.operationCode,
    }));
    setShowArrears(true);
    scrollTo(arrearsRef);
    return paid;
  }

  useEffect(() => {
    apiFetch<{ data: PaymentsConfig }>('/payments/config')
      .then((res) => setPayConfig(res.data))
      .catch(() => setPayConfig(null));
    setPaidBill(readSession<PaidBill>(PAID_BILL_KEY));

    const handleReturn = () => {
      const params = new URLSearchParams(window.location.search);
      const downloadTran = params.get(DOWNLOAD_TRAN_PARAM);
      const tranId = params.get(PAYMENT_RETURN_PARAMS.tranId) || downloadTran;
      const status = params.get(PAYMENT_RETURN_PARAMS.status) || (downloadTran ? 'success' : null);
      if (!tranId || !status) return;
      window.history.replaceState(null, '', window.location.pathname);

      void (async () => {
        const saved = readSession<PayReturnState>(PAY_RETURN_KEY);
        const snapshot = readSnapshot(tranId);
        const restored = saved?.bill.tran_id === tranId ? saved : snapshot?.bill.tran_id === tranId ? snapshot : null;
        if (saved?.bill.tran_id === tranId) writeSession(PAY_RETURN_KEY, null);

        let serviceType: PaymentTransactionRecord['service_type'] | null = null;
        try {
          const res = await apiFetch<{ data: PaymentTransactionRecord }>(
            `/payments/transactions/${encodeURIComponent(tranId)}`,
          );
          serviceType = res.data.service_type;
        } catch {
          serviceType = null;
        }

        const staffReturn =
          serviceType === 'STAFF_ARREAR_BILL' || readSession<string>(SALARY_STAFF_PAY_KEY) === tranId;
        const packReturn =
          serviceType === 'ARREAR_BILL_PACK' || readSession<string>(SALARY_BILL_PACK_PAY_KEY) === tranId;

        if (staffReturn) {
          writeSession(SALARY_STAFF_PAY_KEY, null);
          setArrearMonths(openingArrearMonths());
          setShowStaff(true);
          setStaffPayReturn({ tran_id: tranId, status });
          scrollTo(staffRef);
          return;
        }
        if (packReturn) {
          writeSession(SALARY_BILL_PACK_PAY_KEY, null);
          if (status === 'success') {
            setPayNotice({ tone: 'info', text: t.payVerifying });
            const tran = await pollPayment(tranId);
            if (tran?.status === 'VALID') {
              await loadBillAccess();
              const credits = tran.bill_credits ?? 0;
              setPayNotice({
                tone: 'success',
                text: credits > 0 ? t.billPaySuccess(num(credits)) : t.paySuccess,
              });
              return;
            }
            if (tran && tran.status !== 'PENDING') {
              setPayNotice({ tone: 'error', text: tran.failure_reason || t.payFailed });
              return;
            }
            setPayNotice({ tone: 'error', text: t.payPending });
          } else if (status === 'cancelled') {
            setPayNotice({ tone: 'error', text: t.payCancelled });
          } else {
            setPayNotice({ tone: 'error', text: t.payFailed });
          }
          return;
        }

        if (restored) applyPayReturn(restored);
        if (status !== 'success') {
          setPayNotice({ tone: 'error', text: status === 'cancelled' ? t.payCancelled : t.payFailed });
          return;
        }

        setPayNotice({ tone: 'info', text: t.payVerifying });
        const tran = await pollPayment(tranId);
        if (!tran) {
          setPayNotice({ tone: 'error', text: t.payPending });
          return;
        }
        if (tran.status !== 'VALID' || tran.service_type !== 'ARREAR_BILL') {
          setPayNotice({ tone: 'error', text: tran.failure_reason || t.payFailed });
          return;
        }
        const paid = restored?.bill ?? restoreFromPayment(tran);
        if (!paid) {
          setPayNotice({ tone: 'error', text: t.payFailed });
          return;
        }
        if (!restored) restoreFromPayment(tran);
        setPaidBill(paid);
        writeSession(PAID_BILL_KEY, paid);
        setPayNotice({ tone: 'success', text: t.paySuccess });
        setPendingPaid(paid);
      })();
    };

    handleReturn();
    const onPageShow = (event: PageTransitionEvent) => {
      if (event.persisted) handleReturn();
    };
    window.addEventListener('pageshow', onPageShow);
    return () => window.removeEventListener('pageshow', onPageShow);
    // Runs on load to pick up the gateway return or a history download.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (!pendingPaid || !arrearResult || !grade) return;
    // The restored inputs must rebuild the bill that was paid for before it is downloaded.
    if (billKey(pendingPaid.kind) !== pendingPaid.key) return;
    const paid = pendingPaid;
    setPendingPaid(null);
    void downloadBill(paid.kind, printInfo, paid.tran_id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pendingPaid, arrearResult, grade, billMonths]);

  function openApprovedTrForm() {
    if (isFreeTrDownload()) {
      openFreeTrForm();
      return;
    }
    setPrintDialog('trform');
  }

  function openFreeTrForm() {
    if (trNoticeIsActive(trNotice, locale)) {
      setTrNoticeOpen(true);
      return;
    }
    setPrintDialog('trform');
  }

  async function confirmPrint(info: SalaryPrintInfo) {
    const target = printDialog;
    setPrintInfo(info);
    setPrintDialog(null);
    let currentOffice = salaryOffice;
    if (target === 'trform') {
      const typedOffice = info.office.trim();
      const savedOffice = (currentOffice?.bill_office_name || currentOffice?.label || '').trim();
      if (typedOffice && typedOffice !== savedOffice) {
        try {
          const res = await apiFetch<{ data: SalaryOfficeRecord | null }>('/salary/office/bill-name', {
            method: 'PUT',
            body: JSON.stringify({ office_name: typedOffice }),
          });
          if (res.data) {
            currentOffice = res.data;
            setSalaryOffice(res.data);
          }
        } catch {
          // This bill still prints the typed name if saving it for next time fails.
        }
      }
    }
    if (currentOffice && !currentOffice.office && info.operationCode !== (currentOffice.operation_code ?? '')) {
      try {
        const res = await apiFetch<{ data: SalaryOfficeRecord }>(`/salary/office/operation-code`, {
          method: 'PUT',
          body: JSON.stringify({ operation_code: info.operationCode }),
        });
        if (res.data) setSalaryOffice(res.data);
      } catch {
        // Keep the typed code on this bill even if saving for next bills fails.
      }
    }
    if (target === 'arrears' || target === 'trform') {
      await downloadBill(target === 'trform' ? trKind : 'arrears_pdf', info);
      return;
    }
    if (target) setPrintMode(target);
  }

  async function handleShare() {
    const url = typeof window !== 'undefined' ? window.location.href : '/salary';
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${t.title} — ProAssist`,
          text: t.heroTitle,
          url,
        });
        return;
      }
      await navigator.clipboard.writeText(url);
      setShareNote(t.linkCopied);
      setTimeout(() => setShareNote(''), 2500);
    } catch {
      setShareNote('');
    }
  }

  const preparedOn = num(
    new Date().toLocaleDateString('en-GB', { day: '2-digit', month: '2-digit', year: 'numeric' }).replace(/\//g, '-'),
  );

  return (
    <div
      lang={locale}
      className={`salary-print-root space-y-6 text-slate-900${printMode ? ` salary-print-mode-${printMode}` : ''}`}
    >
      <div className="flex flex-wrap items-end justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="salary-print-hero min-w-0">
          <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1566b8]">{t.heroKicker}</p>
          <h1 className="mt-1.5 text-2xl font-bold tracking-tight text-[#0a2f5b] sm:text-3xl">{t.heroTitle}</h1>
          <p className="salary-hero-badge mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-500">{t.heroBadge}</p>
          {shareNote ? <p className="mt-1 text-xs text-[#156f4d] print:hidden">{shareNote}</p> : null}
        </div>
        <div className="flex flex-wrap items-center gap-2 print:hidden">
          <SalaryLocaleToggle value={locale} onChange={changeLocale} />
          <Link
            href="/salary/arrear-bill"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d7e4ee] bg-white px-4 py-2 text-xs font-semibold text-[#0a2f5b] hover:border-[#1566b8]"
          >
            <ReceiptText className="h-4 w-4 text-[#1566b8]" />
            {locale === 'bn' ? 'বকেয়া / অতিরিক্ত বিল' : 'Arrear / recovery bill'}
          </Link>
          <Link
            href="/salary/questions"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#d7e4ee] bg-white px-4 py-2 text-xs font-semibold text-[#0a2f5b] hover:border-[#1566b8]"
          >
            <CircleHelp className="h-4 w-4 text-[#1566b8]" />
            {locale === 'bn' ? 'প্রশ্ন' : 'Questions'}
          </Link>
          <Button
            type="button"
            variant="outline"
            onClick={() => void handleShare()}
            className="gap-1.5 rounded-xl border-[#d7e4ee] bg-white text-xs font-semibold text-[#0a2f5b] hover:border-[#1566b8] hover:bg-white hover:text-[#0a2f5b]"
          >
            <Share2 className="h-4 w-4 text-[#1566b8]" />
            {t.shareBtn}
          </Button>
          <Link
            href="/salary/downloads"
            aria-label={t.myDownloadsBtn}
            title={t.myDownloadsBtn}
            className="inline-flex items-center gap-1.5 rounded-xl bg-[#0a2f5b] px-4 py-2 text-xs font-semibold text-white hover:bg-[#1566b8]"
          >
            <History className="h-4 w-4" />
            <span>{t.myDownloadsBtn}</span>
          </Link>
        </div>
      </div>

      <div className="salary-page-main w-full space-y-6 xl:space-y-0">
        {payNotice ? (
          <Alert
            variant={payNotice.tone === 'error' ? 'error' : payNotice.tone === 'success' ? 'success' : 'info'}
            className="print:hidden"
          >
            {payNotice.text}
          </Alert>
        ) : null}
        <SalaryPrintMeta t={t} info={printInfo} preparedOn={preparedOn} />

        <aside className="salary-help-rail salary-print-hide">
          <SalaryHelpRail locale={locale} isAdmin={isPlatformAdmin(me)} />
        </aside>

        <Card
          id="salary-calculator"
          className="salary-print-hide scroll-mt-4 overflow-hidden rounded-xl border border-slate-200 shadow-sm"
        >
          <div className="bg-[#0a2f5b] px-5 py-3.5 text-white sm:px-6">
            <div className="flex items-center gap-3">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-white/10">
                <Calculator className="h-5 w-5" />
              </span>
              <div className="min-w-0">
                <h2 className="text-base font-semibold tracking-tight sm:text-lg">{t.currentPay}</h2>
                {t.calcSubtitle ? <p className="text-xs text-[#c5dff6]">{t.calcSubtitle}</p> : null}
              </div>
            </div>
          </div>
          <CardContent className="divide-y divide-slate-200 p-0">
            <CalcSection n={1} title={t.calcStepPay} locale={locale}>
              <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)]">
                <div className="space-y-1.5">
                  <Label htmlFor="grade" className="text-sm font-semibold text-slate-800">
                    {t.grade}
                  </Label>
                  <select
                    id="grade"
                    className={CALC_SELECT}
                    value={grade ?? ''}
                    onChange={(e) => {
                      const g = e.target.value === '' ? null : (Number(e.target.value) as PayGrade);
                      setGrade(g);
                      setOldPay((prev) => (g && NPS_2015[g].includes(prev) ? prev : 0));
                      setSubstantiveGrade((prev) => nextSubstantive(grade, g, prev));
                      setExceptional(EMPTY_EXCEPTIONAL_DRAFT);
                      resetResults();
                    }}
                  >
                    <option value="">{t.gradePlaceholder}</option>
                    {PAY_GRADES.map((g) => (
                      <option key={g} value={g}>
                        {`${t.grade} ${num(g)}`}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="basic" className="text-sm font-semibold text-slate-800">
                    {t.basicJune}
                  </Label>
                  <select
                    id="basic"
                    disabled={!grade}
                    className={`${CALC_SELECT} tabular-nums`}
                    value={oldPay > 0 ? oldPay : ''}
                    onChange={(e) => {
                      setOldPay(Number(e.target.value) || 0);
                      resetResults();
                    }}
                  >
                    <option value="">{grade ? t.basicPlaceholder : t.gradeFirst}</option>
                    {grade
                      ? NPS_2015[grade].map((amount, i) => (
                          <option key={amount} value={amount}>
                            {`${num(formatTaka(amount))} — ${t.stepOption(num(i + 1))}${i === 0 ? ` (${t.initialBasic})` : ''}`}
                          </option>
                        ))
                      : null}
                  </select>
                </div>
              </div>
              {grade && stepNo > 0 ? (
                <p className="inline-flex items-center gap-2 rounded-lg border border-[#c5dff6] bg-[#eaf4fc] px-3 py-1.5 text-sm font-semibold text-[#0a2f5b]">
                  <CheckCircle2 className="h-4 w-4 text-[#1566b8]" />
                  {t.gradeFound(num(grade), num(stepNo))}
                  {isFixedPayGrade(grade) ? <span className="text-xs font-medium">{t.fixedPay}</span> : null}
                </p>
              ) : (
                <p className="text-xs text-slate-500">{t.basicHint}</p>
              )}
            </CalcSection>

            <CalcSection n={2} title={t.calcStepPeriod} locale={locale}>
              <ArrearMonthCountField
                locale={locale}
                months={arrearMonths}
                onMonthsChange={setArrearMonths}
                fromMonth={arrearFromMonth}
                duration={billDuration}
                onDurationChange={setBillDuration}
              />
            </CalcSection>

            <CalcSection locale={locale}>
              {askJoining ? (
                <div>
                  <SalaryJoiningDateField
                    locale={locale}
                    id="joining-date"
                    value={joiningDateInput}
                    onChange={(value) => {
                      setJoiningDateInput(value);
                      resetResults();
                    }}
                  />
                </div>
              ) : null}
              <SalaryExceptionalIssuesField
                locale={locale}
                value={exceptional}
                continuingBasic={continuingBasicForEx}
                currentGrade={grade}
                oldPay={oldPay}
                joiningDate={joiningDate}
                onChange={(next) => {
                  setExceptional(next);
                  resetResults();
                }}
              />
            </CalcSection>

            <CalcSection n={3} title={t.calcStepHousing} locale={locale}>
              <fieldset className="space-y-2">
                <legend className="sr-only">{t.housing}</legend>
                <p className="text-sm font-semibold text-slate-800">{t.housing}</p>
                <div className="grid gap-2 sm:grid-cols-2">
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm has-[:checked]:border-[#1566b8] has-[:checked]:bg-[#f4f9fd]">
                  <input
                    type="radio"
                    name="housing"
                    className="mt-1"
                    checked={housingStatus === 'hra_eligible'}
                    onChange={() => {
                      setHousingStatus('hra_eligible');
                      resetResults();
                    }}
                  />
                  <span>{t.hraEligible}</span>
                </label>
                <label className="flex cursor-pointer items-start gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-sm shadow-sm has-[:checked]:border-[#1566b8] has-[:checked]:bg-[#f4f9fd]">
                  <input
                    type="radio"
                    name="housing"
                    className="mt-1"
                    checked={housingStatus === 'govt_accommodation'}
                    onChange={() => {
                      setHousingStatus('govt_accommodation');
                      resetResults();
                    }}
                  />
                  <span>{t.govtAccommodation}</span>
                </label>
                </div>
              </fieldset>

              {housingStatus === 'hra_eligible' ? (
                <div className="space-y-1.5">
                  <Label htmlFor="hraArea" className="text-sm font-semibold text-slate-800">
                    {t.hraArea}
                  </Label>
                  <select
                    id="hraArea"
                    aria-invalid={hraMissing && !hraArea}
                    className={
                      hraMissing && !hraArea
                        ? 'flex h-11 w-full rounded-lg border-2 border-[#b71c1c] bg-red-50 px-3 text-sm font-semibold text-[#b71c1c] ring-2 ring-red-200 focus:border-[#b71c1c] focus:outline-none focus:ring-2 focus:ring-red-300'
                        : `${CALC_SELECT} text-sm`
                    }
                    value={hraArea}
                    onChange={(e) => {
                      setHraArea(e.target.value as HraArea);
                      setHraMissing(false);
                      resetResults();
                    }}
                  >
                    <option value="" disabled>
                      {t.hraAreaPlaceholder}
                    </option>
                    {HRA_AREAS.map((a) => (
                      <option key={a} value={a}>
                        {hraAreaText(locale, a)}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}

              {grade != null && asksSubstantiveGrade(grade) ? (
                <div className="space-y-1.5">
                  <Label htmlFor="substantiveGrade" className="text-sm font-bold">
                    {t.substantive}
                  </Label>
                  <select
                    id="substantiveGrade"
                    className="flex h-10 w-full rounded-md border-2 border-[#b71c1c] bg-red-50 px-3 text-sm font-semibold text-[#b71c1c] focus:border-[#b71c1c] focus:outline-none focus:ring-2 focus:ring-red-200"
                    value={isChosenSubstantive(grade, substantiveGrade) ? substantiveGrade : ''}
                    onChange={(e) => {
                      setSubstantiveGrade(Number(e.target.value) as SubstantiveGrade);
                      resetResults();
                    }}
                  >
                    <option value="" disabled>
                      {t.substantivePlaceholder}
                    </option>
                    {substantiveGradeOptions(grade).map((g) => (
                      <option key={g} value={g}>
                        {g === grade ? t.substantiveSame(num(g)) : `${t.grade} ${num(g)}`}
                      </option>
                    ))}
                  </select>
                </div>
              ) : null}
            </CalcSection>

            <div className="rounded-xl border border-border" hidden={!SHOW_ALLOWANCES}>
              <button
                type="button"
                onClick={() => setMoreOpen((v) => !v)}
                aria-expanded={moreOpen}
                className="flex w-full items-center justify-between gap-3 px-4 py-3 text-left"
              >
                <span>
                  <span className="block text-sm font-semibold text-slate-800">{t.moreOptions}</span>
                  <span className="block text-xs text-muted">{t.moreOptionsHint}</span>
                </span>
                <ChevronDown className={`h-4 w-4 shrink-0 text-muted transition-transform ${moreOpen ? 'rotate-180' : ''}`} />
              </button>
              {moreOpen ? (
                <div className="space-y-4 border-t border-border px-4 py-4">
                  {grade != null && grade >= 2 && grade <= 10 ? (
                    <fieldset className="space-y-2">
                      <legend className="text-sm font-bold text-slate-800">{t.postType}</legend>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="chargeType"
                          className="mt-0.5"
                          checked={chargeType === 'regular'}
                          onChange={() => {
                            setChargeType('regular');
                            resetResults();
                          }}
                        />
                        {t.regular}
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="chargeType"
                          className="mt-0.5"
                          checked={chargeType === 'current_charge'}
                          onChange={() => {
                            setChargeType('current_charge');
                            resetResults();
                          }}
                        />
                        {t.currentCharge}
                      </label>
                    </fieldset>
                  ) : null}

                  <div className="grid gap-3 sm:grid-cols-2">
                    <div className="space-y-1.5">
                      <Label htmlFor="educationChildren" className="text-sm font-bold">
                        {t.education}
                      </Label>
                      <select
                        id="educationChildren"
                        className="flex h-10 w-full rounded-md border border-[#c5dff6] bg-white px-3 text-sm font-medium focus:border-[#1566b8] focus:outline-none focus:ring-2 focus:ring-[#d7e4ee]"
                        value={educationChildren}
                        onChange={(e) => {
                          setEducationChildren(Number(e.target.value) as EducationChildren);
                          resetResults();
                        }}
                      >
                        {t.educationOptions.map((label, i) => (
                          <option key={i} value={i}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </div>

                    <fieldset className="space-y-2">
                      <legend className="text-sm font-bold text-slate-800">{t.washing}</legend>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="washing"
                          checked={!washingAllowance}
                          onChange={() => {
                            setWashingAllowance(false);
                            resetResults();
                          }}
                        />
                        {t.no}
                      </label>
                      <label className="flex cursor-pointer items-center gap-2 text-sm">
                        <input
                          type="radio"
                          name="washing"
                          checked={washingAllowance}
                          onChange={() => {
                            setWashingAllowance(true);
                            resetResults();
                          }}
                        />
                        {t.washingYes}
                      </label>
                    </fieldset>
                  </div>

                  <div className="space-y-1.5">
                    <Label htmlFor="gpf-deduction" className="text-sm font-bold">
                      {t.gpf}
                    </Label>
                    <Input
                      id="gpf-deduction"
                      type="text"
                      inputMode="decimal"
                      autoComplete="off"
                      placeholder={t.gpfPlaceholder}
                      className="border-[#c5dff6] bg-white font-medium tabular-nums focus-visible:border-[#1566b8] focus-visible:ring-[#d7e4ee]"
                      value={gpfDeductionInput}
                      onChange={(e) => setGpfDeductionInput(e.target.value)}
                    />
                    <p className="text-xs text-muted">{t.gpfHint(gpfDeduction > 0 ? tk(gpfDeduction) : null)}</p>
                  </div>

                  <p className="text-xs text-[#0a2f5b]/80">{t.grossNote}</p>
                </div>
              ) : null}
            </div>

            <div className="space-y-3 bg-slate-50 px-5 py-5 sm:px-6">
              {error ? <Alert variant="error">{error}</Alert> : null}
              <Button
                type="button"
                onClick={handleArrears}
                className="h-12 w-full gap-2 rounded-xl bg-[#0a2f5b] text-base font-semibold shadow-sm hover:bg-[#0f427d]"
              >
                <ReceiptText className="h-5 w-5" />
                {t.calcArrears}
              </Button>
              <div className="grid gap-2 sm:grid-cols-2">
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleCalculate}
                  className="h-11 gap-2 rounded-xl border-slate-300 bg-white font-semibold text-[#0a2f5b] hover:border-[#1566b8] hover:bg-[#f4f9fd]"
                >
                  <Calculator className="h-4 w-4 text-[#1566b8]" />
                  {t.calculate}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={openStaff}
                  className="h-11 gap-2 rounded-xl border-slate-300 bg-white font-semibold text-[#0a2f5b] hover:border-[#1566b8] hover:bg-[#f4f9fd]"
                >
                  <Users className="h-4 w-4 text-[#1566b8]" />
                  {t.staffBtn}
                </Button>
              </div>
            </div>
          </CardContent>
        </Card>

        {results && gross && grade ? (
          <div ref={resultsRef} className="scroll-mt-4 space-y-6">
            <SalarySummaryCard
              ctx={ctx}
              grade={grade}
              oldPay={oldPay}
              results={results}
              allowancesTotal={allowancesTotal}
              onPdf={() => setPrintDialog('salary')}
            />

            <div className="salary-print-scale space-y-1 rounded-lg border border-dashed border-border bg-white p-3 text-xs text-muted">
              <p className="font-semibold text-slate-800">{t.scaleDetails}</p>
              <p>
                <span className="font-semibold text-slate-700">{t.nps2015}</span> {num(NPS_2015[grade].join('–'))}
              </p>
              <p>
                <span className="font-semibold text-slate-700">{t.nps2026}</span> {num(NPS_2026[grade].join('–'))}
              </p>
            </div>

            {SHOW_ALLOWANCES ? <GrossResultCard ctx={ctx} gross={gross} /> : null}

            {results.map((result, index) => (
              <PhaseResultCard
                key={result.phase}
                ctx={ctx}
                result={result}
                fixedAllowancesTotal={allowancesTotal}
                gpfDeduction={gpfDeduction}
                stageClass={index === 1 ? 'salary-print-stage-2' : index === 2 ? 'salary-print-stage-3' : undefined}
              />
            ))}
          </div>
        ) : null}

        {showArrears && grade ? (
          <div ref={arrearsRef} className="salary-arrears-bill scroll-mt-4">
            <SalaryArrearsBill
              locale={locale}
              grade={grade}
              oldPay={oldPay}
              substantiveGrade={substantiveGrade}
              joiningDate={joiningDate}
              exceptional={exceptionalIssues}
              housingStatus={housingStatus}
              hraArea={calcHraArea}
              months={arrearMonths}
              duration={billDuration}
              extras={arrearExtras}
              deductStamp={deductStamp}
              onDeductStampChange={setDeductStamp}
              onTrForm={openApprovedTrForm}
              accessReady={Boolean(billAccess)}
              downloading={downloading || paying}
              payment={{
                price: coveredByAccess(trKind) ? null : (billAccess?.pdf_price ?? null),
                paid: Boolean(paidFor(trKind)),
                sandbox: payConfig?.sandbox ?? false,
              }}
              notice={null}
              accessPanel={
                <>
                  <SalaryBillAccessPanel
                    locale={locale}
                    access={billAccess}
                    loadError={billAccessError}
                    onRetry={() => void loadBillAccess()}
                    onAccessChange={setBillAccess}
                  />
                  {billAccess && !billAccess.unlimited ? (
                    <Button
                      type="button"
                      variant="outline"
                      className="h-9 w-full gap-2 rounded-lg border-[#c5dff6] text-sm font-semibold text-[#0a2f5b] print:hidden"
                      onClick={() => {
                        setBillPackError('');
                        setBillPackOpen(true);
                      }}
                    >
                      {t.billRangeBtn}
                    </Button>
                  ) : null}
                  {billError ? (
                    <Alert variant="error" className="print:hidden">
                      {billError}
                    </Alert>
                  ) : null}
                </>
              }
            />
          </div>
        ) : null}

        {showStaff ? (
          <div ref={staffRef} className="scroll-mt-4 print:hidden">
            <SalaryStaffBill
              locale={locale}
              months={arrearMonths}
              onMonthsChange={setArrearMonths}
              duration={billDuration}
              onDurationChange={setBillDuration}
              access={billAccess}
              onAccessChange={setBillAccess}
              payReturn={staffPayReturn}
              onPayReturnHandled={() => setStaffPayReturn(null)}
              sandbox={payConfig?.sandbox ?? false}
              officeLabel={billOfficeName || (salaryOffice?.label ?? '')}
              officeLocked={Boolean(lockedOfficeName)}
              operationCode={printInfo.operationCode || salaryOffice?.operation_code || ''}
              accessPanel={
                <SalaryBillAccessPanel
                  locale={locale}
                  access={billAccess}
                  loadError={billAccessError}
                  onRetry={() => void loadBillAccess()}
                  onAccessChange={setBillAccess}
                />
              }
            />
          </div>
        ) : null}

        {results ? (
          <section
            aria-label={t.thanksTitle}
            className="salary-print-thanks salary-print-hide rounded-xl border border-slate-200 bg-white px-5 py-7 text-center shadow-sm sm:px-8"
          >
            <div className="mx-auto flex max-w-2xl flex-col items-center gap-2.5">
              <div className="flex h-11 w-11 items-center justify-center rounded-full bg-[#eaf4fc] text-[#0a2f5b]">
                <HeartHandshake className="h-5 w-5" aria-hidden />
              </div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.14em] text-[#1566b8]">{t.thanksKicker}</p>
              <h2 className="text-balance text-xl font-bold tracking-tight text-[#0a2f5b] sm:text-2xl">{t.thanksTitle}</h2>
              <p className="text-pretty text-sm leading-relaxed text-slate-600 sm:text-base">
                <RichText segments={t.thanksText} />
              </p>
              <p className="text-sm font-medium text-slate-500">{t.thanksSign}</p>
            </div>
          </section>
        ) : null}
      </div>

      <p className="salary-print-footer hidden">
        <span className="font-semibold">Calculate By: www.proassistbd.com</span>
      </p>

      {arrearResult ? (
        trFormNo === 15 ? (
          <TrForm15
            result={arrearResult}
            hraArea={calcHraArea}
            info={printInfo}
            preparedOn={preparedStampBn()}
            stampDuty={deductStamp ? STAMP_DUTY : 0}
          />
        ) : (
          <TrForm13
            result={arrearResult}
            hraArea={calcHraArea}
            info={printInfo}
            preparedOn={preparedStampBn()}
            stampDuty={deductStamp ? STAMP_DUTY : 0}
          />
        )
      ) : null}

      {trNoticeOpen && trNotice ? (
        <SalaryTrNoticeDialog
          locale={locale}
          notice={trNotice}
          onCancel={() => setTrNoticeOpen(false)}
          onContinue={() => {
            setTrNoticeOpen(false);
            setPrintDialog('trform');
          }}
        />
      ) : null}

      {printDialog ? (
        <SalaryPrintDialog
          t={t}
          initial={{ ...printInfo, office: printInfo.office || billOfficeName || salaryOffice?.label || '' }}
          lockedOffice=""
          onCancel={() => setPrintDialog(null)}
          onConfirm={confirmPrint}
          {...(printDialog === 'trform'
            ? { title: t.trFormDetails(num(trFormNo)), confirmLabel: t.downloadNow, requireName: true, signatureOption: true }
            : {})}
        />
      ) : null}

      {billPackOpen ? (
        <SalaryBillPackPayDialog
          locale={locale}
          ranges={billAccess?.bill_price_ranges ?? []}
          slotsLeft={billAccess?.bill_slots_left ?? 0}
          sandbox={payConfig?.sandbox ?? false}
          busy={paying}
          error={billPackError}
          confirmText={
            billAccess?.pay_confirm.enabled
              ? locale === 'bn'
                ? billAccess.pay_confirm.text_bn
                : billAccess.pay_confirm.text_en
              : undefined
          }
          onCancel={() => {
            if (!paying) {
              setBillPackOpen(false);
              setBillPackError('');
            }
          }}
          onProceed={(bills) => void startBillPackPay(bills)}
        />
      ) : null}

      {paySummary && arrearResult && grade ? (
        <SalaryPaySummaryDialog
          locale={locale}
          t={t}
          document={paySummary.kind === 'arrears_pdf' ? t.billTitle : `T.R. Form ${num(trFormNo)}`}
          rows={[
            { label: t.paySumEmployee, value: paySummary.info.employee || '—' },
            { label: t.paySumPost, value: paySummary.info.designation || '—' },
            { label: t.paySumOffice, value: paySummary.info.office || '—' },
            { label: t.paySumGrade, value: `${t.grade} ${num(grade)} · ${tk(oldPay)}` },
            {
              label: t.paySumMonths,
              value: (
                <span className="flex flex-wrap justify-end gap-1">
                  {billMonths.map((m) => (
                    <span key={m} className="rounded-full bg-[#0a2f5b] px-2 py-0.5 text-xs font-semibold text-white">
                      {monthText(locale, m)}
                    </span>
                  ))}
                </span>
              ),
            },
            {
              label: t.paySumNet,
              value: tk(arrearResult.total_net_arrear - (paySummary.kind !== 'arrears_pdf' && deductStamp ? STAMP_DUTY : 0)),
            },
          ]}
          charge={`৳ ${num(billAccess?.pdf_price ?? 0)}`}
          sandbox={payConfig?.sandbox ?? false}
          busy={paying}
          confirmText={
            billAccess?.pay_confirm.enabled
              ? locale === 'bn'
                ? billAccess.pay_confirm.text_bn
                : billAccess.pay_confirm.text_en
              : undefined
          }
          onCancel={() => setPaySummary(null)}
          onProceed={() => void startPayment(paySummary.kind, paySummary.info)}
        />
      ) : null}

    </div>
  );
}
