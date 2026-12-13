'use client';

import { createContext, useContext, useEffect, useId, useRef, useState, type FocusEvent, type KeyboardEvent, type ReactNode } from 'react';
import { Calendar, Download, Eye, Trash2 } from 'lucide-react';
import { NPS_2015, NPS_2026, PAY_GRADES, type PayGrade } from '@ibas/shared-types';
import { downloadFormPdf } from '@/lib/salary-pdf';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import {
  LastPayCertificateSheet,
  ADDRESSEE_OFFICES,
  emptyLastPayCertificate,
  emptyPosting,
  formatNid,
  ledgerFundFields,
  ledgerMoneyDigits,
  fiscalYearOptions,
  ledgerMonthLabels,
  SERVICE_REMARK_OPTIONS,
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

const EDUCATION_OPTIONS = ['০', '৫০০', '১০০০'];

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

function dateDigitsBefore(value: string, index: number): number {
  return toAsciiDigits(value.slice(0, index)).replace(/\D/g, '').length;
}

function dateCaret(masked: string, digitCount: number): number {
  if (digitCount <= 0) return 0;
  let seen = 0;
  for (let i = 0; i < masked.length; i += 1) {
    if (masked[i] !== '-') seen += 1;
    if (seen === digitCount) return i + 1;
  }
  return masked.length;
}

function applyDateKeyDown(e: KeyboardEvent<HTMLInputElement>, onChange: (value: string) => void) {
  if (e.key !== 'Backspace' && e.key !== 'Delete') return;
  const el = e.currentTarget;
  const start = el.selectionStart ?? 0;
  const end = el.selectionEnd ?? 0;
  if (start !== end) return;
  const value = el.value;
  let from = start;
  let to = start;
  if (e.key === 'Backspace') {
    if (start === 0) return;
    from = start - 1;
    if (value[from] === '-' && from > 0) from -= 1;
  } else {
    if (start >= value.length) return;
    to = start + 1;
    if (value[start] === '-' && to < value.length) to += 1;
  }
  e.preventDefault();
  const kept = dateDigitsBefore(value, from);
  const next = maskDate(value.slice(0, from) + value.slice(to));
  onChange(next);
  requestAnimationFrame(() => {
    const caret = dateCaret(next, kept);
    el.setSelectionRange(caret, caret);
  });
}

function nidDigits(raw: string): string {
  return toBnDigits(toAsciiDigits(raw).replace(/\D/g, '').slice(0, 17));
}

function digitsMax(raw: string, max: number): string {
  return toBnDigits(toAsciiDigits(raw).replace(/\D/g, '').slice(0, max));
}

function moneyDigits(raw: string): string {
  const ascii = toAsciiDigits(raw).replace(/[^\d.]/g, '');
  const dot = ascii.indexOf('.');
  const text = dot < 0 ? ascii : `${ascii.slice(0, dot)}.${ascii.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
  return toBnDigits(text);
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

function monthEnd(raw: string): string {
  const masked = maskDate(raw);
  const iso = formToIso(masked);
  if (!iso) return masked;
  const year = Number(iso.slice(0, 4));
  const month = Number(iso.slice(5, 7));
  if (!Number.isFinite(year) || !Number.isFinite(month)) return masked;
  const last = new Date(year, month, 0).getDate();
  return isoToForm(`${year}-${String(month).padStart(2, '0')}-${String(last).padStart(2, '0')}`);
}

type ServiceTouch = {
  payManual: Set<string>;
  scaleManual: Set<string>;
  dateManual: Set<string>;
  remarkManual: Set<string>;
  dateToManual: Set<number>;
};

const PAY_FIX_2026 = '2026-07-01';

function postingKey(serviceIndex: number, postingIndex: number): string {
  return `${serviceIndex}:${postingIndex}`;
}

function isJulyFirst(dateText: string): boolean {
  const iso = formToIso(dateText);
  return /^\d{4}-07-01$/.test(iso);
}

function isPayFixation2026(dateText: string): boolean {
  return formToIso(dateText) === PAY_FIX_2026;
}

function defaultRemarkForDate(dateText: string): string {
  return isJulyFirst(dateText) ? 'বার্ষিক ইনক্রিমেন্ট' : '';
}

function scaleLabelFor(kind: '2015' | '2026', grade: PayGrade): string {
  const steps = kind === '2015' ? NPS_2015[grade] : NPS_2026[grade];
  const low = steps[0] ?? 0;
  const high = steps[steps.length - 1] ?? low;
  const year = kind === '2015' ? '২০১৫' : '২০২৬';
  return `${year} ${GRADE_ORDINAL[grade]} (${bnMoney(low)} - ${bnMoney(high)})`;
}

const SERVICE_SCALE_OPTIONS = [
  ...PAY_GRADES.map((grade) => scaleLabelFor('2015', grade)),
  ...PAY_GRADES.map((grade) => scaleLabelFor('2026', grade)),
];

function payNumber(raw: string): number | null {
  const digits = toAsciiDigits(raw).replace(/\D/g, '');
  if (!digits) return null;
  return Number(digits);
}

/** Lowest step index wins when one basic sits on more than one grade. */
function matchNps(kind: '2015' | '2026', amount: number): { kind: '2015' | '2026'; grade: PayGrade; index: number } | null {
  const table = kind === '2015' ? NPS_2015 : NPS_2026;
  let best: { kind: '2015' | '2026'; grade: PayGrade; index: number } | null = null;
  for (const grade of PAY_GRADES) {
    const index = table[grade].indexOf(amount);
    if (index < 0) continue;
    if (!best || index < best.index || (index === best.index && grade < best.grade)) best = { kind, grade, index };
  }
  return best;
}

function matchPayScale(amount: number, dateText?: string): { kind: '2015' | '2026'; grade: PayGrade; index: number } | null {
  const prefer2026 = dateText ? uses2026Scale(dateText) : false;
  return prefer2026
    ? (matchNps('2026', amount) ?? matchNps('2015', amount))
    : (matchNps('2015', amount) ?? matchNps('2026', amount));
}

function uses2026Scale(dateText: string): boolean {
  const iso = formToIso(dateText);
  return iso !== '' && iso >= '2026-07-01';
}

function scaleForStep(grade: PayGrade, dateText: string): string {
  return scaleLabelFor(uses2026Scale(dateText) ? '2026' : '2015', grade);
}

function todayIso(): string {
  const now = new Date();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${now.getFullYear()}-${month}-${day}`;
}

/** A finished until-date cannot be later than today. Incomplete text is left as typed. */
function clampUntil(raw: string): string {
  const iso = formToIso(raw);
  if (!iso) return raw;
  return iso > todayIso() ? isoToForm(todayIso()) : raw;
}

/** 1 July dates strictly after the first date and strictly before the until-date. */
function julyDatesBetween(startIso: string, untilIso: string): string[] {
  if (startIso >= untilIso) return [];
  const year = Number(startIso.slice(0, 4));
  if (!Number.isFinite(year)) return [];
  let july = startIso < `${year}-07-01` ? `${year}-07-01` : `${year + 1}-07-01`;
  const dates = [startIso];
  while (july < untilIso && dates.length < 80) {
    dates.push(july);
    july = `${Number(july.slice(0, 4)) + 1}-07-01`;
  }
  return dates;
}

function withPostingDefaults(prev: LpcPosting | undefined, date: string, touchKey: string, touch: ServiceTouch): LpcPosting {
  const remarkManual = touch.remarkManual.has(touchKey);
  return {
    date,
    pay: prev?.pay ?? '',
    scale: prev?.scale ?? '',
    remarks: remarkManual ? (prev?.remarks ?? '') : defaultRemarkForDate(date),
  };
}

function fillJulyDates(row: LpcServiceRow, serviceIndex: number, touch: ServiceTouch): LpcServiceRow {
  const startIso = formToIso(row.date);
  const untilIso = formToIso(row.dateTo);
  if (!startIso || !untilIso) return { ...row, postings: [] };
  const dates = julyDatesBetween(startIso, untilIso);
  const postings = dates.map((iso, n) =>
    withPostingDefaults(row.postings[n], isoToForm(iso), postingKey(serviceIndex, n), touch),
  );
  return { ...row, postings };
}

/** Keep rows before `fromIndex`, set that row's date, then append each 01-07 until dateTo. */
function rebuildPostingsFrom(
  row: LpcServiceRow,
  serviceIndex: number,
  fromIndex: number,
  dateText: string,
  touch: ServiceTouch,
): LpcServiceRow {
  const untilIso = formToIso(row.dateTo);
  const startIso = formToIso(dateText);
  if (!startIso || !untilIso || startIso >= untilIso) {
    const kept = row.postings.slice(0, fromIndex);
    const current = withPostingDefaults(row.postings[fromIndex], dateText, postingKey(serviceIndex, fromIndex), touch);
    return { ...row, postings: [...kept, current] };
  }
  const kept = row.postings.slice(0, fromIndex);
  const year = Number(startIso.slice(0, 4));
  let july = startIso < `${year}-07-01` ? `${year}-07-01` : `${year + 1}-07-01`;
  const dates = [startIso];
  while (july < untilIso && dates.length < 80) {
    dates.push(july);
    july = `${Number(july.slice(0, 4)) + 1}-07-01`;
  }
  const rebuilt = dates.map((iso, offset) => {
    const index = fromIndex + offset;
    return withPostingDefaults(row.postings[index], isoToForm(iso), postingKey(serviceIndex, index), touch);
  });
  return { ...row, postings: [...kept, ...rebuilt] };
}

/**
 * From `fillFrom`, if pay matches a scale step, fill later rows until before 01-07-2026.
 * The 01-07-2026 row stays blank (user types) unless manually set.
 */
function applyPaySteps(
  row: LpcServiceRow,
  serviceIndex: number,
  touch: ServiceTouch,
  fillFrom = 0,
): LpcServiceRow {
  const base = row.postings[fillFrom];
  const firstPay = payNumber(base?.pay ?? '');
  const match = firstPay == null ? null : matchPayScale(firstPay, base?.date);
  if (!match) return row;
  const table = match.kind === '2015' ? NPS_2015 : NPS_2026;
  const steps = table[match.grade];
  const last = steps.length - 1;
  const postings = row.postings.map((posting, n) => {
    const key = postingKey(serviceIndex, n);
    if (n < fillFrom) return posting;
    const manualPay = touch.payManual.has(key);
    const fixation = isPayFixation2026(posting.date);
    if (n > fillFrom && fixation && !manualPay) {
      const blank = { ...posting, pay: '', scale: touch.scaleManual.has(key) ? posting.scale : '' };
      if (!touch.remarkManual.has(key) && !posting.remarks) {
        return { ...blank, remarks: defaultRemarkForDate(posting.date) };
      }
      return blank;
    }
    if (n > fillFrom && formToIso(posting.date) > PAY_FIX_2026 && !manualPay) {
      return {
        ...posting,
        pay: '',
        scale: touch.scaleManual.has(key) ? posting.scale : '',
      };
    }
    const stepOffset = n - fillFrom;
    const step = steps[Math.min(match.index + stepOffset, last)] ?? steps[last] ?? 0;
    const pay = n === fillFrom || manualPay ? posting.pay : toBnDigits(String(step));
    if (touch.scaleManual.has(key)) return { ...posting, pay };
    const amount = payNumber(pay);
    const own = manualPay || n === fillFrom ? (amount == null ? null : matchPayScale(amount, posting.date)) : match;
    if (!own || !posting.date) return { ...posting, pay, scale: manualPay || n === fillFrom ? posting.scale : '' };
    return { ...posting, pay, scale: scaleForStep(own.grade, posting.date) };
  });
  return { ...row, postings };
}

function deriveService(row: LpcServiceRow, serviceIndex: number, touch: ServiceTouch, refillDates: boolean): LpcServiceRow {
  const dated = refillDates ? fillJulyDates(row, serviceIndex, touch) : row;
  return applyPaySteps(dated, serviceIndex, touch, 0);
}

function RadioField({
  label,
  value,
  options,
  onChange,
  wide = false,
  spot,
}: {
  label: string;
  value: string;
  options: string[];
  onChange: (value: string) => void;
  wide?: boolean;
  spot?: string;
}) {
  return (
    <fieldset className={`lpc-choice${wide ? ' lpc-span' : ''}`}>
      <legend>{label}</legend>
      <div className="lpc-radio-row">
        {options.map((option) => (
          <label key={option} className="lpc-radio">
            <input
              type="radio"
              name={label}
              checked={value === option}
              data-lpc-spot={spot}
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
  onFocus,
  spot,
}: {
  memoryKey: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  className: string;
  inputMode?: 'numeric';
  onFocus?: () => void;
  spot?: string;
}) {
  const suggest = useFieldSuggest(memoryKey);
  return (
    <>
      <input
        {...suggest.bind}
        aria-label={label}
        inputMode={inputMode}
        value={value}
        data-lpc-spot={spot}
        onFocus={onFocus}
        onChange={(e) => onChange(e.target.value)}
        className={`font-bold ${className}`}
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
  max,
  wide = false,
  className = '',
  spot,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  kind?: 'text' | 'date' | 'select' | 'locked' | 'money';
  options?: string[];
  max?: string;
  wide?: boolean;
  className?: string;
  spot?: string;
}) {
  const suggest = useFieldSuggest(label);
  const box = [
    'lpc-field',
    className,
    wide ? 'lpc-span' : '',
    kind === 'locked' ? 'is-locked' : '',
    kind === 'date' ? 'lpc-field-date' : '',
    kind === 'select' ? 'lpc-field-select' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (kind === 'select') {
    return (
      <label className={box}>
        <span className="lpc-field-label">{label}</span>
        <select value={value} data-lpc-spot={spot} onChange={(e) => onChange(e.target.value)} className="lpc-field-control">
          <option value="">{''}</option>
          {options.map((option) => (
            <option key={option} value={option}>
              {option}
            </option>
          ))}
        </select>
      </label>
    );
  }

  if (kind === 'date') {
    return (
      <label className={box}>
        <span className="lpc-field-label">{label}</span>
        <input
          {...suggest.bind}
          value={value}
          data-lpc-spot={spot}
          inputMode="numeric"
          placeholder="dd-mm-yyyy"
          onChange={(e) => onChange(maskDate(e.target.value))}
          onKeyDown={(e) => applyDateKeyDown(e, onChange)}
          className="lpc-field-control"
        />
        <SuggestList id={suggest.listId} values={suggest.values} />
        <Calendar className="lpc-field-icon" aria-hidden />
        <input
          type="date"
          tabIndex={-1}
          data-lpc-spot={spot}
          aria-label={`${label} তারিখ`}
          value={formToIso(value)}
          max={max}
          onChange={(e) => onChange(isoToForm(e.target.value))}
          onClick={(e) => e.currentTarget.showPicker?.()}
          className="lpc-field-picker"
        />
      </label>
    );
  }

  return (
    <label className={box}>
      <span className="lpc-field-label">{label}</span>
      <input
        {...(kind === 'locked' ? {} : suggest.bind)}
        value={value}
        data-lpc-spot={spot}
        readOnly={kind === 'locked'}
        aria-readonly={kind === 'locked' || undefined}
        tabIndex={kind === 'locked' ? -1 : undefined}
        onChange={(e) => {
          if (kind === 'locked') return;
          onChange(kind === 'money' ? moneyDigits(e.target.value) : toBnDigits(e.target.value));
        }}
        onPaste={(e) => {
          if (kind === 'locked') e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (kind === 'locked') e.preventDefault();
        }}
        inputMode={kind === 'money' ? 'numeric' : undefined}
        className="lpc-field-control"
      />
      {kind === 'locked' ? null : <SuggestList id={suggest.listId} values={suggest.values} />}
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
      const next = natural > 0 ? frameEl.clientWidth / natural : 1;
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
  anchor,
  onOpen,
  children,
}: {
  title: string;
  open?: boolean;
  anchor: string;
  onOpen: (anchor: string) => void;
  children: ReactNode;
}) {
  const ready = useRef(false);
  useEffect(() => {
    ready.current = true;
  }, []);
  return (
    <details
      open={open}
      className="lpc-block"
      onToggle={(event) => {
        if (!ready.current || !event.currentTarget.open) return;
        onOpen(anchor);
      }}
    >
      <summary>{title}</summary>
      <div className="lpc-grid">{children}</div>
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
  const [today, setToday] = useState('');
  const sheetRef = useRef<HTMLDivElement>(null);
  const fiscalYears = fiscalYearOptions();
  const ledgerMonths = ledgerMonthLabels(data.ledgerYear);
  const suggestions = useSuggestions();
  const ledgerSource = useRef<number | null>(null);

  useEffect(() => {
    setToday(todayIso());
  }, []);

  function scrollIntoSheet(target: HTMLElement) {
    const container = sheetRef.current;
    if (!container || !preview) return;
    const view = container.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const delta = box.top + box.height / 2 - (view.top + view.height / 2);
    if (Math.abs(delta) < 2) return;
    container.scrollTo({ top: container.scrollTop + delta, behavior: 'smooth' });
  }

  function scrollAnchor(anchor: string) {
    const target = sheetRef.current?.querySelector<HTMLElement>(`[data-lpc-anchor="${anchor}"]`);
    if (target) scrollIntoSheet(target);
  }

  function scrollSpot(spot: string) {
    const container = sheetRef.current;
    if (!container) return;
    const target =
      container.querySelector<HTMLElement>(`[data-lpc-spot="${spot}"]`) ??
      (spot.startsWith('ledger-') ? container.querySelector<HTMLElement>('[data-lpc-anchor="ledger"]') : null) ??
      (spot.startsWith('posting-') ? container.querySelector<HTMLElement>('[data-lpc-anchor="12"]') : null);
    if (target) scrollIntoSheet(target);
  }

  function onFormFocus(event: FocusEvent<HTMLFormElement>) {
    const spot = event.target instanceof HTMLElement ? event.target.dataset.lpcSpot : '';
    if (spot) scrollSpot(spot);
  }
  const payManual = useRef<Set<string>>(new Set());
  const scaleManual = useRef<Set<string>>(new Set());
  const dateManual = useRef<Set<string>>(new Set());
  const remarkManual = useRef<Set<string>>(new Set());
  const dateToManual = useRef<Set<number>>(new Set());
  const basicManual = useRef(false);

  function touch(): ServiceTouch {
    return {
      payManual: payManual.current,
      scaleManual: scaleManual.current,
      dateManual: dateManual.current,
      remarkManual: remarkManual.current,
      dateToManual: dateToManual.current,
    };
  }

  function trimServiceTouch(serviceIndex: number, length: number) {
    for (const memory of [payManual.current, scaleManual.current, dateManual.current, remarkManual.current]) {
      for (const key of [...memory]) {
        if (!key.startsWith(`${serviceIndex}:`)) continue;
        const index = Number(key.slice(key.indexOf(':') + 1));
        if (index >= length) memory.delete(key);
      }
    }
  }

  function shiftServiceTouch(serviceIndex: number, fromIndex: number) {
    for (const memory of [payManual.current, scaleManual.current, dateManual.current, remarkManual.current]) {
      const moving = [...memory]
        .map((key) => {
          if (!key.startsWith(`${serviceIndex}:`)) return null;
          const index = Number(key.slice(key.indexOf(':') + 1));
          if (!Number.isFinite(index) || index < fromIndex) return null;
          return { key, index };
        })
        .filter((item): item is { key: string; index: number } => item != null)
        .sort((a, b) => b.index - a.index);
      for (const item of moving) {
        memory.delete(item.key);
        memory.add(`${serviceIndex}:${item.index + 1}`);
      }
    }
  }

  function unshiftServiceTouch(serviceIndex: number, removedIndex: number) {
    for (const memory of [payManual.current, scaleManual.current, dateManual.current, remarkManual.current]) {
      memory.delete(`${serviceIndex}:${removedIndex}`);
      const moving = [...memory]
        .map((key) => {
          if (!key.startsWith(`${serviceIndex}:`)) return null;
          const index = Number(key.slice(key.indexOf(':') + 1));
          if (!Number.isFinite(index) || index <= removedIndex) return null;
          return { key, index };
        })
        .filter((item): item is { key: string; index: number } => item != null)
        .sort((a, b) => a.index - b.index);
      for (const item of moving) {
        memory.delete(item.key);
        memory.add(`${serviceIndex}:${item.index - 1}`);
      }
    }
  }

  function previousPostingIso(row: LpcServiceRow, postingIndex: number): string {
    for (let i = postingIndex - 1; i >= 0; i -= 1) {
      const iso = formToIso(row.postings[i]?.date ?? '');
      if (iso) return iso;
    }
    return formToIso(row.date);
  }

  function nextPostingIso(row: LpcServiceRow, postingIndex: number): string {
    for (let i = postingIndex + 1; i < row.postings.length; i += 1) {
      const iso = formToIso(row.postings[i]?.date ?? '');
      if (iso) return iso;
    }
    return '';
  }

  function set<K extends keyof LastPayCertificateData>(key: K, value: LastPayCertificateData[K]) {
    setData((prev) => ({ ...prev, [key]: value }));
  }

  function setLedger(index: number, value: string) {
    ledgerSource.current = index;
    setData((prev) => {
      const ledgerAmounts = prev.ledgerAmounts.map((amount, i) => (i === index ? value : amount));
      return { ...prev, ledgerAmounts, ...ledgerFundFields(prev.ledgerYear, ledgerAmounts) };
    });
  }

  function fillLedgerTo(index: number) {
    const from = ledgerSource.current;
    if (from == null || index <= from) return;
    setData((prev) => {
      const value = prev.ledgerAmounts[from] ?? '';
      let changed = false;
      const ledgerAmounts = prev.ledgerAmounts.map((amount, i) => {
        if (i > from && i <= index && amount !== value) {
          changed = true;
          return value;
        }
        return amount;
      });
      return changed ? { ...prev, ledgerAmounts, ...ledgerFundFields(prev.ledgerYear, ledgerAmounts) } : prev;
    });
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

  function setBasic(value: string) {
    basicManual.current = true;
    setData((prev) => {
      const service = prev.service.map((row, i) => {
        if (i !== 0 || row.postings.length === 0 || payManual.current.has(postingKey(0, 0))) return row;
        const postings = row.postings.map((posting, n) => (n === 0 ? { ...posting, pay: value } : posting));
        return applyPaySteps({ ...row, postings }, 0, touch());
      });
      return { ...prev, basic: value, service };
    });
  }

  function latestServicePay(row: LpcServiceRow): string {
    for (let i = row.postings.length - 1; i >= 0; i -= 1) {
      const pay = row.postings[i]?.pay ?? '';
      if (pay) return pay;
    }
    return '';
  }

  function setServiceDate(index: number, value: string) {
    const masked = maskDate(value);
    const complete = Boolean(formToIso(masked));
    setData((prev) => {
      let nextBasic = prev.basic;
      const service = prev.service.map((row, i) => {
        if (i !== index) return row;
        if (!complete) return { ...row, date: masked };
        let next = deriveService({ ...row, date: masked }, i, touch(), true);
        if (i === 0 && next.postings.length > 0 && !next.postings[0]?.pay && prev.basic && !payManual.current.has(postingKey(0, 0))) {
          const postings = next.postings.map((posting, n) => (n === 0 ? { ...posting, pay: prev.basic } : posting));
          next = applyPaySteps({ ...next, postings }, i, touch());
        }
        trimServiceTouch(i, next.postings.length);
        if (i === 0 && !basicManual.current) nextBasic = latestServicePay(next);
        return next;
      });
      return { ...prev, basic: nextBasic, service };
    });
  }

  function setServiceDateTo(index: number, value: string) {
    const masked = clampUntil(maskDate(value));
    const digits = toAsciiDigits(masked).replace(/\D/g, '');
    const complete = Boolean(formToIso(masked));
    if (digits) dateToManual.current.add(index);
    else dateToManual.current.delete(index);
    setData((prev) => {
      let nextBasic = prev.basic;
      const service = prev.service.map((row, i) => {
        if (i !== index) return row;
        if (!digits) return { ...row, dateTo: '' };
        if (!complete) return { ...row, dateTo: masked };
        let next = deriveService({ ...row, dateTo: masked }, i, touch(), true);
        if (i === 0 && next.postings.length > 0 && !next.postings[0]?.pay && prev.basic && !payManual.current.has(postingKey(0, 0))) {
          const postings = next.postings.map((posting, n) => (n === 0 ? { ...posting, pay: prev.basic } : posting));
          next = applyPaySteps({ ...next, postings }, i, touch());
        }
        trimServiceTouch(i, next.postings.length);
        if (i === 0 && !basicManual.current) nextBasic = latestServicePay(next);
        return next;
      });
      return { ...prev, basic: nextBasic, service };
    });
  }

  function setPostingPay(index: number, postingIndex: number, value: string) {
    const amount = moneyDigits(value);
    const key = postingKey(index, postingIndex);
    payManual.current.add(key);
    setData((prev) => {
      let nextBasic = prev.basic;
      const service = prev.service.map((row, i) => {
        if (i !== index) return row;
        const postings = row.postings.map((posting, n) => (n === postingIndex ? { ...posting, pay: amount } : posting));
        const next = applyPaySteps({ ...row, postings }, i, touch(), postingIndex);
        if (i === 0 && !basicManual.current) nextBasic = latestServicePay(next);
        return next;
      });
      return { ...prev, basic: nextBasic, service };
    });
  }

  function setPostingScale(index: number, postingIndex: number, value: string) {
    const key = postingKey(index, postingIndex);
    if (value) scaleManual.current.add(key);
    else scaleManual.current.delete(key);
    setData((prev) => ({
      ...prev,
      service: prev.service.map((row, i) => {
        if (i !== index) return row;
        const postings = row.postings.map((posting, n) => (n === postingIndex ? { ...posting, scale: value } : posting));
        const next = { ...row, postings };
        return value ? next : applyPaySteps(next, i, touch(), postingIndex);
      }),
    }));
  }

  function setPostingDate(index: number, postingIndex: number, value: string) {
    const masked = maskDate(value);
    const key = postingKey(index, postingIndex);
    const iso = formToIso(masked);
    dateManual.current.add(key);
    setData((prev) => {
      let nextBasic = prev.basic;
      const service = prev.service.map((row, i) => {
        if (i !== index) return row;
        if (iso) {
          const beforeIso = previousPostingIso(row, postingIndex);
          const afterIso = nextPostingIso(row, postingIndex);
          const untilIso = formToIso(row.dateTo);
          if (beforeIso && iso <= beforeIso) return row;
          if (afterIso && iso >= afterIso) return row;
          if (untilIso && iso >= untilIso) return row;
          let next = rebuildPostingsFrom(row, i, postingIndex, masked, touch());
          if (i === 0 && postingIndex === 0) next = { ...next, date: masked };
          next = applyPaySteps(next, i, touch(), Math.max(0, postingIndex - 1));
          trimServiceTouch(i, next.postings.length);
          if (i === 0 && !basicManual.current) nextBasic = latestServicePay(next);
          return next;
        }
        const postings = row.postings.map((posting, n) => (n === postingIndex ? { ...posting, date: masked } : posting));
        return { ...row, postings };
      });
      return { ...prev, basic: nextBasic, service };
    });
  }

  function setPostingRemark(index: number, postingIndex: number, value: string) {
    const key = postingKey(index, postingIndex);
    if (value) remarkManual.current.add(key);
    else remarkManual.current.delete(key);
    setData((prev) => ({
      ...prev,
      service: prev.service.map((row, i) => {
        if (i !== index) return row;
        const postings = row.postings.map((posting, n) => (n === postingIndex ? { ...posting, remarks: value } : posting));
        return { ...row, postings };
      }),
    }));
  }

  function addPostingRow(index: number, afterIndex: number) {
    setData((prev) => {
      let nextBasic = prev.basic;
      const service = prev.service.map((row, i) => {
        if (i !== index) return row;
        const insertAt = Math.min(Math.max(afterIndex + 1, 0), row.postings.length);
        const beforeIso = previousPostingIso(row, insertAt);
        const afterIso = formToIso(row.postings[insertAt]?.date ?? '') || formToIso(row.dateTo);
        let date = '';
        if (beforeIso) {
          const year = Number(beforeIso.slice(0, 4));
          const candidate = beforeIso < `${year}-07-01` ? `${year}-07-01` : `${year + 1}-07-01`;
          if (candidate > beforeIso && (!afterIso || candidate < afterIso)) date = isoToForm(candidate);
        }
        const inserted = date
          ? withPostingDefaults(undefined, date, postingKey(i, insertAt), touch())
          : emptyPosting();
        shiftServiceTouch(i, insertAt);
        if (date) dateManual.current.add(postingKey(i, insertAt));
        const postings = [...row.postings.slice(0, insertAt), inserted, ...row.postings.slice(insertAt)];
        let next = { ...row, postings };
        if (date) next = applyPaySteps(next, i, touch(), Math.max(0, insertAt - 1));
        trimServiceTouch(i, next.postings.length);
        if (i === 0 && !basicManual.current) nextBasic = latestServicePay(next);
        return next;
      });
      return { ...prev, basic: nextBasic, service };
    });
  }

  function removePostingRow(index: number, postingIndex: number) {
    setData((prev) => {
      let nextBasic = prev.basic;
      const service = prev.service.map((row, i) => {
        if (i !== index) return row;
        if (postingIndex < 0 || postingIndex >= row.postings.length) return row;
        unshiftServiceTouch(i, postingIndex);
        const postings = row.postings.filter((_, n) => n !== postingIndex);
        trimServiceTouch(i, postings.length);
        const next = { ...row, postings };
        if (i === 0 && !basicManual.current) nextBasic = latestServicePay(next);
        return next;
      });
      return { ...prev, basic: nextBasic, service };
    });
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
      void apiFetch('/forms/last-pay-certificate/download', { method: 'POST' }).catch(() => undefined);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'PDF তৈরি করা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  return (
    <SuggestContext.Provider value={suggestions}>
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden px-4 py-4 sm:px-6">
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}

      <div className={`grid min-h-0 min-w-0 flex-1 gap-x-6 gap-y-3 ${preview ? 'grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-rows-[auto_minmax(0,1fr)]' : 'grid-rows-[auto_minmax(0,1fr)]'}`}>
        <div className={`lpc-screen-title self-center ${preview ? '' : 'flex items-center justify-between gap-3 text-center'}`}>
          <div className={preview ? '' : 'min-w-0 flex-1 text-center'}>
            <p>ফরম নং-এটিসি ৫ (ক)</p>
            <h1>শেষ বেতনের প্রত্যয়ন পত্র</h1>
          </div>
          {preview ? null : (
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="gap-2" onClick={() => setPreview((v) => !v)}>
                <Eye className="h-4 w-4" />
                Live preview
              </Button>
              <Button type="button" className="gap-2 bg-[#1566b8] hover:bg-[#0f5294]" disabled={busy} onClick={() => void download()}>
                <Download className="h-4 w-4" />
                {busy ? 'Preparing PDF…' : 'Download PDF'}
              </Button>
            </div>
          )}
        </div>
        {preview ? (
          <div className="order-3 flex items-center justify-center gap-2 self-center xl:order-none">
            <Button type="button" variant="outline" className="gap-2" onClick={() => setPreview((v) => !v)}>
              <Eye className="h-4 w-4" />
              Hide preview
            </Button>
            <Button type="button" className="gap-2 bg-[#1566b8] hover:bg-[#0f5294]" disabled={busy} onClick={() => void download()}>
              <Download className="h-4 w-4" />
              {busy ? 'Preparing PDF…' : 'Download PDF'}
            </Button>
          </div>
        ) : null}
        <form className={`lpc-form flex min-h-0 min-w-0 flex-col overflow-hidden ${preview ? 'order-2 xl:order-none' : ''}`} autoComplete="on" onSubmit={(e) => e.preventDefault()} onKeyDown={onFormKeyDown} onFocus={onFormFocus}>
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

          <div className="lpc-blocks mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
          {sheetPage === 1 ? (
            <>
              <Block title="০। প্রাথমিক তথ্য" anchor="0" onOpen={scrollAnchor} open>
                <div className="lpc-span lpc-split">
                  <Field className="lpc-field-nid" label="জাতীয় পরিচয় পত্র নম্বর" spot="nid" value={formatNid(data.nid)} onChange={(v) => set('nid', nidDigits(v))} />
                  <Field label="ভেরিফিকেশন নম্বর" spot="verificationNo" value={data.verificationNo} onChange={(v) => set('verificationNo', v)} />
                </div>
                {data.nid && !nidLengthOk(data.nid) ? (
                  <p className="lpc-hint lpc-span">জাতীয় পরিচয়পত্র ১০ অথবা ১৭ সংখ্যার হতে হবে।</p>
                ) : null}
                <div className="lpc-span overflow-x-auto">
                  <table className="w-full border-collapse text-[17px] leading-tight">
                    <thead>
                      <tr className="bg-slate-50 text-center text-[16px] text-slate-600">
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
                          <th className="whitespace-nowrap border border-slate-200 px-1.5 py-0.5 text-center font-semibold text-slate-700">{name}</th>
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
                                spot={key}
                                value={digitsMax(value, 3)}
                                inputMode="numeric"
                                onChange={(v) => set(key, digitsMax(v, 3))}
                                className="lpc-cell"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Block>

              <Block title="১। বদলী সংক্রান্ত তথ্য" anchor="1" onOpen={scrollAnchor} open>
                <Field wide label="জনাব/বেগম" spot="name" value={data.name} onChange={(v) => set('name', v)} />
                <div className="lpc-span lpc-split">
                  <Field label="ক. বদলীর আদেশ নম্বর" spot="order" value={data.order} onChange={(v) => set('order', v)} />
                  <Field label="ক. বদলীর তারিখ" spot="orderDate" kind="date" value={data.orderDate} onChange={(v) => set('orderDate', v)} />
                </div>
                <Field wide label="খ. কর্মরত অফিসের নাম" spot="workingOffice" value={data.workingOffice} onChange={(v) => set('workingOffice', v)} />
                <Field wide label="গ. বদলীকৃত অফিসের নাম" spot="transferredOffice" value={data.transferredOffice} onChange={(v) => set('transferredOffice', v)} />
                <Field wide label="ঘ. দায়িত্বভার প্রদান/অব্যাহতির তারিখ" spot="relievingDate" kind="date" value={data.relievingDate} onChange={(v) => set('relievingDate', v)} />
                <Field
                  wide
                  label="চ. বেতন স্কেল"
                  spot="payScale"
                  kind="select"
                  value={data.payScale}
                  options={SCALE_OPTIONS.map((row) => row.label)}
                  onChange={(v) => set('payScale', v)}
                />
              </Block>

              <Block title="২। পরিশোধিত বেতন-ভাতা" anchor="2" onOpen={scrollAnchor}>
                <Field label="তারিখ পর্যন্ত" spot="paidThrough" kind="date" value={data.paidThrough} onChange={(v) => set('paidThrough', monthEnd(v))} />
                <Field label="ক. (৩১১১১০১) মূল বেতন" spot="basic" kind="money" value={data.basic} onChange={setBasic} />
                <Field label="খ. (৩১১১৩৫২) বিশেষ সুবিধা" spot="special" kind="money" value={data.special} onChange={(v) => set('special', v)} />
                <Field label="গ. (৩১১১৩১০) বাড়ি ভাড়া ভাতা" spot="house" kind="money" value={data.house} onChange={(v) => set('house', v)} />
                <Field label="ঘ. (৩২১১১০৬) আপ্যায়ন ভাতা" spot="duty" kind="money" value={data.duty} onChange={(v) => set('duty', v)} />
                <RadioField
                  wide
                  label="চ. (৩১১১৩০৬) শিক্ষা ভাতা"
                  spot="education"
                  value={data.education}
                  options={EDUCATION_OPTIONS}
                  onChange={(v) => set('education', v)}
                />
                <Field label="ছ. (৩১১১৩০১) দায়িত্ব ভাতা" spot="transport" kind="money" value={data.transport} onChange={(v) => set('transport', v)} />
                <Field label="জ. (৩১১১৩১২) মোবাইল ভাতা" spot="tiffin" kind="money" value={data.tiffin} onChange={(v) => set('tiffin', v)} />
                <Field label="ঝ. (৩১১১৩১৩) টেলিফোন নগদায়ন ভাতা" spot="other" kind="money" value={data.other} onChange={(v) => set('other', v)} />
                <Field label="ঞ." spot="allowanceJ" kind="money" value={data.allowanceJ} onChange={(v) => set('allowanceJ', v)} />
              </Block>

              <Block title="৩। কর্তন" anchor="3" onOpen={scrollAnchor}>
                <Field label="গ. (৩৮২১১০৩) পৌর কর" spot="gi" kind="money" value={data.gi} onChange={(v) => set('gi', v)} />
                <Field label="ঘ. (৮১৭২৪০১) গ্যাস ভাড়া" spot="houseRentDed" kind="money" value={data.houseRentDed} onChange={(v) => set('houseRentDed', v)} />
                <Field label="ঙ. (১৪২২৪০৪) পানি/পয়ঃপ্রনালী" spot="water" kind="money" value={data.water} onChange={(v) => set('water', v)} />
                <Field label="ছ. (১১১১১০১) আয়কর" spot="incomeTax" kind="money" value={data.incomeTax} onChange={(v) => set('incomeTax', v)} />
                <Field label="জ. (৮১১২২০১) জিপিএফ" spot="gpfContrib" kind="money" value={data.gpfContrib} onChange={(v) => set('gpfContrib', v)} />
                <Field label="ঝ." spot="dedI" kind="money" value={data.dedI} onChange={(v) => set('dedI', v)} />
                <Field label="ঞ." spot="dedJ" kind="money" value={data.dedJ} onChange={(v) => set('dedJ', v)} />
              </Block>

              <Block title="৪। ছুটিতে বেতন" anchor="4" onOpen={scrollAnchor}>
                <Field label="পূর্ণ হইতে" spot="fullFrom1" kind="date" value={data.fullFrom1} onChange={(v) => set('fullFrom1', v)} />
                <Field label="পূর্ণ পর্যন্ত" spot="fullTo1" kind="date" value={data.fullTo1} onChange={(v) => set('fullTo1', v)} />
                <Field label="পূর্ণ মাসিক" spot="fullAmt1" kind="money" value={data.fullAmt1} onChange={(v) => set('fullAmt1', v)} />
                <Field label="অর্ধ হইতে" spot="halfFrom1" kind="date" value={data.halfFrom1} onChange={(v) => set('halfFrom1', v)} />
                <Field label="অর্ধ পর্যন্ত" spot="halfTo1" kind="date" value={data.halfTo1} onChange={(v) => set('halfTo1', v)} />
                <Field label="অর্ধ মাসিক" spot="halfAmt1" kind="money" value={data.halfAmt1} onChange={(v) => set('halfAmt1', v)} />
              </Block>

              <Block title="৫। ভবিষ্য তহবিল" anchor="5" onOpen={scrollAnchor} open>
                <Field
                  label="অর্থবছর (লেজার কার্ড)"
                  spot="ledgerYear"
                  kind="select"
                  value={data.ledgerYear}
                  options={fiscalYears}
                  onChange={(v) => setData((prev) => ({ ...prev, ledgerYear: v, ...ledgerFundFields(v, prev.ledgerAmounts) }))}
                />
                <div className="lpc-span lpc-ledger-input">
                  {ledgerMonths.map((month, i) => (
                    <label key={month} className="lpc-ledger-line">
                      <span className="lpc-ledger-no">{toBnDigits(String(i + 1))}.</span>
                      <span className="lpc-ledger-month">{month} =</span>
                      <CellInput
                        memoryKey="লেজার টাকা"
                        label={`${month} টাকা`}
                        spot={`ledger-${i}`}
                        value={data.ledgerAmounts[i] ?? ''}
                        onFocus={() => fillLedgerTo(i)}
                        onChange={(v) => setLedger(i, ledgerMoneyDigits(v))}
                        className="lpc-cell lpc-cell-amt"
                      />
                    </label>
                  ))}
                </div>
                <Field label="ক. হিসাব নম্বর" spot="policyNo" value={data.policyNo} onChange={(v) => set('policyNo', v)} />
                <Field label="খ. মাসিক চাঁদার হার" spot="premiumRate" kind="locked" value={data.premiumRate} onChange={() => undefined} />
                <Field label="ঘ. সমাপনী সাল" spot="balanceYear" kind="locked" value={data.balanceYear} onChange={() => undefined} />
                <Field label="ঘ. সমাপনী স্থিতি" spot="balanceAmount" kind="money" value={data.balanceAmount} onChange={(v) => set('balanceAmount', v)} />
                <Field label="ঙ. জমা হইতে সাল" spot="intFromYear" kind="locked" value={data.intFromYear} onChange={() => undefined} />
                <Field label="ঙ. জমা হইতে মাস" spot="intFromMonth" kind="locked" value={data.intFromMonth} onChange={() => undefined} />
                <Field label="ঙ. জমা পর্যন্ত সাল" spot="intToYear" kind="locked" value={data.intToYear} onChange={() => undefined} />
                <Field label="ঙ. জমা পর্যন্ত মাস" spot="intToMonth" kind="locked" value={data.intToMonth} onChange={() => undefined} />
                <Field label="মাস পর্যন্ত জমা" spot="intTotal" kind="locked" value={data.intTotal} onChange={() => undefined} />
                <div className="lpc-span overflow-x-auto">
                  <table className="w-full border-collapse text-[16px] leading-tight">
                    <thead>
                      <tr className="bg-slate-50 text-center text-[15px] text-slate-600">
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
                          <th className="whitespace-nowrap border border-slate-200 px-1 py-0.5 text-center text-[16px] font-semibold text-slate-700">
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
                                spot={`adv-${i}-${key}`}
                                value={value}
                                onChange={(v) => setAdvance(i, key, key === 'sanctioned' || key === 'interest' ? moneyDigits(v) : toBnDigits(v))}
                                className="lpc-cell"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Block>

              <Block title="৬। গৃহনির্মাণ অগ্রিম" anchor="6" onOpen={scrollAnchor}>
                <Field label="পরিমাণ" spot="provAmount" kind="money" value={data.provAmount} onChange={(v) => set('provAmount', v)} />
                <Field wide label="আদেশ নম্বর ও তারিখ" spot="provOrder" value={data.provOrder} onChange={(v) => set('provOrder', v)} />
                <Field label="মোট কিস্তি" spot="provInstallments" value={data.provInstallments} onChange={(v) => set('provInstallments', v)} />
                <Field label="আরম্ভের মাস (আদেশ)" spot="provMonthsWords" value={data.provMonthsWords} onChange={(v) => set('provMonthsWords', v)} />
                <Field label="সাল" spot="provRecoveredYear" value={data.provRecoveredYear} onChange={(v) => set('provRecoveredYear', v)} />
                <Field label="প্রকৃত মাস" spot="provRecoveredMonths" value={data.provRecoveredMonths} onChange={(v) => set('provRecoveredMonths', v)} />
                <Field label="প্রকৃত সাল" spot="provActualYear" value={data.provActualYear} onChange={(v) => set('provActualYear', v)} />
                <Field label="সুদের হার" spot="provInterest" value={data.provInterest} onChange={(v) => set('provInterest', v)} />
                <Field label="দণ্ড সুদ" spot="provPenal" value={data.provPenal} onChange={(v) => set('provPenal', v)} />
                <Field label="আদায়কৃত কিস্তি" spot="provRecoveredInst" value={data.provRecoveredInst} onChange={(v) => set('provRecoveredInst', v)} />
                <Field label="আদায়কৃত টাকা" spot="provRecoveredAmt" kind="money" value={data.provRecoveredAmt} onChange={(v) => set('provRecoveredAmt', v)} />
                <Field label="আদায়যোগ্য কিস্তি" spot="provDueInst" value={data.provDueInst} onChange={(v) => set('provDueInst', v)} />
                <Field label="আদায়যোগ্য টাকা" spot="provDueAmt" kind="money" value={data.provDueAmt} onChange={(v) => set('provDueAmt', v)} />
                <Field label="অর্জিত সুদ" spot="provInterestDue" kind="money" value={data.provInterestDue} onChange={(v) => set('provInterestDue', v)} />
              </Block>

            </>
          ) : (
            <>
              <Block title="৭। মোটর কার/সাইকেল অগ্রিম" anchor="7" onOpen={scrollAnchor} open>
                <Field label="ক. পরিমাণ" spot="motorAmount" kind="money" value={data.motorAmount} onChange={(v) => set('motorAmount', v)} />
                <Field wide label="খ. আদেশ নম্বর ও তারিখ" spot="motorOrder" value={data.motorOrder} onChange={(v) => set('motorOrder', v)} />
                <Field label="গ. মোট কিস্তি" spot="motorInstallments" value={data.motorInstallments} onChange={(v) => set('motorInstallments', v)} />
                <Field label="ঘ. কর্তন আরম্ভের মাস" spot="motorMonthsWords" value={data.motorMonthsWords} onChange={(v) => set('motorMonthsWords', v)} />
                <Field label="ঘ. সাল" spot="motorStartYear" value={data.motorStartYear} onChange={(v) => set('motorStartYear', v)} />
                <Field label="ঙ. প্রকৃত মাস" spot="motorRecoveredMonths" value={data.motorRecoveredMonths} onChange={(v) => set('motorRecoveredMonths', v)} />
                <Field label="ঙ. সাল" spot="motorRecoveredYear" value={data.motorRecoveredYear} onChange={(v) => set('motorRecoveredYear', v)} />
                <Field label="চ. সুদের হার" spot="motorInterest" value={data.motorInterest} onChange={(v) => set('motorInterest', v)} />
                <Field label="ছ. দণ্ড সুদের হার" spot="motorPenal" value={data.motorPenal} onChange={(v) => set('motorPenal', v)} />
                <Field label="জ. আদায়কৃত কিস্তি" spot="motorRecoveredInst" value={data.motorRecoveredInst} onChange={(v) => set('motorRecoveredInst', v)} />
                <Field label="জ. আদায়কৃত টাকা" spot="motorRecoveredAmt" kind="money" value={data.motorRecoveredAmt} onChange={(v) => set('motorRecoveredAmt', v)} />
                <Field label="ঝ. আদায়যোগ্য কিস্তি" spot="motorDueInst" value={data.motorDueInst} onChange={(v) => set('motorDueInst', v)} />
                <Field label="ঝ. আদায়যোগ্য টাকা" spot="motorDueAmt" kind="money" value={data.motorDueAmt} onChange={(v) => set('motorDueAmt', v)} />
                <Field label="ঞ. অর্জিত সুদ" spot="motorInterestDue" kind="money" value={data.motorInterestDue} onChange={(v) => set('motorInterestDue', v)} />
              </Block>

              <Block title="৮। ভ্রমণ/দৈনিক ভাতা অগ্রিম" anchor="8" onOpen={scrollAnchor}>
                <Field label="পরিমাণ" spot="welfareAmount" kind="money" value={data.welfareAmount} onChange={(v) => set('welfareAmount', v)} />
              </Block>

              <Block title="৯। অগ্রিম বেতন" anchor="9" onOpen={scrollAnchor}>
                <Field label="পরিমাণ" spot="advancePay" kind="money" value={data.advancePay} onChange={(v) => set('advancePay', v)} />
                <Field label="কিস্তির সংখ্যা" spot="advanceSource" value={data.advanceSource} onChange={(v) => set('advanceSource', v)} />
              </Block>

              <Block title="১০। প্রাপ্য ছুটি" anchor="10" onOpen={scrollAnchor}>
                <Field label="খ্রি: হতে" spot="leaveFrom" kind="date" value={data.leaveFrom} onChange={(v) => set('leaveFrom', v)} />
                <Field label="খ্রি: তারিখ পর্যন্ত" spot="leaveUpto" kind="date" value={data.leaveUpto} onChange={(v) => set('leaveUpto', v)} />
                <div className="lpc-span overflow-x-auto">
                  <table className="w-full border-collapse text-[17px] leading-tight">
                    <thead>
                      <tr className="bg-slate-50 text-center text-[16px] text-slate-600">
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
                          <th className="whitespace-nowrap border border-slate-200 px-1.5 py-0.5 text-center font-semibold text-slate-700">{kind}</th>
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
                                spot={key}
                                inputMode="numeric"
                                value={value}
                                onChange={(v) => set(key, leaveSpan(v, max))}
                                className="lpc-cell"
                              />
                            </td>
                          ))}
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </Block>

              <Block title="১১। অননুমোদিত ছুটি" anchor="11" onOpen={scrollAnchor}>
                <Field label="তারিখ হইতে" spot="extraFrom" kind="date" value={data.extraFrom} onChange={(v) => set('extraFrom', v)} />
                <Field label="পর্যন্ত" spot="extraTo" kind="date" value={data.extraTo} onChange={(v) => set('extraTo', v)} />
              </Block>

              <Block title="১২। চাকরির বিবরণী ও স্বাক্ষর" anchor="12" onOpen={scrollAnchor} open>
                <Field label="ক. প্রথম যোগদান" spot="firstJoin" kind="date" value={data.firstJoin} onChange={(v) => set('firstJoin', v)} />
                <Field label="খ. বর্তমান পদে যোগদান" spot="currentJoin" kind="date" value={data.currentJoin} onChange={(v) => set('currentJoin', v)} />
                <Field label="গ. জন্ম তারিখ" spot="birthDate" kind="date" value={data.birthDate} onChange={(v) => set('birthDate', v)} />
                {data.service.slice(0, 1).map((row, i) => (
                  <div key={i} className="lpc-span lpc-service-editor">
                    <Field wide label="চাকুরিস্থল" spot="service-post" value={row.post} onChange={(v) => setService(i, 'post', v)} />
                    <Field wide label="স্থায়ী নিয়োগ" spot="service-permanent" value={row.permanent} onChange={(v) => setService(i, 'permanent', v)} />
                    <div className="lpc-date-pair">
                      <Field label="তারিখ" spot="service-date" kind="date" value={row.date} onChange={(v) => setServiceDate(i, v)} />
                      <span className="lpc-date-join">হতে</span>
                      <Field label="তারিখ পর্যন্ত" spot="service-date" kind="date" max={today || undefined} value={row.dateTo} onChange={(v) => setServiceDateTo(i, v)} />
                    </div>
                    <Field wide label="অফিসিয়েটিং নিয়োগ" spot="service-officiating" value={row.payScale} onChange={(v) => setService(i, 'payScale', v)} />
                    <div className="overflow-x-auto">
                      <table className="lpc-posting-table w-full border-collapse text-[15px] leading-tight">
                        <thead>
                          <tr className="bg-slate-50 text-center text-[14px] text-slate-600">
                            <th className="lpc-posting-del-h border border-slate-200 px-0.5 py-1 font-semibold" aria-label="সারি মুছুন" />
                            <th className="border border-slate-200 px-1 py-1 font-semibold">তারিখ</th>
                            <th className="border border-slate-200 px-1 py-1 font-semibold">বেতন</th>
                            <th className="border border-slate-200 px-1 py-1 font-semibold">বেতন স্কেল</th>
                            <th className="border border-slate-200 px-1 py-1 font-semibold">মন্তব্য</th>
                            <th className="lpc-posting-add-h border border-slate-200 px-0.5 py-1 font-semibold" aria-label="সারি যোগ" />
                          </tr>
                        </thead>
                        <tbody>
                          {row.postings.map((posting, n) => (
                            <tr key={n}>
                              <td className="lpc-posting-del border border-slate-200 p-0.5">
                                <button
                                  type="button"
                                  className="lpc-del-posting"
                                  aria-label={`${n + 1} সারি মুছুন`}
                                  title="সারি মুছুন"
                                  onClick={() => removePostingRow(i, n)}
                                >
                                  <Trash2 aria-hidden className="h-3.5 w-3.5" strokeWidth={2} />
                                </button>
                              </td>
                              <td className="lpc-posting-date border border-slate-200 p-0.5">
                                <input
                                  aria-label={`${n + 1} সারি তারিখ`}
                                  data-lpc-spot={`posting-${n}-date`}
                                  value={posting.date}
                                  inputMode="numeric"
                                  placeholder="dd-mm-yyyy"
                                  onChange={(e) => setPostingDate(i, n, e.target.value)}
                                  onKeyDown={(e) => applyDateKeyDown(e, (v) => setPostingDate(i, n, v))}
                                  className="lpc-cell font-bold"
                                />
                              </td>
                              <td className={`border border-slate-200 p-0.5${isPayFixation2026(posting.date) ? ' lpc-pay-fix' : ''}`}>
                                <CellInput
                                  memoryKey="চাকরির বেতন"
                                  label={`${n + 1} সারি বেতন`}
                                  spot={`posting-${n}-pay`}
                                  value={posting.pay}
                                  onChange={(v) => setPostingPay(i, n, v)}
                                  className={`lpc-cell${isPayFixation2026(posting.date) ? ' lpc-pay-fix-input' : ''}`}
                                />
                              </td>
                              <td className="border border-slate-200 p-0.5">
                                <select
                                  aria-label={`${n + 1} সারি বেতন স্কেল`}
                                  data-lpc-spot={`posting-${n}-scale`}
                                  value={posting.scale}
                                  onChange={(e) => setPostingScale(i, n, e.target.value)}
                                  className="lpc-cell"
                                >
                                  <option value="">{''}</option>
                                  {SERVICE_SCALE_OPTIONS.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="lpc-posting-remark border border-slate-200 p-0.5">
                                <select
                                  aria-label={`${n + 1} সারি মন্তব্য`}
                                  data-lpc-spot={`posting-${n}-remarks`}
                                  value={posting.remarks}
                                  onChange={(e) => setPostingRemark(i, n, e.target.value)}
                                  className="lpc-cell lpc-remark-select"
                                >
                                  <option value="">{''}</option>
                                  {SERVICE_REMARK_OPTIONS.map((option) => (
                                    <option key={option} value={option}>
                                      {option}
                                    </option>
                                  ))}
                                </select>
                              </td>
                              <td className="lpc-posting-add border border-slate-200 p-0.5">
                                <button
                                  type="button"
                                  className="lpc-add-posting"
                                  aria-label={`${n + 1} সারির নিচে নতুন সারি যোগ`}
                                  title="নতুন সারি যোগ"
                                  onClick={() => addPostingRow(i, n)}
                                >
                                  +
                                </button>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                    {row.postings.length === 0 ? (
                      <button
                        type="button"
                        className="lpc-add-posting"
                        aria-label="নতুন সারি যোগ"
                        title="নতুন সারি যোগ"
                        onClick={() => addPostingRow(i, -1)}
                      >
                        +
                      </button>
                    ) : null}
                  </div>
                ))}
              </Block>
              <Block title="স্মারক ও প্রেরণ" anchor="memo" onOpen={scrollAnchor} open>
                <Field label="স্মারক" spot="memoNo" value={data.memoNo} onChange={(v) => set('memoNo', v)} />
                <Field label="স্মারকের তারিখ" spot="memoDate" kind="date" value={data.memoDate} onChange={(v) => set('memoDate', v)} />
                <Field
                  label="অফিসের ধরণ"
                  spot="addressee1"
                  kind="select"
                  value={data.addresseeOffice}
                  options={ADDRESSEE_OFFICES.map(([code]) => code)}
                  onChange={(v) => set('addresseeOffice', v)}
                />
                <Field wide label="বরাবর ১ (অফিসের নাম)" spot="addressee1" value={data.addressee1} onChange={(v) => set('addressee1', v)} />
                <Field wide label="বদলীকৃত পদ" spot="addressee2" value={data.addressee2} onChange={(v) => set('addressee2', v)} />
              </Block>
            </>
          )}
          </div>
        </form>

        {preview ? (
          <div ref={sheetRef} className="order-4 min-h-0 min-w-0 overflow-y-auto overscroll-contain rounded-xl bg-slate-100 p-4 xl:order-none">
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
