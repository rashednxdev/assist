'use client';

import { createContext, useContext, useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Calendar, Download, Eye } from 'lucide-react';
import { NPS_2026, PAY_GRADES, type PayGrade } from '@ibas/shared-types';
import { downloadFormPdf } from '@/lib/salary-pdf';
import { Button } from '@/components/ui/button';
import {
  LastPayCertificateSheet,
  ADDRESSEE_OFFICES,
  emptyLastPayCertificate,
  emptyPosting,
  fiscalYearOptions,
  ledgerMonthLabels,
  type LastPayCertificateData,
  type LpcAdvance,
  type LpcPosting,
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

const BN_MONTHS = [
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
  'জুলাই',
  'আগস্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
];

function yearOptions(): string[] {
  const current = new Date().getFullYear();
  const years: string[] = [];
  for (let year = 2024; year <= current; year += 1) years.push(toBnDigits(String(year)));
  return years;
}

const EDUCATION_OPTIONS = ['০', '৫০০/-', '১০০০/-'];

function toAsciiDigits(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => String(BN.indexOf(d)));
}

function toBnDigits(raw: string): string {
  return raw.replace(/\d/g, (d) => BN[Number(d)] ?? d);
}

function leaveSpan(raw: string, max: number): string {
  const digits = toAsciiDigits(raw).replace(/\D/g, '');
  if (!digits) return '';
  const amount = Math.min(Number(digits), max);
  return toBnDigits(String(amount));
}

function maskDate(raw: string): string {
  const digits = toAsciiDigits(raw).replace(/\D/g, '').slice(0, 8);
  let out = digits.slice(0, 2);
  if (digits.length >= 2) out += '-';
  out += digits.slice(2, 4);
  if (digits.length >= 4) out += '-';
  out += digits.slice(4, 8);
  return toBnDigits(out);
}

function nidDigits(raw: string): string {
  return toBnDigits(toAsciiDigits(raw).replace(/\D/g, '').slice(0, 17));
}

function nidLengthOk(raw: string): boolean {
  const n = nidDigits(raw).length;
  return n === 10 || n === 17;
}

function isoToForm(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return '';
  return toBnDigits(`${match[3]}-${match[2]}-${match[1]}`);
}

function formToIso(text: string): string {
  const match = /^(\d{2})-(\d{2})-(\d{4})$/.exec(toAsciiDigits(text));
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

function RadioField({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
}) {
  return (
    <fieldset className="rounded-lg border border-[#c5d5e4] px-3 py-2">
      <legend className="px-1 text-[10px] font-semibold text-[#1566b8]">{label}</legend>
      <div className="flex flex-wrap gap-x-3 gap-y-1">
        {options.map((option) => (
          <label key={option} className="inline-flex items-center gap-1.5 text-sm text-slate-900">
            <input
              type="radio"
              name={label}
              checked={value === option}
              onChange={() => onChange(option)}
            />
            {option}
          </label>
        ))}
      </div>
    </fieldset>
  );
}

const SUGGEST_KEY = 'lpc-field-suggestions';

type SuggestApi = {
  options: (key: string) => string[];
  remember: (key: string, value: string) => void;
};

const SuggestContext = createContext<SuggestApi>({ options: () => [], remember: () => {} });

function useSuggestions(): SuggestApi {
  const [memory, setMemory] = useState<Record<string, string[]>>({});

  useEffect(() => {
    try {
      const parsed = JSON.parse(localStorage.getItem(SUGGEST_KEY) ?? '{}') as unknown;
      if (parsed && typeof parsed === 'object') setMemory(parsed as Record<string, string[]>);
    } catch {
      setMemory({});
    }
  }, []);

  const remember = (key: string, value: string) => {
    const text = value.trim();
    if (!text) return;
    setMemory((prev) => {
      const next = { ...prev, [key]: [text, ...(prev[key] ?? []).filter((item) => item !== text)].slice(0, 12) };
      localStorage.setItem(SUGGEST_KEY, JSON.stringify(next));
      return next;
    });
  };

  return { options: (key) => memory[key] ?? [], remember };
}

function SuggestList({ id, values }: { id: string; values: string[] }) {
  return (
    <datalist id={id}>
      {values.map((option) => (
        <option key={option} value={option} />
      ))}
    </datalist>
  );
}

function useFieldSuggest(key: string) {
  const listId = useId();
  const { options, remember } = useContext(SuggestContext);
  return {
    listId,
    values: options(key),
    bind: {
      name: key,
      autoComplete: 'on' as const,
      list: listId,
      onBlur: (event: FocusEvent<HTMLInputElement>) => remember(key, event.currentTarget.value),
    },
  };
}

function CellInput({
  memoryKey,
  label,
  value,
  onChange,
  className,
  inputMode,
}: {
  memoryKey: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
  inputMode?: 'numeric';
}) {
  const suggest = useFieldSuggest(memoryKey);
  return (
    <>
      <input
        {...suggest.bind}
        aria-label={label}
        inputMode={inputMode}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className={className}
      />
      <SuggestList id={suggest.listId} values={suggest.values} />
    </>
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
  const suggest = useFieldSuggest(label);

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
          {...suggest.bind}
          value={value}
          inputMode="numeric"
          placeholder=" "
          onChange={(e) => onChange(maskDate(e.target.value))}
          className={`${controlClass} pr-10 placeholder:text-transparent`}
        />
        <SuggestList id={suggest.listId} values={suggest.values} />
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
        {...(kind === 'locked' ? {} : suggest.bind)}
        value={value}
        readOnly={kind === 'locked'}
        aria-readonly={kind === 'locked' || undefined}
        tabIndex={kind === 'locked' ? -1 : undefined}
        placeholder=" "
        onChange={(e) => {
          if (kind === 'locked') return;
          onChange(toBnDigits(e.target.value));
        }}
        onPaste={(e) => {
          if (kind === 'locked') e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (kind === 'locked') e.preventDefault();
        }}
        className={`${controlClass} placeholder:text-transparent ${kind === 'locked' ? 'cursor-default bg-slate-100 text-slate-800 focus:border-[#c5d5e4] focus:ring-0' : ''}`}
      />
      {kind === 'locked' ? null : <SuggestList id={suggest.listId} values={suggest.values} />}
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
  const years = yearOptions();
  const fiscalYears = fiscalYearOptions();
  const ledgerMonths = ledgerMonthLabels(data.ledgerYear);
  const suggestions = useSuggestions();

  function set<K extends keyof LastPayCertificateData>(key: K, value: LastPayCertificateData[K]) {
    setData((prev) => ({ ...prev, [key]: value }));
  }

  function setLedger(index: number, value: string) {
    setData((prev) => ({
      ...prev,
      ledgerAmounts: prev.ledgerAmounts.map((amount, i) => (i === index ? value : amount)),
    }));
  }

  function setAdvance(index: number, key: keyof LpcAdvance, value: string) {
    setData((prev) => ({
      ...prev,
      advances: prev.advances.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  }

  function setService<K extends Exclude<keyof LpcServiceRow, 'postings'>>(index: number, key: K, value: LpcServiceRow[K]) {
    setData((prev) => ({
      ...prev,
      service: prev.service.map((row, i) => (i === index ? { ...row, [key]: value } : row)),
    }));
  }

  function setPosting(index: number, postingIndex: number, key: keyof LpcPosting, value: string) {
    setData((prev) => ({
      ...prev,
      service: prev.service.map((row, i) =>
        i === index
          ? {
              ...row,
              postings: row.postings.map((posting, n) => (n === postingIndex ? { ...posting, [key]: value } : posting)),
            }
          : row,
      ),
    }));
  }

  function addPosting(index: number) {
    setData((prev) => ({
      ...prev,
      service: prev.service.map((row, i) => (i === index ? { ...row, postings: [...row.postings, emptyPosting()] } : row)),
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
    <SuggestContext.Provider value={suggestions}>
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden px-4 py-4 sm:px-6">
      <div className="flex shrink-0 flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold text-[#1566b8]">ফরম নং-এটিসি ৫ (ক)</p>
          <h1 className="text-2xl font-bold text-[#0a2f5b]">শেষ বেতনের প্রত্যয়ন পত্র</h1>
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

      <div className={`mt-4 grid min-h-0 min-w-0 flex-1 gap-6 ${preview ? 'grid-rows-[minmax(0,1fr)_minmax(0,1fr)] xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)] xl:grid-rows-1' : ''}`}>
        <form className="flex min-h-0 min-w-0 flex-col overflow-hidden" autoComplete="on" onSubmit={(e) => e.preventDefault()} onKeyDown={onFormKeyDown}>
          <div className="grid shrink-0 grid-cols-2 gap-2">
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

          <div className="mt-3 min-h-0 flex-1 space-y-3 overflow-y-auto overscroll-contain pr-1">
          {sheetPage === 1 ? (
            <>
              <Block title="০। প্রাথমিক তথ্য" open cols="sm:grid-cols-2">
                <Field label="জাতীয় পরিচয় পত্র নম্বর" value={data.nid} onChange={(v) => set('nid', nidDigits(v))} />
                {data.nid && !nidLengthOk(data.nid) ? (
                  <p className="text-xs text-rose-700 sm:col-span-2">জাতীয় পরিচয়পত্র ১০ অথবা ১৭ সংখ্যার হতে হবে।</p>
                ) : null}
                <Field label="ভেরিফিকেশন নম্বর" value={data.verificationNo} onChange={(v) => set('verificationNo', v)} />
                <div className="overflow-x-auto sm:col-span-2">
                  <table className="w-full border-collapse text-[12px] leading-tight">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[11px] text-slate-600">
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">রেজিষ্টার</th>
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">ভলিয়ম</th>
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">পেজ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ['অডিট', 'auditVolume', 'auditPage', data.auditVolume, data.auditPage],
                          ['জিপিএফ', 'gpfVolume', 'gpfPage', data.gpfVolume, data.gpfPage],
                        ] as const
                      ).map(([name, volumeKey, pageKey, volume, page]) => (
                        <tr key={name}>
                          <th className="whitespace-nowrap border border-slate-200 px-1.5 py-0.5 text-left font-semibold text-slate-700">{name}</th>
                          {(
                            [
                              [volumeKey, 'ভলিয়ম', volume],
                              [pageKey, 'পেজ', page],
                            ] as const
                          ).map(([key, label, value]) => (
                            <td key={key} className="border border-slate-200 p-0.5">
                              <CellInput
                                memoryKey={`রেজিষ্টার ${label}`}
                                label={`${name} রেজিষ্টার — ${label}`}
                                value={value}
                                onChange={(v) => set(key, v)}
                                className="h-8 w-full min-w-[4rem] rounded border border-transparent px-1 text-[13px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Block>

              <Block title="১। বদলী সংক্রান্ত তথ্য" open>
                <Field label="জনাব/বেগম" value={data.name} onChange={(v) => set('name', v)} />
                <Field label="ক. বদলীর আদেশ নম্বর ও তারিখ" value={data.order} onChange={(v) => set('order', v)} />
                <Field label="খ. কর্মরত অফিসের নাম" value={data.workingOffice} onChange={(v) => set('workingOffice', v)} />
                <Field label="গ. বদলীকৃত অফিসের নাম" value={data.transferredOffice} onChange={(v) => set('transferredOffice', v)} />
                <Field label="ঘ. দায়িত্বভার প্রদান/অব্যাহতির তারিখ" kind="date" value={data.relievingDate} onChange={(v) => set('relievingDate', v)} />
                <Field
                  label="চ. বেতন স্কেল"
                  kind="select"
                  value={data.payScale}
                  options={SCALE_OPTIONS.map((row) => row.label)}
                  onChange={(v) => set('payScale', v)}
                />
              </Block>

              <Block title="২। পরিশোধিত বেতন-ভাতা" cols="sm:grid-cols-2">
                <Field label="তারিখ পর্যন্ত" kind="date" value={data.paidThrough} onChange={(v) => set('paidThrough', v)} />
                <Field label="ক. (৩১১১১০১) মূল বেতন" value={data.basic} onChange={(v) => set('basic', v)} />
                <Field label="খ. (৩১১১৩৫২) বিশেষ সুবিধা" value={data.special} onChange={(v) => set('special', v)} />
                <Field label="গ. (৩১১১৩১০) বাড়ি ভাড়া ভাতা" value={data.house} onChange={(v) => set('house', v)} />
                <Field label="ঘ. (৩২১১১০৬) আপ্যায়ন ভাতা" value={data.duty} onChange={(v) => set('duty', v)} />
                <RadioField
                  label="চ. (৩১১১৩০৬) শিক্ষা ভাতা"
                  value={data.education}
                  options={EDUCATION_OPTIONS}
                  onChange={(v) => set('education', v)}
                />
                <Field label="ছ. (৩১১১৩০১) দায়িত্ব ভাতা" value={data.transport} onChange={(v) => set('transport', v)} />
                <Field label="জ. (৩১১১৩১২) মোবাইল ভাতা" value={data.tiffin} onChange={(v) => set('tiffin', v)} />
                <Field label="ঝ. (৩১১১৩১৩) টেলিফোন নগদায়ন ভাতা" value={data.other} onChange={(v) => set('other', v)} />
                <Field label="ঞ." value={data.allowanceJ} onChange={(v) => set('allowanceJ', v)} />
              </Block>

              <Block title="৩। কর্তন" cols="sm:grid-cols-2">
                <Field label="গ. (৩৮২১১০৩) পৌর কর" value={data.gi} onChange={(v) => set('gi', v)} />
                <Field label="ঘ. (৮১৭২৪০১) গ্যাস ভাড়া" value={data.houseRentDed} onChange={(v) => set('houseRentDed', v)} />
                <Field label="ঙ. (১৪২২৪০৪) পানি/পয়ঃপ্রনালী" value={data.water} onChange={(v) => set('water', v)} />
                <Field label="ছ. (১১১১১০১) আয়কর" value={data.incomeTax} onChange={(v) => set('incomeTax', v)} />
                <Field label="জ. (৮১১২২০১) জিপিএফ" value={data.gpfContrib} onChange={(v) => set('gpfContrib', v)} />
                <Field label="ঝ." value={data.dedI} onChange={(v) => set('dedI', v)} />
                <Field label="ঞ." value={data.dedJ} onChange={(v) => set('dedJ', v)} />
              </Block>

              <Block title="৪। ছুটিতে বেতন" cols="sm:grid-cols-3">
                <Field label="পূর্ণ হইতে" kind="date" value={data.fullFrom1} onChange={(v) => set('fullFrom1', v)} />
                <Field label="পূর্ণ পর্যন্ত" kind="date" value={data.fullTo1} onChange={(v) => set('fullTo1', v)} />
                <Field label="পূর্ণ মাসিক" value={data.fullAmt1} onChange={(v) => set('fullAmt1', v)} />
                <Field label="অর্ধ হইতে" kind="date" value={data.halfFrom1} onChange={(v) => set('halfFrom1', v)} />
                <Field label="অর্ধ পর্যন্ত" kind="date" value={data.halfTo1} onChange={(v) => set('halfTo1', v)} />
                <Field label="অর্ধ মাসিক" value={data.halfAmt1} onChange={(v) => set('halfAmt1', v)} />
              </Block>

              <Block title="৫। ভবিষ্য তহবিল" cols="sm:grid-cols-2">
                <Field label="ক. হিসাব নম্বর" value={data.policyNo} onChange={(v) => set('policyNo', v)} />
                <Field label="খ. মাসিক চাঁদার হার" value={data.premiumRate} onChange={(v) => set('premiumRate', v)} />
                <Field label="ঘ. সমাপনী সাল" kind="select" value={data.balanceYear} options={years} onChange={(v) => set('balanceYear', v)} />
                <Field label="ঘ. সমাপনী স্থিতি" value={data.balanceAmount} onChange={(v) => set('balanceAmount', v)} />
                <Field label="ঙ. জমা হইতে সাল" kind="select" value={data.intFromYear} options={years} onChange={(v) => set('intFromYear', v)} />
                <Field label="ঙ. জমা হইতে মাস" kind="select" value={data.intFromMonth} options={BN_MONTHS} onChange={(v) => set('intFromMonth', v)} />
                <Field label="ঙ. জমা পর্যন্ত সাল" kind="select" value={data.intToYear} options={years} onChange={(v) => set('intToYear', v)} />
                <Field label="ঙ. জমা পর্যন্ত মাস" kind="select" value={data.intToMonth} options={BN_MONTHS} onChange={(v) => set('intToMonth', v)} />
                <Field label="মাস পর্যন্ত জমা" value={data.intTotal} onChange={(v) => set('intTotal', v)} />
                <div className="sm:col-span-2 overflow-x-auto">
                  <table className="w-full border-collapse text-[11px] leading-tight">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[10px] text-slate-600">
                        <th className="border border-slate-200 px-1 py-1 font-semibold">অগ্রিম</th>
                        <th className="border border-slate-200 px-1 py-1 font-semibold">মঞ্জুরীকৃত</th>
                        <th className="border border-slate-200 px-1 py-1 font-semibold">মোট কিস্তি</th>
                        <th className="border border-slate-200 px-1 py-1 font-semibold">আদায়কৃত</th>
                        <th className="border border-slate-200 px-1 py-1 font-semibold">আদায়যোগ্য</th>
                        <th className="border border-slate-200 px-1 py-1 font-semibold">সুদ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.advances.map((row, i) => (
                        <tr key={i}>
                          <th className="whitespace-nowrap border border-slate-200 px-1 py-0.5 text-left text-[11px] font-semibold text-slate-700">
                            {['১ম', '২য়', '৩য়', '৪র্থ'][i]} অগ্রিম
                          </th>
                          {(
                            [
                              ['sanctioned', 'মঞ্জুরীকৃত', row.sanctioned],
                              ['recoveredInstallments', 'মোট কিস্তি', row.recoveredInstallments],
                              ['recoveredCount', 'আদায়কৃত', row.recoveredCount],
                              ['recoverableCount', 'আদায়যোগ্য', row.recoverableCount],
                              ['interest', 'সুদ', row.interest],
                            ] as const
                          ).map(([key, label, value]) => (
                            <td key={key} className="border border-slate-200 p-0.5">
                              <CellInput
                                memoryKey={`অগ্রিম ${label}`}
                                label={`${['১ম', '২য়', '৩য়', '৪র্থ'][i]} অগ্রিম ${label}`}
                                value={value}
                                onChange={(v) => setAdvance(i, key, toBnDigits(v))}
                                className="h-7 w-full min-w-[3.2rem] rounded border border-transparent px-1 text-[11px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Block>

              <Block title="৬। গৃহনির্মাণ অগ্রিম" cols="sm:grid-cols-2">
                <Field label="পরিমাণ" value={data.provAmount} onChange={(v) => set('provAmount', v)} />
                <Field label="আদেশ নম্বর ও তারিখ" value={data.provOrder} onChange={(v) => set('provOrder', v)} />
                <Field label="মোট কিস্তি" value={data.provInstallments} onChange={(v) => set('provInstallments', v)} />
                <Field label="আরম্ভের মাস (আদেশ)" value={data.provMonthsWords} onChange={(v) => set('provMonthsWords', v)} />
                <Field label="সাল" value={data.provRecoveredYear} onChange={(v) => set('provRecoveredYear', v)} />
                <Field label="প্রকৃত মাস" value={data.provRecoveredMonths} onChange={(v) => set('provRecoveredMonths', v)} />
                <Field label="প্রকৃত সাল" value={data.provActualYear} onChange={(v) => set('provActualYear', v)} />
                <Field label="সুদের হার" value={data.provInterest} onChange={(v) => set('provInterest', v)} />
                <Field label="দণ্ড সুদ" value={data.provPenal} onChange={(v) => set('provPenal', v)} />
                <Field label="আদায়কৃত কিস্তি" value={data.provRecoveredInst} onChange={(v) => set('provRecoveredInst', v)} />
                <Field label="আদায়কৃত টাকা" value={data.provRecoveredAmt} onChange={(v) => set('provRecoveredAmt', v)} />
                <Field label="আদায়যোগ্য কিস্তি" value={data.provDueInst} onChange={(v) => set('provDueInst', v)} />
                <Field label="আদায়যোগ্য টাকা" value={data.provDueAmt} onChange={(v) => set('provDueAmt', v)} />
                <Field label="অর্জিত সুদ" value={data.provInterestDue} onChange={(v) => set('provInterestDue', v)} />
              </Block>

              <Block title="লেজার কার্ড" open>
                <Field
                  label="অর্থবছর"
                  kind="select"
                  value={data.ledgerYear}
                  options={fiscalYears}
                  onChange={(v) => set('ledgerYear', v)}
                />
                <div className="grid grid-cols-1 gap-1.5 border-b border-slate-300 pb-2 sm:col-span-2 sm:grid-cols-2">
                  {ledgerMonths.map((month, i) => (
                    <label key={month} className="flex items-center gap-1 text-[12px]">
                      <span className="w-[6.6rem] shrink-0 font-semibold text-slate-700">{month} =</span>
                      <CellInput
                        memoryKey="লেজার টাকা"
                        label={`${month} টাকা`}
                        value={data.ledgerAmounts[i] ?? ''}
                        onChange={(v) => setLedger(i, toBnDigits(v))}
                        className="h-7 w-[4.5rem] rounded border border-slate-200 px-1 text-[12px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                      />
                      <span className="text-slate-600">/-</span>
                    </label>
                  ))}
                </div>
              </Block>
            </>
          ) : (
            <>
              <Block title="৭। মোটর কার/সাইকেল অগ্রিম" open cols="sm:grid-cols-2">
                <Field label="ক. পরিমাণ" value={data.motorAmount} onChange={(v) => set('motorAmount', v)} />
                <Field label="খ. আদেশ নম্বর ও তারিখ" value={data.motorOrder} onChange={(v) => set('motorOrder', v)} />
                <Field label="গ. মোট কিস্তি" value={data.motorInstallments} onChange={(v) => set('motorInstallments', v)} />
                <Field label="ঘ. কর্তন আরম্ভের মাস" value={data.motorMonthsWords} onChange={(v) => set('motorMonthsWords', v)} />
                <Field label="ঘ. সাল" value={data.motorStartYear} onChange={(v) => set('motorStartYear', v)} />
                <Field label="ঙ. প্রকৃত মাস" value={data.motorRecoveredMonths} onChange={(v) => set('motorRecoveredMonths', v)} />
                <Field label="ঙ. সাল" value={data.motorRecoveredYear} onChange={(v) => set('motorRecoveredYear', v)} />
                <Field label="চ. সুদের হার" value={data.motorInterest} onChange={(v) => set('motorInterest', v)} />
                <Field label="ছ. দণ্ড সুদের হার" value={data.motorPenal} onChange={(v) => set('motorPenal', v)} />
                <Field label="জ. আদায়কৃত কিস্তি" value={data.motorRecoveredInst} onChange={(v) => set('motorRecoveredInst', v)} />
                <Field label="জ. আদায়কৃত টাকা" value={data.motorRecoveredAmt} onChange={(v) => set('motorRecoveredAmt', v)} />
                <Field label="ঝ. আদায়যোগ্য কিস্তি" value={data.motorDueInst} onChange={(v) => set('motorDueInst', v)} />
                <Field label="ঝ. আদায়যোগ্য টাকা" value={data.motorDueAmt} onChange={(v) => set('motorDueAmt', v)} />
                <Field label="ঞ. অর্জিত সুদ" value={data.motorInterestDue} onChange={(v) => set('motorInterestDue', v)} />
              </Block>

              <Block title="৮। ভ্রমণ/দৈনিক ভাতা অগ্রিম" cols="sm:grid-cols-2">
                <Field label="পরিমাণ" value={data.welfareAmount} onChange={(v) => set('welfareAmount', v)} />
              </Block>

              <Block title="৯। অগ্রিম বেতন" cols="sm:grid-cols-2">
                <Field label="পরিমাণ" value={data.advancePay} onChange={(v) => set('advancePay', v)} />
                <Field label="কিস্তির সংখ্যা" value={data.advanceSource} onChange={(v) => set('advanceSource', v)} />
              </Block>

              <Block title="১০। প্রাপ্য ছুটি" cols="sm:grid-cols-2">
                <Field label="খ্রি: হতে" kind="date" value={data.leaveFrom} onChange={(v) => set('leaveFrom', v)} />
                <Field label="খ্রি: তারিখ পর্যন্ত" kind="date" value={data.leaveUpto} onChange={(v) => set('leaveUpto', v)} />
                <div className="overflow-x-auto sm:col-span-2">
                  <table className="w-full border-collapse text-[12px] leading-tight">
                    <thead>
                      <tr className="bg-slate-50 text-left text-[11px] text-slate-600">
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">ছুটি ধরণ</th>
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">বছর</th>
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">মাস</th>
                        <th className="border border-slate-200 px-1.5 py-1 font-semibold">দিন</th>
                      </tr>
                    </thead>
                    <tbody>
                      {(
                        [
                          ['গড় বেতনে', 'fullYears', 'fullMonths', 'fullDays', data.fullYears, data.fullMonths, data.fullDays],
                          ['অর্ধ-গড় বেতনে', 'halfYears', 'halfMonths', 'halfDays', data.halfYears, data.halfMonths, data.halfDays],
                        ] as const
                      ).map(([kind, yearKey, monthKey, dayKey, year, month, day]) => (
                        <tr key={kind}>
                          <th className="whitespace-nowrap border border-slate-200 px-1.5 py-0.5 text-left font-semibold text-slate-700">{kind}</th>
                          {(
                            [
                              [yearKey, 'বছর', year, 4],
                              [monthKey, 'মাস', month, 12],
                              [dayKey, 'দিন', day, 31],
                            ] as const
                          ).map(([key, label, value, max]) => (
                            <td key={key} className="border border-slate-200 p-0.5">
                              <CellInput
                                memoryKey={`ছুটি ${label}`}
                                label={`${kind} ${label}`}
                                inputMode="numeric"
                                value={value}
                                onChange={(v) => set(key, leaveSpan(v, max))}
                                className="h-8 w-full min-w-[3rem] rounded border border-transparent px-1 text-[13px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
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
                  <div key={i} className="grid gap-2 border-t border-slate-100 pt-2 sm:col-span-2">
                    <div className="grid gap-2 sm:grid-cols-2">
                      <Field label="চাকুরিস্থল" value={row.post} onChange={(v) => setService(i, 'post', v)} />
                      <Field label="স্থায়ী নিয়োগ" value={row.permanent} onChange={(v) => setService(i, 'permanent', v)} />
                    </div>
                    <div className="flex items-end gap-2">
                      <div className="min-w-0 flex-1">
                        <Field label="তারিখ" kind="date" value={row.date} onChange={(v) => setService(i, 'date', v)} />
                      </div>
                      <span className="shrink-0 pb-3 text-sm font-semibold text-slate-700">হতে</span>
                      <div className="min-w-0 flex-1">
                        <Field label="তারিখ পর্যন্ত" kind="date" value={row.dateTo} onChange={(v) => setService(i, 'dateTo', v)} />
                      </div>
                    </div>
                    <Field label="অফিসিয়েটিং নিয়োগ" value={row.payScale} onChange={(v) => setService(i, 'payScale', v)} />
                    <div className="overflow-x-auto">
                      <table className="w-full border-collapse text-[11px] leading-tight">
                        <thead>
                          <tr className="bg-slate-50 text-left text-[10px] text-slate-600">
                            <th className="border border-slate-200 px-1 py-1 font-semibold">তারিখ</th>
                            <th className="border border-slate-200 px-1 py-1 font-semibold">বেতন</th>
                            <th className="border border-slate-200 px-1 py-1 font-semibold">বেতন স্কেল</th>
                          </tr>
                        </thead>
                        <tbody>
                          {row.postings.map((posting, n) => (
                            <tr key={n}>
                              <td className="border border-slate-200 p-0.5">
                                <label className="relative block">
                                  <CellInput
                                    memoryKey="চাকরির তারিখ"
                                    label={`${n + 1} সারি তারিখ`}
                                    inputMode="numeric"
                                    value={posting.date}
                                    onChange={(v) => setPosting(i, n, 'date', maskDate(v))}
                                    className="h-7 w-full rounded border border-transparent px-1 pr-5 text-[11px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                                  />
                                  <input
                                    type="date"
                                    tabIndex={-1}
                                    aria-label={`${n + 1} সারি তারিখ পিকার`}
                                    value={formToIso(posting.date)}
                                    onChange={(e) => setPosting(i, n, 'date', isoToForm(e.target.value))}
                                    onClick={(e) => e.currentTarget.showPicker?.()}
                                    className="absolute right-0 top-0 h-7 w-5 cursor-pointer opacity-0"
                                  />
                                </label>
                              </td>
                              <td className="border border-slate-200 p-0.5">
                                <CellInput
                                  memoryKey="চাকরির বেতন"
                                  label={`${n + 1} সারি বেতন`}
                                  value={posting.pay}
                                  onChange={(v) => setPosting(i, n, 'pay', toBnDigits(v))}
                                  className="h-7 w-full min-w-[3rem] rounded border border-transparent px-1 text-[11px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                                />
                              </td>
                              <td className="border border-slate-200 p-0.5">
                                <select
                                  aria-label={`${n + 1} সারি বেতন স্কেল`}
                                  value={posting.scale}
                                  onChange={(e) => setPosting(i, n, 'scale', e.target.value)}
                                  className="h-7 w-full min-w-[8rem] rounded border border-transparent bg-white px-1 text-[10px] outline-none focus:border-[#1566b8] focus:ring-1 focus:ring-[#1566b8]/30"
                                >
                                  <option value="">{''}</option>
                                  {SCALE_OPTIONS.map((option) => (
                                    <option key={option.label} value={option.label}>
                                      {option.label}
                                    </option>
                                  ))}
                                </select>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    <button
                      type="button"
                      onClick={() => addPosting(i)}
                      className="justify-self-start rounded-lg border border-[#1566b8] px-3 py-1.5 text-xs font-bold text-[#1566b8]"
                    >
                      সারি যোগ
                    </button>
                    <Field label="মন্তব্য" value={row.remarks} onChange={(v) => setService(i, 'remarks', v)} />
                  </div>
                ))}
                <Field label="স্মারক" value={data.memoNo} onChange={(v) => set('memoNo', v)} />
                <Field label="স্মারকের তারিখ" kind="date" value={data.memoDate} onChange={(v) => set('memoDate', v)} />
                <Field
                  label="অফিসের ধরণ"
                  kind="select"
                  value={data.addresseeOffice}
                  options={ADDRESSEE_OFFICES.map(([code]) => code)}
                  onChange={(v) => set('addresseeOffice', v)}
                />
                <Field label="বরাবর ১ (অফিসের নাম)" value={data.addressee1} onChange={(v) => set('addressee1', v)} />
                <Field label="বদলীকৃত পদ" value={data.addressee2} onChange={(v) => set('addressee2', v)} />
              </Block>
            </>
          )}
          </div>
        </form>

        {preview ? (
          <div ref={sheetRef} className="min-h-0 min-w-0 overflow-y-auto overscroll-contain rounded-xl bg-slate-100 p-4">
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
    </SuggestContext.Provider>
  );
}
