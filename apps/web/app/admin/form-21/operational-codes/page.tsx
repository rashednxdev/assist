'use client';

import { useEffect, useState } from 'react';
import { Download, Pencil, Plus } from 'lucide-react';
import { apiFetch } from '@/lib/api-client';
import { toBanglaDigits } from '@/lib/bangla-format';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

type OpCode = {
  id: string;
  code: string;
  kind: 'institution' | 'special';
  name_bn: string;
  details_bn?: string;
  is_active: boolean;
};

const emptyForm = (): Omit<OpCode, 'id'> => ({
  code: '',
  kind: 'institution',
  name_bn: '',
  details_bn: '',
  is_active: true,
});

export default function Form21OperationalCodesAdminPage() {
  const [items, setItems] = useState<OpCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState(emptyForm());
  const [showForm, setShowForm] = useState(false);
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ data: OpCode[] }>('/form21/operational-codes?all=true');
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
    setEditingId(null);
    setForm(emptyForm());
    setShowForm(true);
  }

  function startEdit(item: OpCode) {
    setEditingId(item.id);
    setForm({
      code: item.code,
      kind: item.kind,
      name_bn: item.name_bn,
      details_bn: item.details_bn ?? '',
      is_active: item.is_active,
    });
    setShowForm(true);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const body = {
        code: form.code.trim(),
        kind: form.kind,
        name_bn: form.name_bn.trim(),
        details_bn: form.details_bn?.trim() || undefined,
        is_active: form.is_active,
      };
      if (editingId) {
        await apiFetch(`/form21/operational-codes/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch('/form21/operational-codes', {
          method: 'POST',
          body: JSON.stringify(body),
        });
      }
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
      'code,kind,name_bn,details_bn,is_active\n' +
      '123456,institution,উদাহরণ কোড নাম,ঐচ্ছিক বিস্তারিত রেফারেন্স,true\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'form21-operational-codes-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="অপারেশন কোড"
        description="শুধু কোড, নাম ও বিস্তারিত — দপ্তর/ডিডিও ইউজার নিজের সেটআপে পূরণ করবে"
        backHref="/admin/form-21"
        backLabel="Form 21"
        action={
          <>
            <Button type="button" variant="outline" onClick={downloadCsvTemplate}>
              <Download className="h-4 w-4" /> CSV টেমপ্লেট
            </Button>
            <Button type="button" onClick={startCreate}>
              <Plus className="h-4 w-4" /> নতুন
            </Button>
          </>
        }
      />

      {error ? <Alert variant="error">{error}</Alert> : null}

      {showForm ? (
        <Card>
          <CardHeader>
            <CardTitle className="text-base">{editingId ? 'সম্পাদনা' : 'নতুন অপারেশন কোড'}</CardTitle>
          </CardHeader>
          <CardContent className="grid gap-3 sm:grid-cols-2">
            <div>
              <Label>কোড</Label>
              <Input value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} />
            </div>
            <div>
              <Label>ধরন</Label>
              <select
                className={selectClass}
                value={form.kind}
                onChange={(e) => setForm({ ...form, kind: e.target.value as OpCode['kind'] })}
              >
                <option value="institution">প্রাতিষ্ঠানিক (৬ অঙ্ক)</option>
                <option value="special">বিশেষ (৭ অঙ্ক)</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <Label>কোডের নাম</Label>
              <Input
                value={form.name_bn}
                onChange={(e) => setForm({ ...form, name_bn: e.target.value })}
              />
            </div>
            <div className="sm:col-span-2">
              <Label>বিস্তারিত (ঐচ্ছিক — শুধু রেফারেন্স, ফর্ম অটোফিল নয়)</Label>
              <textarea
                className="min-h-[88px] w-full rounded-md border border-input bg-background px-3 py-2 text-sm"
                value={form.details_bn}
                onChange={(e) => setForm({ ...form, details_bn: e.target.value })}
              />
            </div>
            <label className="flex items-center gap-2 text-sm sm:col-span-2">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(e) => setForm({ ...form, is_active: e.target.checked })}
              />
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
            <p className="text-sm text-muted">কোনো কোড নেই।</p>
          ) : (
            <div className="space-y-2">
              {items.map((item) => (
                <div key={item.id} className="flex flex-wrap items-center gap-3 rounded-md border border-border p-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{toBanglaDigits(item.code)}</span>
                      <Badge variant="outline">{item.kind === 'special' ? 'বিশেষ' : 'প্রাতিষ্ঠানিক'}</Badge>
                      {item.is_active ? (
                        <Badge variant="success">সক্রিয়</Badge>
                      ) : (
                        <Badge variant="warning">নিষ্ক্রিয়</Badge>
                      )}
                    </div>
                    <p className="text-sm">{item.name_bn}</p>
                    {item.details_bn ? (
                      <p className="mt-1 text-xs text-muted line-clamp-2">{item.details_bn}</p>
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
    </div>
  );
}
