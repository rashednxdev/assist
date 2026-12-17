'use client';

import { useEffect, useState } from 'react';
import { Download, Pencil, Plus } from 'lucide-react';
import { formatPaisaAscii } from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { toBanglaDigits, toEnglishDigits } from '@/lib/bangla-format';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

type Clause = {
  id: string;
  key: string;
  text_bn: string;
  limit_paisa?: number;
  sort_order: number;
  is_active: boolean;
};

function parseTakaToPaisa(raw: string): number | undefined {
  const ascii = toEnglishDigits(raw).replace(/,/g, '').trim();
  if (!ascii) return undefined;
  const [t, p = ''] = ascii.split('.');
  return Number(t || '0') * 100 + Number((p + '00').slice(0, 2));
}

export default function Form21ClausesAdminPage() {
  const [items, setItems] = useState<Clause[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingKey, setEditingKey] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [key, setKey] = useState('');
  const [textBn, setTextBn] = useState('');
  const [limitText, setLimitText] = useState('');
  const [sortOrder, setSortOrder] = useState(0);
  const [isActive, setIsActive] = useState(true);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ data: Clause[] }>('/form21/clauses?all=true');
      setItems(res.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'লোড ব্যর্থ');
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function startCreate() {
    setEditingKey(null);
    setKey('');
    setTextBn('');
    setLimitText('');
    setSortOrder(items.length + 1);
    setIsActive(true);
    setShowForm(true);
  }

  function startEdit(item: Clause) {
    setEditingKey(item.key);
    setKey(item.key);
    setTextBn(item.text_bn);
    setLimitText(item.limit_paisa != null ? toBanglaDigits(formatPaisaAscii(item.limit_paisa)) : '');
    setSortOrder(item.sort_order);
    setIsActive(item.is_active);
    setShowForm(true);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const limit = parseTakaToPaisa(limitText);
      await apiFetch('/form21/clauses', {
        method: 'POST',
        body: JSON.stringify({
          key: key.trim(),
          text_bn: textBn.trim(),
          limit_paisa: limit,
          sort_order: sortOrder,
          is_active: isActive,
        }),
      });
      setShowForm(false);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : 'সংরক্ষণ ব্যর্থ');
    } finally {
      setBusy(false);
    }
  }

  function downloadCsvTemplate() {
    const csv =
      'key,text_bn,limit_taka,sort_order,is_active\n' +
      'stationery_limit,স্টেশনারি সীমা মেনে ক্রয় করা হয়েছে,50000.00,1,true\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'form21-clauses-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="সত্যায়ন ধারা"
        description="চূড়ান্তকরণের আগে ব্যবহারকারীকে টিক দিতে হবে"
        backHref="/admin/form-21"
        backLabel="Form 21"
        action={
          <>
            <Button type="button" variant="outline" onClick={downloadCsvTemplate}>
              <Download className="h-4 w-4" /> CSV টেমপ্লেট
            </Button>
            <Button type="button" onClick={startCreate}>
              <Plus className="h-4 w-4" /> নতুন / আপডেট
            </Button>
          </>
        }
      />

      {error ? <Alert variant="error">{error}</Alert> : null}

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{editingKey ? 'সম্পাদনা' : 'নতুন ধারা'}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>কী (ইংরেজি স্লাগ)</Label>
              <Input
                value={key}
                onChange={(e) => setKey(e.target.value)}
                disabled={Boolean(editingKey)}
                placeholder="stationery_limit"
              />
            </div>
            <div>
              <Label>ক্রম</Label>
              <Input
                type="number"
                value={sortOrder}
                onChange={(e) => setSortOrder(Number(e.target.value) || 0)}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>বাংলা পাঠ</Label>
              <textarea
                className="min-h-[96px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={textBn}
                onChange={(e) => setTextBn(e.target.value)}
              />
            </div>
            <div>
              <Label>সীমা (টাকা) — ঐচ্ছিক</Label>
              <Input value={limitText} onChange={(e) => setLimitText(e.target.value)} placeholder="৫০০০০.০০" />
            </div>
            <label className="flex items-center gap-2 self-end text-sm">
              <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
              সক্রিয়
            </label>
            <div className="flex gap-2 sm:col-span-2">
              <Button type="button" disabled={busy} onClick={() => void save()}>
                সংরক্ষণ
              </Button>
              <Button type="button" variant="outline" onClick={() => setShowForm(false)}>
                বাতিল
              </Button>
            </div>
          </CardContent>
        </Card>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">তালিকা ({toBanglaDigits(items.length)})</CardTitle>
        </CardHeader>
        <CardContent>
          {loading ? (
            <p className="text-sm text-muted">লোড হচ্ছে…</p>
          ) : items.length === 0 ? (
            <p className="text-sm text-muted">কোনো ধারা নেই।</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-start gap-3 rounded-md border border-border p-3">
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <code className="rounded bg-slate-100 px-1.5 py-0.5 text-xs">{item.key}</code>
                      <Badge variant="outline">ক্রম {toBanglaDigits(item.sort_order)}</Badge>
                      {item.is_active ? (
                        <Badge variant="success">সক্রিয়</Badge>
                      ) : (
                        <Badge variant="warning">নিষ্ক্রিয়</Badge>
                      )}
                    </div>
                    <p className="text-sm">{item.text_bn}</p>
                    {item.limit_paisa != null ? (
                      <p className="text-xs text-muted">
                        সীমা: {toBanglaDigits(formatPaisaAscii(item.limit_paisa))} টাকা
                      </p>
                    ) : null}
                  </div>
                  <Button type="button" variant="ghost" size="sm" onClick={() => startEdit(item)}>
                    <Pencil className="h-4 w-4" /> সম্পাদনা
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
      {/* TODO: CSV bulk import for clauses */}
    </div>
  );
}
