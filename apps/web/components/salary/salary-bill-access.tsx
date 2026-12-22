'use client';

import { useState } from 'react';
import { MessageCircle, Phone, Plus, X } from 'lucide-react';
import { SALARY_MAX_BULKS_PER_REQUEST, type SalaryBillAccessRecord, type SalaryContactNumber } from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { localNum, salaryCopy, type SalaryCopy, type SalaryLocale } from '@/lib/salary-i18n';

function whatsappHref(number: string): string {
  const digits = number.replace(/\D/g, '');
  const intl = digits.length === 11 && digits.startsWith('0') ? `88${digits}` : digits;
  return `https://wa.me/${intl}`;
}

/** Admin-approved bills and bills bought online, shown as one allowance. */
function billAllowance(access: SalaryBillAccessRecord) {
  const purchased = access.bill_slots ?? access.bill_slots_left;
  const purchasedUsed = access.bill_slots_used ?? Math.max(0, purchased - access.bill_slots_left);
  return {
    approved: access.bill_limit + purchased,
    used: access.bills_used + purchasedUsed,
    remaining: access.remaining + access.bill_slots_left,
  };
}

function statusLabel(t: SalaryCopy, access: SalaryBillAccessRecord): string {
  const allowance = billAllowance(access);
  if (access.unlimited || allowance.remaining > 0) return t.accessStatusApproved;
  if (access.request.pending) return t.accessStatusPending;
  if (access.status === 'rejected') return t.accessStatusRejected;
  if (allowance.approved > 0) return t.accessStatusUsedUp;
  return t.accessStatusNone;
}

function statusTone(access: SalaryBillAccessRecord): string {
  if (access.unlimited || billAllowance(access).remaining > 0) return 'bg-emerald-50 text-emerald-800 ring-emerald-200';
  if (access.request.pending) return 'bg-amber-50 text-amber-900 ring-amber-200';
  return 'bg-slate-100 text-slate-700 ring-slate-200';
}

function SectionFrame({
  title,
  badge,
  badgeClass,
  children,
}: {
  title: string;
  badge?: string;
  badgeClass?: string;
  children: React.ReactNode;
}) {
  return (
    <section className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-sm print:hidden">
      <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-[#0a2f5b] px-4 py-2.5">
        <h3 className="text-sm font-semibold tracking-tight text-white">{title}</h3>
        {badge ? (
          <span className={`rounded-md px-2 py-0.5 text-[11px] font-semibold ring-1 ${badgeClass ?? 'bg-slate-100 text-slate-700 ring-slate-200'}`}>
            {badge}
          </span>
        ) : null}
      </div>
      <div className="space-y-3 px-4 py-3.5 text-sm text-slate-700">{children}</div>
    </section>
  );
}

function BulkRequestForm({
  locale,
  access,
  onSent,
  onCancel,
}: {
  locale: SalaryLocale;
  access: SalaryBillAccessRecord;
  onSent: (access: SalaryBillAccessRecord) => void;
  onCancel: () => void;
}) {
  const t = salaryCopy(locale);
  const num = (v: string | number) => localNum(locale, v);
  const [count, setCount] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState('');

  const countText = count ?? String(access.request.requested_bulks ?? 1);
  const requested = Number(countText);
  const validCount = Number.isInteger(requested) && requested >= 1 && requested <= SALARY_MAX_BULKS_PER_REQUEST;

  async function submit() {
    if (!validCount) {
      setError(`${t.requestBulks}: ${num(1)} – ${num(SALARY_MAX_BULKS_PER_REQUEST)}`);
      return;
    }
    setSending(true);
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryBillAccessRecord }>('/salary/access/request', {
        method: 'POST',
        body: JSON.stringify({ requested_bulks: requested, note: note.trim() }),
      });
      onSent(res.data);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Request failed');
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="grid gap-3 rounded-xl border border-red-100 bg-white p-3 sm:grid-cols-[12rem_minmax(0,1fr)]">
        <div className="space-y-1">
          <Label htmlFor="salary-request-count" className="text-xs">
            {t.requestBulks}
          </Label>
          <Input
            id="salary-request-count"
            type="number"
            min={1}
            max={SALARY_MAX_BULKS_PER_REQUEST}
            inputMode="numeric"
            value={countText}
            onChange={(e) => setCount(e.target.value)}
          />
          <p className="text-xs text-slate-600">{t.requestBulkInfo(num(access.bulk_size), validCount ? num(requested * access.bulk_size) : '—')}</p>
        </div>
        <div className="space-y-1">
          <Label htmlFor="salary-request-note" className="text-xs">
            {t.requestNote}
          </Label>
          <Input
            id="salary-request-note"
            maxLength={500}
            value={note}
            placeholder={t.requestNotePlaceholder}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <div className="flex flex-wrap gap-2 sm:col-span-2">
          <Button type="button" onClick={() => void submit()} disabled={sending} className="bg-[#0a2f5b] shadow-sm hover:bg-[#1566b8]">
            {sending ? t.requestSending : t.requestBtn}
          </Button>
          <Button
            type="button"
            variant="outline"
            onClick={onCancel}
            disabled={sending}
            className="border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
          >
            {t.cancel}
          </Button>
        </div>
      </div>
      {error ? <Alert variant="error">{error}</Alert> : null}
    </>
  );
}

/** Opened when a T.R. Form download is pressed with no approved bills left. */
export function SalaryBulkRequestDialog({
  locale,
  access,
  message,
  onAccessChange,
  onClose,
}: {
  locale: SalaryLocale;
  access: SalaryBillAccessRecord;
  message?: string;
  onAccessChange: (access: SalaryBillAccessRecord) => void;
  onClose: () => void;
}) {
  const t = salaryCopy(locale);
  const [sent, setSent] = useState(false);
  const pending = access.request.pending;
  const reason =
    message ??
    (pending
      ? undefined
      : access.status === 'rejected'
        ? t.accessRejected
        : billAllowance(access).approved > 0
          ? t.accessUsedUp(localNum(locale, billAllowance(access).approved))
          : t.accessNone);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 print:hidden" role="dialog" aria-modal="true">
      <button type="button" aria-label={t.cancel} className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative max-h-[92vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-surface shadow-xl">
        <div className="flex items-start justify-between gap-3 bg-[#0a2f5b] px-5 py-3 text-white">
          <h2 className="flex items-center gap-2 text-base font-bold">
            <Plus className="h-5 w-5" />
            {sent ? t.requestSent : pending ? t.requestUpdateBtn : billAllowance(access).remaining > 0 ? t.newBulkBtn : t.requestDialogTitle}
          </h2>
          <button type="button" onClick={onClose} className="rounded-md p-1 hover:bg-white/15" aria-label={t.cancel}>
            <X className="h-5 w-5" />
          </button>
        </div>
        <div className="space-y-3 p-5 text-sm text-slate-700">
          {sent ? (
            <>
              <Alert variant="success">
                <span className="block font-semibold">{t.requestSent}</span>
              </Alert>
              <div className="flex justify-end">
                <Button type="button" onClick={onClose} className="min-w-24 bg-[#0a2f5b] shadow-sm hover:bg-[#1566b8]" autoFocus>
                  {t.ok}
                </Button>
              </div>
            </>
          ) : (
            <>
              {reason ? <p className="font-semibold text-red-700">{reason}</p> : null}
              {pending ? <p className="text-xs text-slate-600">{t.requestDialogPending}</p> : null}
              <BulkRequestForm
                locale={locale}
                access={access}
                onSent={(next) => {
                  onAccessChange(next);
                  setSent(true);
                }}
                onCancel={onClose}
              />
            </>
          )}
        </div>
      </div>
    </div>
  );
}

/** Compact bill-print allowance: counts + optional bulk request. No contact list. */
export function SalaryBillAccessPanel({
  locale,
  access,
  loadError,
  onRetry,
}: {
  locale: SalaryLocale;
  access: SalaryBillAccessRecord | null;
  loadError: boolean;
  onRetry: () => void;
  /** Kept for callers; bulk request UI is hidden. */
  onAccessChange?: (access: SalaryBillAccessRecord) => void;
}) {
  const t = salaryCopy(locale);
  const num = (v: string | number) => localNum(locale, v);

  if (loadError || !access) {
    return (
      <SectionFrame title={t.accessTitle}>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <span>{loadError ? t.accessLoadError : '…'}</span>
          {loadError ? (
            <Button type="button" size="sm" variant="outline" onClick={onRetry}>
              {t.retry}
            </Button>
          ) : null}
        </div>
      </SectionFrame>
    );
  }

  if (access.unlimited) {
    return (
      <SectionFrame title={t.accessTitle} badge={statusLabel(t, access)} badgeClass={statusTone(access)}>
        <p className="text-sm text-slate-600">{t.accessUnlimited}</p>
      </SectionFrame>
    );
  }

  const pending = access.request.pending;
  const allowance = billAllowance(access);

  return (
    <SectionFrame title={t.accessTitle} badge={statusLabel(t, access)} badgeClass={statusTone(access)}>
      <div className="grid grid-cols-3 divide-x divide-slate-200 overflow-hidden rounded-lg border border-slate-200 bg-slate-50/70">
        <div className="px-2 py-3 text-center sm:px-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t.accessColApproved}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-[#0a2f5b]">{num(allowance.approved)}</p>
        </div>
        <div className="px-2 py-3 text-center sm:px-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t.accessColUsed}</p>
          <p className="mt-1 text-xl font-bold tabular-nums text-slate-800">{num(allowance.used)}</p>
        </div>
        <div className="px-2 py-3 text-center sm:px-3">
          <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-500">{t.accessColRemaining}</p>
          <p
            className={`mt-1 text-xl font-bold tabular-nums ${
              allowance.remaining > 0 ? 'text-emerald-700' : 'text-slate-800'
            }`}
          >
            {num(allowance.remaining)}
          </p>
        </div>
      </div>

      {pending ? (
        <p className="text-xs font-medium text-amber-800">{t.accessWaiting}</p>
      ) : allowance.remaining <= 0 ? (
        <p className="text-xs leading-relaxed text-slate-500">
          {allowance.approved > 0 ? t.accessUsedUp(num(allowance.approved)) : t.accessNone}
        </p>
      ) : null}
    </SectionFrame>
  );
}

export function SalaryBillContacts({
  locale,
  contacts,
  office,
}: {
  locale: SalaryLocale;
  contacts: SalaryContactNumber[];
  /** Bill-passing office whose office admins are the contacts; otherwise they are the admin's numbers. */
  office?: string | null;
}) {
  const t = salaryCopy(locale);
  if (contacts.length === 0) return null;
  return (
    <SectionFrame title={office ? t.contactsOfficeTitle(office) : t.contactsTitle}>
      <div className="-mx-4 -my-3 overflow-x-auto">
        <table className="w-full text-sm">
          <thead className="bg-slate-50 text-left text-xs font-semibold uppercase tracking-wide text-slate-500">
            <tr>
              <th className="w-10 px-4 py-2">#</th>
              <th className="px-4 py-2">{t.contactName}</th>
              <th className="px-4 py-2">{t.contactNumber}</th>
              <th className="px-4 py-2">{t.whatsapp}</th>
            </tr>
          </thead>
          <tbody>
            {contacts.map((c, i) => (
              <tr key={`${c.number}-${i}`} className="border-t border-slate-200">
                <td className="px-4 py-2 text-slate-500">{localNum(locale, i + 1)}</td>
                <td className="px-4 py-2 font-medium text-slate-800">{c.label || '—'}</td>
                <td className="px-4 py-2">
                  <a
                    href={`tel:${c.number.replace(/\s/g, '')}`}
                    className="inline-flex items-center gap-1.5 font-mono font-semibold text-[#0a2f5b] hover:underline"
                  >
                    <Phone className="h-3.5 w-3.5" />
                    {c.number}
                  </a>
                </td>
                <td className="px-4 py-2">
                  {c.whatsapp ? (
                    <a
                      href={whatsappHref(c.number)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 rounded-md bg-[#0a2f5b] px-2.5 py-0.5 text-xs font-semibold text-white hover:bg-[#1566b8]"
                    >
                      <MessageCircle className="h-3.5 w-3.5" />
                      {t.whatsapp}
                    </a>
                  ) : (
                    <span className="text-slate-400">—</span>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </SectionFrame>
  );
}
