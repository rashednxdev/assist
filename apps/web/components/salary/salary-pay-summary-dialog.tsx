'use client';

import { useState } from 'react';
import { CreditCard, Loader2, Lock, ShieldCheck, X } from 'lucide-react';
import { CheckoutPolicyConsent } from '@/components/billing/sslcommerz-checkout';
import { Button } from '@/components/ui/button';
import type { SalaryCopy, SalaryLocale } from '@/lib/salary-i18n';

export interface PaySummaryRow {
  label: string;
  value: React.ReactNode;
}

/** Employee information and the charge, shown before sending the user to SSLCommerz. */
export function SalaryPaySummaryDialog({
  locale = 'bn',
  t,
  title,
  document,
  rows,
  charge,
  sandbox,
  busy,
  confirmText,
  onCancel,
  onProceed,
}: {
  locale?: SalaryLocale;
  t: SalaryCopy;
  title?: string;
  /** What is being bought, e.g. "T.R. Form 13". */
  document: string;
  rows: PaySummaryRow[];
  /** Formatted charge, e.g. "৳ 20". */
  charge: string;
  sandbox: boolean;
  busy: boolean;
  /** When set, the user must tick this before Proceed. Empty / omitted skips the tick-box. */
  confirmText?: string;
  onCancel: () => void;
  onProceed: () => void;
}) {
  const needConfirm = Boolean(confirmText?.trim());
  const [accepted, setAccepted] = useState(false);
  const [policyAccepted, setPolicyAccepted] = useState(false);
  const blocked = !policyAccepted || (needConfirm && !accepted);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center p-0 sm:items-center sm:p-4 print:hidden"
      role="dialog"
      aria-modal="true"
    >
      <button type="button" aria-label={t.payCancel} className="absolute inset-0 bg-slate-900/60" onClick={busy ? undefined : onCancel} />
      <div className="relative flex max-h-[92dvh] w-full max-w-lg flex-col overflow-hidden rounded-t-2xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex shrink-0 items-start justify-between gap-3 bg-[#0a2f5b] px-5 py-4 text-white">
          <div>
            <h2 className="flex items-center gap-2 text-lg font-bold">
              <CreditCard className="h-5 w-5 text-[#7eb6ea]" />
              {title ?? t.paySummaryTitle}
            </h2>
            <p className="mt-1 text-xs text-[#c5dff6]">{t.paySummaryIntro}</p>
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
          <dl className="overflow-hidden rounded-xl border border-slate-200 text-sm">
            {rows.map((row) => (
              <div key={row.label} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] gap-3 border-t border-slate-200 px-4 py-2.5 first:border-t-0">
                <dt className="text-slate-500">{row.label}</dt>
                <dd className="text-right font-semibold text-slate-900">{row.value}</dd>
              </div>
            ))}
          </dl>

          <div className="rounded-xl border border-slate-200 bg-slate-50">
            <div className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm">
              <span className="text-slate-600">{t.paySumDocument}</span>
              <span className="font-semibold text-slate-900">{document}</span>
            </div>
            <div className="flex items-center justify-between gap-3 border-t border-slate-200 px-4 py-2.5 text-sm">
              <span className="text-slate-600">{t.paySumCharge}</span>
              <span className="font-mono font-semibold text-slate-900">{charge}</span>
            </div>
            <div className="flex items-center justify-between gap-3 rounded-b-xl border-t-2 border-[#0a2f5b] bg-[#eaf4fc] px-4 py-3">
              <span className="font-bold text-[#0a2f5b]">{t.paySumTotal}</span>
              <span className="font-mono text-xl font-extrabold text-[#0a2f5b]">{charge}</span>
            </div>
          </div>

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
            onClick={onProceed}
            disabled={busy || blocked}
            className="gap-2 bg-emerald-700 px-6 hover:bg-emerald-800"
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Lock className="h-4 w-4" />}
            {busy ? t.payRedirecting : `${t.payProceed} · ${charge}`}
          </Button>
        </div>
      </div>
    </div>
  );
}
