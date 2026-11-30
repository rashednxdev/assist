'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import { ArrowRight, ChevronRight, MessageCircle, Phone } from 'lucide-react';
import { PublicFooter, PublicHeader } from '@/components/marketing/public-chrome';
import { supportWhatsAppHref } from '@/lib/contact';
import {
  readLandingLocale,
  writeLandingLocale,
  type LandingLocale,
} from '@/lib/landing-i18n';
import { getPublicShellLabels, type PublicInfoPageKey } from '@/lib/legal-pages-content';

export interface PublicPageMeta {
  badge: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
}

export function PublicPageShell({
  activePage,
  getMeta,
  showHelpBand = false,
  children,
}: {
  activePage: PublicInfoPageKey;
  getMeta: (locale: LandingLocale) => PublicPageMeta;
  showHelpBand?: boolean;
  children: (locale: LandingLocale) => ReactNode;
}) {
  const [locale, setLocale] = useState<LandingLocale>('bn');
  const labels = useMemo(() => getPublicShellLabels(locale), [locale]);
  const meta = useMemo(() => getMeta(locale), [getMeta, locale]);

  useEffect(() => {
    setLocale(readLandingLocale());
  }, []);

  useEffect(() => {
    document.documentElement.lang = locale;
  }, [locale]);

  function changeLocale(next: LandingLocale) {
    setLocale(next);
    writeLandingLocale(next);
  }

  return (
    <div className="flex min-h-screen flex-col bg-white text-[#0a2f5b]">
      <PublicHeader locale={locale} onLocaleChange={changeLocale} />

      <section className="border-b border-[#e2ebf3] bg-[#f4f8fc]">
        <div className="mx-auto max-w-6xl px-4 py-10 sm:px-6 sm:py-14">
          <nav
            aria-label="Breadcrumb"
            className="flex items-center gap-1.5 text-xs font-medium text-slate-400"
          >
            <Link href="/" className="transition hover:text-[#0a2f5b]">
              {labels.homeBreadcrumb}
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-slate-300" aria-hidden />
            <span className="text-[#1566b8]">{labels.navLabels[activePage]}</span>
          </nav>

          <h1 className="mt-3 text-3xl font-extrabold leading-tight tracking-tight text-[#0a2f5b] sm:text-4xl">
            {meta.title}
          </h1>
          <p className="mt-3 max-w-2xl text-base leading-relaxed text-slate-600 sm:text-[17px]">
            {meta.subtitle}
          </p>
          <p className="mt-4 text-xs font-medium text-slate-500">{meta.updatedLabel}</p>
        </div>
      </section>

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-12 sm:px-6 sm:py-16">
        {children(locale)}
      </main>

      {showHelpBand ? (
        <section className="border-t border-slate-200 bg-[#f8fbff]">
          <div className="mx-auto grid max-w-6xl gap-8 px-4 py-12 sm:px-6 sm:py-14 lg:grid-cols-[1.25fr_auto] lg:items-center">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#1566b8]">
                {labels.helpEyebrow}
              </p>
              <h2 className="mt-2 text-xl font-bold tracking-tight text-[#0a2f5b] sm:text-2xl">
                {labels.needHelpTitle}
              </h2>
              <p className="mt-2.5 max-w-xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
                {labels.needHelpBody}
              </p>
              <p className="mt-3 text-xs text-slate-400">{labels.helpHours}</p>
            </div>

            <div className="flex flex-col items-start gap-3 lg:items-end">
              <div className="flex flex-wrap gap-3">
                <Link
                  href="/support"
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0a2f5b] px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-[#123f75]"
                >
                  {labels.supportPageCta}
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <a
                  href={supportWhatsAppHref()}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-2 rounded-lg border border-[#c5d4e4] bg-white px-5 py-2.5 text-sm font-semibold text-[#0a2f5b] transition hover:border-[#1566b8] hover:text-[#1566b8]"
                >
                  <MessageCircle className="h-4 w-4 text-[#1566b8]" />
                  {labels.whatsappCta}
                </a>
              </div>
              <a
                href="tel:01866738860"
                className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition hover:text-[#0a2f5b]"
              >
                <Phone className="h-3.5 w-3.5 text-slate-400" />
                <span>{labels.helplineLabel}</span>
                <span className="font-semibold text-[#0a2f5b]">01866 738 860</span>
              </a>
            </div>
          </div>
        </section>
      ) : null}

      <PublicFooter locale={locale} />
    </div>
  );
}
