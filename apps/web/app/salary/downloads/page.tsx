'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import { ArrowLeft, History } from 'lucide-react';
import type { SalaryBillUsageRecord } from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { salaryCopy, type SalaryLocale } from '@/lib/salary-i18n';
import { readSalaryLocale, writeSalaryLocale } from '@/lib/salary-locale';
import { Alert } from '@/components/ui/alert';
import { useSalaryUser } from '@/components/salary/salary-auth-gate';
import { useSalaryOffice } from '@/components/salary/salary-office-gate';
import { SalaryLocaleToggle } from '@/components/salary/salary-locale-toggle';

function kindLabel(kind: SalaryBillUsageRecord['kind'], locale: SalaryLocale): string {
  const t = salaryCopy(locale);
  if (kind === 'tr_form_15') return t.reportTr15;
  if (kind === 'arrears_pdf') return t.reportPdf;
  return t.reportTr13;
}

function sourceLabel(row: SalaryBillUsageRecord, locale: SalaryLocale): string {
  const t = salaryCopy(locale);
  if (row.id.startsWith('pay-')) return t.downloadPendingPdf;
  if (row.source === 'paid') return t.downloadSourcePaid;
  if (row.source === 'free') return t.downloadSourceFree;
  if (row.source === 'admin') return t.downloadSourceAdmin;
  return t.downloadSourceApproved;
}

export default function SalaryMyDownloadsPage() {
  const me = useSalaryUser();
  const { office } = useSalaryOffice();
  const [locale, setLocale] = useState<SalaryLocale>('bn');
  const [rows, setRows] = useState<SalaryBillUsageRecord[] | null>(null);
  const [loadError, setLoadError] = useState(false);
  const t = salaryCopy(locale);

  useEffect(() => {
    setLocale(readSalaryLocale());
  }, []);

  useEffect(() => {
    apiFetch<{ data: SalaryBillUsageRecord[] }>('/salary/bill-downloads')
      .then((res) => setRows(res.data))
      .catch(() => setLoadError(true));
  }, []);

  function changeLocale(next: SalaryLocale) {
    setLocale(next);
    writeSalaryLocale(next);
  }

  const name = (locale === 'bn' && me?.full_name_bn?.trim() ? me.full_name_bn.trim() : me?.full_name_en?.trim()) || '';
  const phone = me?.phone?.trim() || '';
  const officeLabel = office?.label?.trim() || '';
  const profile = [name, phone, officeLabel].filter(Boolean).join(' · ');

  return (
    <div lang={locale} className="space-y-5 text-slate-900">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link href="/salary" className="inline-flex items-center gap-1.5 text-sm font-medium text-[#1566b8] hover:underline">
          <ArrowLeft className="h-3.5 w-3.5" />
          {t.backToSalary}
        </Link>
        <SalaryLocaleToggle value={locale} onChange={changeLocale} />
      </div>

      <section className="rounded-2xl border border-[#d7e4ee] bg-white p-4 shadow-sm sm:p-5">
        <h1 className="flex items-center gap-2 text-lg font-bold text-[#0b3d2e]">
          <History className="h-5 w-5" />
          {t.myDownloadsTitle}
        </h1>
        {profile ? <p className="mt-2 text-sm text-slate-600">{profile}</p> : null}
        <p className="mt-2 text-sm text-slate-600">{t.myDownloadsIntro}</p>

        <div className="mt-4">
          {loadError ? (
            <Alert variant="error">{t.reportLoadError}</Alert>
          ) : rows === null ? (
            <p className="text-sm text-muted">…</p>
          ) : rows.length === 0 ? (
            <p className="text-sm text-slate-500">{t.payHistoryEmpty}</p>
          ) : (
            <ul className="divide-y divide-[#eef4f9]">
              {rows.map((row) => {
                const unfinished = row.id.startsWith('pay-') && row.payment_tran_id;
                return (
                  <li key={row.id} className="flex flex-wrap items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="font-semibold text-[#0a2f5b]">
                        {kindLabel(row.kind, locale)} · {t.grade} {row.grade}
                      </p>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {new Date(row.created_at).toLocaleString()} · {sourceLabel(row, locale)}
                        {row.months.length ? ` · ${row.months.length}` : ''}
                      </p>
                    </div>
                    {unfinished ? (
                      <Link
                        href={`/salary?download_tran=${encodeURIComponent(row.payment_tran_id!)}`}
                        className="inline-flex items-center rounded-xl bg-[#1566b8] px-3 py-2 text-xs font-semibold text-white hover:bg-[#0f5294]"
                      >
                        {t.payHistoryDownload}
                      </Link>
                    ) : null}
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      </section>
    </div>
  );
}
