'use client';

import { useEffect, useMemo, useRef, useState, type KeyboardEvent } from 'react';
import { Download, Printer, Trash2 } from 'lucide-react';
import {
  NPS_2015,
  NPS_2026,
  PAY_GRADES,
  applyArrearBillJulyRemarks,
  applyFirstRowSalary,
  applyRowHousing,
  calculateArrearBill,
  changeArrearBillRowDate,
  draftRowsFromPeriods,
  ensureArrearBillRowCuts,
  generateArrearBillPeriods,
  insertArrearBillRow,
  isArrearBillIsoDate,
  isNps2015Step,
  isPayGrade,
  mergeArrearBillRow,
  type ArrearBillComputedRow,
  type ArrearBillDraftRow,
  type ArrearBillResult,
  type ArrearBillSetup,
  type HraArea,
  type HousingStatus,
  type PayGrade,
} from '@ibas/shared-types';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { toBanglaDigits, toEnglishDigits } from '@/lib/bangla-format';
import { HRA_AREAS, type SalaryLocale } from '@/lib/salary-i18n';
import { downloadElementPdf, pdfFileName } from '@/lib/salary-pdf';
import { ArrearBillPrintSheet } from '@/components/salary/arrear-bill-print';
import './arrear-bill.css';

/** Own copy of the LPC 12 service-table remarks. Changing this list does not change LPC. */
const ARREAR_REMARK_OPTIONS = [
  '১ম যোগদান',
  'বার্ষিক ইনক্রিমেন্ট',
  'সিলেকশন গ্রেড',
  'টাইমস্কেল',
  'পদোন্নতি',
  'দক্ষতাজনিত ইনক্রিমেন্ট',
  'অন্যান্য',
] as const;

const selectClass =
  'flex h-10 w-full rounded-lg border border-border bg-surface px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30';

function money(n: number, locale: SalaryLocale): string {
  return new Intl.NumberFormat(locale === 'bn' ? 'bn-BD' : 'en-BD', {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(n);
}

function nidDigits(raw: string): string {
  return toEnglishDigits(raw).replace(/\D/g, '').slice(0, 17);
}

function nidLengthOk(raw: string): boolean {
  const length = nidDigits(raw).length;
  return length === 0 || length === 10 || length === 17;
}

function copy(locale: SalaryLocale) {
  if (locale === 'bn') {
    return {
      title: 'বকেয়া বিল / অতিরিক্ত গৃহীত হিসাব',
      subtitle: 'তারিখ, মূল বেতন ও বাড়িভাড়া সারণির ভিতর থেকেই বদলানো যায়। নিচে নিকোশ ফন্টের ল্যান্ডস্কেপ বিবরণী।',
      nid: 'এনআইডি',
      nidPlaceholder: '১০ বা ১৭ অঙ্ক',
      nidInvalid: 'এনআইডি নম্বর ১০ বা ১৭ অঙ্কের হতে হবে।',
      name: 'নাম',
      designation: 'পদবী',
      office: 'অফিস',
      subject: 'বিষয়',
      start: 'শুরুর তারিখ',
      end: 'শেষ তারিখ',
      entitledGrade: 'প্রাপ্য গ্রেড',
      drawnGrade: 'গৃহীত গ্রেড',
      entitledBasic: 'মাসিক প্রাপ্য (মূল বেতন)',
      drawnBasic: 'মাসিক গৃহীত (মূল বেতন)',
      housing: 'বাসস্থান',
      hraEligible: 'বাড়ি ভাড়া ভাতা প্রাপ্য',
      govt: 'সরকারি বাসস্থান',
      area: 'বাড়ি ভাড়া এলাকা',
      incrementExempt: 'বার্ষিক ইনক্রিমেন্ট প্রযোজ্য নয়',
      basis2015: '৩০-০৬-২০২৬ তারিখের ২০১৫ স্কেলের মূল বেতন',
      calculate: 'সারি তৈরি ও হিসাব করুন',
      download: 'ডাউনলোড',
      period: 'সময়কাল',
      from: 'হতে',
      to: 'পর্যন্ত',
      months: 'মাস',
      days: 'দিন',
      basic: 'মূল বেতন',
      hra: 'বাড়িভাড়া',
      specialCol: 'বিশেষ সুবিধা',
      entitled: 'প্রাপ্য',
      drawn: 'গৃহীত',
      remarks: 'মন্তব্য',
      total: 'মোট',
      netArrear: 'মোট বকেয়া প্রাপ্য',
      netRecovery: 'মোট অতিরিক্ত গৃহীত / আদায়যোগ্য',
      addRow: 'নতুন সারি',
      hraSplit: 'বাড়িভাড়া',
      print: 'প্রিন্ট',
      printTitle: 'প্রিন্ট ভিউ',
      specialNote:
        'বিশেষ সুবিধা ০১-০৭-২০২৩ থেকে প্রযোজ্য। ৩০-০৬-২০২৫ পর্যন্ত সব গ্রেডে ৫%, মাসে কমপক্ষে ১০০০ টাকা। ০১-০৭-২০২৫ থেকে গ্রেড ১–৯ এ ১০% এবং গ্রেড ১০–২০ এ ১৫%।',
      tableHint: 'তারিখ লিখুন দিন-মাস-বছর। নতুন সারির হতে তারিখ বদলালে আগের সারির পর্যন্ত আগের দিন হয়। পর্যন্ত ছোট করলে ফাঁকা সময়ের নতুন সারি তৈরি হয়। একই মূল বেতন ও বাড়িভাড়া হলুদ দেখায়।',
      samePay: 'একই মূল বেতন ও বাড়িভাড়া — পুনরায় দেখুন',
    };
  }
  return {
    title: 'Arrear bill / overpayment statement',
    subtitle: 'Edit dates, basic pay and house rent inside the service table. The Nikosh landscape statement is below.',
    nid: 'NID',
    nidPlaceholder: '10 or 17 digits',
    nidInvalid: 'NID number must be 10 or 17 digits.',
    name: 'Name',
    designation: 'Designation',
    office: 'Office',
    subject: 'Subject',
    start: 'Start date',
    end: 'End date',
    entitledGrade: 'Entitled grade',
    drawnGrade: 'Drawn grade',
    entitledBasic: 'Monthly entitled basic',
    drawnBasic: 'Monthly drawn basic',
    housing: 'Housing',
    hraEligible: 'Eligible for house rent',
    govt: 'Government accommodation',
    area: 'House rent area',
    incrementExempt: 'No annual increment',
    basis2015: 'NPS 2015 basic as on 30-06-2026',
    calculate: 'Build rows and calculate',
    download: 'Download',
    period: 'Period',
    from: 'From',
    to: 'To',
    months: 'Months',
    days: 'Days',
    basic: 'Basic pay',
    hra: 'House rent',
    specialCol: 'Special benefit',
    entitled: 'Entitled',
    drawn: 'Drawn',
    remarks: 'Remarks',
    total: 'Total',
    netArrear: 'Net arrear payable',
    netRecovery: 'Net overpayment / recovery',
    addRow: 'New row',
    hraSplit: 'House rent',
    print: 'Print',
    printTitle: 'Print view',
    specialNote:
      'Special benefit applies from 01-07-2023. Through 30-06-2025 every grade gets 5%, at least 1000 taka a month. From 01-07-2025, grades 1–9 get 10% and grades 10–20 get 15%.',
    tableHint: 'Type dates as day-month-year. Changing a new row’s from date sets the previous row’s to date to the day before. Shortening a to date opens a new row for the gap. Rows with the same basic and house rent are highlighted.',
    samePay: 'Same basic and house rent — recheck',
  };
}

function isoToForm(iso: string, locale: SalaryLocale): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  const text = `${match[3]}-${match[2]}-${match[1]}`;
  return locale === 'bn' ? toBanglaDigits(text) : text;
}

function formToIso(text: string): string {
  const ascii = toEnglishDigits(text).trim();
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(ascii);
  if (!match) return '';
  const iso = `${match[3]}-${match[2]}-${match[1]}`;
  return isArrearBillIsoDate(iso) ? iso : '';
}

function maskDate(raw: string, locale: SalaryLocale): string {
  const digits = toEnglishDigits(raw).replace(/\D/g, '').slice(0, 8);
  let out = digits.slice(0, 2);
  if (digits.length >= 2) out += '-';
  out += digits.slice(2, 4);
  if (digits.length >= 4) out += '-';
  out += digits.slice(4, 8);
  return locale === 'bn' ? toBanglaDigits(out) : out;
}

function DateCell({
  iso,
  locale,
  label,
  onCommit,
}: {
  iso: string;
  locale: SalaryLocale;
  label: string;
  onCommit: (iso: string) => void;
}) {
  const [text, setText] = useState(() => isoToForm(iso, locale));
  useEffect(() => {
    setText(isoToForm(iso, locale));
  }, [iso, locale]);

  function commit(next: string) {
    const parsed = formToIso(next);
    if (parsed) onCommit(parsed);
    else setText(isoToForm(iso, locale));
  }

  return (
    <input
      aria-label={label}
      className="arrear-cell"
      inputMode="numeric"
      placeholder={locale === 'bn' ? 'দিন-মাস-বছর' : 'dd-mm-yyyy'}
      value={text}
      onChange={(e) => setText(maskDate(e.target.value, locale))}
      onBlur={(e) => commit(e.target.value)}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault();
          commit(e.currentTarget.value);
        }
      }}
    />
  );
}

function sameBasicAndHouseRent(row: ArrearBillComputedRow, previous: ArrearBillComputedRow | undefined): boolean {
  if (!previous) return false;
  return (
    row.entitled_basic === previous.entitled_basic &&
    row.drawn_basic === previous.drawn_basic &&
    row.house_rent.entitled === previous.house_rent.entitled &&
    row.house_rent.drawn === previous.house_rent.drawn
  );
}

function stepsFor(row: ArrearBillComputedRow, side: 'entitled' | 'drawn'): readonly number[] {
  const scale = side === 'entitled' ? row.entitled_scale : row.drawn_scale;
  const grade = side === 'entitled' ? row.entitled_grade : row.drawn_grade;
  return scale === '2015' ? NPS_2015[grade] : NPS_2026[grade];
}

function GradeBasicFields({
  locale,
  grade,
  basic,
  onGrade,
  onBasic,
  gradeLabel,
  basicLabel,
}: {
  locale: SalaryLocale;
  grade: PayGrade;
  basic: number;
  onGrade: (grade: PayGrade) => void;
  onBasic: (basic: number) => void;
  gradeLabel: string;
  basicLabel: string;
}) {
  const steps = NPS_2015[grade];
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      <div className="space-y-1.5">
        <Label>{gradeLabel}</Label>
        <select
          className={selectClass}
          value={grade}
          onChange={(e) => {
            const next = Number(e.target.value);
            if (!isPayGrade(next)) return;
            onGrade(next);
            const nextSteps = NPS_2015[next];
            if (!nextSteps.includes(basic)) onBasic(nextSteps[0]!);
          }}
        >
          {PAY_GRADES.map((g) => (
            <option key={g} value={g}>
              {locale === 'bn' ? `গ্রেড ${g}` : `Grade ${g}`}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-1.5">
        <Label>{basicLabel}</Label>
        <select className={selectClass} value={steps.includes(basic) ? basic : ''} onChange={(e) => onBasic(Number(e.target.value))}>
          {!steps.includes(basic) ? <option value="">{locale === 'bn' ? 'ধাপ নির্বাচন করুন' : 'Select a step'}</option> : null}
          {steps.map((step, index) => (
            <option key={step} value={step}>
              {locale === 'bn' ? `ধাপ ${index + 1} — ${step}` : `Step ${index + 1} — ${step}`}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}

export function ArrearBillForm({ locale }: { locale: SalaryLocale }) {
  const t = copy(locale);
  const [nid, setNid] = useState('');
  const [name, setName] = useState('');
  const [designation, setDesignation] = useState('');
  const [office, setOffice] = useState('');
  const [subject, setSubject] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [entitledGrade, setEntitledGrade] = useState<PayGrade>(8);
  const [drawnGrade, setDrawnGrade] = useState<PayGrade>(9);
  const [entitledBasic, setEntitledBasic] = useState(41360);
  const [drawnBasic, setDrawnBasic] = useState(39570);
  const [housing, setHousing] = useState<HousingStatus>('hra_eligible');
  const [area, setArea] = useState<HraArea>('dhaka');
  const [incrementExempt, setIncrementExempt] = useState(false);
  const [entitled30, setEntitled30] = useState(41360);
  const [drawn30, setDrawn30] = useState(39570);
  const [drafts, setDrafts] = useState<ArrearBillDraftRow[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [downloading, setDownloading] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);

  const startsAfter2026 = startDate >= '2026-07-01';
  const nidInvalid = nid.length > 0 && !nidLengthOk(nid);
  const employee = { name, designation, office, subject, nid };

  const setup: ArrearBillSetup = useMemo(
    () => ({
      start_date: startDate,
      end_date: endDate,
      entitled_grade: entitledGrade,
      drawn_grade: drawnGrade,
      entitled_basic: entitledBasic,
      drawn_basic: drawnBasic,
      housing_status: housing,
      hra_area: area,
      increment_exempt: incrementExempt,
      entitled_basic_30_06_2026: startsAfter2026 ? entitled30 : null,
      drawn_basic_30_06_2026: startsAfter2026 ? drawn30 : null,
    }),
    [
      startDate,
      endDate,
      entitledGrade,
      drawnGrade,
      entitledBasic,
      drawnBasic,
      housing,
      area,
      incrementExempt,
      startsAfter2026,
      entitled30,
      drawn30,
    ],
  );

  let result: ArrearBillResult | null = null;
  let calcError: string | null = null;
  if (drafts.length > 0) {
    try {
      result = calculateArrearBill(employee, setup, drafts);
    } catch (err) {
      calcError = err instanceof Error ? err.message : 'Could not calculate';
    }
  }

  function rebuild(nextStart = startDate, nextEnd = endDate) {
    setError(null);
    if (!nextStart || !nextEnd) {
      setDrafts([]);
      return;
    }
    try {
      if (!isArrearBillIsoDate(nextStart) || !isArrearBillIsoDate(nextEnd) || nextStart > nextEnd) {
        throw new Error(locale === 'bn' ? 'শুরু ও শেষ তারিখ ঠিক দিন।' : 'Enter a valid start and end date');
      }
      const rangeStartsAfter2026 = nextStart >= '2026-07-01';
      if (!rangeStartsAfter2026) {
        if (!isNps2015Step(entitledGrade, entitledBasic) || !isNps2015Step(drawnGrade, drawnBasic)) {
          throw new Error(locale === 'bn' ? 'মূল বেতন ২০১৫ স্কেলের ধাপ হতে হবে।' : 'Basic pay must match an NPS 2015 step.');
        }
      }
      const nextSetup: ArrearBillSetup = {
        ...setup,
        start_date: nextStart,
        end_date: nextEnd,
        entitled_basic_30_06_2026: rangeStartsAfter2026 ? entitled30 : null,
        drawn_basic_30_06_2026: rangeStartsAfter2026 ? drawn30 : null,
      };
      const periods = generateArrearBillPeriods(nextStart, nextEnd);
      const next = applyArrearBillJulyRemarks(draftRowsFromPeriods(periods, nextSetup));
      calculateArrearBill(employee, nextSetup, next);
      setDrafts(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not calculate');
    }
  }

  function applyRows(next: ArrearBillDraftRow[], nextSetup: ArrearBillSetup = setup) {
    setError(null);
    try {
      calculateArrearBill(employee, nextSetup, next);
      setDrafts(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not update the row');
    }
  }

  function updateDraft(id: string, patch: Partial<ArrearBillDraftRow>) {
    const first = drafts[0];
    const salaryPatch =
      patch.entitled_grade != null || patch.drawn_grade != null || patch.entitled_basic != null || patch.drawn_basic != null;
    let next = drafts.map((row) => (row.id === id ? { ...row, ...patch } : row));
    let nextSetup = setup;
    if (first && first.id === id && salaryPatch) {
      next = applyFirstRowSalary(drafts, {
        entitled_grade: patch.entitled_grade ?? first.entitled_grade ?? entitledGrade,
        drawn_grade: patch.drawn_grade ?? first.drawn_grade ?? drawnGrade,
        entitled_basic: patch.entitled_basic ?? first.entitled_basic ?? entitledBasic,
        drawn_basic: patch.drawn_basic ?? first.drawn_basic ?? drawnBasic,
      });
      if (patch.entitled_grade && isPayGrade(patch.entitled_grade)) {
        setEntitledGrade(patch.entitled_grade);
        nextSetup = { ...nextSetup, entitled_grade: patch.entitled_grade };
      }
      if (patch.drawn_grade && isPayGrade(patch.drawn_grade)) {
        setDrawnGrade(patch.drawn_grade);
        nextSetup = { ...nextSetup, drawn_grade: patch.drawn_grade };
      }
      if (patch.entitled_basic != null) {
        setEntitledBasic(patch.entitled_basic);
        if (!startsAfter2026) setEntitled30(patch.entitled_basic);
        nextSetup = {
          ...nextSetup,
          entitled_basic: patch.entitled_basic,
          entitled_basic_30_06_2026: startsAfter2026 ? entitled30 : null,
        };
      }
      if (patch.drawn_basic != null) {
        setDrawnBasic(patch.drawn_basic);
        if (!startsAfter2026) setDrawn30(patch.drawn_basic);
        nextSetup = {
          ...nextSetup,
          drawn_basic: patch.drawn_basic,
          drawn_basic_30_06_2026: startsAfter2026 ? drawn30 : null,
        };
      }
    }
    applyRows(next, nextSetup);
  }

  function changeDate(id: string, field: 'from' | 'to', iso: string) {
    try {
      const next = applyArrearBillJulyRemarks(ensureArrearBillRowCuts(changeArrearBillRowDate(drafts, id, field, iso)));
      const nextStart = next[0]!.from;
      const nextEnd = next[next.length - 1]!.to;
      setStartDate(nextStart);
      setEndDate(nextEnd);
      applyRows(next, { ...setup, start_date: nextStart, end_date: nextEnd });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change the date');
    }
  }

  function addRow(id: string, source: 'split' | 'hra') {
    try {
      applyRows(applyArrearBillJulyRemarks(insertArrearBillRow(drafts, id, source)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not add the row');
    }
  }

  function removeRow(id: string) {
    try {
      applyRows(applyArrearBillJulyRemarks(mergeArrearBillRow(drafts, id)));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not remove the row');
    }
  }

  function changeRowHousing(id: string, housingStatus: HousingStatus, nextArea?: HraArea) {
    try {
      const next = applyRowHousing(drafts, id, housingStatus, nextArea);
      const first = next[0];
      let nextSetup = setup;
      if (first?.id === id) {
        const resolvedArea = (first.hra_area ?? area) as HraArea;
        setHousing(housingStatus);
        setArea(resolvedArea);
        nextSetup = { ...setup, housing_status: housingStatus, hra_area: resolvedArea };
      }
      applyRows(next, nextSetup);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not change house rent');
    }
  }

  async function downloadPdf() {
    const page = sheetRef.current?.querySelector<HTMLElement>('.arrear-bill-sheet-page');
    if (!page) return;
    setDownloading(true);
    setError(null);
    const previousMinHeight = page.style.minHeight;
    page.style.minHeight = '0';
    try {
      await downloadElementPdf(page, pdfFileName(name || 'বকেয়া-বিল', 'arrear-bill'), { orientation: 'landscape' });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF তৈরি করা যায়নি');
    } finally {
      page.style.minHeight = previousMinHeight;
      setDownloading(false);
    }
  }

  function onEditorKeyDown(event: KeyboardEvent<HTMLDivElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target instanceof HTMLButtonElement) return;
    const fields = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('input, select'));
    const index = fields.indexOf(target);
    if (index < 0 || index === fields.length - 1) return;
    event.preventDefault();
    fields[index + 1]?.focus();
  }

  return (
    <div className="space-y-6">
      <div className="print:hidden">
        <h1 className="text-2xl font-bold text-[#0a2f5b]">{t.title}</h1>
        <p className="mt-1 text-sm text-slate-500">{t.subtitle}</p>
      </div>

      <Card className="print:hidden">
        <CardHeader>
          <CardTitle className="text-base">{locale === 'bn' ? 'কর্মকর্তা / কর্মচারীর তথ্য' : 'Officer / employee'}</CardTitle>
        </CardHeader>
        <CardContent className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5 sm:col-span-2">
            <Label>{t.nid}</Label>
            <Input
              value={locale === 'bn' ? toBanglaDigits(nid) : nid}
              inputMode="numeric"
              placeholder={t.nidPlaceholder}
              aria-invalid={nidInvalid || undefined}
              onChange={(e) => setNid(nidDigits(e.target.value))}
            />
            {nidInvalid ? <p className="text-xs font-medium text-destructive">{t.nidInvalid}</p> : null}
          </div>
          <div className="space-y-1.5">
            <Label>{t.name}</Label>
            <Input value={name} onChange={(e) => setName(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t.designation}</Label>
            <Input value={designation} onChange={(e) => setDesignation(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t.office}</Label>
            <Input value={office} onChange={(e) => setOffice(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t.subject}</Label>
            <Input value={subject} onChange={(e) => setSubject(e.target.value)} />
          </div>
          <div className="space-y-1.5">
            <Label>{t.start}</Label>
            <Input
              type="date"
              value={startDate}
              onChange={(e) => {
                const next = e.target.value;
                setStartDate(next);
                rebuild(next, endDate);
              }}
            />
          </div>
          <div className="space-y-1.5">
            <Label>{t.end}</Label>
            <Input
              type="date"
              value={endDate}
              onChange={(e) => {
                const next = e.target.value;
                setEndDate(next);
                rebuild(startDate, next);
              }}
            />
          </div>
          {startsAfter2026 ? (
            <div className="space-y-3 sm:col-span-2">
              <p className="text-sm text-slate-500">{t.basis2015}</p>
              <GradeBasicFields
                locale={locale}
                grade={entitledGrade}
                basic={entitled30}
                onGrade={(grade) => {
                  setEntitledGrade(grade);
                  const steps = NPS_2015[grade];
                  const basic = steps.includes(entitled30) ? entitled30 : steps[0]!;
                  setEntitled30(basic);
                  if (drafts[0]) {
                    applyRows(
                      applyFirstRowSalary(drafts, { entitled_grade: grade }),
                      { ...setup, entitled_grade: grade, entitled_basic_30_06_2026: basic },
                    );
                  }
                }}
                onBasic={(basic) => {
                  setEntitled30(basic);
                  if (drafts.length > 0) applyRows(drafts, { ...setup, entitled_basic_30_06_2026: basic });
                }}
                gradeLabel={t.entitledGrade}
                basicLabel={t.entitledBasic}
              />
              <GradeBasicFields
                locale={locale}
                grade={drawnGrade}
                basic={drawn30}
                onGrade={(grade) => {
                  setDrawnGrade(grade);
                  const steps = NPS_2015[grade];
                  const basic = steps.includes(drawn30) ? drawn30 : steps[0]!;
                  setDrawn30(basic);
                  if (drafts[0]) {
                    applyRows(
                      applyFirstRowSalary(drafts, { drawn_grade: grade }),
                      { ...setup, drawn_grade: grade, drawn_basic_30_06_2026: basic },
                    );
                  }
                }}
                onBasic={(basic) => {
                  setDrawn30(basic);
                  if (drafts.length > 0) applyRows(drafts, { ...setup, drawn_basic_30_06_2026: basic });
                }}
                gradeLabel={t.drawnGrade}
                basicLabel={t.drawnBasic}
              />
            </div>
          ) : null}
          <label className="flex items-center gap-2 text-sm sm:col-span-2">
            <input
              type="checkbox"
              checked={incrementExempt}
              onChange={(e) => {
                const next = e.target.checked;
                setIncrementExempt(next);
                if (drafts.length > 0) applyRows(drafts, { ...setup, increment_exempt: next });
              }}
            />
            {t.incrementExempt}
          </label>
          <p className="text-sm text-slate-600 sm:col-span-2">{t.specialNote}</p>
        </CardContent>
      </Card>

      {error || calcError ? (
        <div className="print:hidden">
          <Alert variant="error">{error ?? calcError}</Alert>
        </div>
      ) : null}

      {result ? (
        <div className="arrear-bill-editor print:hidden space-y-3 overflow-x-auto rounded-xl border border-slate-200 bg-white p-3" onKeyDown={onEditorKeyDown}>
          <p className="text-sm text-slate-600">{t.tableHint}</p>
          <table className="min-w-[1280px] w-full border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 text-center text-slate-600">
                <th className="w-8 border border-slate-200 px-0.5 py-1" />
                <th className="border border-slate-200 px-1 py-1">{t.from}</th>
                <th className="border border-slate-200 px-1 py-1">{t.to}</th>
                <th className="border border-slate-200 px-1 py-1">{t.months}</th>
                <th className="border border-slate-200 px-1 py-1">{t.days}</th>
                <th className="border border-slate-200 px-1 py-1">{t.entitledGrade}</th>
                <th className="border border-slate-200 px-1 py-1">{t.entitled}</th>
                <th className="border border-slate-200 px-1 py-1">{t.drawnGrade}</th>
                <th className="border border-slate-200 px-1 py-1">{t.drawn}</th>
                <th className="border border-slate-200 px-1 py-1">{t.area}</th>
                <th className="border border-slate-200 px-1 py-1">{t.basic}</th>
                <th className="border border-slate-200 px-1 py-1">{t.hra}</th>
                <th className="border border-slate-200 px-1 py-1">{t.specialCol}</th>
                <th className="border border-slate-200 px-1 py-1">{t.remarks}</th>
                <th className="border border-slate-200 px-0.5 py-1">{t.hraSplit}</th>
                <th className="w-8 border border-slate-200 px-0.5 py-1">+</th>
              </tr>
            </thead>
            <tbody>
              {result.rows.map((row, index) => {
                const entitledSteps = stepsFor(row, 'entitled');
                const drawnSteps = stepsFor(row, 'drawn');
                const recheck = sameBasicAndHouseRent(row, result.rows[index - 1]);
                return (
                  <tr
                    key={row.id}
                    className={recheck ? 'arrear-recheck' : row.source === 'hra' ? 'bg-amber-50/70' : undefined}
                    title={recheck ? t.samePay : undefined}
                  >
                    <td className="border border-slate-200 p-0.5 text-center">
                      {row.source !== 'auto' ? (
                        <button type="button" className="arrear-del" aria-label={locale === 'bn' ? 'সারি মুছুন' : 'Delete row'} onClick={() => removeRow(row.id)}>
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      ) : null}
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <DateCell key={`${row.id}-from`} iso={row.from} locale={locale} label={`${t.from} ${row.period_label}`} onCommit={(iso) => changeDate(row.id, 'from', iso)} />
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <DateCell key={`${row.id}-to`} iso={row.to} locale={locale} label={`${t.to} ${row.period_label}`} onCommit={(iso) => changeDate(row.id, 'to', iso)} />
                    </td>
                    <td className="border border-slate-200 px-1 py-1 text-center">{locale === 'bn' ? toBanglaDigits(row.months) : row.months}</td>
                    <td className="border border-slate-200 px-1 py-1 text-center">{locale === 'bn' ? toBanglaDigits(row.days) : row.days}</td>
                    <td className="border border-slate-200 p-0.5">
                      <select
                        className="arrear-cell"
                        value={row.entitled_grade}
                        onChange={(e) => {
                          const grade = Number(e.target.value);
                          if (!isPayGrade(grade)) return;
                          const scale = row.from >= '2026-07-01' ? NPS_2026[grade] : NPS_2015[grade];
                          updateDraft(row.id, {
                            entitled_grade: grade,
                            entitled_basic: scale.includes(row.entitled_basic) ? row.entitled_basic : scale[0]!,
                            pay_locked: true,
                          });
                        }}
                      >
                        {PAY_GRADES.map((grade) => (
                          <option key={grade} value={grade}>
                            {grade}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <select
                        className="arrear-cell"
                        value={row.entitled_basic}
                        onChange={(e) =>
                          updateDraft(row.id, {
                            entitled_basic: Number(e.target.value),
                            entitled_grade: row.entitled_grade,
                            pay_locked: true,
                          })
                        }
                      >
                        {entitledSteps.map((step) => (
                          <option key={step} value={step}>
                            {step}
                          </option>
                        ))}
                        {!entitledSteps.includes(row.entitled_basic) ? <option value={row.entitled_basic}>{row.entitled_basic}</option> : null}
                      </select>
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <select
                        className="arrear-cell"
                        value={row.drawn_grade}
                        onChange={(e) => {
                          const grade = Number(e.target.value);
                          if (!isPayGrade(grade)) return;
                          const scale = row.drawn_scale === '2026' ? NPS_2026[grade] : NPS_2015[grade];
                          updateDraft(row.id, {
                            drawn_grade: grade,
                            drawn_basic: scale.includes(row.drawn_basic) ? row.drawn_basic : scale[0]!,
                            pay_locked: true,
                          });
                        }}
                      >
                        {PAY_GRADES.map((grade) => (
                          <option key={grade} value={grade}>
                            {grade}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <select
                        className="arrear-cell"
                        value={row.drawn_basic}
                        onChange={(e) =>
                          updateDraft(row.id, {
                            drawn_basic: Number(e.target.value),
                            drawn_grade: row.drawn_grade,
                            pay_locked: true,
                          })
                        }
                      >
                        {drawnSteps.map((step) => (
                          <option key={step} value={step}>
                            {step}
                          </option>
                        ))}
                        {!drawnSteps.includes(row.drawn_basic) ? <option value={row.drawn_basic}>{row.drawn_basic}</option> : null}
                      </select>
                    </td>
                    <td className="border border-slate-200 p-0.5">
                      <select
                        className="arrear-cell"
                        value={row.housing_status === 'govt_accommodation' ? 'govt' : row.hra_area}
                        onChange={(e) => {
                          const value = e.target.value;
                          if (value === 'govt') {
                            changeRowHousing(row.id, 'govt_accommodation');
                            return;
                          }
                          changeRowHousing(row.id, 'hra_eligible', value as HraArea);
                        }}
                      >
                        <option value="govt">{locale === 'bn' ? 'সরকারি' : 'Govt'}</option>
                        {HRA_AREAS.map((item) => (
                          <option key={item} value={item}>
                            {item === 'dhaka' ? (locale === 'bn' ? 'ঢাকা' : 'Dhaka') : item === 'major_city' ? (locale === 'bn' ? 'প্রধান শহর' : 'Major city') : locale === 'bn' ? 'অন্যান্য' : 'Other'}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td className="border border-slate-200 px-1 py-1 text-right tabular-nums">{money(row.basic.arrear, locale)}</td>
                    <td className="border border-slate-200 px-1 py-1 text-right tabular-nums">{money(row.house_rent.arrear, locale)}</td>
                    <td className="border border-slate-200 px-1 py-1 text-right tabular-nums">{money(row.special.arrear, locale)}</td>
                    <td className="border border-slate-200 p-0.5">
                      <select
                        className="arrear-cell"
                        aria-label={`${t.remarks} ${row.period_label}`}
                        value={row.remarks}
                        onChange={(e) => updateDraft(row.id, { remarks: e.target.value, remarks_locked: true })}
                      >
                        <option value="">{''}</option>
                        {ARREAR_REMARK_OPTIONS.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                        {row.remarks && !ARREAR_REMARK_OPTIONS.includes(row.remarks as (typeof ARREAR_REMARK_OPTIONS)[number]) ? (
                          <option value={row.remarks}>{row.remarks}</option>
                        ) : null}
                      </select>
                    </td>
                    <td className="border border-slate-200 p-0.5 text-center">
                      <button type="button" className="arrear-hra" title={t.hraSplit} onClick={() => addRow(row.id, 'hra')}>
                        {t.hraSplit}
                      </button>
                    </td>
                    <td className="border border-slate-200 p-0.5 text-center">
                      <button type="button" className="arrear-add" aria-label={t.addRow} title={t.addRow} onClick={() => addRow(row.id, 'split')}>
                        +
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          <div className="flex flex-wrap items-center justify-between gap-3 px-1">
            <p className="text-sm font-semibold text-[#0a2f5b]">
              {result.settlement === 'recovery' ? t.netRecovery : t.netArrear}: {money(Math.abs(result.net_amount), locale)}
            </p>
            <div className="flex flex-wrap gap-2">
              <Button type="button" variant="outline" onClick={() => window.print()}>
                <Printer className="h-4 w-4" />
                {t.print}
              </Button>
              <Button type="button" disabled={downloading} onClick={() => void downloadPdf()}>
                <Download className="h-4 w-4" />
                {downloading ? (locale === 'bn' ? 'পিডিএফ তৈরি হচ্ছে…' : 'Preparing PDF…') : t.download}
              </Button>
            </div>
          </div>
        </div>
      ) : null}

      {result ? (
        <section className="space-y-2">
          <h2 className="text-base font-semibold text-[#0a2f5b] print:hidden">{t.printTitle}</h2>
          <div ref={sheetRef}>
            <ArrearBillPrintSheet result={result} />
          </div>
        </section>
      ) : null}
    </div>
  );
}
