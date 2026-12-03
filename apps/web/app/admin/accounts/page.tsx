'use client';

import { useCallback, useEffect, useState } from 'react';
import { Download, FileSpreadsheet, Loader2, Printer, Receipt, RefreshCw, Search, X } from 'lucide-react';
import {
  PAYMENT_CHANNELS,
  PAYMENT_CHANNEL_LABELS,
  PAYMENT_SERVICE_LABELS,
  PAYMENT_SERVICE_TYPES,
  PAYMENT_TRANSACTION_STATUSES,
  type AccountsLedger,
  type AccountsSummary,
  type PaymentChannel,
  type PaymentServiceType,
  type PaymentTransactionDetail,
  type PaymentTransactionRecord,
  type PaymentTransactionStatus,
} from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';
import { Skeleton } from '@/components/ui/skeleton';

interface Filters {
  from: string;
  to: string;
  service_type: PaymentServiceType | '';
  channel: PaymentChannel | '';
  status: PaymentTransactionStatus | '';
  q: string;
}

const PAGE_SIZE = 25;
const EXPORT_LIMIT = 5000;
const DHAKA_MS = 6 * 3600_000;

function dhakaToday(): string {
  return new Date(Date.now() + DHAKA_MS).toISOString().slice(0, 10);
}

function defaultFilters(): Filters {
  const today = dhakaToday();
  return { from: `${today.slice(0, 8)}01`, to: today, service_type: '', channel: '', status: '', q: '' };
}

function query(f: Filters, page: number, limit: number): string {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries(f)) if (v) p.set(k, String(v).trim());
  p.set('page', String(page));
  p.set('limit', String(limit));
  return p.toString();
}

function money(n: number | null | undefined): string {
  if (n == null) return '—';
  return `৳ ${n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function when(iso: string | null | undefined): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', {
    timeZone: 'Asia/Dhaka',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function channelLabel(c: PaymentChannel | null): string {
  return c ? PAYMENT_CHANNEL_LABELS[c] : '—';
}

const STATUS_TONE: Record<PaymentTransactionStatus, string> = {
  VALID: 'bg-emerald-100 text-emerald-800',
  PENDING: 'bg-amber-100 text-amber-800',
  FAILED: 'bg-rose-100 text-rose-800',
  CANCELLED: 'bg-slate-200 text-slate-700',
};

function StatusPill({ status }: { status: PaymentTransactionStatus }) {
  return <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${STATUS_TONE[status]}`}>{status}</span>;
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);
}

const LEDGER_COLUMNS: Array<{ head: string; value: (r: PaymentTransactionRecord) => string | number }> = [
  { head: 'Date (Dhaka)', value: (r) => when(r.created_at) },
  { head: 'Invoice', value: (r) => r.invoice_no },
  { head: 'Transaction ID', value: (r) => r.tran_id },
  { head: 'Bank Tran ID', value: (r) => r.bank_tran_id ?? '' },
  { head: 'User', value: (r) => r.user?.full_name_en ?? '' },
  { head: 'Phone', value: (r) => r.user?.phone ?? '' },
  { head: 'Service', value: (r) => PAYMENT_SERVICE_LABELS[r.service_type] },
  { head: 'Description', value: (r) => r.description },
  { head: 'Channel', value: (r) => channelLabel(r.channel) },
  { head: 'Card / Wallet', value: (r) => r.card_type ?? '' },
  { head: 'Gross (BDT)', value: (r) => r.amount },
  { head: 'Gateway fee (BDT)', value: (r) => r.gateway_fee ?? '' },
  { head: 'Net (BDT)', value: (r) => r.store_amount ?? '' },
  { head: 'Status', value: (r) => r.status },
];

function downloadBlob(content: string, type: string, name: string) {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function toCsv(rows: PaymentTransactionRecord[]): string {
  const cell = (v: string | number) => {
    const s = String(v);
    return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [LEDGER_COLUMNS.map((c) => cell(c.head)).join(',')];
  for (const r of rows) lines.push(LEDGER_COLUMNS.map((c) => cell(c.value(r))).join(','));
  return `\uFEFF${lines.join('\r\n')}`;
}

function ledgerTableHtml(rows: PaymentTransactionRecord[]): string {
  const head = LEDGER_COLUMNS.map((c) => `<th>${escapeHtml(c.head)}</th>`).join('');
  const body = rows
    .map((r) => `<tr>${LEDGER_COLUMNS.map((c) => `<td>${escapeHtml(String(c.value(r)))}</td>`).join('')}</tr>`)
    .join('');
  return `<table border="1" cellspacing="0" cellpadding="4"><thead><tr>${head}</tr></thead><tbody>${body}</tbody></table>`;
}

function filterSummary(f: Filters): string {
  return [
    `Period: ${f.from || 'start'} to ${f.to || 'today'}`,
    f.service_type ? `Service: ${PAYMENT_SERVICE_LABELS[f.service_type]}` : '',
    f.channel ? `Channel: ${PAYMENT_CHANNEL_LABELS[f.channel]}` : '',
    f.status ? `Status: ${f.status}` : '',
    f.q ? `Search: ${f.q}` : '',
  ]
    .filter(Boolean)
    .join(' · ');
}

function openPrintWindow(title: string, body: string) {
  const w = window.open('', '_blank', 'width=1100,height=800');
  if (!w) return false;
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>${escapeHtml(title)}</title>
<style>
  body{font-family:Arial,Helvetica,sans-serif;color:#0f172a;margin:24px;font-size:12px}
  h1{font-size:20px;margin:0 0 4px} h2{font-size:14px;margin:18px 0 6px}
  .muted{color:#64748b} table{border-collapse:collapse;width:100%;margin-top:6px}
  th,td{border:1px solid #cbd5e1;padding:4px 6px;text-align:left;font-size:11px} th{background:#f1f5f9}
  .kpis{display:grid;grid-template-columns:repeat(4,1fr);gap:8px;margin-top:12px}
  .kpi{border:1px solid #cbd5e1;border-radius:8px;padding:8px} .kpi b{display:block;font-size:16px;margin-top:2px}
  @page{size:A4 landscape;margin:12mm}
</style></head><body>${body}<script>window.onload=function(){window.print()}</script></body></html>`);
  w.document.close();
  return true;
}

function Kpi({ label, value, hint, loading }: { label: string; value: string; hint?: string; loading: boolean }) {
  return (
    <Card>
      <CardHeader className="pb-1">
        <CardDescription>{label}</CardDescription>
        <CardTitle className="text-2xl tabular-nums">{loading ? <Skeleton className="h-8 w-28" /> : value}</CardTitle>
      </CardHeader>
      {hint ? <CardContent className="pt-0 text-xs text-muted">{hint}</CardContent> : null}
    </Card>
  );
}

function Breakdown<K extends string>({
  title,
  rows,
  label,
}: {
  title: string;
  rows: Array<{ key: K; count: number; gross: number; fees: number; net: number }>;
  label: (key: K) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.gross));
  return (
    <Card>
      <CardHeader className="pb-2">
        <CardTitle className="text-base">{title}</CardTitle>
      </CardHeader>
      <CardContent>
        {rows.length === 0 ? (
          <p className="text-sm text-muted">No successful payments in this period.</p>
        ) : (
          <table className="w-full text-sm">
            <thead className="text-left text-xs uppercase text-muted">
              <tr>
                <th className="py-1.5">Name</th>
                <th className="py-1.5 text-right">Count</th>
                <th className="py-1.5 text-right">Gross</th>
                <th className="py-1.5 text-right">Fees</th>
                <th className="py-1.5 text-right">Net</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((r) => (
                <tr key={r.key} className="border-t border-border">
                  <td className="py-2">
                    <div className="font-medium">{label(r.key)}</div>
                    <div className="mt-1 h-1.5 rounded-full bg-slate-100">
                      <div className="h-1.5 rounded-full bg-[#1566b8]" style={{ width: `${(r.gross / max) * 100}%` }} />
                    </div>
                  </td>
                  <td className="py-2 text-right tabular-nums">{r.count}</td>
                  <td className="py-2 text-right tabular-nums">{money(r.gross)}</td>
                  <td className="py-2 text-right tabular-nums text-rose-700">{money(r.fees)}</td>
                  <td className="py-2 text-right font-semibold tabular-nums">{money(r.net)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </CardContent>
    </Card>
  );
}

function ReceiptDialog({ id, onClose }: { id: string; onClose: () => void }) {
  const [detail, setDetail] = useState<PaymentTransactionDetail | null>(null);
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: PaymentTransactionDetail }>(`/admin/accounts/transactions/${encodeURIComponent(id)}`)
      .then((r) => setDetail(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : 'Could not load the transaction'));
  }, [id]);

  const rows: Array<[string, string]> = detail
    ? [
        ['Invoice', detail.invoice_no],
        ['Transaction ID', detail.tran_id],
        ['Bank transaction ID', detail.bank_tran_id ?? '—'],
        ['Validation ID', detail.val_id ?? '—'],
        ['Status', detail.status],
        ['Service', PAYMENT_SERVICE_LABELS[detail.service_type]],
        ['Description', detail.description],
        ['Customer', detail.user ? `${detail.user.full_name_en} · ${detail.user.phone || detail.user.email}` : '—'],
        ['Channel', `${channelLabel(detail.channel)}${detail.card_type ? ` (${detail.card_type})` : ''}`],
        ['Card issuer', detail.card_issuer ?? '—'],
        ['Created', when(detail.created_at)],
        ['Gateway date', detail.tran_date ? when(detail.tran_date) : '—'],
        ['Validated', when(detail.validated_at)],
        ['Gross amount', money(detail.amount)],
        ['Gateway fee', money(detail.gateway_fee)],
        ['Net settlement', money(detail.store_amount)],
        ...(detail.failure_reason ? ([['Failure reason', detail.failure_reason]] as Array<[string, string]>) : []),
        ['Mode', detail.sandbox ? 'Sandbox (test)' : 'Live'],
      ]
    : [];

  function printReceipt() {
    if (!detail) return;
    const table = rows.map(([k, v]) => `<tr><th style="width:35%">${escapeHtml(k)}</th><td>${escapeHtml(v)}</td></tr>`).join('');
    openPrintWindow(
      `Receipt ${detail.invoice_no}`,
      `<h1>ProAssist — Payment receipt</h1><p class="muted">Invoice ${escapeHtml(detail.invoice_no)}</p><table>${table}</table>`,
    );
  }

  const payloads: Array<[string, Record<string, unknown> | null]> = detail
    ? [
        ['Gateway session response', detail.gateway_init_response],
        ['Browser callback', detail.gateway_callback],
        ['Validation API response', detail.gateway_validation],
        ['IPN payload', detail.ipn_payload],
      ]
    : [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4" role="dialog" aria-modal="true">
      <button type="button" aria-label="Close" className="absolute inset-0 bg-slate-900/50" onClick={onClose} />
      <div className="relative max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-2xl bg-surface p-5 shadow-xl">
        <div className="mb-4 flex items-center justify-between gap-3">
          <h2 className="flex items-center gap-2 text-lg font-bold">
            <Receipt className="h-5 w-5 text-[#1566b8]" />
            Payment receipt
          </h2>
          <div className="flex items-center gap-2">
            <Button type="button" variant="outline" size="sm" onClick={printReceipt} disabled={!detail} className="gap-1.5">
              <Printer className="h-4 w-4" />
              Print
            </Button>
            <button type="button" onClick={onClose} className="rounded-md p-1 text-muted hover:bg-slate-100" aria-label="Close">
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>
        {error ? <Alert variant="error">{error}</Alert> : null}
        {!detail && !error ? <Skeleton className="h-64 w-full" /> : null}
        {detail ? (
          <>
            <dl className="divide-y divide-border rounded-xl border border-border text-sm">
              {rows.map(([k, v]) => (
                <div key={k} className="flex justify-between gap-4 px-3 py-2">
                  <dt className="text-muted">{k}</dt>
                  <dd className="break-all text-right font-medium">{v}</dd>
                </div>
              ))}
            </dl>
            <div className="mt-4 space-y-2">
              {payloads.map(([label, payload]) =>
                payload ? (
                  <details key={label} className="rounded-lg border border-border">
                    <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">{label}</summary>
                    <pre className="max-h-64 overflow-auto bg-slate-50 p-3 text-[11px]">{JSON.stringify(payload, null, 2)}</pre>
                  </details>
                ) : null,
              )}
            </div>
          </>
        ) : null}
      </div>
    </div>
  );
}

export default function AccountsAdminPage() {
  const [draft, setDraft] = useState<Filters>(defaultFilters);
  const [filters, setFilters] = useState<Filters>(defaultFilters);
  const [page, setPage] = useState(1);
  const [summary, setSummary] = useState<AccountsSummary | null>(null);
  const [ledger, setLedger] = useState<AccountsLedger | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [exporting, setExporting] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const [s, l] = await Promise.all([
        apiFetch<{ data: AccountsSummary }>(`/admin/accounts/summary?${query(filters, 1, 1)}`),
        apiFetch<{ data: AccountsLedger }>(`/admin/accounts/transactions?${query(filters, page, PAGE_SIZE)}`),
      ]);
      setSummary(s.data);
      setLedger(l.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not load accounts');
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    void load();
  }, [load]);

  function apply(e?: React.FormEvent) {
    e?.preventDefault();
    setPage(1);
    setFilters({ ...draft });
  }

  function reset() {
    const next = defaultFilters();
    setDraft(next);
    setPage(1);
    setFilters(next);
  }

  async function allRows(): Promise<PaymentTransactionRecord[]> {
    const res = await apiFetch<{ data: AccountsLedger }>(`/admin/accounts/transactions?${query(filters, 1, EXPORT_LIMIT)}`);
    return res.data.rows;
  }

  async function exportFile(kind: 'csv' | 'xls' | 'print') {
    setExporting(true);
    setError('');
    try {
      const rows = await allRows();
      const stamp = `${filters.from || 'all'}_${filters.to || dhakaToday()}`;
      if (kind === 'csv') {
        downloadBlob(toCsv(rows), 'text/csv;charset=utf-8', `proassist-accounts-${stamp}.csv`);
      } else if (kind === 'xls') {
        const html = `<html><head><meta charset="utf-8"></head><body>${ledgerTableHtml(rows)}</body></html>`;
        downloadBlob(`\uFEFF${html}`, 'application/vnd.ms-excel', `proassist-accounts-${stamp}.xls`);
      } else if (summary) {
        const kpi = (label: string, value: string) => `<div class="kpi">${escapeHtml(label)}<b>${escapeHtml(value)}</b></div>`;
        const breakdown = (title: string, items: Array<{ name: string; count: number; gross: number; fees: number; net: number }>) =>
          `<h2>${escapeHtml(title)}</h2><table><thead><tr><th>Name</th><th>Count</th><th>Gross</th><th>Fees</th><th>Net</th></tr></thead><tbody>${items
            .map((r) => `<tr><td>${escapeHtml(r.name)}</td><td>${r.count}</td><td>${money(r.gross)}</td><td>${money(r.fees)}</td><td>${money(r.net)}</td></tr>`)
            .join('')}</tbody></table>`;
        const opened = openPrintWindow(
          'ProAssist accounts statement',
          `<h1>ProAssist — Accounts statement</h1>
<p class="muted">${escapeHtml(filterSummary(filters))}${summary.sandbox ? ' · SANDBOX (test payments)' : ''} · Printed ${escapeHtml(when(new Date().toISOString()))}</p>
<div class="kpis">${kpi('Gross revenue', money(summary.gross_revenue))}${kpi('Gateway charges', money(summary.gateway_charges))}${kpi('Net settlement', money(summary.net_settlement))}${kpi('Successful / failed / cancelled', `${summary.successful} / ${summary.failed} / ${summary.cancelled}`)}</div>
${breakdown('By service', summary.by_service.map((r) => ({ name: PAYMENT_SERVICE_LABELS[r.key], ...r })))}
${breakdown('By channel', summary.by_channel.map((r) => ({ name: PAYMENT_CHANNEL_LABELS[r.key], ...r })))}
<h2>Transactions (${rows.length})</h2>${ledgerTableHtml(rows)}`,
        );
        if (!opened) setError('Allow pop-ups for this site to print the statement.');
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setExporting(false);
    }
  }

  const pages = ledger ? Math.max(1, Math.ceil(ledger.total / ledger.limit)) : 1;
  const select = 'flex h-10 w-full rounded-md border border-border bg-white px-3 text-sm';

  return (
    <div className="space-y-6">
      <PageHeader
        title="Accounts"
        description="SSLCommerz collections across arrear bills, courses, exam preparation and live classes. Today and this month use Bangladesh time."
        action={
          <>
            {summary?.sandbox ? <Badge variant="warning">Sandbox mode</Badge> : null}
            <Button type="button" variant="outline" size="sm" className="gap-1.5" onClick={() => void load()} disabled={loading}>
              <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </Button>
          </>
        }
      />

      {error ? <Alert variant="error">{error}</Alert> : null}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Kpi
          label="Today's collection"
          value={money(summary?.today_collection)}
          hint={summary ? `${summary.today_count} successful payment(s) today` : undefined}
          loading={loading && !summary}
        />
        <Kpi
          label="Monthly revenue"
          value={money(summary?.month_revenue)}
          hint={summary ? `${summary.month_count} successful payment(s) this month` : undefined}
          loading={loading && !summary}
        />
        <Kpi
          label="Net settlement (filtered)"
          value={money(summary?.net_settlement)}
          hint={summary ? `Gross ${money(summary.gross_revenue)} − fees ${money(summary.gateway_charges)}` : undefined}
          loading={loading && !summary}
        />
        <Kpi
          label="Total paid downloads (filtered)"
          value={summary ? String(summary.paid_downloads) : '—'}
          hint="Arrear bill and T.R. Form PDFs paid through SSLCommerz"
          loading={loading && !summary}
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-5">
        <Kpi label="Gross revenue" value={money(summary?.gross_revenue)} loading={loading && !summary} />
        <Kpi label="Gateway charges" value={money(summary?.gateway_charges)} loading={loading && !summary} />
        <Kpi label="Successful" value={summary ? String(summary.successful) : '—'} loading={loading && !summary} />
        <Kpi
          label="Failed / cancelled"
          value={summary ? `${summary.failed} / ${summary.cancelled}` : '—'}
          loading={loading && !summary}
        />
        <Kpi label="Pending" value={summary ? String(summary.pending) : '—'} loading={loading && !summary} />
      </div>

      <Card>
        <CardContent className="pt-5">
          <form onSubmit={apply} className="grid gap-3 sm:grid-cols-2 lg:grid-cols-6">
            <div className="space-y-1">
              <Label htmlFor="acc-from" className="text-xs">From</Label>
              <Input id="acc-from" type="date" value={draft.from} onChange={(e) => setDraft({ ...draft, from: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-to" className="text-xs">To</Label>
              <Input id="acc-to" type="date" value={draft.to} onChange={(e) => setDraft({ ...draft, to: e.target.value })} />
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-service" className="text-xs">Service</Label>
              <select
                id="acc-service"
                className={select}
                value={draft.service_type}
                onChange={(e) => setDraft({ ...draft, service_type: e.target.value as Filters['service_type'] })}
              >
                <option value="">All services</option>
                {PAYMENT_SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>{PAYMENT_SERVICE_LABELS[s]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-channel" className="text-xs">Channel</Label>
              <select
                id="acc-channel"
                className={select}
                value={draft.channel}
                onChange={(e) => setDraft({ ...draft, channel: e.target.value as Filters['channel'] })}
              >
                <option value="">All channels</option>
                {PAYMENT_CHANNELS.map((c) => (
                  <option key={c} value={c}>{PAYMENT_CHANNEL_LABELS[c]}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-status" className="text-xs">Status</Label>
              <select
                id="acc-status"
                className={select}
                value={draft.status}
                onChange={(e) => setDraft({ ...draft, status: e.target.value as Filters['status'] })}
              >
                <option value="">All statuses</option>
                {PAYMENT_TRANSACTION_STATUSES.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
            </div>
            <div className="space-y-1">
              <Label htmlFor="acc-q" className="text-xs">Search</Label>
              <Input
                id="acc-q"
                placeholder="Tran ID, invoice, name, phone"
                value={draft.q}
                onChange={(e) => setDraft({ ...draft, q: e.target.value })}
              />
            </div>
            <div className="flex flex-wrap gap-2 sm:col-span-2 lg:col-span-6">
              <Button type="submit" className="gap-1.5">
                <Search className="h-4 w-4" />
                Apply filters
              </Button>
              <Button type="button" variant="outline" onClick={reset}>
                Reset
              </Button>
              <div className="ml-auto flex flex-wrap gap-2">
                <Button type="button" variant="outline" className="gap-1.5" disabled={exporting} onClick={() => void exportFile('csv')}>
                  {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
                  CSV
                </Button>
                <Button type="button" variant="outline" className="gap-1.5" disabled={exporting} onClick={() => void exportFile('xls')}>
                  <FileSpreadsheet className="h-4 w-4" />
                  Excel
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  disabled={exporting || !summary}
                  onClick={() => void exportFile('print')}
                >
                  <Printer className="h-4 w-4" />
                  Print statement
                </Button>
              </div>
            </div>
          </form>
        </CardContent>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Breakdown
          title="By service"
          rows={summary?.by_service ?? []}
          label={(k: PaymentServiceType) => PAYMENT_SERVICE_LABELS[k]}
        />
        <Breakdown
          title="By channel"
          rows={summary?.by_channel ?? []}
          label={(k: PaymentChannel) => PAYMENT_CHANNEL_LABELS[k]}
        />
      </div>

      <Card>
        <CardHeader className="pb-2">
          <CardTitle className="text-base">Transaction ledger</CardTitle>
          <CardDescription>
            {ledger ? `${ledger.total} transaction(s) · ${filterSummary(filters)}` : filterSummary(filters)}
          </CardDescription>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-slate-50 text-left text-xs uppercase tracking-wide text-muted">
                <tr>
                  <th className="px-3 py-2">Date</th>
                  <th className="px-3 py-2">Invoice / Tran ID</th>
                  <th className="px-3 py-2">User</th>
                  <th className="px-3 py-2">Service</th>
                  <th className="px-3 py-2">Channel</th>
                  <th className="px-3 py-2 text-right">Gross</th>
                  <th className="px-3 py-2 text-right">Fee</th>
                  <th className="px-3 py-2 text-right">Net</th>
                  <th className="px-3 py-2">Status</th>
                  <th className="px-3 py-2" />
                </tr>
              </thead>
              <tbody>
                {loading && !ledger ? (
                  <tr>
                    <td colSpan={10} className="px-3 py-6">
                      <Skeleton className="h-24 w-full" />
                    </td>
                  </tr>
                ) : ledger && ledger.rows.length === 0 ? (
                  <tr>
                    <td colSpan={10} className="px-3 py-8 text-center text-muted">
                      No transactions match these filters.
                    </td>
                  </tr>
                ) : (
                  ledger?.rows.map((r) => (
                    <tr key={r.id} className="border-t border-border align-top">
                      <td className="whitespace-nowrap px-3 py-2 text-xs">{when(r.created_at)}</td>
                      <td className="px-3 py-2">
                        <div className="font-mono text-xs font-semibold">{r.invoice_no}</div>
                        <div className="font-mono text-[11px] text-muted">{r.tran_id}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div className="font-medium">{r.user?.full_name_en ?? '—'}</div>
                        <div className="text-[11px] text-muted">{r.user?.phone || r.user?.email || ''}</div>
                      </td>
                      <td className="px-3 py-2">
                        <div>{PAYMENT_SERVICE_LABELS[r.service_type]}</div>
                        <div className="max-w-[16rem] truncate text-[11px] text-muted" title={r.description}>
                          {r.description}
                        </div>
                      </td>
                      <td className="px-3 py-2">
                        <div>{channelLabel(r.channel)}</div>
                        {r.card_type ? <div className="text-[11px] text-muted">{r.card_type}</div> : null}
                      </td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(r.amount)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-rose-700">{money(r.gateway_fee)}</td>
                      <td className="px-3 py-2 text-right font-semibold tabular-nums">{money(r.store_amount)}</td>
                      <td className="px-3 py-2">
                        <StatusPill status={r.status} />
                        {r.sandbox ? <div className="mt-1 text-[10px] font-semibold text-amber-700">sandbox</div> : null}
                      </td>
                      <td className="px-3 py-2">
                        <Button type="button" variant="outline" size="sm" onClick={() => setReceiptId(r.id)}>
                          Receipt
                        </Button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
          {ledger && ledger.total > ledger.limit ? (
            <div className="mt-4 flex items-center justify-between gap-3 text-sm">
              <span className="text-muted">
                Page {ledger.page} of {pages}
              </span>
              <div className="flex gap-2">
                <Button type="button" variant="outline" size="sm" disabled={page <= 1 || loading} onClick={() => setPage((p) => p - 1)}>
                  Previous
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={page >= pages || loading}
                  onClick={() => setPage((p) => p + 1)}
                >
                  Next
                </Button>
              </div>
            </div>
          ) : null}
        </CardContent>
      </Card>

      {receiptId ? <ReceiptDialog id={receiptId} onClose={() => setReceiptId(null)} /> : null}
    </div>
  );
}
