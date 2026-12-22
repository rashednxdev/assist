'use client';

import { useEffect, useState } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import type {
  SalaryBulkSizeRecord,
  SalaryContactNumber,
  SalaryContactsRecord,
  SalaryFreeCalcsSettingsRecord,
  SalaryFreeTrFormSettingsRecord,
  SalaryOfficeSettingsRecord,
  SalaryPayConfirmRecord,
  SalaryPayPricesRecord,
  SalaryStaffPriceRange,
  SalaryTrNotice,
} from '@ibas/shared-types';
import {
  SALARY_DEFAULT_BULK_SIZE,
  SALARY_DEFAULT_PAY_CONFIRM_BN,
  SALARY_DEFAULT_PAY_CONFIRM_EN,
  SALARY_DEFAULT_PDF_PRICE,
  SALARY_DEFAULT_BILL_PRICE_RANGES,
  SALARY_DEFAULT_STAFF_PRICE_RANGES,
  SALARY_MIN_PDF_PRICE,
  SALARY_FREE_ARREARS_CALCS,
  SALARY_MAX_FREE_CALCS,
  SALARY_MAX_FREE_TR_COUNT,
  SALARY_PAY_CONFIRM_MAX,
} from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Alert } from '@/components/ui/alert';
import { Badge } from '@/components/ui/badge';

function formatWhen(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString('en-GB', { dateStyle: 'medium', timeStyle: 'short' });
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`;
}

function BulkSizeEditor() {
  const [bulkSize, setBulkSize] = useState(SALARY_DEFAULT_BULK_SIZE);
  const [value, setValue] = useState(String(SALARY_DEFAULT_BULK_SIZE));
  const [priceValue, setPriceValue] = useState('0');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryBulkSizeRecord }>('/salary/admin/bulk-size')
      .then((res) => {
        setBulkSize(res.data.bulk_size);
        setValue(String(res.data.bulk_size));
        setPriceValue(String(res.data.bulk_price ?? 0));
      })
      .catch(() => undefined);
  }, []);

  async function save() {
    const size = Number(value);
    const price = Number(priceValue);
    if (!Number.isInteger(size) || size < 1 || size > 1000) {
      setError('Enter a whole number of bills from 1 to 1000.');
      return;
    }
    if (!Number.isInteger(price) || price < 0 || price > 10_000_000) {
      setError('Enter a whole Taka price per bulk (0 or more).');
      return;
    }
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryBulkSizeRecord }>('/salary/admin/bulk-size', {
        method: 'PUT',
        body: JSON.stringify({ bulk_size: size, bulk_price: price }),
      });
      setBulkSize(res.data.bulk_size);
      setValue(String(res.data.bulk_size));
      setPriceValue(String(res.data.bulk_price ?? 0));
      setStatus(
        `Saved. Users request bulks of ${res.data.bulk_size} bills` +
          (res.data.bulk_price > 0 ? `; suggested charge is ৳ ${res.data.bulk_price} per bulk.` : '.'),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Bill bulk size & price</CardTitle>
        <CardDescription>
          Users request one or more bulks. A request for 2 bulks asks for {plural(bulkSize * 2, 'bill')}. The price per
          bulk is only for admins — it suggests how much to charge on approval. Online prices (per PDF and for staff
          bill employees) are set in the card below.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        <div className="flex flex-wrap items-end gap-2">
          <div className="w-40 space-y-1">
            <Label htmlFor="bulk-size" className="text-xs">
              Bills per bulk
            </Label>
            <Input
              id="bulk-size"
              type="number"
              min={1}
              max={1000}
              inputMode="numeric"
              value={value}
              onChange={(e) => setValue(e.target.value)}
            />
          </div>
          <div className="w-44 space-y-1">
            <Label htmlFor="bulk-price" className="text-xs">
              Suggested price per bulk (৳)
            </Label>
            <Input
              id="bulk-price"
              type="number"
              min={0}
              inputMode="numeric"
              value={priceValue}
              onChange={(e) => setPriceValue(e.target.value)}
            />
          </div>
          <Button type="button" onClick={() => void save()} disabled={saving}>
            {saving ? 'Saving…' : 'Save'}
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}

interface RangeDraft {
  from: string;
  to: string;
  rate: string;
}

const toDraft = (r: SalaryStaffPriceRange): RangeDraft => ({ from: String(r.from), to: String(r.to), rate: String(r.rate) });

/** What users pay through SSLCommerz: PDF fallback, staff employees by range, and general arrear bills by range. */
function PayPricesEditor() {
  const [pdfPrice, setPdfPrice] = useState(String(SALARY_DEFAULT_PDF_PRICE));
  const [ranges, setRanges] = useState<RangeDraft[]>(SALARY_DEFAULT_STAFF_PRICE_RANGES.map(toDraft));
  const [billRanges, setBillRanges] = useState<RangeDraft[]>(SALARY_DEFAULT_BILL_PRICE_RANGES.map(toDraft));
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryPayPricesRecord }>('/salary/admin/pay-prices')
      .then((res) => {
        setPdfPrice(String(res.data.pdf_price));
        setRanges(res.data.staff_price_ranges.map(toDraft));
        setBillRanges((res.data.bill_price_ranges ?? SALARY_DEFAULT_BILL_PRICE_RANGES).map(toDraft));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setLoaded(true));
  }, []);

  function update(index: number, patch: Partial<RangeDraft>) {
    setRanges((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  function updateBill(index: number, patch: Partial<RangeDraft>) {
    setBillRanges((list) => list.map((r, i) => (i === index ? { ...r, ...patch } : r)));
  }

  async function save() {
    const pdf = Number(pdfPrice);
    if (!Number.isInteger(pdf) || pdf < SALARY_MIN_PDF_PRICE) {
      setError(`Enter a whole Taka charge per PDF of at least ৳ ${SALARY_MIN_PDF_PRICE} (the gateway minimum).`);
      return;
    }
    const parsed = ranges.map((r) => ({ from: Number(r.from), to: Number(r.to), rate: Number(r.rate) }));
    const parsedBills = billRanges.map((r) => ({ from: Number(r.from), to: Number(r.to), rate: Number(r.rate) }));
    if (
      parsed.some((r) => !Number.isInteger(r.from) || !Number.isInteger(r.to) || !Number.isInteger(r.rate)) ||
      parsedBills.some((r) => !Number.isInteger(r.from) || !Number.isInteger(r.to) || !Number.isInteger(r.rate))
    ) {
      setError('Every range needs whole numbers for from, to and the price.');
      return;
    }
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryPayPricesRecord }>('/salary/admin/pay-prices', {
        method: 'PUT',
        body: JSON.stringify({ pdf_price: pdf, staff_price_ranges: parsed, bill_price_ranges: parsedBills }),
      });
      setPdfPrice(String(res.data.pdf_price));
      setRanges(res.data.staff_price_ranges.map(toDraft));
      setBillRanges(res.data.bill_price_ranges.map(toDraft));
      setStatus('Saved. New prices apply to the next payment; payments already made are not changed.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Range &amp; value pricing (SSLCommerz)</CardTitle>
        <CardDescription>
          Set general arrear bill ranges and staff ranges. A staff range has one set price. Buying it lets the user
          bill up to that range’s highest staff number; buying it again adds the same number again. General bill
          ranges still charge per download.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {!loaded ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div className="w-56 space-y-1">
              <Label htmlFor="pdf-charge" className="text-xs">
                Charge per PDF download (৳)
              </Label>
              <Input
                id="pdf-charge"
                type="number"
                min={SALARY_MIN_PDF_PRICE}
                inputMode="numeric"
                value={pdfPrice}
                onChange={(e) => setPdfPrice(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">General arrear bill — price per download by range</p>
              {billRanges.map((r, i) => (
                <div key={`bill-${i}`} className="grid items-end gap-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
                  <div className="space-y-1">
                    <Label htmlFor={`bill-from-${i}`} className="text-xs">
                      From (bills)
                    </Label>
                    <Input id={`bill-from-${i}`} type="number" min={1} inputMode="numeric" value={r.from} onChange={(e) => updateBill(i, { from: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`bill-to-${i}`} className="text-xs">
                      To (bills)
                    </Label>
                    <Input id={`bill-to-${i}`} type="number" min={1} inputMode="numeric" value={r.to} onChange={(e) => updateBill(i, { to: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`bill-rate-${i}`} className="text-xs">
                      Price per bill (৳)
                    </Label>
                    <Input id={`bill-rate-${i}`} type="number" min={1} inputMode="numeric" value={r.rate} onChange={(e) => updateBill(i, { rate: e.target.value })} />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Remove bill range"
                    disabled={billRanges.length <= 1}
                    onClick={() => setBillRanges((list) => list.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <Button
                type="button"
                variant="outline"
                className="gap-1.5"
                disabled={billRanges.length >= 20}
                onClick={() =>
                  setBillRanges((list) => {
                    const last = list[list.length - 1];
                    const start = last ? Number(last.to) + 1 : 1;
                    return [...list, { from: String(start), to: String(start + 49), rate: last?.rate ?? '10' }];
                  })
                }
              >
                <Plus className="h-4 w-4" />
                Add bill range
              </Button>
            </div>

            <div className="space-y-2">
              <p className="text-sm font-semibold">Staff arrear bill — price for each range</p>
              {ranges.map((r, i) => (
                <div key={i} className="grid items-end gap-2 sm:grid-cols-[repeat(3,minmax(0,1fr))_auto]">
                  <div className="space-y-1">
                    <Label htmlFor={`range-from-${i}`} className="text-xs">
                      From (employees)
                    </Label>
                    <Input id={`range-from-${i}`} type="number" min={1} inputMode="numeric" value={r.from} onChange={(e) => update(i, { from: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`range-to-${i}`} className="text-xs">
                      To (employees)
                    </Label>
                    <Input id={`range-to-${i}`} type="number" min={1} inputMode="numeric" value={r.to} onChange={(e) => update(i, { to: e.target.value })} />
                  </div>
                  <div className="space-y-1">
                    <Label htmlFor={`range-rate-${i}`} className="text-xs">
                      Range price (৳)
                    </Label>
                    <Input id={`range-rate-${i}`} type="number" min={1} inputMode="numeric" value={r.rate} onChange={(e) => update(i, { rate: e.target.value })} />
                  </div>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    aria-label="Remove range"
                    disabled={ranges.length <= 1}
                    onClick={() => setRanges((list) => list.filter((_, idx) => idx !== i))}
                  >
                    <Trash2 className="h-4 w-4" />
                  </Button>
                </div>
              ))}
              <div className="flex flex-wrap gap-2">
                <Button
                  type="button"
                  variant="outline"
                  className="gap-1.5"
                  disabled={ranges.length >= 20}
                  onClick={() =>
                    setRanges((list) => {
                      const last = list[list.length - 1];
                      const start = last ? Number(last.to) + 1 : 1;
                      return [...list, { from: String(start), to: String(start + 49), rate: last?.rate ?? '10' }];
                    })
                  }
                >
                  <Plus className="h-4 w-4" />
                  Add staff range
                </Button>
                <Button type="button" onClick={() => void save()} disabled={saving}>
                  {saving ? 'Saving…' : 'Save prices'}
                </Button>
              </div>
              <p className="text-xs text-muted">
                Ranges must not overlap. Staff: the range price is paid once, and the user can bill up to the
                range&apos;s highest number. Paying the same range twice doubles that number. General bills: buying a
                larger count uses the matching range&apos;s rate, or the nearest range if the count sits in a gap.
              </p>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

/** On/Off + editable tick-box text shown before PDF / staff-range payments. */
function PayConfirmEditor() {
  const [enabled, setEnabled] = useState(true);
  const [confirmEn, setConfirmEn] = useState(SALARY_DEFAULT_PAY_CONFIRM_EN);
  const [confirmBn, setConfirmBn] = useState(SALARY_DEFAULT_PAY_CONFIRM_BN);
  const [loaded, setLoaded] = useState(false);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryPayConfirmRecord }>('/salary/admin/pay-confirm')
      .then((res) => {
        setEnabled(res.data.enabled);
        setConfirmEn(res.data.confirm_en);
        setConfirmBn(res.data.confirm_bn);
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'))
      .finally(() => setLoaded(true));
  }, []);

  async function save(nextEnabled = enabled) {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryPayConfirmRecord }>('/salary/admin/pay-confirm', {
        method: 'PUT',
        body: JSON.stringify({
          enabled: nextEnabled,
          confirm_en: confirmEn.trim(),
          confirm_bn: confirmBn.trim(),
        }),
      });
      setEnabled(res.data.enabled);
      setConfirmEn(res.data.confirm_en);
      setConfirmBn(res.data.confirm_bn);
      setStatus(
        res.data.enabled
          ? 'Saved. Users must tick this confirmation before paying a PDF charge or a staff range pack.'
          : 'Saved. The confirmation tick-box is off — payment dialogs go straight to Proceed.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Payment confirmation message</CardTitle>
        <CardDescription>
          Shown as a required tick-box on the payment summary (PDF charge) and when buying staff places by range. Turn
          it off to skip the tick-box. Empty fields fall back to the default wording.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {!loaded ? (
          error ? null : <p className="text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
              <div className="flex items-center gap-2 text-sm">
                <span className="font-medium">Confirmation tick-box:</span>
                {enabled ? <Badge variant="success">On</Badge> : <Badge variant="secondary">Off</Badge>}
              </div>
              <Button
                type="button"
                variant={enabled ? 'outline' : 'default'}
                disabled={saving}
                onClick={() => void save(!enabled)}
              >
                {saving ? 'Saving…' : enabled ? 'Turn Off' : 'Turn On'}
              </Button>
            </div>
            <div className="space-y-1">
              <Label htmlFor="pay-confirm-en" className="text-xs">
                English confirmation
              </Label>
              <textarea
                id="pay-confirm-en"
                rows={3}
                maxLength={SALARY_PAY_CONFIRM_MAX}
                value={confirmEn}
                disabled={saving}
                onChange={(e) => setConfirmEn(e.target.value)}
                className="ibas-textarea min-h-[72px] text-sm"
              />
            </div>
            <div className="space-y-1">
              <Label htmlFor="pay-confirm-bn" className="text-xs">
                Bangla confirmation
              </Label>
              <textarea
                id="pay-confirm-bn"
                rows={3}
                maxLength={SALARY_PAY_CONFIRM_MAX}
                value={confirmBn}
                disabled={saving}
                onChange={(e) => setConfirmBn(e.target.value)}
                className="ibas-textarea min-h-[72px] text-sm"
              />
            </div>
            <Button type="button" onClick={() => void save()} disabled={saving}>
              {saving ? 'Saving…' : 'Save confirmation text'}
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function OfficeSettingsEditor() {
  const [allowed, setAllowed] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryOfficeSettingsRecord }>('/salary/office/settings')
      .then((res) => setAllowed(res.data.others_allowed))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, []);

  async function save(next: boolean) {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryOfficeSettingsRecord }>('/salary/admin/office-settings', {
        method: 'PUT',
        body: JSON.stringify({ others_allowed: next }),
      });
      setAllowed(res.data.others_allowed);
      setStatus(
        res.data.others_allowed
          ? 'Others is shown. Users can type an office name that is not in the list.'
          : 'Others is hidden. Users must pick a listed office.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Office choice on the salary page</CardTitle>
        <CardDescription>
          Show or hide &quot;My office is not in the list (Others)&quot; on the office screen. Users who already chose
          Others keep their office.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {allowed === null ? (
          error ? null : <p className="text-sm text-muted">Loading…</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">Others option:</span>
              {allowed ? <Badge variant="success">Shown</Badge> : <Badge variant="secondary">Hidden</Badge>}
            </div>
            <Button type="button" variant={allowed ? 'outline' : 'default'} disabled={saving} onClick={() => void save(!allowed)}>
              {saving ? 'Saving…' : allowed ? 'Hide Others' : 'Show Others'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function TrNoticeVisibilityEditor() {
  const [shown, setShown] = useState<boolean | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryTrNotice }>('/salary/admin/help/tr-notice')
      .then((res) => setShown(res.data.shown !== false))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, []);

  async function save(next: boolean) {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryTrNotice }>('/salary/admin/help/tr-notice/visibility', {
        method: 'PUT',
        body: JSON.stringify({ shown: next }),
      });
      setShown(res.data.shown !== false);
      setStatus(
        res.data.shown === false
          ? 'Hidden. Free T.R. Form downloads go straight to the form details.'
          : 'Shown. Free T.R. Form downloads open Before the T.R. Form first.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Before the T.R. Form</CardTitle>
        <CardDescription>
          Show or hide the notice after Download free T.R. Form. Approved T.R. downloads skip this notice. The text is
          written under Salary help → T.R. Form notice.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {shown === null ? (
          error ? null : <p className="text-sm text-muted">Loading…</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
            <div className="flex items-center gap-2 text-sm">
              <span className="font-medium">Free T.R. notice:</span>
              {shown ? <Badge variant="success">Shown</Badge> : <Badge variant="secondary">Hidden</Badge>}
            </div>
            <Button type="button" variant={shown ? 'outline' : 'default'} disabled={saving} onClick={() => void save(!shown)}>
              {saving ? 'Saving…' : shown ? 'Hide notice' : 'Show notice'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FreeTrFormEditor() {
  const [settings, setSettings] = useState<SalaryFreeTrFormSettingsRecord | null>(null);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [count, setCount] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryFreeTrFormSettingsRecord }>('/salary/admin/free-tr-form')
      .then((res) => {
        setSettings(res.data);
        setCount(String(res.data.free_count));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, []);

  async function save(next: boolean) {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryFreeTrFormSettingsRecord }>('/salary/admin/free-tr-form', {
        method: 'PUT',
        body: JSON.stringify({ enabled: next }),
      });
      setSettings(res.data);
      setStatus(
        res.data.enabled
          ? `Allowed. Every user gets ${plural(res.data.free_count, 'free single T.R. Form download')}.`
          : 'Disabled. Only users who registered while it was allowed keep their free downloads.',
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  async function saveCount() {
    const n = Number(count);
    if (!Number.isInteger(n) || n < 1 || n > SALARY_MAX_FREE_TR_COUNT) {
      setError(`Enter a whole number of downloads from 1 to ${SALARY_MAX_FREE_TR_COUNT}.`);
      return;
    }
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryFreeTrFormSettingsRecord }>('/salary/admin/free-tr-form', {
        method: 'PUT',
        body: JSON.stringify({ free_count: n }),
      });
      setSettings(res.data);
      setCount(String(res.data.free_count));
      setStatus(`Saved. Each eligible user gets ${plural(res.data.free_count, 'free single T.R. Form download')}.`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Free single T.R. Form downloads</CardTitle>
        <CardDescription>
          While allowed, every user gets the set number of free T.R. Form 13 or 15 downloads for a single arrear bill. A
          free download is used only when the user has no approved bill left. The user types the NID, the same as an approved T.R. Form.
          When disabled, only users who registered while it was allowed keep theirs. The office staff bill is not
          included.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {settings === null ? (
          error ? null : <p className="text-sm text-muted">Loading…</p>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border px-3 py-2.5">
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">Free downloads:</span>
              {settings.enabled ? (
                <Badge variant="success">Allowed</Badge>
              ) : (
                <Badge variant="secondary">Disabled</Badge>
              )}
              {settings.enabled && settings.enabled_since ? (
                <span className="text-xs text-muted">since {formatWhen(settings.enabled_since)}</span>
              ) : null}
            </div>
            <Button
              type="button"
              variant={settings.enabled ? 'outline' : 'default'}
              disabled={saving}
              onClick={() => void save(!settings.enabled)}
            >
              {saving ? 'Saving…' : settings.enabled ? 'Disable' : 'Allow'}
            </Button>
          </div>
        )}
        {settings === null ? null : (
          <div className="flex flex-wrap items-end gap-2">
            <div className="w-48 space-y-1">
              <Label htmlFor="free-tr-count" className="text-xs">
                Free downloads per user
              </Label>
              <Input
                id="free-tr-count"
                type="number"
                min={1}
                max={SALARY_MAX_FREE_TR_COUNT}
                inputMode="numeric"
                value={count}
                onChange={(e) => setCount(e.target.value)}
              />
            </div>
            <Button type="button" onClick={() => void saveCount()} disabled={saving}>
              {saving ? 'Saving…' : 'Save free downloads'}
            </Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}

function FreeCalcsEditor() {
  const [settings, setSettings] = useState<SalaryFreeCalcsSettingsRecord | null>(null);
  const [value, setValue] = useState('');
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryFreeCalcsSettingsRecord }>('/salary/admin/free-calcs')
      .then((res) => {
        setSettings(res.data);
        setValue(res.data.free_calcs == null ? '' : String(res.data.free_calcs));
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load'));
  }, []);

  async function save(next: number | null) {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const res = await apiFetch<{ data: SalaryFreeCalcsSettingsRecord }>('/salary/admin/free-calcs', {
        method: 'PUT',
        body: JSON.stringify({ free_calcs: next }),
      });
      setSettings(res.data);
      setValue(res.data.free_calcs == null ? '' : String(res.data.free_calcs));
      setStatus(
        res.data.free_calcs == null
          ? 'Saved. Free calculations now follow the office rules.'
          : `Saved. Every user without approval gets ${plural(res.data.free_calcs, 'free calculation')}.`,
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  function saveNumber() {
    const n = Number(value);
    if (value.trim() === '' || !Number.isInteger(n) || n < 0 || n > SALARY_MAX_FREE_CALCS) {
      setError(`Enter a whole number of calculations from 0 to ${SALARY_MAX_FREE_CALCS}.`);
      return;
    }
    void save(n);
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Free calculations without approval</CardTitle>
        <CardDescription>
          How many arrears calculations a user can make before an approved bill is needed. Each &quot;Calculate arrears
          bill&quot;, and each employee added to the Office Staff Arrear Bill (or whose pay details are changed), uses one.
          When none are left, the user must request a bulk. Leave it on the office rules to keep the per-office
          defaults ({SALARY_FREE_ARREARS_CALCS} for an office&apos;s first user).
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {settings === null ? (
          error ? null : <p className="text-sm text-muted">Loading…</p>
        ) : (
          <>
            <div className="flex flex-wrap items-center gap-2 text-sm">
              <span className="font-medium">Now:</span>
              {settings.free_calcs == null ? (
                <Badge variant="secondary">Office rules</Badge>
              ) : (
                <Badge variant="success">{plural(settings.free_calcs, 'free calculation')} per user</Badge>
              )}
            </div>
            <div className="flex flex-wrap items-end gap-2">
              <div className="w-48 space-y-1">
                <Label htmlFor="free-calcs" className="text-xs">
                  Free calculations per user
                </Label>
                <Input
                  id="free-calcs"
                  type="number"
                  min={0}
                  max={SALARY_MAX_FREE_CALCS}
                  inputMode="numeric"
                  placeholder="Office rules"
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                />
              </div>
              <Button type="button" onClick={saveNumber} disabled={saving}>
                {saving ? 'Saving…' : 'Save free calculations'}
              </Button>
              {settings.free_calcs != null ? (
                <Button type="button" variant="outline" onClick={() => void save(null)} disabled={saving}>
                  Use office rules
                </Button>
              ) : null}
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

function ContactsEditor() {
  const [contacts, setContacts] = useState<SalaryContactNumber[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    apiFetch<{ data: SalaryContactsRecord }>('/salary/admin/contacts')
      .then((res) => setContacts(res.data.contacts))
      .catch((err) => setError(err instanceof Error ? err.message : 'Failed to load contacts'))
      .finally(() => setLoading(false));
  }, []);

  function update(index: number, patch: Partial<SalaryContactNumber>) {
    setContacts((list) => list.map((c, i) => (i === index ? { ...c, ...patch } : c)));
  }

  async function save() {
    setSaving(true);
    setStatus('');
    setError('');
    try {
      const cleaned = contacts
        .map((c) => ({ label: c.label.trim(), number: c.number.trim(), whatsapp: c.whatsapp }))
        .filter((c) => c.number);
      const res = await apiFetch<{ data: SalaryContactsRecord }>('/salary/admin/contacts', {
        method: 'PUT',
        body: JSON.stringify({ contacts: cleaned }),
      });
      setContacts(res.data.contacts);
      setStatus('Contact numbers saved. Users see them on /salary when they need approval.');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to save');
    } finally {
      setSaving(false);
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="text-base">Contact numbers</CardTitle>
        <CardDescription>Shown on the salary page so users can reach you for bill approval.</CardDescription>
      </CardHeader>
      <CardContent className="space-y-3">
        {status ? <Alert variant="success">{status}</Alert> : null}
        {error ? <Alert variant="error">{error}</Alert> : null}
        {loading ? (
          <p className="text-sm text-muted">Loading…</p>
        ) : (
          <>
            {contacts.length === 0 ? <p className="text-sm text-muted">No contact numbers yet.</p> : null}
            {contacts.map((c, i) => (
              <div key={i} className="grid items-end gap-2 sm:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto_auto]">
                <div className="space-y-1">
                  <Label htmlFor={`contact-label-${i}`} className="text-xs">
                    Label (optional)
                  </Label>
                  <Input
                    id={`contact-label-${i}`}
                    value={c.label}
                    maxLength={80}
                    placeholder="e.g. Accounts Section"
                    onChange={(e) => update(i, { label: e.target.value })}
                  />
                </div>
                <div className="space-y-1">
                  <Label htmlFor={`contact-number-${i}`} className="text-xs">
                    Number
                  </Label>
                  <Input
                    id={`contact-number-${i}`}
                    value={c.number}
                    maxLength={30}
                    inputMode="tel"
                    placeholder="01XXXXXXXXX"
                    onChange={(e) => update(i, { number: e.target.value })}
                  />
                </div>
                <label className="flex h-10 items-center gap-2 text-sm">
                  <input type="checkbox" checked={c.whatsapp} onChange={(e) => update(i, { whatsapp: e.target.checked })} />
                  WhatsApp
                </label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  aria-label="Remove number"
                  onClick={() => setContacts((list) => list.filter((_, idx) => idx !== i))}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
            <div className="flex flex-wrap gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setContacts((list) => [...list, { label: '', number: '', whatsapp: true }])}
                disabled={contacts.length >= 20}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Add number
              </Button>
              <Button type="button" onClick={() => void save()} disabled={saving}>
                {saving ? 'Saving…' : 'Save contact numbers'}
              </Button>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

export function SalaryAccessSettings() {
  return (
    <div className="space-y-6">
      <BulkSizeEditor />
      <PayPricesEditor />
      <PayConfirmEditor />
      <OfficeSettingsEditor />
      <FreeCalcsEditor />
      <TrNoticeVisibilityEditor />
      <FreeTrFormEditor />
      <ContactsEditor />
    </div>
  );
}
