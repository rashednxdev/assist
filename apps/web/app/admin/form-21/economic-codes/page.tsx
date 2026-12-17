'use client';

import { useEffect, useState } from 'react';
import { Download, Pencil, Plus, Trash2 } from 'lucide-react';
import { percentFromRate, rateFromPercent } from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { toBanglaDigits, toEnglishDigits } from '@/lib/bangla-format';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Alert } from '@/components/ui/alert';

const selectClass = 'h-10 w-full rounded-md border border-input bg-background px-3 text-sm';

type SubheadForm = {
  name_bn: string;
  vat_tag: 'applicable' | 'not_applicable';
  sort_order: number;
  is_active: boolean;
};

type RuleForm = {
  code: string;
  name_bn: string;
  rate_mode: 'percent' | 'fraction';
  percent: string;
  rate_num: string;
  rate_den: string;
  calc_basis: 'FULL_TOTAL' | 'SELECTED_SUBHEADS' | 'AFTER_VAT';
  vat_mode: 'INCLUSIVE' | 'EXCLUSIVE' | 'NONE';
  calc_order: number;
  linked_subhead_indexes: number[];
  user_editable: boolean;
  unverified: boolean;
  source_ref: string;
  is_active: boolean;
};

type EcoCode = {
  id: string;
  code: string;
  name_bn: string;
  head_type_bn?: string;
  subheads: Array<{
    id: string;
    name_bn: string;
    vat_tag: 'applicable' | 'not_applicable';
    sort_order: number;
    is_active: boolean;
  }>;
  deduction_rules: Array<{
    id: string;
    code: string;
    name_bn: string;
    rate_num: number;
    rate_den: number;
    calc_basis: RuleForm['calc_basis'];
    vat_mode: RuleForm['vat_mode'];
    calc_order: number;
    linked_subhead_ids: string[];
    user_editable?: boolean;
    unverified?: boolean;
    source_ref?: string;
    is_active: boolean;
  }>;
  is_active: boolean;
};

function emptySubhead(order = 0): SubheadForm {
  return { name_bn: '', vat_tag: 'applicable', sort_order: order, is_active: true };
}

function emptyRule(): RuleForm {
  return {
    code: '',
    name_bn: '',
    rate_mode: 'percent',
    percent: '15',
    rate_num: '15',
    rate_den: '100',
    calc_basis: 'SELECTED_SUBHEADS',
    vat_mode: 'INCLUSIVE',
    calc_order: 10,
    linked_subhead_indexes: [],
    user_editable: false,
    unverified: false,
    source_ref: '',
    is_active: true,
  };
}

export default function Form21EconomicCodesAdminPage() {
  const [items, setItems] = useState<EcoCode[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  const [code, setCode] = useState('');
  const [nameBn, setNameBn] = useState('');
  const [headType, setHeadType] = useState('');
  const [isActive, setIsActive] = useState(true);
  const [subheads, setSubheads] = useState<SubheadForm[]>([emptySubhead(1)]);
  const [rules, setRules] = useState<RuleForm[]>([]);

  async function load() {
    setLoading(true);
    setError('');
    try {
      const res = await apiFetch<{ data: EcoCode[] }>('/form21/economic-codes?all=true');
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

  function resetForm() {
    setCode('');
    setNameBn('');
    setHeadType('');
    setIsActive(true);
    setSubheads([emptySubhead(1)]);
    setRules([]);
  }

  function startCreate() {
    setEditingId(null);
    resetForm();
    setShowForm(true);
  }

  function startEdit(item: EcoCode) {
    setEditingId(item.id);
    setCode(item.code);
    setNameBn(item.name_bn);
    setHeadType(item.head_type_bn ?? '');
    setIsActive(item.is_active);
    setSubheads(
      item.subheads.length
        ? item.subheads.map((s) => ({
            name_bn: s.name_bn,
            vat_tag: s.vat_tag,
            sort_order: s.sort_order,
            is_active: s.is_active,
          }))
        : [emptySubhead(1)],
    );
    setRules(
      item.deduction_rules.map((r) => {
        const linked = r.linked_subhead_ids
          .map((id) => item.subheads.findIndex((s) => s.id === id))
          .filter((i) => i >= 0);
        const pct = percentFromRate(r.rate_num, r.rate_den);
        const looksPercent = r.rate_den === 100 || r.rate_den === 1_000_000;
        return {
          code: r.code,
          name_bn: r.name_bn,
          rate_mode: looksPercent ? 'percent' : 'fraction',
          percent: String(Number(pct.toFixed(6))),
          rate_num: String(r.rate_num),
          rate_den: String(r.rate_den),
          calc_basis: r.calc_basis,
          vat_mode: r.vat_mode,
          calc_order: r.calc_order,
          linked_subhead_indexes: linked,
          user_editable: Boolean(r.user_editable),
          unverified: Boolean(r.unverified),
          source_ref: r.source_ref ?? '',
          is_active: r.is_active,
        };
      }),
    );
    setShowForm(true);
  }

  async function save() {
    setBusy(true);
    setError('');
    try {
      const body = {
        code: code.trim(),
        name_bn: nameBn.trim(),
        head_type_bn: headType.trim() || undefined,
        is_active: isActive,
        subheads: subheads.map((s, i) => ({
          name_bn: s.name_bn.trim(),
          vat_tag: s.vat_tag,
          sort_order: s.sort_order || i + 1,
          is_active: s.is_active,
        })),
        deduction_rules: rules.map((r) => {
          let rate_num: number;
          let rate_den: number;
          if (r.rate_mode === 'percent') {
            const pct = Number(toEnglishDigits(r.percent));
            const frac = rateFromPercent(pct);
            rate_num = frac.rateNum;
            rate_den = frac.rateDen;
          } else {
            rate_num = Number(toEnglishDigits(r.rate_num));
            rate_den = Number(toEnglishDigits(r.rate_den)) || 100;
          }
          return {
            code: r.code.trim(),
            name_bn: r.name_bn.trim(),
            rate_num,
            rate_den,
            calc_basis: r.calc_basis,
            vat_mode: r.vat_mode,
            calc_order: r.calc_order,
            linked_subhead_indexes: r.linked_subhead_indexes,
            user_editable: r.user_editable,
            unverified: r.unverified,
            source_ref: r.source_ref.trim() || undefined,
            is_active: r.is_active,
          };
        }),
      };
      if (editingId) {
        await apiFetch(`/form21/economic-codes/${editingId}`, {
          method: 'PATCH',
          body: JSON.stringify(body),
        });
      } else {
        await apiFetch('/form21/economic-codes', {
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
      'code,name_bn,head_type_bn,allocation_taka,subhead_name_bn,vat_tag\n' +
      '3257101,প্রশিক্ষণ / সেমিনার,অন্যান্য ব্যয়,150000000.00,সম্মানী,applicable\n';
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'form21-economic-codes-template.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  function toggleLinked(ruleIndex: number, subIndex: number) {
    setRules((prev) =>
      prev.map((r, i) => {
        if (i !== ruleIndex) return r;
        const set = new Set(r.linked_subhead_indexes);
        if (set.has(subIndex)) set.delete(subIndex);
        else set.add(subIndex);
        return { ...r, linked_subhead_indexes: [...set].sort((a, b) => a - b) };
      }),
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title="অর্থনৈতিক কোড"
        description="উপখাত ও কর্তন নিয়ম — বরাদ্দ/পূর্ব খরচ ইউজার নিজে সেট করে"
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
            <CardTitle className="text-base">{editingId ? 'সম্পাদনা' : 'নতুন অর্থনৈতিক কোড'}</CardTitle>
          </CardHeader>
          <CardContent className="space-y-6">
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <Label>কোড</Label>
                <Input value={code} onChange={(e) => setCode(e.target.value)} />
              </div>
              <div>
                <Label>নাম</Label>
                <Input value={nameBn} onChange={(e) => setNameBn(e.target.value)} />
              </div>
              <div>
                <Label>খাতের ধরন</Label>
                <Input value={headType} onChange={(e) => setHeadType(e.target.value)} />
              </div>
              <label className="flex items-center gap-2 text-sm sm:col-span-2">
                <input type="checkbox" checked={isActive} onChange={(e) => setIsActive(e.target.checked)} />
                সক্রিয়
              </label>
              <p className="text-xs text-muted sm:col-span-2">
                বরাদ্দ ও পূর্ব খরচ ইউজার বিল সেটআপে দেয় — এখানে নয়। স্মারক নং/তারিখ অর্থনৈতিক কোডে নেই।
              </p>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">উপখাত</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() => setSubheads([...subheads, emptySubhead(subheads.length + 1)])}
                >
                  <Plus className="h-4 w-4" /> উপখাত
                </Button>
              </div>
              {subheads.map((s, i) => (
                <div key={i} className="grid gap-2 rounded-md border border-border p-3 sm:grid-cols-[1fr_160px_80px_auto]">
                  <Input
                    placeholder="নাম"
                    value={s.name_bn}
                    onChange={(e) => {
                      const next = [...subheads];
                      next[i] = { ...s, name_bn: e.target.value };
                      setSubheads(next);
                    }}
                  />
                  <select
                    className={selectClass}
                    value={s.vat_tag}
                    onChange={(e) => {
                      const next = [...subheads];
                      next[i] = { ...s, vat_tag: e.target.value as SubheadForm['vat_tag'] };
                      setSubheads(next);
                    }}
                  >
                    <option value="applicable">ভ্যাট প্রযোজ্য</option>
                    <option value="not_applicable">ভ্যাট নয়</option>
                  </select>
                  <Input
                    type="number"
                    value={s.sort_order}
                    onChange={(e) => {
                      const next = [...subheads];
                      next[i] = { ...s, sort_order: Number(e.target.value) || 0 };
                      setSubheads(next);
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    className="text-destructive"
                    disabled={subheads.length <= 1}
                    onClick={() => setSubheads(subheads.filter((_, j) => j !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="font-semibold">কর্তন নিয়ম</h3>
                <Button type="button" variant="outline" size="sm" onClick={() => setRules([...rules, emptyRule()])}>
                  <Plus className="h-4 w-4" /> নিয়ম
                </Button>
              </div>
              {rules.map((r, i) => (
                <div key={i} className="space-y-2 rounded-md border border-border p-3">
                  <div className="grid gap-2 sm:grid-cols-2">
                    <Input
                      placeholder="কোড (VAT / IT)"
                      value={r.code}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, code: e.target.value };
                        setRules(next);
                      }}
                    />
                    <Input
                      placeholder="নাম"
                      value={r.name_bn}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, name_bn: e.target.value };
                        setRules(next);
                      }}
                    />
                    <select
                      className={selectClass}
                      value={r.calc_basis}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, calc_basis: e.target.value as RuleForm['calc_basis'] };
                        setRules(next);
                      }}
                    >
                      <option value="FULL_TOTAL">FULL_TOTAL</option>
                      <option value="SELECTED_SUBHEADS">SELECTED_SUBHEADS</option>
                      <option value="AFTER_VAT">AFTER_VAT</option>
                    </select>
                    <select
                      className={selectClass}
                      value={r.vat_mode}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, vat_mode: e.target.value as RuleForm['vat_mode'] };
                        setRules(next);
                      }}
                    >
                      <option value="NONE">ভ্যাট নয় (NONE)</option>
                      <option value="INCLUSIVE">ভ্যাট ইনক্লুসিভ</option>
                      <option value="EXCLUSIVE">ভ্যাট এক্সক্লুসিভ</option>
                    </select>
                    <select
                      className={selectClass}
                      value={r.rate_mode}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, rate_mode: e.target.value as RuleForm['rate_mode'] };
                        setRules(next);
                      }}
                    >
                      <option value="percent">শতকরা (%)</option>
                      <option value="fraction">অনুপাত (num/den)</option>
                    </select>
                    {r.rate_mode === 'percent' ? (
                      <Input
                        placeholder="% যেমন 15 বা 8.027512"
                        value={r.percent}
                        onChange={(e) => {
                          const next = [...rules];
                          next[i] = { ...r, percent: e.target.value };
                          setRules(next);
                        }}
                      />
                    ) : (
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          placeholder="rate_num"
                          value={r.rate_num}
                          onChange={(e) => {
                            const next = [...rules];
                            next[i] = { ...r, rate_num: e.target.value };
                            setRules(next);
                          }}
                        />
                        <Input
                          placeholder="rate_den"
                          value={r.rate_den}
                          onChange={(e) => {
                            const next = [...rules];
                            next[i] = { ...r, rate_den: e.target.value };
                            setRules(next);
                          }}
                        />
                      </div>
                    )}
                    <Input
                      type="number"
                      placeholder="ক্রম"
                      value={r.calc_order}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, calc_order: Number(e.target.value) || 0 };
                        setRules(next);
                      }}
                    />
                    <Input
                      placeholder="উৎস / রেফারেন্স"
                      value={r.source_ref}
                      onChange={(e) => {
                        const next = [...rules];
                        next[i] = { ...r, source_ref: e.target.value };
                        setRules(next);
                      }}
                    />
                  </div>
                  {r.calc_basis === 'SELECTED_SUBHEADS' ? (
                    <div className="flex flex-wrap gap-2 text-sm">
                      <span className="text-muted">সংযুক্ত উপখাত:</span>
                      {subheads.map((s, si) => (
                        <label key={si} className="inline-flex items-center gap-1 rounded border border-border px-2 py-1">
                          <input
                            type="checkbox"
                            checked={r.linked_subhead_indexes.includes(si)}
                            onChange={() => toggleLinked(i, si)}
                          />
                          {s.name_bn || `উপখাত ${toBanglaDigits(si + 1)}`}
                        </label>
                      ))}
                    </div>
                  ) : null}
                  <div className="flex flex-wrap items-center gap-4 text-sm">
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={r.user_editable}
                        onChange={(e) => {
                          const next = [...rules];
                          next[i] = { ...r, user_editable: e.target.checked };
                          setRules(next);
                        }}
                      />
                      ইউজার হার পরিবর্তন করতে পারবে
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={r.unverified}
                        onChange={(e) => {
                          const next = [...rules];
                          next[i] = { ...r, unverified: e.target.checked };
                          setRules(next);
                        }}
                      />
                      যাচাই করা হয়নি
                    </label>
                    <label className="inline-flex items-center gap-2">
                      <input
                        type="checkbox"
                        checked={r.is_active}
                        onChange={(e) => {
                          const next = [...rules];
                          next[i] = { ...r, is_active: e.target.checked };
                          setRules(next);
                        }}
                      />
                      সক্রিয়
                    </label>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      className="text-destructive"
                      onClick={() => setRules(rules.filter((_, j) => j !== i))}
                    >
                      <Trash2 className="h-4 w-4" /> মুছুন
                    </Button>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex gap-2">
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
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-semibold">{toBanglaDigits(item.code)}</span>
                      {item.is_active ? (
                        <Badge variant="success">সক্রিয়</Badge>
                      ) : (
                        <Badge variant="warning">নিষ্ক্রিয়</Badge>
                      )}
                    </div>
                    <p className="text-sm">{item.name_bn}</p>
                    <p className="text-xs text-muted">
                      উপখাত {toBanglaDigits(item.subheads.length)} · কর্তন নিয়ম{' '}
                      {toBanglaDigits(item.deduction_rules.length)}
                    </p>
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
      {/* TODO: CSV bulk import for economic codes + nested subheads */}
    </div>
  );
}
