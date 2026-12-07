'use client';

import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import { Calendar, Download, Eye } from 'lucide-react';
import { NPS_2026, PAY_GRADES, type PayGrade } from '@ibas/shared-types';
import { downloadFormPdf } from '@/lib/salary-pdf';
import { Button } from '@/components/ui/button';
import {
  LastPayCertificateSheet,
  emptyLastPayCertificate,
  takaSentence,
  type LastPayCertificateData,
  type LpcAdvance,
  type LpcServiceRow,
} from '@/components/forms/last-pay-certificate';

const BN = '০১২৩৪৫৬৭৮৯';

const GRADE_ORDINAL: Record<PayGrade, string> = {
  1: '১ম',
  2: '২য়',
  3: '৩য়',
  4: '৪র্থ',
  5: '৫ম',
  6: '৬ষ্ঠ',
  7: '৭ম',
  8: '৮ম',
  9: '৯ম',
  10: '১০ম',
  11: '১১তম',
  12: '১২তম',
  13: '১৩তম',
  14: '১৪তম',
  15: '১৫তম',
  16: '১৬তম',
  17: '১৭তম',
  18: '১৮তম',
  19: '১৯তম',
  20: '২০তম',
};

function bnMoney(amount: number): string {
  const digits = String(amount);
  const grouped =
    digits.length <= 3
      ? digits
      : `${digits.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ',')},${digits.slice(-3)}`;
  return grouped.replace(/\d/g, (d) => BN[Number(d)] ?? d);
}

function scaleLabel(grade: PayGrade): string {
  const steps = NPS_2026[grade];
  const low = steps[0] ?? 0;
  const high = steps[steps.length - 1] ?? low;
  return `${GRADE_ORDINAL[grade]} (${bnMoney(low)} - ${bnMoney(high)})`;
}

const SCALE_OPTIONS = PAY_GRADES.map((grade) => ({
  grade,
  label: scaleLabel(grade),
}));

function stepsForScale(label: string): string[] {
  const found = SCALE_OPTIONS.find((row) => row.label === label);
  if (!found) return [];
  return NPS_2026[found.grade].map((amount) => bnMoney(amount));
}

function maskDate(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 8);
  let out = digits.slice(0, 2);
  if (digits.length >= 2) out += '-';
  out += digits.slice(2, 4);
  if (digits.length >= 4) out += '-';
  out += digits.slice(4, 8);
  return out;
}

function nidDigits(raw: string): string {
  return raw.replace(/[^0-9০-৯]/g, '').slice(0, 17);
}

function nidLengthOk(raw: string): boolean {
  const n = nidDigits(raw).length;
  return n === 10 || n === 17;
}

function isoToForm(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

function formToIso(text: string): string {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(text);
  if (!match) return '';
  const day = Number(match[1]);
  const month = Number(match[2]);
  const year = Number(match[3]);
  const date = new Date(year, month - 1, day);
  if (date.getFullYear() !== year || date.getMonth() !== month - 1 || date.getDate() !== day) return '';
  return `${match[3]}-${match[2]}-${match[1]}`;
}

const controlClass =
  'peer h-11 w-full rounded-lg border border-[#c5d5e4] bg-white px-3 pb-1 pt-4 text-sm text-slate-900 outline-none transition focus:border-[#1566b8] focus:ring-2 focus:ring-[#1566b8]/20';

function FloatLabel({ text, filled }: { text: string; filled: boolean }) {
  return (
    <span
      className={`pointer-events-none absolute left-3 right-9 truncate text-slate-500 transition-all peer-focus:top-1 peer-focus:translate-y-0 peer-focus:text-[10px] peer-focus:text-[#1566b8] ${
        filled ? 'top-1 translate-y-0 text-[10px] text-[#1566b8]' : 'top-1/2 -translate-y-1/2 text-sm'
      }`}
    >
      {text}
    </span>
  );
}

function Field({
  label,
  value,
  onChange,
  kind = 'text',
  options = [],
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  kind?: 'text' | 'date' | 'select' | 'locked';
  options?: string[];
}) {
  const filled = value.trim().length > 0;

  if (kind === 'select') {
    return (
      <label className="relative block">
        <select
          value={value}
          onChange={(e) => onChange(e.target.value)}
          className={`${controlClass} appearance-none bg-[length:12px] bg-[right_0.7rem_center] bg-no-repeat pr-8`}
          style={{ backgroundImage: 'linear-gradient(45deg,transparent 50%,#64748b 50%),linear-gradient(135deg,#64748b 50%,transparent 50%)', backgroundSize: '6px 6px, 6px 6px', backgroundPosition: 'calc(100% - 14px) 18px, calc(100% - 8px) 18px' }}
        >
          <option value="">{''}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
        <FloatLabel text={label} filled={filled} />
      </label>
    );
  }

  if (kind === 'date') {
    return (
      <label className="relative block">
        <input
          value={value}
          inputMode="numeric"
          placeholder=" "
          autoComplete="off"
          onChange={(e) => onChange(maskDate(e.target.value))}
          className={`${controlClass} pr-10 placeholder:text-transparent`}
        />
        <FloatLabel text={`${label} (dd-mm-yyyy)`} filled={filled} />
        <Calendar className="pointer-events-none absolute right-2.5 top-1/2 z-10 h-4 w-4 -translate-y-1/2 text-[#1566b8]" />
        <input
          type="date"
          tabIndex={-1}
          aria-label={`${label} তারিখ`}
          value={formToIso(value)}
          onChange={(e) => onChange(isoToForm(e.target.value))}
          onClick={(e) => e.currentTarget.showPicker?.()}
          className="absolute right-1 top-1/2 z-20 h-9 w-9 -translate-y-1/2 cursor-pointer opacity-0"
        />
      </label>
    );
  }

  return (
    <label className="relative block">
      <input
        value={value}
        readOnly={kind === 'locked'}
        aria-readonly={kind === 'locked' || undefined}
        tabIndex={kind === 'locked' ? -1 : undefined}
        placeholder=" "
        onChange={(e) => {
          if (kind === 'locked') return;
          onChange(e.target.value);
        }}
        onPaste={(e) => {
          if (kind === 'locked') e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (kind === 'locked') e.preventDefault();
        }}
        className={`${controlClass} placeholder:text-transparent ${kind === 'locked' ? 'cursor-default bg-slate-100 text-slate-800 focus:border-[#c5d5e4] focus:ring-0' : ''}`}
      />
      <FloatLabel text={label} filled={filled || kind === 'locked'} />
    </label>
  );
}

function ScaledPreview({ children }: { children: ReactNode }) {
  const frame = useRef<HTMLDivElement>(null);
  const inner = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const [height, setHeight] = useState(0);

  useEffect(() => {
    const frameEl = frame.current;
    const innerEl = inner.current;
    if (!frameEl || !innerEl) return;
    const fit = () => {
      const natural = innerEl.offsetWidth;
      const next = natural > 0 ? Math.min(1, frameEl.clientWidth / natural) : 1;
      setScale(next);
      setHeight(innerEl.offsetHeight * next);
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(frameEl);
    observer.observe(innerEl);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={frame} className="min-w-0 w-full overflow-hidden">
      <div style={{ height: height || undefined }}>
        <div ref={inner} className="w-max" style={{ transform: `scale(${scale})`, transformOrigin: 'top left' }}>
          {children}
        </div>
      </div>
    </div>
  );
}

function Block({
  title,
  open,
  cols,
  children,
}: {
  title: string;
  open?: boolean;
  cols?: string;
  children: ReactNode;
}) {
  return (
    <details open={open} className="rounded-xl border border-[#d7e4ee] bg-white p-3">
      <summary className="cursor-pointer text-sm font-bold text-[#0a2f5b]">{title}</summary>
      <div className={`mt-2 grid gap-2 ${cols ?? ''}`}>{children}</div>
    </details>
  );
}

function focusNextField(from: HTMLElement) {
  const form = from.closest('form');
  if (!form) return;
  const fields = Array.from(
    form.querySelectorAll<HTMLElement>('input:not([readonly]), select, textarea'),
  ).filter((el) => {
    if (el.tabIndex < 0) return false;
    const input = el as HTMLInputElement;
    return input.type !== 'hidden' && input.type !== 'date';
  });
  const next = fields[fields.indexOf(from) + 1];
  if (!next) return;
  const details = next.closest('details');
  if (details) details.open = true;
  requestAnimationFrame(() => next.focus());
}

export default function LastPayCertificatePage() {
  const [data, setData] = useState<LastPayCertificateData>(emptyLastPayCertificate);
  const [preview, setPreview] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [sheetPage, setSheetPage] = useState<1 | 2>(1);
  const sheetRef = useRef<HTMLDivElement>(null);
  const basicSteps = stepsForScale(data.payScale);

  function set<K extends keyof LastPayCertificateData>(key: K, value: LastPayCertificateData[K]) {
    setData((prev) => ({ ...prev, [key]: value }));
  }

  function setPayScale(label: string) {
    const steps = stepsForScale(label);
    setData((prev) => ({
      ...prev,
      payScale: label,
      basic: steps.includes(prev.basic) ? prev.basic : '',
    }));
  }

  function setAdvance(index: number, key: keyof LpcAdvance, value: string) {
    setData((prev) => ({
      ...prev,
      advances: prev.advances.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  }

  function setService(index: number, key: keyof LpcServiceRow, value: string) {
    setData((prev) => ({
      ...prev,
      service: prev.service.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  }

  function onFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.tagName !== 'INPUT' && target.tagName !== 'SELECT' && target.tagName !== 'TEXTAREA') return;
    event.preventDefault();
    focusNextField(target);
  }

  async function download() {
    const root = sheetRef.current?.querySelector<HTMLElement>('.salary-tr-form');
    if (!root) return;
    setBusy(true);
    setError('');
    try {
      await downloadFormPdf(root, 'শেষ-বেতনের-প্রত্যয়নপত্র.pdf');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF তৈরি করা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="min-w-0 space-y-6 px-4 py-6 sm:px-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1566b8]">ফরম নং-এটিসি ৫ (ক)</p>
          <h1 className="text-2xl font-bold text-[#0a2f5b]">শেষ বেতনের প্রত্যয়নপত্র</h1>
          <p className="mt-1 text-sm text-slate-600">পাতা ১ ও ২ আলাদা লক। ডাউনলোড Nikosh ফন্টে রেফারেন্স ফরমের মতো দুই পাতার PDF দেয়।</p>
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          <Button type="button" variant="outline" className="gap-2" onClick={() => setPreview((v) => !v)}>
            <Eye className="h-4 w-4" />
            {preview ? 'প্রিভিউ লুকান' : 'লাইভ প্রিভিউ'}
          </Button>
          <Button type="button" className="gap-2 bg-[#1566b8] hover:bg-[#0f5294]" disabled={busy} onClick={() => void download()}>
            <Download className="h-4 w-4" />
            {busy ? 'PDF তৈরি হচ্ছে…' : 'PDF ডাউনলোড'}
          </Button>
        </div>
      </div>
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      <div className={`grid min-w-0 items-start gap-6 ${preview ? 'xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]' : ''}`}>
        <form className="min-w-0 space-y-3" onSubmit={(e) => e.preventDefault()} onKeyDown={onFormKeyDown}>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={() => setSheetPage(1)}
              className={`rounded-lg border px-3 py-2 text-sm font-bold ${sheetPage === 1 ? 'border-[#1566b8] bg-[#1566b8] text-white' : 'border-[#d7e4ee] bg-white text-[#0a2f5b]'}`}
            >
              পাতা ১ · ১–৬
            </button>
            <button
              type="button"
              onClick={() => setSheetPage(2)}
              className={`rounded-lg border px-3 py-2 text-sm font-bold ${sheetPage === 2 ? 'border-[#1566b8] bg-[#1566b8] text-white' : 'border-[#d7e4ee] bg-white text-[#0a2f5b]'}`}
            >
              পাতা ২ · ৭–১২
            </button>
          </div>

          {sheetPage === 1 ? (
            <>
              <Block title="১। কর্মচারী ও বদলি" open>
                <Field label="এনআইডি" value={data.nid} onChange={(v) => set('nid', nidDigits(v))} />
                {data.nid && !nidLengthOk(data.nid) ? (
                  <p className="text-xs text-rose-700">এনআইডি ১০ অথবা ১৭ সংখ্যার হতে হবে।</p>
                ) : null}
                <Field label="ভেরিফিকেশন নং-" value={data.verificationNo} onChange={(v) => set('verificationNo', v)} />
                <Field label="জনাব/বেগম" value={data.name} onChange={(v) => set('name', v)} />
                <Field label="ক. বদলির আদেশ নম্বর ও তারিখ" value={data.order} onChange={(v) => set('order', v)} />
                <Field label="খ. কর্মরত অফিসের নাম" value={data.workingOffice} onChange={(v) => set('workingOffice', v)} />
                <Field label="গ. বদলিকৃত অফিসের নাম" value={data.transferredOffice} onChange={(v) => set('transferredOffice', v)} />
                <Field label="ঘ. অব্যাহতির তারিখ" kind="date" value={data.relievingDate} onChange={(v) => set('relievingDate', v)} />
                <Field label="ঙ. যোগদানের সময় (দিন)" value={data.joiningDays} onChange={(v) => set('joiningDays', v)} />
                <Field
                  label="চ. বেতন স্কেল"
                  kind="select"
                  value={data.payScale}
                  options={SCALE_OPTIONS.map((row) => row.label)}
                  onChange={setPayScale}
                />
                <Field label="ছ. পরবর্তী বার্ষিক বৃদ্ধির তারিখ" kind="date" value={data.nextIncrement} onChange={(v) => set('nextIncrement', v)} />
              </Block>

              <Block title="২। পরিশোধিত বেতন-ভাতা" cols="sm:grid-cols-2">
                <Field label="তারিখ পর্যন্ত" kind="date" value={data.paidThrough} onChange={(v) => set('paidThrough', v)} />
                <Field
                  label="ক. মূল বেতন"
                  kind="select"
                  value={data.basic}
                  options={basicSteps}
                  onChange={(v) => set('basic', v)}
                />
                <Field label="খ. বিশেষ বেতন" value={data.special} onChange={(v) => set('special', v)} />
                <Field label="গ. দায়িত্ব/বিশেষ ভাতা" value={data.duty} onChange={(v) => set('duty', v)} />
                <Field label="ঘ. বাড়ি ভাড়া ভাতা" value={data.house} onChange={(v) => set('house', v)} />
                <Field label="ঙ. চিকিৎসা ভাতা" kind="locked" value="1500/=" onChange={() => {}} />
                <Field label="চ. মহার্ঘ ভাতা" value={data.education} onChange={(v) => set('education', v)} />
                <Field label="ছ. যাতায়াত ভাতা" value={data.transport} onChange={(v) => set('transport', v)} />
                <Field label="জ. টিফিন ভাতা" value={data.tiffin} onChange={(v) => set('tiffin', v)} />
                <Field label="ঝ. অন্যান্য ভাতা (যদি থাকে)" value={data.other} onChange={(v) => set('other', v)} />
              </Block>

              <Block title="৩। কর্তন" cols="sm:grid-cols-2">
                <Field label="ক. কল্যাণ তহবিল" value={data.pf} onChange={(v) => set('pf', v)} />
                <Field label="খ. যৌথ বীমা" value={data.gpf} onChange={(v) => set('gpf', v)} />
                <Field label="গ. ডাক জীবন বীমা" value={data.gi} onChange={(v) => set('gi', v)} />
                <Field label="ঘ. বাড়ি ভাড়া" value={data.houseRentDed} onChange={(v) => set('houseRentDed', v)} />
                <Field label="ঙ. গ্যাস বিল" value={data.gas} onChange={(v) => set('gas', v)} />
                <Field label="চ. পৌরকর" value={data.benevolent} onChange={(v) => set('benevolent', v)} />
                <Field label="ছ. পানি/পয়ঃপ্রণালী" value={data.water} onChange={(v) => set('water', v)} />
              </Block>

              <Block title="৪। ছুটিতে বেতন" cols="sm:grid-cols-3">
                <Field label="পূর্ণ হইতে" kind="date" value={data.fullFrom1} onChange={(v) => set('fullFrom1', v)} />
                <Field label="পূর্ণ পর্যন্ত" kind="date" value={data.fullTo1} onChange={(v) => set('fullTo1', v)} />
                <Field label="পূর্ণ মাসিক" value={data.fullAmt1} onChange={(v) => set('fullAmt1', v)} />
                <Field label="পূর্ণ হইতে (২)" kind="date" value={data.fullFrom2} onChange={(v) => set('fullFrom2', v)} />
                <Field label="পূর্ণ পর্যন্ত (২)" kind="date" value={data.fullTo2} onChange={(v) => set('fullTo2', v)} />
                <Field label="পূর্ণ মাসিক (২)" value={data.fullAmt2} onChange={(v) => set('fullAmt2', v)} />
                <Field label="অর্ধ হইতে" kind="date" value={data.halfFrom1} onChange={(v) => set('halfFrom1', v)} />
                <Field label="অর্ধ পর্যন্ত" kind="date" value={data.halfTo1} onChange={(v) => set('halfTo1', v)} />
                <Field label="অর্ধ মাসিক" value={data.halfAmt1} onChange={(v) => set('halfAmt1', v)} />
                <Field label="অর্ধ হইতে (২)" kind="date" value={data.halfFrom2} onChange={(v) => set('halfFrom2', v)} />
                <Field label="অর্ধ পর্যন্ত (২)" kind="date" value={data.halfTo2} onChange={(v) => set('halfTo2', v)} />
                <Field label="অর্ধ মাসিক (২)" value={data.halfAmt2} onChange={(v) => set('halfAmt2', v)} />
              </Block>

              <Block title="৫। ভবিষ্য তহবিল" cols="sm:grid-cols-2">
                <Field label="ক. হিসাব নম্বর" value={data.policyNo} onChange={(v) => set('policyNo', v)} />
                <Field label="খ. মাসিক চাঁদার হার" value={data.premiumRate} onChange={(v) => set('premiumRate', v)} />
                <Field label="ঘ. সমাপনী সাল" value={data.balanceYear} onChange={(v) => set('balanceYear', v)} />
                <Field label="ঘ. সমাপনী স্থিতি" value={data.balanceAmount} onChange={(v) => set('balanceAmount', v)} />
                <Field label="ঘ. সমাপনী স্থিতি (কথায়)" kind="locked" value={takaSentence(data.balanceAmount)} onChange={() => {}} />
                <Field label="ঙ. সুদ হইতে সাল" value={data.intFromYear} onChange={(v) => set('intFromYear', v)} />
                <Field label="ঙ. সুদ হইতে মাস" value={data.intFromMonth} onChange={(v) => set('intFromMonth', v)} />
                <Field label="ঙ. সুদ পর্যন্ত সাল" value={data.intToYear} onChange={(v) => set('intToYear', v)} />
                <Field label="ঙ. সুদ পর্যন্ত মাস" value={data.intToMonth} onChange={(v) => set('intToMonth', v)} />
                <Field label="মোট সুদ" value={data.intTotal} onChange={(v) => set('intTotal', v)} />
                <Field label="সুদ (কথায়)" kind="locked" value={takaSentence(data.intTotal)} onChange={() => {}} />
                {data.advances.map((row, i) => (
                  <div key={i} className="mt-1 grid gap-2 border-t border-slate-100 pt-2 sm:col-span-2 sm:grid-cols-3">
                    <p className="sm:col-span-3 text-xs font-semibold text-slate-500">{['১ম', '২য়', '৩য়', '৪র্থ'][i]} অগ্রিম</p>
                    <Field label="মঞ্জুরিকৃত" value={row.sanctioned} onChange={(v) => setAdvance(i, 'sanctioned', v)} />
                    <Field label="মোট কিস্তি" value={row.recoveredInstallments} onChange={(v) => setAdvance(i, 'recoveredInstallments', v)} />
                    <Field label="আদায়কৃত কিস্তি" value={row.recoveredCount} onChange={(v) => setAdvance(i, 'recoveredCount', v)} />
                    <Field label="আদায়যোগ্য কিস্তি" value={row.recoverableCount} onChange={(v) => setAdvance(i, 'recoverableCount', v)} />
                    <Field label="সুদ" value={row.interest} onChange={(v) => setAdvance(i, 'interest', v)} />
                  </div>
                ))}
              </Block>

              <Block title="৬। গৃহনির্মাণ অগ্রিম" cols="sm:grid-cols-2">
                <Field label="পরিমাণ" value={data.provAmount} onChange={(v) => set('provAmount', v)} />
                <Field label="কথায়" kind="locked" value={takaSentence(data.provAmount)} onChange={() => {}} />
                <Field label="আদেশ নম্বর ও তারিখ" value={data.provOrder} onChange={(v) => set('provOrder', v)} />
                <Field label="মোট কিস্তি" value={data.provInstallments} onChange={(v) => set('provInstallments', v)} />
                <Field label="আরম্ভের মাস (আদেশ)" value={data.provMonthsWords} onChange={(v) => set('provMonthsWords', v)} />
                <Field label="সাল" value={data.provRecoveredYear} onChange={(v) => set('provRecoveredYear', v)} />
                <Field label="প্রকৃত মাস" value={data.provRecoveredMonths} onChange={(v) => set('provRecoveredMonths', v)} />
                <Field label="সুদের হার" value={data.provInterest} onChange={(v) => set('provInterest', v)} />
                <Field label="দণ্ড সুদ" value={data.provPenal} onChange={(v) => set('provPenal', v)} />
                <Field label="আদায়কৃত কিস্তি" value={data.provRecoveredInst} onChange={(v) => set('provRecoveredInst', v)} />
                <Field label="আদায়কৃত টাকা" value={data.provRecoveredAmt} onChange={(v) => set('provRecoveredAmt', v)} />
                <Field label="আদায়কৃত টাকা (কথায়)" kind="locked" value={takaSentence(data.provRecoveredAmt)} onChange={() => {}} />
                <Field label="আদায়যোগ্য কিস্তি" value={data.provDueInst} onChange={(v) => set('provDueInst', v)} />
                <Field label="আদায়যোগ্য টাকা" value={data.provDueAmt} onChange={(v) => set('provDueAmt', v)} />
                <Field label="আদায়যোগ্য টাকা (কথায়)" kind="locked" value={takaSentence(data.provDueAmt)} onChange={() => {}} />
                <Field label="আরোপিত সুদ" value={data.provInterestDue} onChange={(v) => set('provInterestDue', v)} />
              </Block>
            </>
          ) : (
            <>
              <Block title="৭। মোটর কার/সাইকেল অগ্রিম" open cols="sm:grid-cols-2">
                <Field label="ক. পরিমাণ" value={data.motorAmount} onChange={(v) => set('motorAmount', v)} />
                <Field label="ক. কথায়" kind="locked" value={takaSentence(data.motorAmount)} onChange={() => {}} />
                <Field label="খ. আদেশ নম্বর ও তারিখ" value={data.motorOrder} onChange={(v) => set('motorOrder', v)} />
                <Field label="গ. মোট কিস্তি" value={data.motorInstallments} onChange={(v) => set('motorInstallments', v)} />
                <Field label="ঘ. কর্তন আরম্ভের মাস" value={data.motorMonthsWords} onChange={(v) => set('motorMonthsWords', v)} />
                <Field label="ঙ. প্রকৃত মাস" value={data.motorRecoveredMonths} onChange={(v) => set('motorRecoveredMonths', v)} />
                <Field label="ঙ. সাল" value={data.motorRecoveredYear} onChange={(v) => set('motorRecoveredYear', v)} />
                <Field label="চ. সুদের হার" value={data.motorInterest} onChange={(v) => set('motorInterest', v)} />
                <Field label="ছ. দণ্ড সুদের হার" value={data.motorPenal} onChange={(v) => set('motorPenal', v)} />
                <Field label="জ. আদায়কৃত কিস্তি" value={data.motorRecoveredInst} onChange={(v) => set('motorRecoveredInst', v)} />
                <Field label="জ. আদায়কৃত টাকা" value={data.motorRecoveredAmt} onChange={(v) => set('motorRecoveredAmt', v)} />
                <Field label="জ. আদায়কৃত টাকা (কথায়)" kind="locked" value={takaSentence(data.motorRecoveredAmt)} onChange={() => {}} />
                <Field label="ঝ. আদায়যোগ্য কিস্তি" value={data.motorDueInst} onChange={(v) => set('motorDueInst', v)} />
                <Field label="ঝ. আদায়যোগ্য টাকা" value={data.motorDueAmt} onChange={(v) => set('motorDueAmt', v)} />
                <Field label="ঝ. আদায়যোগ্য টাকা (কথায়)" kind="locked" value={takaSentence(data.motorDueAmt)} onChange={() => {}} />
                <Field label="ঞ. আরোপিত সুদ" value={data.motorInterestDue} onChange={(v) => set('motorInterestDue', v)} />
              </Block>

              <Block title="৮। অবসর/সাময়িক ভাতা অগ্রিম" cols="sm:grid-cols-2">
                <Field label="পরিমাণ" value={data.welfareAmount} onChange={(v) => set('welfareAmount', v)} />
                <Field label="কথায়" kind="locked" value={takaSentence(data.welfareAmount)} onChange={() => {}} />
              </Block>

              <Block title="৯। অগ্রিম বেতন" cols="sm:grid-cols-2">
                <Field label="পরিমাণ" value={data.advancePay} onChange={(v) => set('advancePay', v)} />
                <Field label="কথায়" kind="locked" value={takaSentence(data.advancePay)} onChange={() => {}} />
                <Field label="কিস্তির সংখ্যা" value={data.advanceSource} onChange={(v) => set('advanceSource', v)} />
              </Block>

              <Block title="১০। প্রাপ্য ছুটি" cols="sm:grid-cols-3">
                <Field label="তারিখ পর্যন্ত" kind="date" value={data.leaveUpto} onChange={(v) => set('leaveUpto', v)} />
                <Field label="ক. পূর্ণ বেতন বৎসর" value={data.fullYears} onChange={(v) => set('fullYears', v)} />
                <Field label="ক. পূর্ণ বেতন মাস" value={data.fullMonths} onChange={(v) => set('fullMonths', v)} />
                <Field label="ক. পূর্ণ বেতন দিন" value={data.fullDays} onChange={(v) => set('fullDays', v)} />
                <Field label="খ. অর্ধ বেতন বৎসর" value={data.halfYears} onChange={(v) => set('halfYears', v)} />
                <Field label="খ. অর্ধ বেতন মাস" value={data.halfMonths} onChange={(v) => set('halfMonths', v)} />
                <Field label="খ. অর্ধ বেতন দিন" value={data.halfDays} onChange={(v) => set('halfDays', v)} />
              </Block>

              <Block title="১১। অননুমোদিত ছুটি" cols="sm:grid-cols-2">
                <Field label="তারিখ হইতে" kind="date" value={data.extraFrom} onChange={(v) => set('extraFrom', v)} />
                <Field label="পর্যন্ত" kind="date" value={data.extraTo} onChange={(v) => set('extraTo', v)} />
              </Block>

              <Block title="১২। চাকরির বিবরণী ও স্বাক্ষর" cols="sm:grid-cols-2">
                <Field label="ক. প্রথম যোগদান" kind="date" value={data.firstJoin} onChange={(v) => set('firstJoin', v)} />
                <Field label="খ. বর্তমান পদে যোগদান" kind="date" value={data.currentJoin} onChange={(v) => set('currentJoin', v)} />
                <Field label="গ. জন্ম তারিখ" kind="date" value={data.birthDate} onChange={(v) => set('birthDate', v)} />
                {data.service.slice(0, 1).map((row, i) => (
                  <div key={i} className="grid gap-2 border-t border-slate-100 pt-2 sm:col-span-2 sm:grid-cols-2">
                    <Field label="চাকরিস্থল" value={row.post} onChange={(v) => setService(i, 'post', v)} />
                    <Field label="স্থায়ী নিয়োগ" value={row.permanent} onChange={(v) => setService(i, 'permanent', v)} />
                    <Field label="তারিখ" kind="date" value={row.date} onChange={(v) => setService(i, 'date', v)} />
                    <Field label="অফিসিয়েটিং নিয়োগ" value={row.payScale} onChange={(v) => setService(i, 'payScale', v)} />
                    <Field label="অফিসিয়েটিং তারিখ" kind="date" value={row.officiatingDate} onChange={(v) => setService(i, 'officiatingDate', v)} />
                    <Field label="বেতন" value={row.pay} onChange={(v) => setService(i, 'pay', v)} />
                    <Field label="অফিসিয়েটিং বেতন" value={row.payScalePay} onChange={(v) => setService(i, 'payScalePay', v)} />
                    <Field label="মন্তব্য" value={row.remarks} onChange={(v) => setService(i, 'remarks', v)} />
                  </div>
                ))}
                <Field label="স্থান" value={data.place} onChange={(v) => set('place', v)} />
                <Field label="স্বাক্ষর" value={data.signature} onChange={(v) => set('signature', v)} />
                <Field label="তারিখ" kind="date" value={data.signDate} onChange={(v) => set('signDate', v)} />
                <Field label="পদবী" value={data.designation} onChange={(v) => set('designation', v)} />
              </Block>
            </>
          )}
        </form>

        {preview ? (
          <div ref={sheetRef} className="min-w-0 rounded-xl bg-slate-100 p-4">
            <ScaledPreview>
              <LastPayCertificateSheet data={data} />
            </ScaledPreview>
          </div>
        ) : (
          <div ref={sheetRef} className="pointer-events-none fixed left-[-10000px] top-0">
            <LastPayCertificateSheet data={data} />
          </div>
        )}
      </div>
    </div>
  );
}
