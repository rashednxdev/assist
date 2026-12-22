'use client';

import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type FocusEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import { Download, Eye, Plus, Trash2, Upload } from 'lucide-react';
import {
  formatPaisaAscii,
  FORM21_CONFIG_DEFAULTS,
  percentFromRate,
  rateFromPercent,
  takaPaisaInWordsBn,
} from '@ibas/shared-types';
import { useRouter } from 'next/navigation';
import { apiFetch, ApiError } from '@/lib/api-client';
import { getAccessToken } from '@/lib/auth';
import { toBanglaDigits, toEnglishDigits } from '@/lib/bangla-format';
import { downloadFormPdfFromRoots } from '@/lib/salary-pdf';
import { Button } from '@/components/ui/button';
import {
  FORM21_OFFICIAL_CLAUSES,
  Form21NoteSheet,
  Form21SanctionSheet,
  Form21Sheet,
  Form21SummarySheet,
  type Form21DisplayBill,
  type Form21DisplayClause,
} from '@/components/forms/form-21';
import {
  EMPTY_FORM21_SETUP,
  Form21SetupModal,
  type Form21SetupDraft,
} from '@/components/forms/form-21-setup-modal';
import '@/components/forms/last-pay-certificate.css';

type DocTab = 'bill1' | 'bill2' | 'summary' | 'note' | 'sanction';

const DOC_TABS: Array<{ id: DocTab; label: string }> = [
  { id: 'bill1', label: 'বিল পাতা ১' },
  { id: 'bill2', label: 'বিল পাতা ২' },
  { id: 'summary', label: 'সামারী' },
  { id: 'note', label: 'নোট' },
  { id: 'sanction', label: 'মঞ্জুরী' },
];

type UserSetupApi = {
  operational_code?: string;
  office_name_bn?: string;
  office_address_bn?: string;
  ministry_bn?: string;
  project_name_bn?: string;
  ddo_name_bn?: string;
  ddo_designation_bn?: string;
  ddo_office_code?: string;
  sanction_sender_bn?: string;
  sanction_sender_address_bn?: string;
  sanction_recipient_bn?: string;
  sanction_recipient_address_bn?: string;
  purpose_bn?: string;
};

type Subhead = {
  id: string;
  name_bn: string;
  vat_tag: 'applicable' | 'not_applicable';
  sort_order: number;
  is_active: boolean;
};

type DeductionRule = {
  id: string;
  code: string;
  name_bn: string;
  rate_num: number;
  rate_den: number;
  vat_mode: 'INCLUSIVE' | 'EXCLUSIVE' | 'NONE';
  calc_order: number;
  user_editable?: boolean;
  unverified?: boolean;
  is_active?: boolean;
};

type EcoCode = {
  id: string;
  code: string;
  name_bn: string;
  head_type_bn?: string;
  allocation_paisa: number;
  opening_spent_paisa?: number;
  /** True once this user saved budget for this eco code */
  has_user_budget?: boolean;
  subheads: Subhead[];
  deduction_rules: DeductionRule[];
};

type Clause = {
  id: string;
  key: string;
  text_bn: string;
  limit_paisa?: number;
  sort_order: number;
};

type ServiceColKind = 'serial' | 'date' | 'text' | 'qty' | 'money';
type ServiceCol = {
  id: string;
  label: string;
  kind: ServiceColKind;
  removable: boolean;
};
type ServiceRow = {
  id: string;
  values: Record<string, string>;
};

type PreviewData = {
  grossTotalPaisa: number;
  exclusiveVatPaisa: number;
  payableTotalPaisa: number;
  totalDeductionsPaisa: number;
  netPayablePaisa: number;
  amount_words_bn: string;
  voucher_sum_paisa?: number;
  remembered_previous_paisa?: number;
  deductions: Array<{
    ruleId: string;
    code: string;
    nameBn: string;
    amountPaisa: number;
    unverified: boolean;
  }>;
  budget: {
    previousCumulativePaisa: number;
    thisBillPayablePaisa: number;
    newCumulativePaisa: number;
    remainingPaisa: number;
    overflow: boolean;
  };
  economic: EcoCode;
  operational: { code: string; name_bn?: string };
  rows: Array<{
    subhead_id?: string;
    description_bn: string;
    amount_paisa: number;
    subhead_name_bn: string;
    row_date?: string;
    quantity?: string;
    vat_tag: 'applicable' | 'not_applicable';
  }>;
};

function vatModeLabel(mode: DeductionRule['vat_mode']): string {
  if (mode === 'INCLUSIVE') return 'ইনক্লুসিভ';
  if (mode === 'EXCLUSIVE') return 'এক্সক্লুসিভ';
  return 'ভ্যাট নয়';
}

function todayBn(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, '0');
  return toBanglaDigits(`${pad(d.getDate())}-${pad(d.getMonth() + 1)}-${d.getFullYear()}`);
}

function parseTakaPaisa(raw: string): number | null {
  const ascii = toEnglishDigits(raw).replace(/,/g, '').trim();
  if (!ascii) return null;
  if (!/^\d+(\.\d{0,2})?$/.test(ascii)) return null;
  const [takaPart, paisaPart = ''] = ascii.split('.');
  const taka = Number(takaPart || '0');
  const paisa = Number((paisaPart + '00').slice(0, 2));
  if (!Number.isFinite(taka) || !Number.isFinite(paisa)) return null;
  return taka * 100 + paisa;
}

function formatMoneyInput(paisa: number): string {
  return toBanglaDigits(formatPaisaAscii(paisa));
}

function moneyBn(paisa: number): string {
  return toBanglaDigits(formatPaisaAscii(paisa));
}

const DEFAULT_SERVICE_COLS: ServiceCol[] = [
  { id: 'serial', label: 'ক্রমিক', kind: 'serial', removable: false },
  { id: 'date', label: 'তারিখ', kind: 'date', removable: true },
  { id: 'description', label: 'বিবরণ', kind: 'text', removable: false },
  { id: 'qty', label: 'পরিমাণ', kind: 'qty', removable: true },
  { id: 'amount', label: 'টাকা', kind: 'money', removable: false },
];

function newServiceRowId() {
  return `r-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
}

function emptyServiceRow(cols: ServiceCol[]): ServiceRow {
  const values: Record<string, string> = {};
  for (const c of cols) {
    if (c.kind !== 'serial') values[c.id] = '';
  }
  return { id: newServiceRowId(), values };
}

/** Keep at most 13 digits (Bangla or English); drop other chars. */
function clipOpCode(raw: string): string {
  const out: string[] = [];
  let digits = 0;
  for (const ch of raw) {
    const eng = toEnglishDigits(ch);
    if (!/^\d$/.test(eng)) continue;
    if (digits >= 13) break;
    out.push(ch);
    digits += 1;
  }
  return out.join('');
}

function opCodeDigits(raw: string): string {
  return toEnglishDigits(raw).replace(/\D/g, '').slice(0, 13);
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
  onOpenChange,
  children,
}: {
  title: string;
  open?: boolean;
  anchor: string;
  onOpen: (anchor: string) => void;
  onOpenChange?: (open: boolean) => void;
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
        if (!ready.current) return;
        const isOpen = event.currentTarget.open;
        onOpenChange?.(isOpen);
        if (isOpen) onOpen(anchor);
      }}
    >
      <summary>{title}</summary>
      <div className="lpc-grid">{children}</div>
    </details>
  );
}

function Field({
  label,
  value,
  onChange,
  kind = 'text',
  options = [],
  wide = false,
  className = '',
  spot,
  readOnly,
}: {
  label: string;
  value: string;
  onChange: (value: string) => void;
  kind?: 'text' | 'select' | 'locked';
  options?: Array<{ value: string; label: string }>;
  wide?: boolean;
  className?: string;
  spot?: string;
  readOnly?: boolean;
}) {
  const locked = kind === 'locked' || readOnly;
  const box = [
    'lpc-field',
    className,
    wide ? 'lpc-span' : '',
    locked ? 'is-locked' : '',
    kind === 'select' ? 'lpc-field-select' : '',
  ]
    .filter(Boolean)
    .join(' ');

  if (kind === 'select') {
    return (
      <label className={box}>
        <span className="lpc-field-label">{label}</span>
        <select
          value={value}
          data-lpc-spot={spot}
          onChange={(e) => onChange(e.target.value)}
          className="lpc-field-control"
        >
          <option value="">নির্বাচন করুন</option>
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      </label>
    );
  }

  return (
    <label className={box}>
      <span className="lpc-field-label">{label}</span>
      <input
        value={value}
        data-lpc-spot={spot}
        readOnly={locked}
        aria-readonly={locked || undefined}
        tabIndex={locked ? -1 : undefined}
        onChange={(e) => {
          if (locked) return;
          onChange(e.target.value);
        }}
        className="lpc-field-control"
      />
    </label>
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
    return input.type !== 'hidden' && input.type !== 'date' && input.type !== 'file';
  });
  const next = fields[fields.indexOf(from) + 1];
  if (!next) return;
  const details = next.closest('details');
  if (details) details.open = true;
  requestAnimationFrame(() => next.focus());
}

export default function Form21Page() {
  const router = useRouter();
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [previewOn, setPreviewOn] = useState(true);
  const [docTab, setDocTab] = useState<DocTab>('bill1');
  const [savedMsg, setSavedMsg] = useState('');

  const [ecoCodes, setEcoCodes] = useState<EcoCode[]>([]);
  const [clauses, setClauses] = useState<Clause[]>([]);

  const [operationalCode, setOperationalCode] = useState('');
  const [officeName, setOfficeName] = useState('');
  const [officeAddress, setOfficeAddress] = useState('');
  const [ministry, setMinistry] = useState('');
  const [projectName, setProjectName] = useState('');
  const [ddoName, setDdoName] = useState('');
  const [ddoDesignation, setDdoDesignation] = useState('');
  const [ddoOfficeCode, setDdoOfficeCode] = useState('');
  const [sanctionSender, setSanctionSender] = useState('');
  const [sanctionSenderAddr, setSanctionSenderAddr] = useState('');
  const [sanctionRecipient, setSanctionRecipient] = useState('');
  const [sanctionRecipientAddr, setSanctionRecipientAddr] = useState('');
  const [setupModalOpen, setSetupModalOpen] = useState(false);
  const [hasSavedSetup, setHasSavedSetup] = useState(false);
  const [setupError, setSetupError] = useState('');
  const [ratesOpen, setRatesOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [clausesOpen, setClausesOpen] = useState(false);
  const [colsOpen, setColsOpen] = useState(false);
  const [newColLabel, setNewColLabel] = useState('');

  const [ecoId, setEcoId] = useState('');

  /** Printed sheet header left blank for handwriting; API gets silent bill no/date */
  const nextBillNoRef = useRef('');
  const [purpose, setPurpose] = useState('');
  const [rateOverridePct, setRateOverridePct] = useState<Record<string, string>>({});
  const [allocationOverrideText, setAllocationOverrideText] = useState('');
  const [previousOverrideText, setPreviousOverrideText] = useState('');
  const [rememberBudget, setRememberBudget] = useState(true);

  const [serviceCols, setServiceCols] = useState<ServiceCol[]>(DEFAULT_SERVICE_COLS);
  const [serviceRows, setServiceRows] = useState<ServiceRow[]>(() => [
    emptyServiceRow(DEFAULT_SERVICE_COLS),
  ]);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [clauseTicks, setClauseTicks] = useState<Record<string, boolean>>({});

  const sheetRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedEco = useMemo(() => ecoCodes.find((e) => e.id === ecoId), [ecoCodes, ecoId]);
  const activeRules = useMemo(
    () =>
      (selectedEco?.deduction_rules ?? [])
        .filter((r) => r.is_active !== false)
        .sort((a, b) => a.calc_order - b.calc_order),
    [selectedEco],
  );

  const amountColId = useMemo(
    () => serviceCols.find((c) => c.kind === 'money')?.id ?? 'amount',
    [serviceCols],
  );
  const dateColId = useMemo(
    () => serviceCols.find((c) => c.kind === 'date')?.id ?? 'date',
    [serviceCols],
  );
  const descColId = useMemo(
    () => serviceCols.find((c) => c.kind === 'text' && c.id === 'description')?.id
      ?? serviceCols.find((c) => c.kind === 'text')?.id
      ?? 'description',
    [serviceCols],
  );
  const qtyColId = useMemo(
    () => serviceCols.find((c) => c.kind === 'qty')?.id ?? 'qty',
    [serviceCols],
  );

  const runningTotalPaisa = useMemo(() => {
    return serviceRows.reduce((sum, r) => {
      const p = parseTakaPaisa(r.values[amountColId] ?? '');
      return sum + (p ?? 0);
    }, 0);
  }, [serviceRows, amountColId]);

  const setupReady = Boolean(opCodeDigits(operationalCode).length >= 4 && officeName.trim());
  const editableRules = useMemo(() => activeRules.filter((r) => r.user_editable), [activeRules]);
  const lockedRules = useMemo(() => activeRules.filter((r) => !r.user_editable), [activeRules]);
  const budgetReady = Boolean(selectedEco?.has_user_budget);
  const effectiveAllocationPaisa =
    parseTakaPaisa(allocationOverrideText) ?? selectedEco?.allocation_paisa ?? 0;
  const effectivePreviousPaisa =
    parseTakaPaisa(previousOverrideText) ?? selectedEco?.opening_spent_paisa ?? 0;

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
      if (!getAccessToken()) {
        router.replace('/login?next=/forms/form-21');
        return;
      }
      try {
        const [ecos, cls, next, setupRes] = await Promise.all([
          apiFetch<{ data: EcoCode[] }>('/form21/economic-codes'),
          apiFetch<{ data: Clause[] }>('/form21/clauses'),
          apiFetch<{ data: { bill_no: string } }>('/form21/bills/next-number'),
          apiFetch<{ data: UserSetupApi | null }>('/form21/user-setup'),
        ]);
        if (cancelled) return;
        setEcoCodes(ecos.data);
        setClauses(cls.data);
        // Do not put bill no/date on the printed sheet — leave blank for hand entry
        nextBillNoRef.current = next.data.bill_no;

        const setup = setupRes.data;
        const hasUserSetup = Boolean(
          setup?.office_name_bn?.trim() || setup?.operational_code?.trim(),
        );
        const ticks: Record<string, boolean> = {};
        for (const c of FORM21_OFFICIAL_CLAUSES) ticks[c.key] = hasUserSetup;
        for (const c of cls.data) {
          if (!(c.key in ticks)) ticks[c.key] = hasUserSetup;
        }
        setClauseTicks(ticks);

        if (setup) {
          applySetupToForm(setup);
        }
        setHasSavedSetup(hasUserSetup);
        if (!hasUserSetup) setSetupModalOpen(true);
      } catch (e) {
        if (!cancelled) {
          const unauthorized =
            (e instanceof ApiError && (e.message === 'Unauthorized' || e.code === 'UNAUTHORIZED')) ||
            (e instanceof Error && e.message === 'Unauthorized');
          if (unauthorized) {
            router.replace('/login?next=/forms/form-21');
            return;
          }
          setError(e instanceof Error ? e.message : 'লোড ব্যর্থ');
          setSetupModalOpen(true);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [router]);

  function applySetupToForm(setup: UserSetupApi | Form21SetupDraft) {
    setOperationalCode(clipOpCode(setup.operational_code || ''));
    setOfficeName(setup.office_name_bn || '');
    setOfficeAddress(setup.office_address_bn || '');
    setMinistry(setup.ministry_bn || '');
    setProjectName(setup.project_name_bn || '');
    setDdoName(setup.ddo_name_bn || '');
    setDdoDesignation(setup.ddo_designation_bn || '');
    setDdoOfficeCode(setup.ddo_office_code || '');
    setSanctionSender(setup.sanction_sender_bn || '');
    setSanctionSenderAddr(setup.sanction_sender_address_bn || '');
    setSanctionRecipient(setup.sanction_recipient_bn || '');
    setSanctionRecipientAddr(setup.sanction_recipient_address_bn || '');
    setPurpose(setup.purpose_bn || '');
  }

  function currentSetupDraft(): Form21SetupDraft {
    return {
      ...EMPTY_FORM21_SETUP,
      operational_code: operationalCode,
      office_name_bn: officeName,
      office_address_bn: officeAddress,
      ministry_bn: ministry,
      project_name_bn: projectName,
      ddo_name_bn: ddoName,
      ddo_designation_bn: ddoDesignation,
      ddo_office_code: ddoOfficeCode,
      sanction_sender_bn: sanctionSender,
      sanction_sender_address_bn: sanctionSenderAddr,
      sanction_recipient_bn: sanctionRecipient,
      sanction_recipient_address_bn: sanctionRecipientAddr,
      purpose_bn: purpose,
    };
  }

  function buildUserSetupBody(draft: Form21SetupDraft) {
    return {
      operational_code: opCodeDigits(draft.operational_code) || undefined,
      office_name_bn: draft.office_name_bn.trim() || undefined,
      office_address_bn: draft.office_address_bn.trim() || undefined,
      ministry_bn: draft.ministry_bn.trim() || undefined,
      project_name_bn: draft.project_name_bn.trim() || undefined,
      ddo_name_bn: draft.ddo_name_bn.trim() || undefined,
      ddo_designation_bn: draft.ddo_designation_bn.trim() || undefined,
      ddo_office_code: draft.ddo_office_code.trim() || undefined,
      sanction_sender_bn: draft.sanction_sender_bn.trim() || undefined,
      sanction_sender_address_bn: draft.sanction_sender_address_bn.trim() || undefined,
      sanction_recipient_bn: draft.sanction_recipient_bn.trim() || undefined,
      sanction_recipient_address_bn: draft.sanction_recipient_address_bn.trim() || undefined,
      purpose_bn: draft.purpose_bn.trim() || undefined,
    };
  }

  async function persistSetupFields(draft: Form21SetupDraft) {
    setBusy(true);
    setSetupError('');
    setError('');
    try {
      const res = await apiFetch<{ data: UserSetupApi }>('/form21/user-setup', {
        method: 'PUT',
        body: JSON.stringify(buildUserSetupBody(draft)),
      });
      applySetupToForm(res.data ?? draft);
      setHasSavedSetup(true);
      setSetupModalOpen(false);
      setClauseTicks((prev) => {
        const next: Record<string, boolean> = { ...prev };
        for (const c of FORM21_OFFICIAL_CLAUSES) next[c.key] = true;
        return next;
      });
      setSavedMsg('কমন সেটআপ ডাটাবেসে সংরক্ষিত — পরের প্রতিটি বিলে একই থাকবে');
    } catch (e) {
      const unauthorized =
        (e instanceof ApiError && (e.message === 'Unauthorized' || e.code === 'UNAUTHORIZED')) ||
        (e instanceof Error && e.message === 'Unauthorized');
      if (unauthorized) {
        router.replace('/login?next=/forms/form-21');
        return;
      }
      setSetupError(e instanceof Error ? e.message : 'সেটআপ সংরক্ষণ ব্যর্থ');
    } finally {
      setBusy(false);
    }
  }

  function applyEco(eco: EcoCode | undefined) {
    setEcoId(eco?.id ?? '');
    setPreview(null);
    setServiceRows([emptyServiceRow(serviceCols)]);
    setRateOverridePct({});
    if (eco) {
      setAllocationOverrideText(toBanglaDigits(formatPaisaAscii(eco.allocation_paisa)));
      setPreviousOverrideText(toBanglaDigits(formatPaisaAscii(eco.opening_spent_paisa ?? 0)));
      setBudgetOpen(!eco.has_user_budget);
    } else {
      setAllocationOverrideText('');
      setPreviousOverrideText('');
      setBudgetOpen(false);
    }
  }

  function setServiceCell(rowId: string, colId: string, value: string) {
    setServiceRows((list) =>
      list.map((r) => (r.id === rowId ? { ...r, values: { ...r.values, [colId]: value } } : r)),
    );
  }

  function addServiceColumn() {
    const label = newColLabel.trim();
    if (!label) return;
    const id = `extra-${Date.now()}`;
    const col: ServiceCol = { id, label, kind: 'text', removable: true };
    setServiceCols((cols) => [...cols, col]);
    setServiceRows((rows) => rows.map((r) => ({ ...r, values: { ...r.values, [id]: '' } })));
    setNewColLabel('');
  }

  function removeServiceColumn(colId: string) {
    const col = serviceCols.find((c) => c.id === colId);
    if (!col?.removable) return;
    setServiceCols((cols) => cols.filter((c) => c.id !== colId));
    setServiceRows((rows) =>
      rows.map((r) => {
        const next = { ...r.values };
        delete next[colId];
        return { ...r, values: next };
      }),
    );
  }

  function serviceRowsForApi() {
    return serviceRows
      .map((r) => {
        const amount_paisa = parseTakaPaisa(r.values[amountColId] ?? '') ?? 0;
        const description_bn = (r.values[descColId] ?? '').trim();
        const row_date = (r.values[dateColId] ?? '').trim() || undefined;
        const quantity = (r.values[qtyColId] ?? '').trim() || undefined;
        const extras: Record<string, string> = {};
        for (const c of serviceCols) {
          if (c.kind === 'serial' || c.id === amountColId || c.id === descColId || c.id === dateColId || c.id === qtyColId) {
            continue;
          }
          const v = (r.values[c.id] ?? '').trim();
          if (v) extras[c.label] = v;
        }
        return { description_bn, row_date, quantity, amount_paisa, extras };
      })
      .filter((r) => r.amount_paisa > 0);
  }

  async function persistBudgetFields() {
    if (!ecoId) {
      setError('অর্থনৈতিক কোড নির্বাচন করুন');
      return;
    }
    const alloc = parseTakaPaisa(allocationOverrideText);
    const prev = parseTakaPaisa(previousOverrideText);
    if (alloc == null || alloc < 0) {
      setError('মোট বরাদ্দ লিখুন');
      return;
    }
    setBusy(true);
    setError('');
    try {
      const res = await apiFetch<{ data: EcoCode }>(`/form21/economic-codes/${ecoId}/budget-memory`, {
        method: 'PATCH',
        body: JSON.stringify({
          allocation_paisa: alloc,
          opening_spent_paisa: prev ?? 0,
        }),
      });
      setEcoCodes((list) => list.map((e) => (e.id === ecoId ? { ...e, ...res.data, has_user_budget: true } : e)));
      setBudgetOpen(false);
      setSavedMsg('এই কোডের বাজেট সংরক্ষিত — বিল/নোট/মঞ্জুরীতে দেখা যাবে');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'বাজেট সংরক্ষণ ব্যর্থ');
    } finally {
      setBusy(false);
    }
  }

  function buildRateOverrides() {
    const overrides: Array<{ rule_id: string; rate_num: number; rate_den: number }> = [];
    for (const rule of activeRules) {
      if (!rule.user_editable) continue;
      const raw = rateOverridePct[rule.id];
      if (raw == null || raw.trim() === '') continue;
      const pct = Number(toEnglishDigits(raw));
      if (!Number.isFinite(pct) || pct < 0) continue;
      const frac = rateFromPercent(pct);
      const basePct = percentFromRate(rule.rate_num, rule.rate_den);
      if (Math.abs(pct - basePct) < 1e-9) continue;
      overrides.push({ rule_id: rule.id, rate_num: frac.rateNum, rate_den: frac.rateDen });
    }
    return overrides;
  }

  function buildPayload() {
    const allocOv = parseTakaPaisa(allocationOverrideText);
    const prevOv = parseTakaPaisa(previousOverrideText);
    const apiBillNo = nextBillNoRef.current || `DRAFT-${Date.now()}`;
    const apiBillDate = toEnglishDigits(todayBn());
    const apiRows = serviceRowsForApi();
    return {
      operational_code: opCodeDigits(operationalCode),
      economic_code_id: ecoId,
      bill_no: apiBillNo,
      bill_date: apiBillDate,
      voucher_no: undefined,
      token_no: undefined,
      tin: undefined,
      bin: undefined,
      purpose_bn: purpose.trim() || undefined,
      office_name_bn: officeName.trim() || undefined,
      office_address_bn: officeAddress.trim() || undefined,
      ministry_bn: ministry.trim() || undefined,
      project_name_bn: projectName.trim() || undefined,
      ddo_name_bn: ddoName.trim() || undefined,
      ddo_designation_bn: ddoDesignation.trim() || undefined,
      declared_gross_paisa: runningTotalPaisa > 0 ? runningTotalPaisa : undefined,
      rate_overrides: buildRateOverrides(),
      allocation_override_paisa: allocOv != null ? allocOv : undefined,
      previous_cumulative_override_paisa: prevOv != null ? prevOv : undefined,
      remember_budget: rememberBudget,
      rows: apiRows.map((r) => ({
        description_bn: r.description_bn,
        row_date: r.row_date,
        quantity: r.quantity,
        amount_paisa: r.amount_paisa,
        extras: Object.keys(r.extras).length ? r.extras : undefined,
      })),
      clause_ticks: clauseTicks,
      status: 'draft' as const,
    };
  }

  const runPreview = useCallback(async () => {
    if (opCodeDigits(operationalCode).length < 4 || !ecoId) {
      setPreview(null);
      return null;
    }
    const apiRows = serviceRowsForApi();
    if (apiRows.length === 0) {
      setPreview(null);
      return null;
    }
    try {
      const res = await apiFetch<{ data: PreviewData }>('/form21/bills/preview', {
        method: 'POST',
        body: JSON.stringify({
          ...buildPayload(),
          rows: apiRows,
        }),
      });
      setPreview(res.data);
      return res.data;
    } catch {
      return null;
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps -- buildPayload uses latest state
  }, [
    operationalCode,
    ecoId,
    purpose,
    officeName,
    officeAddress,
    ministry,
    projectName,
    ddoName,
    ddoDesignation,
    rateOverridePct,
    allocationOverrideText,
    previousOverrideText,
    rememberBudget,
    serviceRows,
    serviceCols,
    amountColId,
    dateColId,
    descColId,
    qtyColId,
    runningTotalPaisa,
    clauseTicks,
    activeRules,
    selectedEco,
  ]);

  useEffect(() => {
    if (previewTimer.current) clearTimeout(previewTimer.current);
    previewTimer.current = setTimeout(() => {
      void runPreview();
    }, 450);
    return () => {
      if (previewTimer.current) clearTimeout(previewTimer.current);
    };
  }, [runPreview]);

  function validateForSave(asFinal: boolean): boolean {
    const errs: Record<string, string> = {};
    const codeLen = opCodeDigits(operationalCode).length;
    if (codeLen < 4 || codeLen > 13) {
      errs.operationalCode = 'অপারেশন কোড ৪–১৩ ডিজিট হতে হবে';
    }
    if (!officeName.trim()) errs.officeName = 'কার্যালয়ের নাম আবশ্যক';
    if (!ecoId) errs.ecoId = 'অর্থনৈতিক কোড নির্বাচন করুন';
    if (ecoId && !budgetReady && parseTakaPaisa(allocationOverrideText) == null) {
      errs.allocation = 'প্রথমবার এই কোডের মোট বরাদ্দ সেট করুন';
    }
    const apiRows = serviceRowsForApi();
    if (apiRows.length === 0) errs.rows = 'সার্ভিস টেবিলে কমপক্ষে একটি সারি (টাকা সহ) দিন';
    apiRows.forEach((r, i) => {
      if (!r.description_bn.trim()) errs[`row_${i}_desc`] = 'বিবরণ লিখুন';
    });
    if (asFinal) {
      for (const c of FORM21_OFFICIAL_CLAUSES) {
        if (!clauseTicks[c.key]) errs[`clause_${c.key}`] = 'এই ধারায় টিক দিন';
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function save(asFinal: boolean) {
    if (!hasSavedSetup || !setupReady) {
      setSetupModalOpen(true);
      setError('আগে কমন সেটআপ মডালে সংরক্ষণ করুন');
      return;
    }
    if (!validateForSave(asFinal)) {
      setError('প্রয়োজনীয় ক্ষেত্র পূরণ করুন');
      return;
    }
    setBusy(true);
    setError('');
    setSavedMsg('');
    try {
      const path = asFinal ? '/form21/bills/finalize' : '/form21/bills/draft';
      const res = await apiFetch<{ data: { id: string; bill_no: string; status: string } }>(path, {
        method: 'POST',
        body: JSON.stringify(buildPayload()),
      });
      setSavedMsg(
        asFinal
          ? `চূড়ান্ত সংরক্ষিত: ${toBanglaDigits(res.data.bill_no)}`
          : `খসড়া সংরক্ষিত: ${toBanglaDigits(res.data.bill_no)}`,
      );
      if (asFinal && rememberBudget && ecoId) {
        const eco = ecoCodes.find((e) => e.id === ecoId);
        if (eco) {
          const alloc = parseTakaPaisa(allocationOverrideText) ?? eco.allocation_paisa;
          const prev = parseTakaPaisa(previousOverrideText) ?? eco.opening_spent_paisa ?? 0;
          setEcoCodes((list) =>
            list.map((e) =>
              e.id === ecoId
                ? { ...e, allocation_paisa: alloc, opening_spent_paisa: prev, has_user_budget: true }
                : e,
            ),
          );
          setBudgetOpen(false);
        }
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'সংরক্ষণ ব্যর্থ');
    } finally {
      setBusy(false);
    }
  }

  const displayBill: Form21DisplayBill = useMemo(() => {
    const eco = preview?.economic ?? selectedEco;
    const clauseList: Form21DisplayClause[] = FORM21_OFFICIAL_CLAUSES.map((c) => ({
      key: c.key,
      text_bn: c.text_bn,
      ticked: Boolean(clauseTicks[c.key]),
    }));
    const base = {
      bill_no: '',
      bill_date: '',
      voucher_no: '',
      token_no: '',
      tin: '',
      bin: '',
      purpose_bn: purpose,
      operational_code: opCodeDigits(operationalCode),
      office_name_bn: officeName || '',
      office_address_bn: officeAddress || undefined,
      ministry_bn: ministry || undefined,
      project_name_bn: projectName || undefined,
      ddo_name_bn: ddoName || undefined,
      ddo_designation_bn: ddoDesignation || undefined,
      ddo_office_code: ddoOfficeCode || undefined,
      sanction_sender_bn: sanctionSender,
      sanction_sender_address_bn: sanctionSenderAddr,
      sanction_recipient_bn: sanctionRecipient,
      sanction_recipient_address_bn: sanctionRecipientAddr,
      economic_code: eco?.code ?? '',
      economic_name_bn: eco?.name_bn ?? '',
      head_type_bn: eco?.head_type_bn,
      clauses: clauseList,
      fiscal_year_label: FORM21_CONFIG_DEFAULTS.fiscal_year_label,
    };
    if (preview) {
      return {
        ...base,
        rows: preview.rows.map((r) => ({
          subhead_name_bn: r.subhead_name_bn,
          description_bn: r.description_bn,
          row_date: r.row_date,
          quantity: r.quantity,
          vat_tag: r.vat_tag,
          amount_paisa: r.amount_paisa,
        })),
        deductions: preview.deductions.map((d) => ({
          code: d.code,
          name_bn: d.nameBn,
          amount_paisa: d.amountPaisa,
          unverified: d.unverified,
          applied: d.amountPaisa > 0,
        })),
        gross_paisa: preview.grossTotalPaisa,
        exclusive_vat_paisa: preview.exclusiveVatPaisa,
        payable_paisa: preview.payableTotalPaisa,
        total_deductions_paisa: preview.totalDeductionsPaisa,
        net_payable_paisa: preview.netPayablePaisa,
        amount_words_bn: preview.amount_words_bn,
        allocation_paisa: effectiveAllocationPaisa || eco?.allocation_paisa || 0,
        previous_cumulative_paisa: preview.budget.previousCumulativePaisa,
        new_cumulative_paisa: preview.budget.newCumulativePaisa,
        remaining_paisa: preview.budget.remainingPaisa,
      };
    }
    const prevCum = effectivePreviousPaisa;
    const alloc = effectiveAllocationPaisa;
    return {
      ...base,
      rows: serviceRowsForApi().map((r) => ({
        subhead_name_bn: '',
        description_bn: r.description_bn,
        row_date: r.row_date,
        quantity: r.quantity,
        amount_paisa: r.amount_paisa,
      })),
      deductions: [],
      gross_paisa: runningTotalPaisa,
      exclusive_vat_paisa: 0,
      payable_paisa: runningTotalPaisa,
      total_deductions_paisa: 0,
      net_payable_paisa: runningTotalPaisa,
      amount_words_bn: takaPaisaInWordsBn(runningTotalPaisa),
      allocation_paisa: alloc,
      previous_cumulative_paisa: prevCum,
      new_cumulative_paisa: prevCum + runningTotalPaisa,
      remaining_paisa: alloc - prevCum - runningTotalPaisa,
    };
  }, [
    preview,
    selectedEco,
    effectiveAllocationPaisa,
    effectivePreviousPaisa,
    clauseTicks,
    purpose,
    operationalCode,
    officeName,
    officeAddress,
    ministry,
    projectName,
    ddoName,
    ddoDesignation,
    ddoOfficeCode,
    sanctionSenderAddr,
    sanctionSender,
    sanctionRecipient,
    sanctionRecipientAddr,
    serviceRows,
    serviceCols,
    amountColId,
    dateColId,
    descColId,
    qtyColId,
    runningTotalPaisa,
  ]);

  function scrollIntoSheet(target: HTMLElement) {
    const container = sheetRef.current;
    if (!container || !previewOn) return;
    const view = container.getBoundingClientRect();
    const box = target.getBoundingClientRect();
    const delta = box.top + box.height / 2 - (view.top + view.height / 2);
    if (Math.abs(delta) < 2) return;
    container.scrollTo({ top: container.scrollTop + delta, behavior: 'smooth' });
  }

  function scrollAnchor(anchor: string) {
    const map: Record<string, string> = {
      opcode: 'opcode',
      eco: 'expenses',
      header: 'bill-header',
      expenses: 'expenses',
      deductions: 'deductions',
      budget: 'budget',
      clauses: 'clauses',
      memo: 'memo',
      office: 'office',
    };
    const sheetAnchor = map[anchor] ?? anchor;
    const target = sheetRef.current?.querySelector<HTMLElement>(`[data-lpc-anchor="${sheetAnchor}"]`);
    if (target) scrollIntoSheet(target);
  }

  function scrollSpot(spot: string) {
    const container = sheetRef.current;
    if (!container) return;
    const target = container.querySelector<HTMLElement>(`[data-lpc-spot="${spot}"]`);
    if (target) scrollIntoSheet(target);
  }

  function onFormFocus(event: FocusEvent<HTMLFormElement>) {
    const spot = event.target instanceof HTMLElement ? event.target.dataset.lpcSpot : '';
    if (spot) scrollSpot(spot);
  }

  function onFormKeyDown(event: KeyboardEvent<HTMLFormElement>) {
    if (event.key !== 'Enter' || event.nativeEvent.isComposing) return;
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.tagName !== 'INPUT' && target.tagName !== 'SELECT' && target.tagName !== 'TEXTAREA') return;
    event.preventDefault();
    focusNextField(target);
  }

  function selectDocTab(tab: DocTab) {
    setDocTab(tab);
    requestAnimationFrame(() => {
      const anchor =
        tab === 'bill1'
          ? 'bill-p1'
          : tab === 'bill2'
            ? 'bill-p2'
            : tab === 'summary'
              ? 'summary'
              : tab === 'note'
                ? 'note'
                : 'sanction';
      const target = sheetRef.current?.querySelector<HTMLElement>(`[data-lpc-anchor="${anchor}"]`);
      if (target) scrollIntoSheet(target);
    });
  }

  async function download() {
    const host = captureRef.current ?? sheetRef.current;
    if (!host) {
      setError('প্রিন্ট শীট পাওয়া যায়নি');
      return;
    }
    const roots = (['form', 'summary', 'note', 'sanction'] as const)
      .map((key) => host.querySelector<HTMLElement>(`[data-form21-doc="${key}"] .salary-tr-form`))
      .filter((el): el is HTMLElement => Boolean(el));
    if (roots.length < 4) {
      setError('বিল, সামারী, নোট ও মঞ্জুরী শীট পাওয়া যায়নি');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await downloadFormPdfFromRoots(roots, 'ফরম-২১-বিল-সামারী-নোট-মঞ্জুরী.pdf');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'PDF তৈরি ব্যর্থ');
    } finally {
      setBusy(false);
    }
  }

  function onCsvUpload(file: File) {
    const reader = new FileReader();
    reader.onload = () => {
      const text = String(reader.result ?? '');
      const lines = text
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean);
      if (lines.length < 2) {
        setError('CSV-তে হেডারসহ কমপক্ষে একটি সারি থাকতে হবে');
        return;
      }
      const next: ServiceRow[] = [];
      for (const line of lines.slice(1)) {
        const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
        const row = emptyServiceRow(serviceCols);
        row.values[dateColId] = parts[0] ? toBanglaDigits(parts[0]) : '';
        row.values[descColId] = parts[1] ?? '';
        row.values[qtyColId] = parts[2] ? toBanglaDigits(parts[2]) : '';
        row.values[amountColId] = parts[3] ? toBanglaDigits(parts[3]) : '';
        next.push(row);
      }
      if (next.length) setServiceRows(next);
    };
    reader.readAsText(file);
  }

  function downloadCsvTemplate() {
    const csv = `date,description,quantity,amount\n01-01-2025,উদাহরণ সেবা,1,20000.00\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'form21-service-table-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const showBillBlocks = docTab === 'bill1' || docTab === 'bill2';
  const showSummaryBlocks = docTab === 'summary';
  const showNoteBlocks = docTab === 'note';
  const showSanctionBlocks = docTab === 'sanction';

  if (loading) {
    return (
      <div className="flex h-dvh items-center justify-center px-4">
        <p className="text-sm text-slate-600">ফরম ২১ লোড হচ্ছে…</p>
      </div>
    );
  }

  return (
    <div className="flex h-dvh min-h-0 flex-col overflow-hidden px-4 py-4 sm:px-6">
      {error ? <p className="text-sm text-rose-700">{error}</p> : null}
      {savedMsg ? <p className="text-sm text-emerald-700">{savedMsg}</p> : null}

      <div
        className={`grid min-h-0 min-w-0 flex-1 gap-x-6 gap-y-3 ${
          previewOn
            ? 'grid-rows-[auto_minmax(0,1fr)_auto_minmax(0,1fr)] xl:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] xl:grid-rows-[auto_minmax(0,1fr)]'
            : 'grid-rows-[auto_minmax(0,1fr)]'
        }`}
      >
        <div className={`lpc-screen-title self-center ${previewOn ? '' : 'flex items-center justify-between gap-3 text-center'}`}>
          <div className={previewOn ? '' : 'min-w-0 flex-1 text-center'}>
            <p>টি. আর. ফরম নং ২১</p>
            <h1>ক্রয়, সরবরাহ ও সেবা বাবদ ব্যয়ের বিল</h1>
          </div>
          {previewOn ? null : (
            <div className="flex shrink-0 flex-wrap justify-end gap-2">
              <Button type="button" variant="outline" className="gap-2" onClick={() => setPreviewOn((v) => !v)}>
                <Eye className="h-4 w-4" />
                Live preview
              </Button>
              <Button
                type="button"
                className="gap-2 bg-[#1566b8] hover:bg-[#0f5294]"
                disabled={busy}
                onClick={() => void download()}
              >
                <Download className="h-4 w-4" />
                {busy ? 'Preparing PDF…' : 'Download all (বিল+সামারী+নোট+মঞ্জুরী)'}
              </Button>
            </div>
          )}
        </div>

        {previewOn ? (
          <div className="order-3 flex items-center justify-center gap-2 self-center xl:order-none">
            <Button type="button" variant="outline" className="gap-2" onClick={() => setPreviewOn((v) => !v)}>
              <Eye className="h-4 w-4" />
              Hide preview
            </Button>
            <Button
              type="button"
              className="gap-2 bg-[#1566b8] hover:bg-[#0f5294]"
              disabled={busy}
              onClick={() => void download()}
            >
              <Download className="h-4 w-4" />
              {busy ? 'Preparing PDF…' : 'Download all (বিল+সামারী+নোট+মঞ্জুরী)'}
            </Button>
          </div>
        ) : null}

        <form
          className={`lpc-form flex min-h-0 min-w-0 flex-col overflow-hidden ${previewOn ? 'order-2 xl:order-none' : ''}`}
          autoComplete="on"
          onSubmit={(e) => e.preventDefault()}
          onKeyDown={onFormKeyDown}
          onFocus={onFormFocus}
        >
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-5">
            {DOC_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => selectDocTab(tab.id)}
                className={`rounded-lg border px-2 py-2 text-sm font-bold ${
                  docTab === tab.id
                    ? 'border-[#1566b8] bg-[#1566b8] text-white'
                    : 'border-[#d7e4ee] bg-white text-[#0a2f5b]'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="lpc-blocks mt-2 min-h-0 flex-1 overflow-y-auto overscroll-contain pr-1">
            {showBillBlocks || showSummaryBlocks || showNoteBlocks || showSanctionBlocks ? (
              <>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2 rounded-md border border-[#d7e4ee] bg-[#f7fbff] px-3 py-2">
                  <p className="text-xs text-slate-600">
                    {hasSavedSetup && setupReady
                      ? `সংরক্ষিত সেটআপ: কোড ${toBanglaDigits(operationalCode)} · ${officeName}${
                          sanctionSender ? ` · প্রেরক ${sanctionSender}` : ''
                        }${sanctionRecipient ? ` · প্রাপক ${sanctionRecipient}` : ''}`
                      : 'কমন সেটআপ এখনো সংরক্ষিত নয় — মডাল থেকে একবার পূরণ করুন।'}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setSetupError('');
                      setSetupModalOpen(true);
                    }}
                  >
                    {hasSavedSetup ? 'সেটআপ হালনাগাদ' : 'সেটআপ পূরণ'}
                  </Button>
                </div>

                {docTab === 'bill1' || docTab === 'bill2' ? (
                  <>
                    <Block
                      title="বিল এলাকা — অর্থনৈতিক কোড ও সার্ভিস টেবিল"
                      anchor="eco"
                      onOpen={scrollAnchor}
                      open
                    >
                      <Field
                        wide
                        label="অর্থনৈতিক কোড"
                        spot="eco"
                        kind="select"
                        value={ecoId}
                        options={ecoCodes.map((e) => ({
                          value: e.id,
                          label: `${toBanglaDigits(e.code)} — ${e.name_bn}${e.has_user_budget ? ' ✓' : ''}`,
                        }))}
                        onChange={(v) => applyEco(ecoCodes.find((e) => e.id === v))}
                      />
                      {fieldErrors.ecoId ? <p className="lpc-hint lpc-span">{fieldErrors.ecoId}</p> : null}
                      {selectedEco && budgetReady ? (
                        <div className="lpc-span space-y-1 text-sm text-slate-700">
                          <p>
                            {selectedEco.head_type_bn || 'খাত'} · বরাদ্দ {moneyBn(effectiveAllocationPaisa)}
                            {' · '}পূর্ব খরচ {moneyBn(effectivePreviousPaisa)} (সংরক্ষিত — ফরম/নোট/মঞ্জুরীতে
                            দেখাবে)
                          </p>
                        </div>
                      ) : selectedEco && !budgetReady ? (
                        <p className="lpc-hint lpc-span text-amber-800">
                          এই কোডে প্রথমবার বাজেট সেট করুন — নিচের বাজেট ব্লক খোলা আছে।
                        </p>
                      ) : null}
                      <div className="lpc-span flex flex-wrap gap-2 border-t border-[#d7e4ee] pt-3">
                        <Button type="button" variant="outline" size="sm" onClick={downloadCsvTemplate}>
                          <Download className="h-4 w-4" /> CSV টেমপ্লেট
                        </Button>
                        <label className="inline-flex cursor-pointer items-center gap-2 rounded-md border border-[#d7e4ee] bg-white px-3 py-2 text-sm">
                          <Upload className="h-4 w-4" />
                          CSV আপলোড
                          <input
                            type="file"
                            accept=".csv,text/csv"
                            className="hidden"
                            onChange={(e) => {
                              const f = e.target.files?.[0];
                              if (f) onCsvUpload(f);
                              e.target.value = '';
                            }}
                          />
                        </label>
                        <Button type="button" variant="outline" size="sm" onClick={() => setColsOpen((o) => !o)}>
                          কলাম সম্পাদনা
                        </Button>
                      </div>

                      {colsOpen ? (
                        <div className="lpc-span space-y-2 rounded-md border border-[#d7e4ee] bg-[#f7fbff] p-3 text-sm">
                          <p className="font-medium text-slate-700">সার্ভিস টেবিল কলাম</p>
                          <ul className="space-y-1">
                            {serviceCols.map((c) => (
                              <li key={c.id} className="flex items-center justify-between gap-2">
                                <span>
                                  {c.label}
                                  {!c.removable ? <span className="ml-2 text-xs text-slate-500">(স্থায়ী)</span> : null}
                                </span>
                                {c.removable ? (
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-rose-700"
                                    onClick={() => removeServiceColumn(c.id)}
                                  >
                                    বাদ
                                  </Button>
                                ) : null}
                              </li>
                            ))}
                          </ul>
                          <div className="flex flex-wrap items-end gap-2">
                            <label className="flex-1 text-xs">
                              নতুন কলামের নাম
                              <input
                                className="lpc-field-control mt-1 w-full"
                                value={newColLabel}
                                onChange={(e) => setNewColLabel(e.target.value)}
                                placeholder="যেমন: ইউনিট"
                              />
                            </label>
                            <Button type="button" variant="outline" size="sm" onClick={addServiceColumn}>
                              <Plus className="h-4 w-4" /> কলাম যুক্ত
                            </Button>
                          </div>
                        </div>
                      ) : null}

                      {fieldErrors.rows ? <p className="lpc-hint lpc-span">{fieldErrors.rows}</p> : null}

                      <div className="lpc-span overflow-x-auto rounded-lg border border-[#d7e4ee]">
                        <table className="w-full min-w-[520px] border-collapse text-sm">
                          <thead>
                            <tr className="bg-[#f0f6fb] text-left">
                              {serviceCols.map((c) => (
                                <th key={c.id} className="border-b border-[#d7e4ee] px-2 py-2 font-semibold">
                                  {c.label}
                                </th>
                              ))}
                              <th className="w-10 border-b border-[#d7e4ee] px-2 py-2" />
                            </tr>
                          </thead>
                          <tbody>
                            {serviceRows.map((row, i) => (
                              <tr key={row.id}>
                                {serviceCols.map((c) => (
                                  <td key={c.id} className="border-b border-[#e8eef4] px-1 py-1 align-top">
                                    {c.kind === 'serial' ? (
                                      <span className="block px-2 py-2 font-medium">{toBanglaDigits(i + 1)}</span>
                                    ) : (
                                      <input
                                        className="lpc-field-control w-full"
                                        data-lpc-spot={c.kind === 'money' ? `amt-${i}` : `row-${i}`}
                                        value={row.values[c.id] ?? ''}
                                        onChange={(e) => setServiceCell(row.id, c.id, e.target.value)}
                                        placeholder={c.label}
                                      />
                                    )}
                                  </td>
                                ))}
                                <td className="border-b border-[#e8eef4] px-1 py-1">
                                  <Button
                                    type="button"
                                    variant="ghost"
                                    size="sm"
                                    className="text-rose-700"
                                    disabled={serviceRows.length <= 1}
                                    onClick={() => setServiceRows((list) => list.filter((r) => r.id !== row.id))}
                                    aria-label="সারি মুছুন"
                                  >
                                    <Trash2 className="h-4 w-4" />
                                  </Button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>

                      <div className="lpc-span flex flex-wrap items-center justify-between gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => setServiceRows((list) => [...list, emptyServiceRow(serviceCols)])}
                        >
                          <Plus className="h-4 w-4" /> সারি যোগ
                        </Button>
                        <div className="text-right text-sm">
                          <p className="font-semibold">মোট টাকা (অংকে): {formatMoneyInput(runningTotalPaisa)} টাকা</p>
                          <p className="text-slate-600">মোট (কথায়): {takaPaisaInWordsBn(runningTotalPaisa)}</p>
                        </div>
                      </div>

                      {preview ? (
                        <div className="lpc-span mt-2 grid gap-2 rounded-md border border-[#d7e4ee] bg-[#f7fbff] p-3 text-sm sm:grid-cols-3">
                          <p>
                            মোট ব্যয়: <strong>{moneyBn(preview.grossTotalPaisa)}</strong>
                          </p>
                          <p>
                            কর্তন: <strong>{moneyBn(preview.totalDeductionsPaisa)}</strong>
                          </p>
                          <p>
                            প্রদেয়: <strong>{moneyBn(preview.netPayablePaisa)}</strong>
                          </p>
                          <p className="sm:col-span-3 text-xs text-slate-600">কথায়: {preview.amount_words_bn}</p>
                          {preview.budget ? (
                            <p className="sm:col-span-3 text-xs text-slate-600">
                              বাজেট অটো — পূর্ব {moneyBn(preview.budget.previousCumulativePaisa)} · এই বিল{' '}
                              {moneyBn(preview.budget.thisBillPayablePaisa)} · অবশিষ্ট{' '}
                              {moneyBn(preview.budget.remainingPaisa)}
                              {preview.budget.overflow ? (
                                <span className="text-rose-700"> · ঘাটতি</span>
                              ) : null}
                            </p>
                          ) : null}
                        </div>
                      ) : null}
                    </Block>

                    {budgetReady && !budgetOpen && ecoId ? (
                      <p className="mb-2 rounded-md border border-[#d7e4ee] bg-[#f7fbff] px-3 py-2 text-xs text-slate-600">
                        সংরক্ষিত বাজেট: বরাদ্দ {moneyBn(effectiveAllocationPaisa)} · পূর্ব{' '}
                        {moneyBn(effectivePreviousPaisa)}
                        {preview?.budget
                          ? ` · এই বিল ${moneyBn(preview.budget.thisBillPayablePaisa)} · অবশিষ্ট ${moneyBn(preview.budget.remainingPaisa)}`
                          : ''}{' '}
                        — হালনাগাদ করতে বাজেট ব্লক খুলুন।
                      </p>
                    ) : null}

                    <Block
                      title={
                        budgetReady
                          ? 'সংরক্ষিত বাজেট — হালনাগাদ করতে খুলুন'
                          : 'বাজেট (প্রথমবার) — বরাদ্দ ও পূর্ব খরচ'
                      }
                      anchor="budget"
                      onOpen={scrollAnchor}
                      open={budgetOpen || Boolean(ecoId && !budgetReady)}
                      onOpenChange={setBudgetOpen}
                    >
                      <p className="lpc-hint lpc-span">
                        প্রতি কোডে একবার সেট করুন — Form 21, নোট ও মঞ্জুরীতে একই বরাদ্দ/পূর্ব খরচ দেখাবে। পরের
                        বিলে আর লিখতে হবে না।
                      </p>
                      <Field
                        label="মোট বরাদ্দ"
                        spot="allocation"
                        value={allocationOverrideText}
                        onChange={setAllocationOverrideText}
                      />
                      {fieldErrors.allocation ? (
                        <p className="lpc-hint text-rose-700">{fieldErrors.allocation}</p>
                      ) : null}
                      <Field
                        label="পূর্ববর্তী ক্রমপুঞ্জ"
                        spot="prevCum"
                        value={previousOverrideText}
                        onChange={setPreviousOverrideText}
                      />
                      <label className="lpc-span flex items-center gap-2 text-sm">
                        <input
                          type="checkbox"
                          checked={rememberBudget}
                          onChange={(e) => setRememberBudget(e.target.checked)}
                        />
                        চূড়ান্তকরণের পরও বাজেট মনে রাখুন
                      </label>
                      <div className="lpc-span flex flex-wrap gap-2">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          disabled={busy || !ecoId}
                          onClick={() => void persistBudgetFields()}
                        >
                          বাজেট সংরক্ষণ ও গুটাও
                        </Button>
                      </div>
                      {preview?.budget ? (
                        <>
                          <Field
                            label="এই বিল (প্রদেয়)"
                            kind="locked"
                            value={moneyBn(preview.budget.thisBillPayablePaisa)}
                            onChange={() => undefined}
                          />
                          <Field
                            label="নতুন ক্রমপুঞ্জ"
                            kind="locked"
                            value={moneyBn(preview.budget.newCumulativePaisa)}
                            onChange={() => undefined}
                          />
                          <Field
                            label="অবশিষ্ট"
                            kind="locked"
                            value={moneyBn(preview.budget.remainingPaisa)}
                            onChange={() => undefined}
                          />
                        </>
                      ) : null}
                    </Block>

                    <Block
                      title={
                        editableRules.length
                          ? `কর্তন হার — লক ${toBanglaDigits(lockedRules.length)} · সম্পাদনযোগ্য ${toBanglaDigits(editableRules.length)}`
                          : 'কর্তন হার (অ্যাডমিন নির্ধারিত — লক)'
                      }
                      anchor="deductions"
                      onOpen={scrollAnchor}
                      open={ratesOpen}
                      onOpenChange={setRatesOpen}
                    >
                      {activeRules.length === 0 ? (
                        <p className="lpc-hint lpc-span">এই কোডে কর্তন নিয়ম নেই।</p>
                      ) : (
                        activeRules.map((rule) => {
                          const basePct = percentFromRate(rule.rate_num, rule.rate_den);
                          const editable = Boolean(rule.user_editable);
                          const overrideVal =
                            rateOverridePct[rule.id] ?? toBanglaDigits(String(Number(basePct.toFixed(6))));
                          const amount = preview?.deductions.find((d) => d.ruleId === rule.id)?.amountPaisa;
                          return (
                            <div key={rule.id} className="lpc-span rounded-md border border-[#d7e4ee] px-3 py-2 text-sm">
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span>
                                  <strong>{rule.name_bn}</strong>
                                  <span className="ml-2 text-xs text-slate-500">
                                    {rule.code} · {vatModeLabel(rule.vat_mode)}
                                    {editable ? ' · ইউজার হালনাগাদ করতে পারবে' : ' · লক'}
                                  </span>
                                </span>
                                {editable ? (
                                  <label className="inline-flex items-center gap-2">
                                    <span className="text-xs text-slate-600">হার %</span>
                                    <input
                                      className="lpc-field-control w-28"
                                      value={overrideVal}
                                      onChange={(e) =>
                                        setRateOverridePct((prev) => ({
                                          ...prev,
                                          [rule.id]: e.target.value,
                                        }))
                                      }
                                    />
                                  </label>
                                ) : (
                                  <strong>{toBanglaDigits(String(Number(basePct.toFixed(4))))}%</strong>
                                )}
                              </div>
                              {amount != null ? (
                                <p className="mt-1 text-xs text-slate-600">কর্তন: {moneyBn(amount)} টাকা</p>
                              ) : null}
                            </div>
                          );
                        })
                      )}
                    </Block>

                    <Block
                      title="সত্যায়ন ধারা"
                      anchor="clauses"
                      onOpen={scrollAnchor}
                      open={clausesOpen}
                      onOpenChange={setClausesOpen}
                    >
                      <>
                        <p className="lpc-hint lpc-span">
                          অফিসিয়াল TR-২১ ধারা (১–৬) — সেটআপ থাকলে অটো টিক; চাইলে পরিবর্তন করুন।
                        </p>
                        {FORM21_OFFICIAL_CLAUSES.map((c) => {
                          const api = clauses.find((x) => x.key === c.key);
                          return (
                            <label
                              key={c.key}
                              className="lpc-span flex cursor-pointer items-start gap-3 rounded-md border border-[#d7e4ee] p-3 text-sm"
                            >
                              <input
                                type="checkbox"
                                className="mt-1"
                                data-lpc-spot={`clause-${c.key}`}
                                checked={Boolean(clauseTicks[c.key])}
                                onChange={(e) =>
                                  setClauseTicks((prev) => ({ ...prev, [c.key]: e.target.checked }))
                                }
                              />
                              <span>
                                <strong>{toBanglaDigits(c.no)}।</strong> {api?.text_bn || c.text_bn}
                                {fieldErrors[`clause_${c.key}`] ? (
                                  <span className="mt-1 block text-xs text-rose-700">
                                    {fieldErrors[`clause_${c.key}`]}
                                  </span>
                                ) : null}
                              </span>
                            </label>
                          );
                        })}
                      </>
                    </Block>
                  </>
                ) : null}

                {showSummaryBlocks ? (
                  <Block title="সামারী শীট" anchor="summary" onOpen={scrollAnchor} open>
                    <p className="lpc-hint lpc-span">
                      সার্ভিস টেবিল থেকে সামারী শীট তৈরি হয়। ফরম ২১-এ শুধু মোট টাকা যায়; কর্তন সেই মোটের উপর।
                    </p>
                    <div className="lpc-span rounded-md border border-[#d7e4ee] bg-[#f7fbff] p-3 text-sm space-y-1">
                      <p>
                        <span className="text-slate-500">কোড:</span>{' '}
                        {selectedEco ? `${toBanglaDigits(selectedEco.code)} — ${selectedEco.name_bn}` : '—'}
                      </p>
                      <p>
                        <span className="text-slate-500">সারি:</span> {toBanglaDigits(serviceRowsForApi().length)}
                      </p>
                      <p>
                        <span className="text-slate-500">মোট:</span> {formatMoneyInput(runningTotalPaisa)} টাকা
                      </p>
                    </div>
                  </Block>
                ) : null}

                {showNoteBlocks ? (
                  <Block title="নোট পূর্বরূপ" anchor="note" onOpen={scrollAnchor} open>
                    <p className="lpc-hint lpc-span">
                      আলাদা ইনপুট নেই — কমন সেটআপ (দপ্তর, বিষয়) + বিলের খরচ থেকে নোট তৈরি। পরিবর্তন করতে উপরের
                      সেটআপ বা বিল ট্যাব খুলুন।
                    </p>
                    <div className="lpc-span rounded-md border border-[#d7e4ee] bg-[#f7fbff] p-3 text-sm space-y-1">
                      <p>
                        <span className="text-slate-500">বিষয়:</span> {purpose || '—'}
                      </p>
                      <p>
                        <span className="text-slate-500">দপ্তর:</span> {officeName || '—'}
                      </p>
                      {preview ? (
                        <p>
                          প্রদেয় {moneyBn(preview.netPayablePaisa)} · অবশিষ্ট{' '}
                          {moneyBn(preview.budget.remainingPaisa)}
                        </p>
                      ) : (
                        <p className="text-slate-500">বিল ট্যাবে সার্ভিস টেবিল পূরণ করলে টাকার সারাংশ এখানে আসবে।</p>
                      )}
                    </div>
                  </Block>
                ) : null}

                {showSanctionBlocks ? (
                  <Block title="মঞ্জুরী পূর্বরূপ" anchor="sanction" onOpen={scrollAnchor} open>
                    <p className="lpc-hint lpc-span">
                      আলাদা ইনপুট নেই — প্রেরক/প্রাপক কমন সেটআপ থেকে। অর্থনৈতিক কোডে স্মারক নং/তারিখ নেই।
                    </p>
                    <div className="lpc-span rounded-md border border-[#d7e4ee] bg-[#f7fbff] p-3 text-sm space-y-1">
                      <p>
                        <span className="text-slate-500">প্রেরক:</span> {sanctionSender || '—'}
                        {sanctionSenderAddr ? (
                          <span className="block text-xs text-slate-500">{sanctionSenderAddr}</span>
                        ) : null}
                      </p>
                      <p>
                        <span className="text-slate-500">প্রাপক:</span> {sanctionRecipient || '—'}
                      </p>
                      <p>
                        <span className="text-slate-500">ঠিকানা:</span> {sanctionRecipientAddr || '—'}
                      </p>
                    </div>
                  </Block>
                ) : null}
              </>
            ) : null}

            <div className="mt-3 flex flex-wrap gap-2 pb-2">
              <Button type="button" variant="outline" disabled={busy} onClick={() => void save(false)}>
                খসড়া সংরক্ষণ
              </Button>
              <Button
                type="button"
                className="bg-[#1566b8] hover:bg-[#0f5294]"
                disabled={busy || Boolean(preview?.budget.overflow)}
                onClick={() => void save(true)}
              >
                চূড়ান্তকরণ
              </Button>
            </div>
          </div>
        </form>

        {previewOn ? (
          <div
            ref={sheetRef}
            className="order-4 min-h-0 min-w-0 overflow-y-auto overscroll-contain rounded-xl bg-slate-100 p-4 xl:order-none"
          >
            <ScaledPreview>
              {(docTab === 'bill1' || docTab === 'bill2') && <Form21Sheet data={displayBill} />}
              {docTab === 'summary' && <Form21SummarySheet data={displayBill} />}
              {docTab === 'note' && <Form21NoteSheet data={displayBill} />}
              {docTab === 'sanction' && <Form21SanctionSheet data={displayBill} />}
            </ScaledPreview>
          </div>
        ) : null}

        {/* Always mounted off-screen so Download captures bill + summary + note + sanction */}
        <div ref={captureRef} className="pointer-events-none fixed left-[-10000px] top-0" aria-hidden>
          <div data-form21-doc="form">
            <Form21Sheet data={displayBill} />
          </div>
          <div data-form21-doc="summary">
            <Form21SummarySheet data={displayBill} />
          </div>
          <div data-form21-doc="note">
            <Form21NoteSheet data={displayBill} />
          </div>
          <div data-form21-doc="sanction">
            <Form21SanctionSheet data={displayBill} />
          </div>
        </div>
      </div>

      {setupModalOpen ? (
        <Form21SetupModal
          initial={currentSetupDraft()}
          required={!hasSavedSetup}
          busy={busy}
          error={setupError}
          onCancel={() => setSetupModalOpen(false)}
          onSave={(draft) => void persistSetupFields(draft)}
        />
      ) : null}
    </div>
  );
}
