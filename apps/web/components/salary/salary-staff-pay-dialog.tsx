'use client';

import { useMemo, useState } from 'react';
import { Loader2, Lock, Minus, Plus, ShieldCheck, Users, X } from 'lucide-react';
import {
  SALARY_STAFF_RANGE_PACKS_MAX,
  salaryStaffRangePack,
  type SalaryStaffPriceRange,
} from '@ibas/shared-types';
import { CheckoutPolicyConsent } from '@/components/billing/sslcommerz-checkout';
import { Alert } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { localNum, localTaka, salaryCopy, type SalaryLocale } from '@/lib/salary-i18n';

/**
 * Staff Arrear Bill: pick a range and pay its set price.
 * One purchase bills up to the range maximum; paying again adds that maximum again.
 */
export function SalaryStaffPayDialog({
  locale,
  ranges,
  slotsLeft,
  sandbox,
  message,
  busy,
  error,
  confirmText,
  onCancel,
  onProceed,
}: {
  locale: SalaryLocale;
  ranges: SalaryStaffPriceRange[];
  slotsLeft: number;
  sandbox: boolean;
  /** Why the dialog opened, e.g. "No employee places left". */
  message?: string;
  busy: boolean;
  error: string;
  /** When set, the user must tick this before Proceed. Empty / omitted skips the tick-box. */
  confirmText?: string;
  onCancel: () => void;
  onProceed: (range: SalaryStaffPriceRange, packs: number) => void;
}) {
  const t = salaryCopy(locale);
  const num = (v: string | number) => localNum(locale, v);
  const sorted = useMemo(() => [...ranges].sort((a, b) => a.from - b.from), [ranges]);
  const [selectedKey, setSelectedKey] = useState(() =>
    sorted[0] ? `${sorted[0].from}-${sorted[0].to}` : '',
  );
  const [packsText, setPacksText] = useState('1');
  const needConfirm = Boolean(confirmText?.trim());
  const [accepted, setAccepted] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const selected = sorted.find((r) => `${r.from}-${r.to}` === selectedKey) ?? sorted[0];
  const packs = Number(packsText);
  const quote =
    selected && Number.isInteger(packs)
      ? salaryStaffRangePack(sorted, selected.from, selected.to, packs)
      : null;
  const blocked = !policyAccepted || (needConfirm && !accepted);

  function step(delta: number) {
    const current = Number.isInteger(packs) ? packs : 0;
    const next = Math.min(SALARY_STAFF_RANGE_PACKS_MAX, Math.max(1, current + delta));
    setPacksText(String(next));
  }

  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print:hidden" role="dialog" aria-modal="true">
      <button type="button" aria-label={t.payCancel} className="absolute inset-0 bg-slate-900/60" onClick={busy ? undefined : onCancel} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 bg-[#0a2f5b] px-5 py-4 text-white">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <Users className="h-5 w-5 text-[#7eb6ea]" />
              {t.staffBuyTitle}
            </h2>
            <p className="mt-1 text-xs text-[#c5dff6]">{t.staffBuyIntro}</p>
          </div>
          <button
            type="button"
            onClick={onCancel}
            disabled={busy}
            className="rounded-md p-1 text-white/80 hover:bg-white/10 disabled:opacity-50"
            aria-label={t.payCancel}
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-5">
          {message ? <Alert variant="warning">{message}</Alert> : null}
          {slotsLeft > 0 ? <p className="text-sm font-medium text-emerald-800">{t.staffSlotsLeft(num(slotsLeft))}</p> : null}

          <div className="overflow-hidden rounded-xl border border-slate-200 text-sm">
            <p className="bg-slate-50 px-4 py-2 text-xs font-semibold uppercase tracking-wide text-slate-600">{t.staffBuyRanges}</p>
            {sorted.map((r) => {
              const on = selected != null && r.from === selected.from && r.to === selected.to;
              return (
                <button
                  key={`${r.from}-${r.to}`}
                  type="button"
                  disabled={busy}
                  onClick={() => setSelectedKey(`${r.from}-${r.to}`)}
                  className={`flex w-full items-center justify-between gap-3 border-t border-slate-200 px-4 py-2.5 text-left transition-colors ${
                    on ? 'bg-[#eaf4fc] font-bold text-[#0a2f5b]' : 'hover:bg-slate-50'
                  }`}
                >
                  <span>
                    <span className="block">{t.staffBuyRangeRow(num(r.from), num(r.to))}</span>
                    <span className="mt-0.5 block text-xs font-medium text-slate-600">{t.staffBuyCapacity(num(r.to))}</span>
                  </span>
                  <span className="font-mono">{localTaka(locale, r.rate)}</span>
                </button>
              );
            })}
          </div>

          <div className="space-y-1.5">
            <label htmlFor="staff-buy-packs" className="block text-sm font-semibold text-slate-800">
              {t.staffBuyPacks}
            </label>
            <div className="flex items-center gap-2">
              <Button type="button" variant="outline" className="h-11 w-11 px-0" onClick={() => step(-1)} disabled={busy || packs <= 1} aria-label="−">
                <Minus className="h-4 w-4" />
              </Button>
              <input
                id="staff-buy-packs"
                type="number"
                inputMode="numeric"
                min={1}
                max={SALARY_STAFF_RANGE_PACKS_MAX}
                value={packsText}
                disabled={busy}
                onChange={(e) => setPacksText(e.target.value.replace(/\D/g, '').slice(0, 2))}
                className="h-11 w-28 rounded-lg border border-slate-300 bg-white text-center text-lg font-bold tabular-nums text-slate-900 focus:border-[#1566b8] focus:outline-none focus:ring-2 focus:ring-[#c5dff6]"
              />
              <Button
                type="button"
                variant="outline"
                className="h-11 w-11 px-0"
                onClick={() => step(1)}
                disabled={busy || packs >= SALARY_STAFF_RANGE_PACKS_MAX}
                aria-label="+"
              >
                <Plus className="h-4 w-4" />
              </Button>
            </div>
            <p className="text-xs text-slate-600">{t.staffBuyPacksHint}</p>
          </div>

          <div className="rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="text-slate-600">{t.staffBuyPlaces}</span>
              <span className="font-semibold text-slate-900">{quote ? num(quote.employees) : '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-2.5 text-sm">
              <span className="text-slate-600">{t.staffBuyRangePrice}</span>
              <span className="font-mono font-semibold text-slate-900">{quote ? localTaka(locale, quote.rate) : '—'}</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-b-xl border-t-2 border-[#0a2f5b] bg-[#eaf4fc] px-4 py-3">
              <span className="font-bold text-[#0a2f5b]">{t.paySumTotal}</span>
              <span className="font-mono text-xl font-extrabold text-[#0a2f5b]">{quote ? localTaka(locale, quote.price) : '—'}</span>
            </div>
          </div>
          {sorted.length === 0 || (selected && quote == null) ? (
            <p className="text-sm font-medium text-rose-700">{t.staffBuyNoRange}</p>
          ) : null}
          {error ? <Alert variant="error">{error}</Alert> : null}

          {needConfirm ? (
            <label className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/80 px-3 py-3 text-sm text-slate-800">
              <input
                type="checkbox"
                className="mt-0.5 h-4 w-4 shrink-0 accent-[#0a2f5b]"
                checked={accepted}
                disabled={busy}
                onChange={(e) => setAccepted(e.target.checked)}
              />
              <span className="font-medium leading-relaxed">{confirmText}</span>
            </label>
          ) : null}

          <CheckoutPolicyConsent
            checked={policyAccepted}
            disabled={busy}
            locale={locale}
            onChange={setPolicyAccepted}
            className="rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-3"
          />

          <p className="flex items-start gap-2 text-xs text-slate-600">
            <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
            <span>{t.paySecureNote}</span>
          </p>
          {sandbox ? <p className="text-xs font-semibold text-amber-700">{t.paySandbox}</p> : null}
        </div>

        <div className="flex shrink-0 flex-col-reverse gap-2 border-t border-slate-200 bg-white p-4 sm:flex-row sm:justify-end">
          <Button type="button" variant="outline" onClick={onCancel} disabled={busy}>
            {t.payCancel}
          </Button>
          <Button
            type="button"
            onClick={() => selected && quote && onProceed(selected, quote.packs)}
            disabled={busy || blocked || !selected || quote == null}
            className="gap-2 bg-emerald-700 px-6 hover:bg-emerald-800"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {busy ? t.payRedirecting : quote ? `${t.payProceed} · ${localTaka(locale, quote.price)}` : t.payProceed}
          </Button>
        </div>
      </div>
    </div>
  );
}
