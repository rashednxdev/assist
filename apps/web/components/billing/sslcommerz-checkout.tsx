'use client';

import { useCallback, useEffect, useState } from 'react';
import Link from 'next/link';
import { CheckCircle2, Loader2, Lock, ShieldCheck } from 'lucide-react';
import {
  PAYMENT_RETURN_PARAMS,
  formatBdt,
  type PaymentTransactionRecord,
  type PaymentsConfig,
  type SslcommerzInitResult,
} from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import { Button } from '@/components/ui/button';
import { Alert } from '@/components/ui/alert';

export type CheckoutRef = { purpose: 'package_order'; order_id: string } | { purpose: 'package_cart'; cart_id: string };

const CHANNELS = ['বিকাশ', 'নগদ', 'রকেট', 'উপায়', 'ভিসা / মাস্টারকার্ড', 'ইন্টারনেট ব্যাংকিং'];

/** Channel chips + SSLCommerz multi-gateway logo — sits between confirm and method. */
export function SslcommerzChannelsBlock() {
  return (
    <section className="space-y-3 rounded-2xl border border-[#d7e4ee] bg-white p-5 shadow-xs sm:p-6">
      <div className="flex flex-wrap gap-2">
        {CHANNELS.map((c) => (
          <span
            key={c}
            className="rounded-full border border-[#d7e4ee] bg-[#f4f9fd] px-3 py-1 text-xs font-semibold text-[#0a2f5b]"
          >
            {c}
          </span>
        ))}
      </div>
      <div className="rounded-xl border border-[#eef4f9] bg-[#fafcfe] p-3">
        <a target="_blank" rel="noopener noreferrer" href="https://www.sslcommerz.com/" title="SSLCommerz" className="block">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://securepay.sslcommerz.com/public/image/SSLCommerz-Pay-With-logo-All-Size-05.png"
            alt="SSLCommerz Payment Channels"
            className="h-auto w-full rounded-lg"
          />
        </a>
      </div>
    </section>
  );
}

/** Starts SSLCommerz for an order or cart and handles the `?payment=&tran_id=` return. */
export function useSslcommerzCheckout(ref: CheckoutRef | null, onSettled: () => void) {
  const [config, setConfig] = useState<PaymentsConfig | null>(null);
  const [busy, setBusy] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    apiFetch<{ data: PaymentsConfig }>('/payments/config')
      .then((res) => setConfig(res.data))
      .catch(() => setConfig(null));
  }, []);

  const confirm = useCallback(
    async (tranId: string) => {
      setVerifying(true);
      try {
        for (let attempt = 0; attempt < 6; attempt++) {
          try {
            const res = await apiFetch<{ data: PaymentTransactionRecord }>(
              `/payments/transactions/${encodeURIComponent(tranId)}`,
            );
            if (res.data.status === 'VALID') {
              onSettled();
              return;
            }
            if (res.data.status !== 'PENDING') {
              setError(res.data.failure_reason || 'পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
              return;
            }
          } catch {
            // The gateway can take a few seconds to settle; keep polling.
          }
          await new Promise((resolve) => setTimeout(resolve, 2500));
        }
        setNotice('পেমেন্ট এখনো নিশ্চিত করা যায়নি। টাকা কাটা হলে কিছুক্ষণের মধ্যে কোর্স চালু হবে।');
        onSettled();
      } finally {
        setVerifying(false);
      }
    },
    [onSettled],
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const tranId = params.get(PAYMENT_RETURN_PARAMS.tranId);
    const status = params.get(PAYMENT_RETURN_PARAMS.status);
    if (!status) return;
    window.history.replaceState(null, '', window.location.pathname);
    if (status === 'success' && tranId) void confirm(tranId);
    else if (status === 'cancelled') setError('পেমেন্ট বাতিল করা হয়েছে। কোনো টাকা কাটা হয়নি।');
    else setError('পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।');
  }, [confirm]);

  async function start() {
    if (!ref) return;
    setError('');
    setBusy(true);
    try {
      const res = await apiFetch<{ data: SslcommerzInitResult }>('/payments/sslcommerz/init', {
        method: 'POST',
        body: JSON.stringify({ ...ref, return_path: window.location.pathname, client: 'web' }),
      });
      window.location.assign(res.data.gateway_url);
    } catch (e) {
      setBusy(false);
      setError(e instanceof Error ? e.message : 'পেমেন্ট শুরু করা যায়নি');
    }
  }

  return { config, busy, verifying, error, notice, start };
}

export function SslcommerzMethodCard({ sandbox }: { sandbox: boolean }) {
  return (
    <section className="overflow-hidden rounded-2xl border border-[#c5dff6] bg-white shadow-xs lg:sticky lg:top-20">
      <div className="flex items-center justify-between gap-3 bg-gradient-to-r from-[#0a2f5b] to-[#1566b8] px-5 py-3 text-white sm:px-6">
        <h2 className="text-base font-bold">পেমেন্টের মাধ্যম · SSLCommerz</h2>
        <span className="inline-flex items-center gap-1 rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
          <CheckCircle2 className="h-3.5 w-3.5" />
          নির্বাচিত
        </span>
      </div>
      <div className="space-y-3 p-5 sm:p-6">
        <p className="text-sm text-slate-600">
          নিরাপদ SSLCommerz পেজে পেমেন্ট সম্পন্ন হলেই কোর্স সঙ্গে সঙ্গে চালু হবে।
        </p>
        {sandbox ? (
          <Alert variant="warning">টেস্ট মোড (SSLCommerz স্যান্ডবক্স): কোনো আসল টাকা কাটা হবে না।</Alert>
        ) : null}
        <p className="flex items-center gap-2 text-xs text-slate-500">
          <Lock className="h-3.5 w-3.5 shrink-0 text-[#1566b8]" />
          কার্ড, পিন বা ওটিপি শুধু SSLCommerz-এর পেজে দিন; ProAssist এসব তথ্য দেখে বা সংরক্ষণ করে না।
        </p>
      </div>
    </section>
  );
}

export function CheckoutPolicyConsent({
  checked,
  disabled,
  locale = 'bn',
  onChange,
  className,
}: {
  checked: boolean;
  disabled?: boolean;
  locale?: 'bn' | 'en';
  onChange: (checked: boolean) => void;
  className?: string;
}) {
  const linkClass = 'font-semibold text-[#1566b8] underline underline-offset-2 hover:text-[#0a2f5b]';
  return (
    <label className={`flex cursor-pointer items-start gap-2.5 text-xs leading-relaxed text-slate-600 ${className ?? ''}`}>
      <input
        type="checkbox"
        required
        checked={checked}
        disabled={disabled}
        onChange={(e) => onChange(e.target.checked)}
        className="mt-0.5 h-4 w-4 shrink-0 accent-[#1566b8]"
      />
      <span>
        {locale === 'en' ? (
          <>
            I have read and agree to the{' '}
            <Link href="/terms" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              Terms &amp; Conditions
            </Link>
            ,{' '}
            <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              Privacy Policy
            </Link>
            , and{' '}
            <Link href="/refund-policy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              Return &amp; Refund Policy
            </Link>
            .
          </>
        ) : (
          <>
            আমি{' '}
            <Link href="/terms" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              শর্তাবলী (Terms &amp; Conditions)
            </Link>
            ,{' '}
            <Link href="/privacy-policy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              গোপনীয়তা নীতি (Privacy Policy)
            </Link>{' '}
            এবং{' '}
            <Link href="/refund-policy" target="_blank" rel="noopener noreferrer" onClick={(e) => e.stopPropagation()} className={linkClass}>
              রিটার্ন ও রিফান্ড নীতি (Return &amp; Refund Policy)
            </Link>{' '}
            পড়েছি এবং সম্মত আছি।
          </>
        )}
      </span>
    </label>
  );
}

export function SslcommerzPayAside({
  total,
  checkout,
  onCancel,
}: {
  total: number;
  checkout: ReturnType<typeof useSslcommerzCheckout>;
  onCancel: () => void;
}) {
  const [agreed, setAgreed] = useState(false);
  const { busy, verifying, error, notice, start, config } = checkout;
  const unavailable = config != null && !config.enabled;
  return (
    <aside className="rounded-2xl border border-[#c5dff6] bg-white p-6 shadow-xs">
      <h2 className="text-base font-bold text-[#0a2f5b]">পেমেন্ট নিশ্চিত করুন</h2>
      <div className="mt-3 flex items-baseline justify-between border-b border-[#eef4f9] pb-3">
        <span className="text-sm text-slate-500">মোট প্রদেয়</span>
        <span className="text-2xl font-extrabold text-[#1566b8]">{formatBdt(total)}</span>
      </div>

      <CheckoutPolicyConsent
        checked={agreed}
        disabled={busy || verifying}
        onChange={setAgreed}
        className="mt-4 rounded-xl border border-[#d7e4ee] bg-[#f8fbff] p-3"
      />

      {verifying ? (
        <Alert variant="info" className="mt-4">
          আপনার পেমেন্ট নিশ্চিত করা হচ্ছে…
        </Alert>
      ) : null}
      {notice ? <Alert variant="warning" className="mt-4">{notice}</Alert> : null}
      {error ? <Alert variant="error" className="mt-4">{error}</Alert> : null}
      {unavailable ? (
        <Alert variant="warning" className="mt-4">
          অনলাইন পেমেন্ট এই মুহূর্তে চালু নেই। কিছুক্ষণ পর আবার চেষ্টা করুন।
        </Alert>
      ) : null}

      <div className="mt-5 space-y-2.5">
        <Button
          type="button"
          disabled={busy || verifying || !agreed || unavailable}
          onClick={() => void start()}
          className="h-11 w-full gap-2 rounded-xl bg-[#1566b8] text-sm font-semibold text-white hover:bg-[#0f5294]"
        >
          {busy || verifying ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShieldCheck className="h-4 w-4" />}
          {busy ? 'পেমেন্ট পেজ খোলা হচ্ছে…' : `${formatBdt(total)} পরিশোধ করুন`}
        </Button>
        <button
          type="button"
          disabled={busy || verifying}
          onClick={onCancel}
          className="block w-full py-2 text-center text-xs font-semibold text-slate-500 hover:text-[#0a2f5b]"
        >
          বাতিল করে ফিরে যান
        </button>
      </div>

      <p className="mt-4 text-[11px] leading-relaxed text-slate-400">
        পেমেন্টের পর রসিদ ও বর্তমান অবস্থা ‘আমার কোর্স’ পেমেন্ট ইতিহাসে সংরক্ষিত থাকবে।
      </p>
    </aside>
  );
}
