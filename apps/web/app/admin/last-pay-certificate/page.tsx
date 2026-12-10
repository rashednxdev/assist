'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { RefreshCw, Search } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { PageHeader } from '@/components/shared/page-header';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';

interface LpcUserDownloadRow {
  user_id: string;
  full_name_en: string;
  full_name_bn?: string;
  email: string;
  phone: string;
  download_count: number;
  last_download_at: string;
}

interface LpcDownloadReport {
  total_downloads: number;
  guest_downloads: number;
  unique_users: number;
  last_download_at: string | null;
  users: LpcUserDownloadRow[];
}

function formatWhen(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

export default function LastPayCertificateReportPage() {
  const [report, setReport] = useState<LpcDownloadReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [query, setQuery] = useState('');

  const load = useCallback(() => {
    setLoading(true);
    setError('');
    apiFetch<{ data: LpcDownloadReport }>('/forms/admin/last-pay-certificate/report')
      .then((r) => setReport(r.data))
      .catch(() => setError('Could not load Last Pay Certificate download report.'))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    load();
  }, [load]);

  const filteredUsers = useMemo(() => {
    const rows = report?.users ?? [];
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter(
      (u) =>
        u.full_name_en.toLowerCase().includes(q) ||
        (u.full_name_bn ?? '').toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.phone.toLowerCase().includes(q),
    );
  }, [report, query]);

  const signedInDownloads = (report?.total_downloads ?? 0) - (report?.guest_downloads ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <PageHeader
          title="Last Pay Certificate — PDF downloads"
          description="Admin-only primary download counts (total and per user) for /forms/last-pay-certificate."
        />
        <Button type="button" variant="outline" size="sm" onClick={load} disabled={loading} className="gap-2">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
          Refresh
        </Button>
      </div>

      {error ? (
        <p className="text-sm text-destructive">{error}</p>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Total PDF downloads</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {loading ? <Skeleton className="h-9 w-20" /> : (report?.total_downloads ?? 0)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted">
                Last download: {loading ? '…' : formatWhen(report?.last_download_at ?? null)}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Signed-in users</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {loading ? <Skeleton className="h-9 w-20" /> : (report?.unique_users ?? 0)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted">
                {loading ? '…' : `${signedInDownloads} downloads by signed-in users`}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="pb-2">
                <CardDescription>Guest downloads</CardDescription>
                <CardTitle className="text-3xl tabular-nums">
                  {loading ? <Skeleton className="h-9 w-20" /> : (report?.guest_downloads ?? 0)}
                </CardTitle>
              </CardHeader>
              <CardContent className="text-sm text-muted">Downloads without a signed-in account</CardContent>
            </Card>
          </div>

          <Card>
            <CardHeader className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <CardTitle className="text-base">User-based downloads</CardTitle>
                <CardDescription>Signed-in users who downloaded the Last Pay Certificate PDF</CardDescription>
              </div>
              <div className="relative w-full sm:w-64">
                <Search className="pointer-events-none absolute left-2.5 top-2.5 h-4 w-4 text-muted" />
                <Input
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search name, email, phone…"
                  className="pl-8"
                />
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="space-y-2">
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                  <Skeleton className="h-10 w-full" />
                </div>
              ) : filteredUsers.length === 0 ? (
                <p className="py-6 text-center text-sm text-muted">
                  {query.trim() ? 'No matching users found.' : 'No signed-in user downloads recorded yet.'}
                </p>
              ) : (
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-sm">
                    <thead>
                      <tr className="border-b text-left text-xs font-semibold uppercase tracking-wide text-muted">
                        <th className="py-2 pr-3">#</th>
                        <th className="py-2 pr-3">User</th>
                        <th className="py-2 pr-3">Contact</th>
                        <th className="py-2 pr-3 text-right">Downloads</th>
                        <th className="py-2 text-right">Last download</th>
                      </tr>
                    </thead>
                    <tbody>
                      {filteredUsers.map((row, index) => (
                        <tr key={row.user_id} className="border-b last:border-b-0">
                          <td className="py-2.5 pr-3 tabular-nums text-muted">{index + 1}</td>
                          <td className="py-2.5 pr-3">
                            <div className="font-medium text-foreground">{row.full_name_en}</div>
                            {row.full_name_bn ? <div className="text-xs text-muted">{row.full_name_bn}</div> : null}
                          </td>
                          <td className="py-2.5 pr-3 text-xs text-muted">
                            <div>{row.email || '—'}</div>
                            {row.phone ? <div>{row.phone}</div> : null}
                          </td>
                          <td className="py-2.5 pr-3 text-right font-semibold tabular-nums">{row.download_count}</td>
                          <td className="py-2.5 text-right text-xs text-muted">{formatWhen(row.last_download_at)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </CardContent>
          </Card>
        </>
      )}
    </div>
  );
}
