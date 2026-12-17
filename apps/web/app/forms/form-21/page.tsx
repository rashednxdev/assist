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
import { apiFetch } from '@/lib/api-client';
import { toBanglaDigits, toEnglishDigits } from '@/lib/bangla-format';
import { downloadFormPdfFromRoots } from '@/lib/salary-pdf';
import { Button } from '@/components/ui/button';
import {
  Form21NoteSheet,
  Form21SanctionSheet,
  Form21Sheet,
  type Form21DisplayBill,
  type Form21DisplayClause,
} from '@/components/forms/form-21';
import '@/components/forms/last-pay-certificate.css';

type DocTab = 'bill1' | 'bill2' | 'note' | 'sanction';

const DOC_TABS: Array<{ id: DocTab; label: string }> = [
  { id: 'bill1', label: 'বিল পাতা ১' },
  { id: 'bill2', label: 'বিল পাতা ২' },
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
  cheque_payee_bn?: string;
  controlling_officer_designation_bn?: string;
  receiving_officer_designation_bn?: string;
  sanction_sender_bn?: string;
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

type ExpenseRow = {
  subhead_id: string;
  description_bn: string;
  amount_text: string;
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
    subhead_id: string;
    description_bn: string;
    amount_paisa: number;
    subhead_name_bn: string;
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

function emptyRow(): ExpenseRow {
  return { subhead_id: '', description_bn: '', amount_text: '' };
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
  const [chequePayee, setChequePayee] = useState('');
  const [controllingOfficer, setControllingOfficer] = useState('');
  const [receivingOfficer, setReceivingOfficer] = useState('');
  const [sanctionSender, setSanctionSender] = useState('');
  const [sanctionRecipient, setSanctionRecipient] = useState('');
  const [sanctionRecipientAddr, setSanctionRecipientAddr] = useState('');
  const [setupOpen, setSetupOpen] = useState(true);
  const [extrasOpen, setExtrasOpen] = useState(false);
  const [ratesOpen, setRatesOpen] = useState(false);
  const [budgetOpen, setBudgetOpen] = useState(false);
  const [clausesOpen, setClausesOpen] = useState(false);

  const [ecoId, setEcoId] = useState('');

  const [billNo, setBillNo] = useState('');
  const [billDate, setBillDate] = useState(todayBn);
  const [voucherNo, setVoucherNo] = useState('');
  const [tokenNo, setTokenNo] = useState('');
  const [tin, setTin] = useState('');
  const [bin, setBin] = useState('');
  const [purpose, setPurpose] = useState('');
  const [declaredGrossText, setDeclaredGrossText] = useState('');
  const [rateOverridePct, setRateOverridePct] = useState<Record<string, string>>({});
  const [allocationOverrideText, setAllocationOverrideText] = useState('');
  const [previousOverrideText, setPreviousOverrideText] = useState('');
  const [rememberBudget, setRememberBudget] = useState(true);

  const [rows, setRows] = useState<ExpenseRow[]>([emptyRow()]);
  const [preview, setPreview] = useState<PreviewData | null>(null);
  const [clauseTicks, setClauseTicks] = useState<Record<string, boolean>>({});

  const sheetRef = useRef<HTMLDivElement>(null);
  const captureRef = useRef<HTMLDivElement>(null);
  const previewTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const selectedEco = useMemo(() => ecoCodes.find((e) => e.id === ecoId), [ecoCodes, ecoId]);
  const activeSubheads = useMemo(
    () => (selectedEco?.subheads ?? []).filter((s) => s.is_active).sort((a, b) => a.sort_order - b.sort_order),
    [selectedEco],
  );
  const activeRules = useMemo(
    () =>
      (selectedEco?.deduction_rules ?? [])
        .filter((r) => r.is_active !== false)
        .sort((a, b) => a.calc_order - b.calc_order),
    [selectedEco],
  );

  const runningTotalPaisa = useMemo(() => {
    return rows.reduce((sum, r) => {
      const p = parseTakaPaisa(r.amount_text);
      return sum + (p ?? 0);
    }, 0);
  }, [rows]);

  const declaredGrossPaisa = useMemo(() => parseTakaPaisa(declaredGrossText), [declaredGrossText]);
  const declaredMismatch =
    declaredGrossPaisa != null && declaredGrossPaisa > 0 && declaredGrossPaisa !== runningTotalPaisa;
  const setupReady = Boolean(operationalCode.trim() && officeName.trim());
  const editableRules = useMemo(() => activeRules.filter((r) => r.user_editable), [activeRules]);
  const lockedRules = useMemo(() => activeRules.filter((r) => !r.user_editable), [activeRules]);
  const hasPriorSpend = Boolean(selectedEco && (selectedEco.opening_spent_paisa ?? 0) > 0);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      setLoading(true);
      setError('');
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
        setBillNo(next.data.bill_no);

        const setup = setupRes.data;
        const hasUserSetup = Boolean(
          setup?.office_name_bn?.trim() || setup?.operational_code?.trim(),
        );
        const ticks: Record<string, boolean> = {};
        for (const c of cls.data) ticks[c.key] = hasUserSetup;
        setClauseTicks(ticks);

        if (setup) {
          setOperationalCode(setup.operational_code || '');
          setOfficeName(setup.office_name_bn || '');
          setOfficeAddress(setup.office_address_bn || '');
          setMinistry(setup.ministry_bn || '');
          setProjectName(setup.project_name_bn || '');
          setDdoName(setup.ddo_name_bn || '');
          setDdoDesignation(setup.ddo_designation_bn || '');
          setDdoOfficeCode(setup.ddo_office_code || '');
          setChequePayee(setup.cheque_payee_bn || '');
          setControllingOfficer(setup.controlling_officer_designation_bn || '');
          setReceivingOfficer(setup.receiving_officer_designation_bn || '');
          setSanctionSender(setup.sanction_sender_bn || '');
          setSanctionRecipient(setup.sanction_recipient_bn || '');
          setSanctionRecipientAddr(setup.sanction_recipient_address_bn || '');
          setPurpose(setup.purpose_bn || '');
          if (hasUserSetup) setSetupOpen(false);
        }
      } catch (e) {
        if (!cancelled) setError(e instanceof Error ? e.message : 'লোড ব্যর্থ');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  function buildUserSetupBody() {
    return {
      operational_code: operationalCode.trim() || undefined,
      office_name_bn: officeName.trim() || undefined,
      office_address_bn: officeAddress.trim() || undefined,
      ministry_bn: ministry.trim() || undefined,
      project_name_bn: projectName.trim() || undefined,
      ddo_name_bn: ddoName.trim() || undefined,
      ddo_designation_bn: ddoDesignation.trim() || undefined,
      ddo_office_code: ddoOfficeCode.trim() || undefined,
      cheque_payee_bn: chequePayee.trim() || undefined,
      controlling_officer_designation_bn: controllingOfficer.trim() || undefined,
      receiving_officer_designation_bn: receivingOfficer.trim() || undefined,
      sanction_sender_bn: sanctionSender.trim() || undefined,
      sanction_recipient_bn: sanctionRecipient.trim() || undefined,
      sanction_recipient_address_bn: sanctionRecipientAddr.trim() || undefined,
      purpose_bn: purpose.trim() || undefined,
    };
  }

  async function persistSetupFields() {
    if (!operationalCode.trim()) {
      setError('অপারেশন কোড লিখুন');
      return;
    }
    if (!officeName.trim()) {
      setError('দপ্তর / কার্যালয়ের নাম আবশ্যক');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await apiFetch('/form21/user-setup', {
        method: 'PUT',
        body: JSON.stringify(buildUserSetupBody()),
      });
      setSetupOpen(false);
      setClauseTicks((prev) => {
        const next: Record<string, boolean> = { ...prev };
        for (const key of Object.keys(next)) next[key] = true;
        return next;
      });
      setSavedMsg('আপনার সেটআপ সংরক্ষিত');
    } catch (e) {
      setError(e instanceof Error ? e.message : 'সেটআপ সংরক্ষণ ব্যর্থ');
    } finally {
      setBusy(false);
    }
  }

  function applyEco(eco: EcoCode | undefined) {
    setEcoId(eco?.id ?? '');
    setPreview(null);
    setRows([emptyRow()]);
    setDeclaredGrossText('');
    setRateOverridePct({});
    if (eco) {
      setAllocationOverrideText(toBanglaDigits(formatPaisaAscii(eco.allocation_paisa)));
      setPreviousOverrideText(toBanglaDigits(formatPaisaAscii(eco.opening_spent_paisa ?? 0)));
    } else {
      setAllocationOverrideText('');
      setPreviousOverrideText('');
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
    const declared = parseTakaPaisa(declaredGrossText);
    const allocOv = parseTakaPaisa(allocationOverrideText);
    const prevOv = parseTakaPaisa(previousOverrideText);
    return {
      operational_code: operationalCode.trim(),
      economic_code_id: ecoId,
      bill_no: billNo.trim(),
      bill_date: toEnglishDigits(billDate.trim()),
      voucher_no: voucherNo.trim() || undefined,
      token_no: tokenNo.trim() || undefined,
      tin: tin.trim() || undefined,
      bin: bin.trim() || undefined,
      purpose_bn: purpose.trim() || undefined,
      office_name_bn: officeName.trim() || undefined,
      office_address_bn: officeAddress.trim() || undefined,
      ministry_bn: ministry.trim() || undefined,
      project_name_bn: projectName.trim() || undefined,
      ddo_name_bn: ddoName.trim() || undefined,
      ddo_designation_bn: ddoDesignation.trim() || undefined,
      cheque_payee_bn: chequePayee.trim() || undefined,
      controlling_officer_designation_bn: controllingOfficer.trim() || undefined,
      receiving_officer_designation_bn: receivingOfficer.trim() || undefined,
      declared_gross_paisa: declared != null && declared > 0 ? declared : undefined,
      rate_overrides: buildRateOverrides(),
      allocation_override_paisa:
        allocOv != null && selectedEco && allocOv !== selectedEco.allocation_paisa ? allocOv : undefined,
      previous_cumulative_override_paisa: prevOv != null ? prevOv : undefined,
      remember_budget: rememberBudget,
      rows: rows.map((r) => ({
        subhead_id: r.subhead_id,
        description_bn: r.description_bn.trim(),
        amount_paisa: parseTakaPaisa(r.amount_text) ?? 0,
      })),
      clause_ticks: clauseTicks,
      status: 'draft' as const,
    };
  }

  const runPreview = useCallback(async () => {
    if (!operationalCode.trim() || !ecoId) {
      setPreview(null);
      return null;
    }
    const validRows = rows.filter((r) => r.subhead_id && (parseTakaPaisa(r.amount_text) ?? 0) > 0);
    if (validRows.length === 0) {
      setPreview(null);
      return null;
    }
    try {
      const res = await apiFetch<{ data: PreviewData }>('/form21/bills/preview', {
        method: 'POST',
        body: JSON.stringify({
          ...buildPayload(),
          rows: validRows.map((r) => ({
            subhead_id: r.subhead_id,
            description_bn: r.description_bn.trim(),
            amount_paisa: parseTakaPaisa(r.amount_text) ?? 0,
          })),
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
    billNo,
    billDate,
    voucherNo,
    tokenNo,
    tin,
    bin,
    purpose,
    officeName,
    officeAddress,
    ministry,
    projectName,
    ddoName,
    ddoDesignation,
    chequePayee,
    controllingOfficer,
    receivingOfficer,
    declaredGrossText,
    rateOverridePct,
    allocationOverrideText,
    previousOverrideText,
    rememberBudget,
    rows,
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
    if (!operationalCode.trim()) errs.operationalCode = 'অপারেশন কোড লিখুন';
    if (!officeName.trim()) errs.officeName = 'কার্যালয়ের নাম আবশ্যক';
    if (!ecoId) errs.ecoId = 'অর্থনৈতিক কোড নির্বাচন করুন';
    if (!billNo.trim()) errs.billNo = 'বিল নং আবশ্যক';
    if (!billDate.trim()) errs.billDate = 'তারিখ আবশ্যক';
    if (rows.length === 0) errs.rows = 'কমপক্ষে একটি ব্যয় সারি যোগ করুন';
    rows.forEach((r, i) => {
      if (!r.subhead_id) errs[`row_${i}_sub`] = 'উপখাত নির্বাচন করুন';
      const p = parseTakaPaisa(r.amount_text);
      if (p == null || p <= 0) errs[`row_${i}_amt`] = 'সঠিক টাকার পরিমাণ লিখুন';
    });
    if (declaredMismatch) {
      errs.declaredGross = `ঘোষিত মোট (${formatMoneyInput(declaredGrossPaisa!)}) ও ভাউচার যোগফল (${formatMoneyInput(runningTotalPaisa)}) মিলছে না`;
    }
    if (asFinal) {
      for (const c of clauses) {
        if (!clauseTicks[c.key]) errs[`clause_${c.key}`] = 'এই ধারায় টিক দিন';
      }
    }
    setFieldErrors(errs);
    return Object.keys(errs).length === 0;
  }

  async function save(asFinal: boolean) {
    if (!validateForSave(asFinal)) {
      setError('প্রয়োজনীয় ক্ষেত্র পূরণ করুন');
      return;
    }
    setBusy(true);
    setError('');
    setSavedMsg('');
    try {
      if (operationalCode.trim() && officeName.trim()) {
        await apiFetch('/form21/user-setup', {
          method: 'PUT',
          body: JSON.stringify(buildUserSetupBody()),
        });
      }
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
              e.id === ecoId ? { ...e, allocation_paisa: alloc, opening_spent_paisa: prev } : e,
            ),
          );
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
    const clauseList: Form21DisplayClause[] = clauses.map((c) => ({
      key: c.key,
      text_bn: c.text_bn,
      ticked: Boolean(clauseTicks[c.key]),
    }));
    const base = {
      bill_no: billNo,
      bill_date: billDate,
      voucher_no: voucherNo,
      token_no: tokenNo,
      tin,
      bin,
      purpose_bn: purpose,
      operational_code: operationalCode.trim(),
      office_name_bn: officeName || '',
      office_address_bn: officeAddress || undefined,
      ministry_bn: ministry || undefined,
      project_name_bn: projectName || undefined,
      ddo_name_bn: ddoName || undefined,
      ddo_designation_bn: ddoDesignation || undefined,
      ddo_office_code: ddoOfficeCode || undefined,
      cheque_payee_bn: chequePayee || undefined,
      controlling_officer_designation_bn: controllingOfficer || undefined,
      receiving_officer_designation_bn: receivingOfficer || undefined,
      sanction_sender_bn: sanctionSender,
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
        allocation_paisa: eco?.allocation_paisa ?? 0,
        previous_cumulative_paisa: preview.budget.previousCumulativePaisa,
        new_cumulative_paisa: preview.budget.newCumulativePaisa,
        remaining_paisa: preview.budget.remainingPaisa,
      };
    }
    return {
      ...base,
      rows: rows.map((r) => {
        const sh = activeSubheads.find((s) => s.id === r.subhead_id);
        return {
          subhead_name_bn: sh?.name_bn ?? '',
          description_bn: r.description_bn,
          vat_tag: sh?.vat_tag,
          amount_paisa: parseTakaPaisa(r.amount_text) ?? 0,
        };
      }),
      deductions: [],
      gross_paisa: runningTotalPaisa,
      exclusive_vat_paisa: 0,
      payable_paisa: runningTotalPaisa,
      total_deductions_paisa: 0,
      net_payable_paisa: runningTotalPaisa,
      amount_words_bn: takaPaisaInWordsBn(runningTotalPaisa),
      allocation_paisa: selectedEco?.allocation_paisa ?? 0,
      previous_cumulative_paisa: 0,
      new_cumulative_paisa: runningTotalPaisa,
      remaining_paisa: (selectedEco?.allocation_paisa ?? 0) - runningTotalPaisa,
    };
  }, [
    preview,
    selectedEco,
    clauses,
    clauseTicks,
    billNo,
    billDate,
    voucherNo,
    tokenNo,
    tin,
    bin,
    purpose,
    operationalCode,
    officeName,
    officeAddress,
    ministry,
    projectName,
    ddoName,
    ddoDesignation,
    ddoOfficeCode,
    chequePayee,
    controllingOfficer,
    receivingOfficer,
    sanctionSender,
    sanctionRecipient,
    sanctionRecipientAddr,
    rows,
    activeSubheads,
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
        tab === 'bill1' ? 'bill-p1' : tab === 'bill2' ? 'bill-p2' : tab === 'note' ? 'note' : 'sanction';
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
    const roots = (['form', 'note', 'sanction'] as const)
      .map((key) => host.querySelector<HTMLElement>(`[data-form21-doc="${key}"] .salary-tr-form`))
      .filter((el): el is HTMLElement => Boolean(el));
    if (roots.length < 3) {
      setError('বিল, নোট ও মঞ্জুরী শীট পাওয়া যায়নি');
      return;
    }
    setBusy(true);
    setError('');
    try {
      await downloadFormPdfFromRoots(roots, 'ফরম-২১-বিল-নোট-মঞ্জুরী.pdf');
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
      const next: ExpenseRow[] = [];
      for (const line of lines.slice(1)) {
        const parts = line.split(',').map((p) => p.replace(/^"|"$/g, '').trim());
        const name = parts[0] ?? '';
        const desc = parts[1] ?? '';
        const amount = parts[2] ?? '';
        const sh = activeSubheads.find((s) => s.name_bn === name || s.name_bn.includes(name));
        next.push({
          subhead_id: sh?.id ?? '',
          description_bn: desc,
          amount_text: amount ? toBanglaDigits(amount) : '',
        });
      }
      if (next.length) setRows(next);
    };
    reader.readAsText(file);
  }

  function downloadCsvTemplate() {
    const sample = activeSubheads[0]?.name_bn ?? 'সম্মানী';
    const csv = `subhead_name_bn,description_bn,amount\n${sample},উদাহরণ,20000.00\n`;
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'form21-expense-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const showBillBlocks = docTab === 'bill1' || docTab === 'bill2';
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
                {busy ? 'Preparing PDF…' : 'Download all (বিল+নোট+মঞ্জুরী)'}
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
              {busy ? 'Preparing PDF…' : 'Download all (বিল+নোট+মঞ্জুরী)'}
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
          <div className="grid shrink-0 grid-cols-2 gap-2 sm:grid-cols-4">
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
            {showBillBlocks || showNoteBlocks || showSanctionBlocks ? (
              <>
                <Block
                  title={
                    setupReady
                      ? `কমন সেটআপ (বিল · নোট · মঞ্জুরী) — ${officeName}`
                      : 'কমন সেটআপ — বিল, নোট ও মঞ্জুরীর জন্য একবার'
                  }
                  anchor="opcode"
                  onOpen={scrollAnchor}
                  open={setupOpen}
                  onOpenChange={setSetupOpen}
                >
                  <p className="lpc-hint lpc-span">
                    একবার পূরণ করুন — বিল ফরম, নোট ও মঞ্জুরী শীট একই তথ্য ব্যবহার করে। আলাদা করে আর লিখতে হবে না।
                  </p>
                  <Field
                    label="অপারেশন কোড"
                    spot="opcode"
                    value={operationalCode}
                    onChange={setOperationalCode}
                  />
                  {fieldErrors.operationalCode ? (
                    <p className="lpc-hint">{fieldErrors.operationalCode}</p>
                  ) : null}
                  <Field wide label="দপ্তর / কার্যালয়" spot="office" value={officeName} onChange={setOfficeName} />
                  {fieldErrors.officeName ? <p className="lpc-hint lpc-span">{fieldErrors.officeName}</p> : null}
                  <Field wide label="ঠিকানা" spot="address" value={officeAddress} onChange={setOfficeAddress} />
                  <Field wide label="মন্ত্রণালয় / বিভাগ" spot="ministry" value={ministry} onChange={setMinistry} />
                  <Field wide label="প্রকল্প / অফিসের নাম" spot="project" value={projectName} onChange={setProjectName} />
                  <Field label="ডিডিও নম্বর" spot="ddoCode" value={ddoOfficeCode} onChange={setDdoOfficeCode} />
                  <Field label="ডিডিও নাম" spot="ddoName" value={ddoName} onChange={setDdoName} />
                  <Field
                    label="ডিডিও পদবি"
                    spot="ddoDesignation"
                    value={ddoDesignation}
                    onChange={setDdoDesignation}
                  />
                  <Field wide label="চেক প্রাপক" spot="chequePayee" value={chequePayee} onChange={setChequePayee} />
                  <Field
                    wide
                    label="নিয়ন্ত্রণকারী কর্মকর্তা (পদবি)"
                    spot="controlling"
                    value={controllingOfficer}
                    onChange={setControllingOfficer}
                  />
                  <Field
                    wide
                    label="গ্রহণকারী (পদবি)"
                    spot="receiving"
                    value={receivingOfficer}
                    onChange={setReceivingOfficer}
                  />
                  <Field
                    wide
                    label="মঞ্জুরী প্রেরক"
                    spot="sender"
                    value={sanctionSender}
                    onChange={setSanctionSender}
                  />
                  <Field
                    wide
                    label="মঞ্জুরী প্রাপক"
                    spot="recipient"
                    value={sanctionRecipient}
                    onChange={setSanctionRecipient}
                  />
                  <Field
                    wide
                    label="প্রাপকের ঠিকানা"
                    spot="recipientAddr"
                    value={sanctionRecipientAddr}
                    onChange={setSanctionRecipientAddr}
                  />
                  <Field
                    wide
                    label="বিষয় / উদ্দেশ্য (বিল ও নোট)"
                    spot="purpose"
                    value={purpose}
                    onChange={setPurpose}
                  />
                  <div className="lpc-span flex flex-wrap gap-2">
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      disabled={busy}
                      onClick={() => void persistSetupFields()}
                    >
                      সেটআপ সংরক্ষণ ও গুটাও
                    </Button>
                  </div>
                </Block>

                {setupReady && !setupOpen ? (
                  <p className="mb-2 rounded-md border border-[#d7e4ee] bg-[#f7fbff] px-3 py-2 text-xs text-slate-600">
                    সেটআপ চলছে: কোড {toBanglaDigits(operationalCode)} · {officeName}
                    {sanctionSender ? ` · প্রেরক ${sanctionSender}` : ''}
                    {sanctionRecipient ? ` · প্রাপক ${sanctionRecipient}` : ''} — বিল/নোট/মঞ্জুরীতে একই।
                  </p>
                ) : null}

                {docTab === 'bill1' || docTab === 'bill2' ? (
                  <>
                    <Block title="বিল — অর্থনৈতিক কোড, মোট টাকা ও ভাউচার" anchor="eco" onOpen={scrollAnchor} open>
                      <Field
                        wide
                        label="অর্থনৈতিক কোড"
                        spot="eco"
                        kind="select"
                        value={ecoId}
                        options={ecoCodes.map((e) => ({
                          value: e.id,
                          label: `${toBanglaDigits(e.code)} — ${e.name_bn}`,
                        }))}
                        onChange={(v) => applyEco(ecoCodes.find((e) => e.id === v))}
                      />
                      {fieldErrors.ecoId ? <p className="lpc-hint lpc-span">{fieldErrors.ecoId}</p> : null}
                      {selectedEco ? (
                        <div className="lpc-span space-y-1 text-sm text-slate-700">
                          <p>
                            {selectedEco.head_type_bn || 'খাত'} · বরাদ্দ {moneyBn(selectedEco.allocation_paisa)}
                            {hasPriorSpend ? (
                              <>
                                {' '}
                                · পূর্ব খরচ অটো {moneyBn(selectedEco.opening_spent_paisa ?? 0)}
                              </>
                            ) : null}
                          </p>
                        </div>
                      ) : null}
                      <Field
                        label="মোট টাকা"
                        spot="declaredGross"
                        value={declaredGrossText}
                        onChange={setDeclaredGrossText}
                      />
                      <p className="lpc-hint lpc-span">
                        মোট টাকা দিয়ে ভাউচার যোগ করুন — যোগফল মিললেই হিসাব অটো চলবে।
                      </p>
                      {fieldErrors.declaredGross || declaredMismatch ? (
                        <p className="lpc-hint lpc-span text-rose-700">
                          {fieldErrors.declaredGross ||
                            `মোট (${formatMoneyInput(declaredGrossPaisa!)}) ≠ ভাউচার (${formatMoneyInput(runningTotalPaisa)})`}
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
                      </div>
                      {fieldErrors.rows ? <p className="lpc-hint lpc-span">{fieldErrors.rows}</p> : null}
                      {rows.map((row, i) => {
                        const sh = activeSubheads.find((s) => s.id === row.subhead_id);
                        return (
                          <div key={i} className="lpc-span rounded-lg border border-[#d7e4ee] p-2">
                            <div className="lpc-grid">
                              <Field
                                wide
                                label={`উপখাত / ভাউচার ${toBanglaDigits(i + 1)}`}
                                spot={`row-${i}`}
                                kind="select"
                                value={row.subhead_id}
                                options={activeSubheads.map((s) => ({ value: s.id, label: s.name_bn }))}
                                onChange={(v) => {
                                  const next = [...rows];
                                  next[i] = { ...row, subhead_id: v };
                                  setRows(next);
                                }}
                              />
                              {fieldErrors[`row_${i}_sub`] ? (
                                <p className="lpc-hint lpc-span">{fieldErrors[`row_${i}_sub`]}</p>
                              ) : null}
                              <Field
                                wide
                                label="বিবরণ"
                                spot={`row-${i}`}
                                value={row.description_bn}
                                onChange={(v) => {
                                  const next = [...rows];
                                  next[i] = { ...row, description_bn: v };
                                  setRows(next);
                                }}
                              />
                              <Field
                                label="টাকা"
                                spot={`amt-${i}`}
                                value={row.amount_text}
                                onChange={(v) => {
                                  const next = [...rows];
                                  next[i] = { ...row, amount_text: v };
                                  setRows(next);
                                }}
                              />
                              <div className="flex items-end gap-2">
                                {sh ? (
                                  <span className="pb-2 text-xs text-slate-500">
                                    ভ্যাট: {sh.vat_tag === 'applicable' ? 'প্রযোজ্য' : 'নয়'}
                                  </span>
                                ) : null}
                                <Button
                                  type="button"
                                  variant="ghost"
                                  size="sm"
                                  className="text-rose-700"
                                  disabled={rows.length <= 1}
                                  onClick={() => setRows(rows.filter((_, j) => j !== i))}
                                  aria-label="সারি মুছুন"
                                >
                                  <Trash2 className="h-4 w-4" />
                                </Button>
                              </div>
                              {fieldErrors[`row_${i}_amt`] ? (
                                <p className="lpc-hint">{fieldErrors[`row_${i}_amt`]}</p>
                              ) : null}
                            </div>
                          </div>
                        );
                      })}
                      <div className="lpc-span flex flex-wrap items-center justify-between gap-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setRows([...rows, emptyRow()])}>
                          <Plus className="h-4 w-4" /> ভাউচার যোগ
                        </Button>
                        <div className="text-right text-sm">
                          <p className="font-semibold">ভাউচার যোগফল: {formatMoneyInput(runningTotalPaisa)} টাকা</p>
                          {declaredGrossPaisa != null && declaredGrossPaisa > 0 ? (
                            <p className={declaredMismatch ? 'text-rose-700' : 'text-emerald-700'}>
                              মোট: {formatMoneyInput(declaredGrossPaisa)}
                              {declaredMismatch ? ' — মিলছে না' : ' — মিলেছে'}
                            </p>
                          ) : null}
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
                      title="ঐচ্ছিক — বিল নং, টোকেন, টিআইএন…"
                      anchor="header"
                      onOpen={scrollAnchor}
                      open={extrasOpen}
                      onOpenChange={setExtrasOpen}
                    >
                      <Field label="বিল নং" spot="billNo" value={billNo} onChange={setBillNo} />
                      <Field label="তারিখ" spot="billDate" value={billDate} onChange={setBillDate} />
                      {fieldErrors.billNo ? <p className="lpc-hint">{fieldErrors.billNo}</p> : null}
                      {fieldErrors.billDate ? <p className="lpc-hint">{fieldErrors.billDate}</p> : null}
                      <Field label="ভাউচার নং" spot="voucher" value={voucherNo} onChange={setVoucherNo} />
                      <Field label="টোকেন নং" spot="token" value={tokenNo} onChange={setTokenNo} />
                      <Field label="টিআইএন" spot="tin" value={tin} onChange={setTin} />
                      <Field label="বিআইএন" spot="bin" value={bin} onChange={setBin} />
                    </Block>

                    <Block
                      title={
                        hasPriorSpend
                          ? 'আপনার বাজেট (এই অর্থনৈতিক কোড) — মনে রাখা আছে'
                          : 'আপনার বাজেট — বরাদ্দ ও পূর্ব খরচ (প্রতি কোড)'
                      }
                      anchor="budget"
                      onOpen={scrollAnchor}
                      open={budgetOpen || Boolean(ecoId && !hasPriorSpend && !allocationOverrideText)}
                      onOpenChange={setBudgetOpen}
                    >
                      <p className="lpc-hint lpc-span">
                        প্রতি অর্থনৈতিক কোডে আপনি বরাদ্দ ও পূর্ব খরচ সেট করেন (অ্যাডমিন নয়)। চূড়ান্তকরণের পর মনে থাকে।
                      </p>
                      <Field
                        label="মোট বরাদ্দ"
                        spot="allocation"
                        value={allocationOverrideText}
                        onChange={setAllocationOverrideText}
                      />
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
                        চূড়ান্তকরণের পর মনে রাখুন
                      </label>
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
                      title="সত্যায়ন ধারা"
                      anchor="clauses"
                      onOpen={scrollAnchor}
                      open={clausesOpen}
                      onOpenChange={setClausesOpen}
                    >
                      {clauses.length === 0 ? (
                        <p className="lpc-hint lpc-span">কোনো সত্যায়ন ধারা নেই — অ্যাডমিন থেকে যোগ করুন।</p>
                      ) : (
                        <>
                          <p className="lpc-hint lpc-span">সেটআপ থাকলে ধারাগুলো অটো টিক থাকে; চাইলে পরিবর্তন করুন।</p>
                          {clauses.map((c, i) => (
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
                                <strong>{toBanglaDigits(i + 1)}।</strong> {c.text_bn}
                                {fieldErrors[`clause_${c.key}`] ? (
                                  <span className="mt-1 block text-xs text-rose-700">
                                    {fieldErrors[`clause_${c.key}`]}
                                  </span>
                                ) : null}
                              </span>
                            </label>
                          ))}
                        </>
                      )}
                    </Block>
                  </>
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
                        <p className="text-slate-500">বিল ট্যাবে ভাউচার দিলে টাকার সারাংশ এখানে আসবে।</p>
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
                disabled={busy || Boolean(preview?.budget.overflow) || declaredMismatch}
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
              {docTab === 'note' && <Form21NoteSheet data={displayBill} />}
              {docTab === 'sanction' && <Form21SanctionSheet data={displayBill} />}
            </ScaledPreview>
          </div>
        ) : null}

        {/* Always mounted off-screen so Download captures bill + note + sanction together */}
        <div ref={captureRef} className="pointer-events-none fixed left-[-10000px] top-0" aria-hidden>
          <div data-form21-doc="form">
            <Form21Sheet data={displayBill} />
          </div>
          <div data-form21-doc="note">
            <Form21NoteSheet data={displayBill} />
          </div>
          <div data-form21-doc="sanction">
            <Form21SanctionSheet data={displayBill} />
          </div>
        </div>
      </div>
    </div>
  );
}
