'use client';

import { useMemo } from 'react';
import Link from 'next/link';
import { BrandMark } from '@/components/brand/brand-mark';
import { WEB_REGISTRATION_OPEN } from '@/lib/registration';
import { landingCopy, type LandingLocale } from '@/lib/landing-i18n';
import { cn } from '@/lib/utils';

const LOGIN = '/login';
const START = WEB_REGISTRATION_OPEN ? '/register' : '/login';

function LangToggle({
  locale,
  onChange,
  bnLabel,
  enLabel,
}: {
  locale: LandingLocale;
  onChange: (next: LandingLocale) => void;
  bnLabel: string;
  enLabel: string;
}) {
  return (
    <div
      className="inline-flex overflow-hidden rounded-full border border-[#c5d4e4] bg-white p-0.5 text-xs font-bold"
      role="group"
      aria-label="Language"
    >
      {(
        [
          ['bn', bnLabel],
          ['en', enLabel],
        ] as const
      ).map(([code, label]) => (
        <button
          key={code}
          type="button"
          onClick={() => onChange(code)}
          aria-pressed={locale === code}
          className={cn(
            'rounded-full px-3 py-1.5 transition',
            locale === code ? 'bg-[#0a2f5b] text-white' : 'text-slate-500 hover:text-[#0a2f5b]',
          )}
        >
          {label}
        </button>
      ))}
    </div>
  );
}

export function PublicHeader({
  locale,
  onLocaleChange,
  isHome = false,
}: {
  locale: LandingLocale;
  onLocaleChange: (next: LandingLocale) => void;
  isHome?: boolean;
}) {
  const t = useMemo(() => landingCopy(locale), [locale]);
  const prefix = isHome ? '' : '/';

  const nav = [
    { href: `${prefix}#courses`, label: t.navCourse },
    { href: `${prefix}#features`, label: t.navRules },
    { href: `${prefix}#exams`, label: t.navExam },
    { href: `${prefix}#subscription`, label: t.navSubscription },
  ] as const;

  return (
    <header className="sticky top-0 z-20 border-b border-[#e2ebf3] bg-white/95 backdrop-blur">
      <div className="mx-auto flex max-w-6xl items-center gap-3 px-4 py-3 sm:px-6">
        <Link href="/" className="shrink-0">
          <BrandMark />
        </Link>

        <nav className="ml-6 hidden items-center gap-7 text-sm font-semibold text-slate-600 lg:flex">
          {nav.map((item) => (
            <a key={item.label} href={item.href} className="transition hover:text-[#1566b8]">
              {item.label}
            </a>
          ))}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          <LangToggle
            locale={locale}
            onChange={onLocaleChange}
            bnLabel={t.langBn}
            enLabel={t.langEn}
          />
          <a
            href={LOGIN}
            className="hidden rounded-lg border border-[#c5d4e4] bg-white px-4 py-2 text-sm font-semibold text-[#0a2f5b] transition hover:border-[#1566b8] sm:inline-flex"
          >
            {t.login}
          </a>
          <a
            href={START}
            className="rounded-lg bg-[#0a2f5b] px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-[#123f75] sm:px-4"
          >
            {t.getStarted}
          </a>
        </div>
      </div>

      <nav className="flex gap-1.5 overflow-x-auto border-t border-[#edf2f7] px-4 py-2 lg:hidden">
        {nav.map((item) => (
          <a
            key={item.label}
            href={item.href}
            className="shrink-0 rounded-full bg-[#eaf3fc] px-3 py-1.5 text-xs font-semibold text-[#0a2f5b]"
          >
            {item.label}
          </a>
        ))}
        <a
          href={LOGIN}
          className="shrink-0 rounded-full border border-[#c5d4e4] px-3 py-1.5 text-xs font-semibold text-[#0a2f5b] sm:hidden"
        >
          {t.login}
        </a>
      </nav>
    </header>
  );
}

export function PublicFooter({ locale }: { locale: LandingLocale }) {
  const t = useMemo(() => landingCopy(locale), [locale]);

  return (
    <footer className="bg-[#0a2f5b] text-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
        <Link href="/" className="shrink-0">
          <BrandMark tone="white" />
        </Link>
        <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
          {[
            { label: t.footerAbout, href: '/about-us' },
            { label: t.footerSupport, href: '/support' },
            { label: t.footerTerms, href: '/terms' },
            { label: t.footerPrivacy, href: '/privacy-policy' },
            { label: t.footerRefund, href: '/refund-policy' },
          ].map((item) => (
            <Link key={item.href} href={item.href} className="hover:text-white">
              {item.label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto max-w-6xl border-t border-white/15 px-4 py-4 sm:px-6">
        <a
          target="_blank"
          rel="noopener noreferrer"
          href="https://www.sslcommerz.com/"
          title="SSLCommerz"
          className="block rounded-xl bg-white p-2 sm:p-2.5"
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="https://securepay.sslcommerz.com/public/image/SSLCommerz-Pay-With-logo-All-Size-01.png"
            alt="SSLCommerz Payment Methods"
            loading="lazy"
            className="mx-auto h-auto w-full max-w-4xl"
          />
        </a>
      </div>
      <div className="mx-auto max-w-6xl space-y-1.5 border-t border-white/15 px-4 py-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-1 text-xs text-white/75">
          <p>{t.footerAddress}</p>
          <p className="font-medium">{t.footerTradeLicense}</p>
        </div>
        <p className="text-xs text-white/60">{t.footerNote}</p>
      </div>
    </footer>
  );
}
