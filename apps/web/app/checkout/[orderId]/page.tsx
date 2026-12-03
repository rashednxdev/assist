'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import { CheckCircle2, Clock, GraduationCap, Loader2, XCircle } from 'lucide-react';
import { formatBdt, type PaymentOrderRecord } from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { accessDate, accessDateTime, durationLabel } from '@/lib/billing-format';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';
import { Skeleton } from '@/components/ui/skeleton';
import { SslcommerzMethodCard, SslcommerzPayAside, useSslcommerzCheckout } from '@/components/billing/sslcommerz-checkout';

const OPEN_HREF: Record<PaymentOrderRecord['kind'], { href: string; label: string }> = {
  exam_prep: { href: '/exam-prep', label: 'শেখা শুরু করুন' },
  basic: { href: '/home', label: 'হোমে যান' },
  live: { href: '/live', label: 'লাইভ ক্লাসে যান' },
};

const KIND_BN: Record<PaymentOrderRecord['kind'], string> = {
  exam_prep: 'পরীক্ষা প্রস্তুতি',
  live: 'লাইভ ক্লাস প্যাকেজ',
  basic: 'বেসিক মডিউল',
};

function SummaryBox({ order }: { order: PaymentOrderRecord }) {
  return (
    <dl className="space-y-2.5 rounded-xl bg-[#f4f9fd] p-4 text-sm">
      <div className="flex justify-between gap-4">
        <dt className="text-slate-500">আইটেম</dt>
        <dd className="text-right font-bold text-[#0a2f5b]">{order.package_name}</dd>
      </div>
      {(order.exam_part_name || order.exam_subject_name) ? (
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">বিষয় / পার্ট</dt>
          <dd className="text-right font-medium text-[#0a2f5b]">
            {[order.exam_part_name, order.exam_subject_name].filter(Boolean).join(' · ')}
          </dd>
        </div>
      ) : null}
      <div className="flex justify-between gap-4">
        <dt className="text-slate-500">পরিমাণ</dt>
        <dd className="font-bold text-[#0a2f5b]">{formatBdt(order.total)}</dd>
      </div>
      {order.trx_id ? (
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">ট্রানজ্যাকশন আইডি</dt>
          <dd className="font-mono font-semibold text-[#0a2f5b]">{order.trx_id}</dd>
        </div>
      ) : null}
      <div className="flex justify-between gap-4">
        <dt className="text-slate-500">ইনভয়েস</dt>
        <dd className="font-mono text-xs text-slate-600">{order.invoice_no}</dd>
      </div>
      <div className="flex justify-between gap-4">
        <dt className="text-slate-500">অ্যাক্সেস</dt>
        <dd className="font-medium text-[#0a2f5b]">
          {order.status === 'paid'
            ? `${accessDate(order.access_starts_at)} → ${accessDate(order.access_ends_at)}`
            : durationLabel(order.duration_days)}
        </dd>
      </div>
      {order.paid_at ? (
        <div className="flex justify-between gap-4">
          <dt className="text-slate-500">অনুমোদনের সময়</dt>
          <dd className="text-xs text-slate-600">{accessDateTime(order.paid_at)}</dd>
        </div>
      ) : null}
    </dl>
  );
}

export default function CheckoutPage() {
  const params = useParams<{ orderId: string }>();
  const router = useRouter();
  const [order, setOrder] = useState<PaymentOrderRecord | null>(null);
  const [loadError, setLoadError] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const loadOrder = useCallback(() => {
    apiFetch<{ data: PaymentOrderRecord }>(`/billing/orders/${params.orderId}`)
      .then((r) => {
        if (r.data.cart_id && r.data.status === 'pending') router.replace(`/checkout/cart/${r.data.cart_id}`);
        else setOrder(r.data);
      })
      .catch((e) => setLoadError(e instanceof Error ? e.message : 'অর্ডার পাওয়া যায়নি'));
  }, [params.orderId, router]);

  useEffect(() => {
    loadOrder();
  }, [loadOrder]);

  const checkout = useSslcommerzCheckout(
    order?.status === 'pending' ? { purpose: 'package_order', order_id: order.id } : null,
    loadOrder,
  );

  async function close() {
    if (order?.status === 'pending') {
      await apiFetch(`/billing/orders/${order.id}/cancel`, { method: 'POST' }).catch(() => undefined);
    }
    router.push(`/packages?tab=${order?.kind ?? 'exam_prep'}`);
  }

  async function retry() {
    if (!order) return;
    setBusy(true);
    try {
      const r = await apiFetch<{ data: PaymentOrderRecord }>('/billing/orders', {
        method: 'POST',
        body: JSON.stringify({ package_id: order.package_id }),
      });
      setError('');
      router.replace(`/checkout/${r.data.id}`);
      setOrder(r.data);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'আবার শুরু করা যায়নি');
    } finally {
      setBusy(false);
    }
  }

  if (loadError) {
    return (
      <div className="mx-auto max-w-md space-y-4">
        <Alert variant="error">{loadError}</Alert>
        <Button asChild variant="outline">
          <Link href="/packages">কোর্সে ফিরে যান</Link>
        </Button>
      </div>
    );
  }
  if (!order) return <Skeleton className="mx-auto h-96 w-full max-w-3xl rounded-2xl" />;

  /* PDF Page 10: পেমেন্ট সফল হয়েছে */
  if (order.status === 'paid') {
    const open = OPEN_HREF[order.kind];
    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="rounded-2xl border border-[#d7e4ee] bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#e8f8ef] text-[#1f9d68]">
            <CheckCircle2 className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#0a2f5b]">পেমেন্ট সফল হয়েছে</h1>
          <p className="mt-1 text-sm text-slate-600">আপনার কোর্স ও বিষয় এখন চালু। শেখা শুরু করুন।</p>

          <div className="mt-6 text-left">
            <SummaryBox order={order} />
          </div>

          <div className="mt-6 space-y-3">
            <Link
              href={open.href}
              className="flex h-11 w-full items-center justify-center rounded-xl bg-[#1566b8] text-sm font-semibold text-white hover:bg-[#0f5294]"
            >
              {open.label}
            </Link>
            <Link href="/settings/payments" className="inline-block text-xs font-semibold text-[#1566b8] hover:underline">
              রসিদ ও পেমেন্ট ইতিহাস দেখুন →
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* PDF Page 69: পেমেন্ট ব্যর্থ হয়েছে */
  if (order.status === 'failed') {
    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="rounded-2xl border border-[#d7e4ee] bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fdecec] text-[#d9383a]">
            <XCircle className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#0a2f5b]">পেমেন্ট যাচাই সফল হয়নি</h1>
          <p className="mt-2 text-sm leading-relaxed text-slate-600">
            কারণ: {order.failure_reason ?? 'ট্রানজ্যাকশন তথ্য মেলেনি।'} কোর্সে এখনো প্রবেশাধিকার চালু হয়নি।
          </p>
          {error ? <Alert variant="error" className="mt-4 text-left">{error}</Alert> : null}

          <div className="mt-6 space-y-3">
            <Button
              className="h-11 w-full rounded-xl bg-[#1566b8] text-white hover:bg-[#0f5294]"
              disabled={busy}
              onClick={() => void retry()}
            >
              {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
              আবার চেষ্টা করুন
            </Button>
            <Link href="/user-questions" className="inline-block text-xs font-semibold text-[#1566b8] hover:underline">
              সমস্যা হচ্ছে? সহায়তা নিন
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* PDF Page 70: পেমেন্ট বাতিল করা হয়েছে */
  if (order.status !== 'pending') {
    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="rounded-2xl border border-[#d7e4ee] bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-slate-100 text-slate-500">
            <Clock className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#0a2f5b]">
            {order.status === 'expired' ? 'চেকআউটের সময় শেষ হয়েছে' : 'পেমেন্ট বাতিল করা হয়েছে'}
          </h1>
          <p className="mt-1.5 text-sm text-slate-600">
            কোনো টাকা কাটা হয়নি। চাইলে কোর্স পেজে ফিরে আবার চেষ্টা করতে পারেন।
          </p>
          <div className="mt-6 flex flex-col gap-2.5 sm:flex-row">
            <Link
              href={`/packages?tab=${order.kind}`}
              className="flex h-11 flex-1 items-center justify-center rounded-xl bg-[#1566b8] text-sm font-semibold text-white hover:bg-[#0f5294]"
            >
              কোর্স দেখুন
            </Link>
            <Link
              href="/home"
              className="flex h-11 flex-1 items-center justify-center rounded-xl border border-[#d7e4ee] text-sm font-semibold text-[#0a2f5b]"
            >
              হোমে ফিরে যান
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* PDF Page 71: আমরা আপনার পেমেন্ট নিশ্চিত করছি */
  if (order.trx_id) {
    return (
      <div className="mx-auto max-w-lg py-6">
        <div className="rounded-2xl border border-[#d7e4ee] bg-white p-6 text-center shadow-sm sm:p-8">
          <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-[#fff4d6] text-[#d97706]">
            <Clock className="h-9 w-9" />
          </div>
          <h1 className="mt-4 text-2xl font-bold text-[#0a2f5b]">আমরা আপনার পেমেন্ট নিশ্চিত করছি</h1>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-600">
            আপনার ট্রানজ্যাকশন যাচাই চলছে। অনুমোদিত হলেই আপনার কোর্স চালু হয়ে যাবে। পেজটি বন্ধ করে দিলেও কোনো সমস্যা নেই।
          </p>

          <div className="mt-6 text-left">
            <SummaryBox order={order} />
          </div>

          <div className="mt-6 space-y-3">
            <Link
              href="/settings/payments"
              className="flex h-11 w-full items-center justify-center rounded-xl bg-[#1566b8] text-sm font-semibold text-white hover:bg-[#0f5294]"
            >
              আমার কোর্স দেখুন
            </Link>
            <Link href="/home" className="inline-block text-xs font-semibold text-slate-500 hover:text-[#0a2f5b]">
              হোমে ফিরে যান
            </Link>
          </div>
        </div>
      </div>
    );
  }

  /* PDF Page 9: চেকআউট (2-Column Layout) */
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-[#0a2f5b] sm:text-3xl">চেকআউট</h1>
        <p className="mt-1 text-sm text-slate-600">অর্ডার দেখে নিন, তারপর SSLCommerz-এর নিরাপদ পেজে পেমেন্ট করুন।</p>
      </div>

      <div className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
        <div className="space-y-5">
          {/* অর্ডারের সারাংশ */}
          <section className="rounded-2xl border border-[#d7e4ee] bg-white p-5 shadow-xs sm:p-6">
            <h2 className="text-base font-bold text-[#0a2f5b]">অর্ডারের সারাংশ</h2>
            <div className="mt-4 flex items-start gap-4 rounded-xl bg-[#f4f9fd] p-4">
              <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0a2f5b] text-white">
                <GraduationCap className="h-6 w-6" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-xs font-semibold text-[#1566b8]">একবার কেনা · {KIND_BN[order.kind]}</p>
                <p className="mt-0.5 font-bold text-[#0a2f5b]">{order.package_name}</p>
                <p className="mt-0.5 text-xs text-slate-500">
                  {[order.exam_part_name, order.exam_subject_name, `${durationLabel(order.duration_days)} অ্যাক্সেস`]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              <span className="shrink-0 font-bold text-[#0a2f5b]">{formatBdt(order.price)}</span>
            </div>

            <dl className="mt-4 space-y-2 border-t border-[#eef4f9] pt-4 text-sm">
              <div className="flex justify-between">
                <dt className="text-slate-500">প্যাকেজ মূল্য</dt>
                <dd className="font-semibold text-[#0a2f5b]">{formatBdt(order.price)}</dd>
              </div>
              {order.charge > 0 ? (
                <div className="flex justify-between">
                  <dt className="text-slate-500">{order.charge_label}</dt>
                  <dd className="font-semibold text-[#0a2f5b]">{formatBdt(order.charge)}</dd>
                </div>
              ) : null}
              <div className="flex justify-between border-t border-[#eef4f9] pt-2 text-base font-extrabold text-[#0a2f5b]">
                <dt>মোট</dt>
                <dd>{formatBdt(order.total)}</dd>
              </div>
            </dl>
          </section>

          <SslcommerzMethodCard sandbox={checkout.config?.sandbox ?? false} />
        </div>

        <SslcommerzPayAside total={order.total} checkout={checkout} onCancel={() => void close()} />
      </div>
    </div>
  );
}
