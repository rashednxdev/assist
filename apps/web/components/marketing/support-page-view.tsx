'use client';

import { useCallback, useMemo, useState } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  Check,
  ChevronDown,
  MapPin,
  MessageCircle,
  MessageSquareText,
  Phone,
  Search,
} from 'lucide-react';
import { supportWhatsAppHref } from '@/lib/contact';
import type { LandingLocale } from '@/lib/landing-i18n';
import { getPublicShellLabels, getSupportPageContent } from '@/lib/legal-pages-content';
import { PublicPageShell, type PublicPageMeta } from '@/components/marketing/public-page-shell';
import { cn } from '@/lib/utils';

const HELPLINE_TEL = 'tel:01866738860';

function SupportInner({ locale }: { locale: LandingLocale }) {
  const content = getSupportPageContent(locale);
  const labels = getPublicShellLabels(locale);
  const [query, setQuery] = useState('');

  const filteredFaqs = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return content.faqs;
    return content.faqs.filter(
      (f) => f.question.toLowerCase().includes(q) || f.answer.toLowerCase().includes(q),
    );
  }, [content.faqs, query]);

  const policyLinks = [
    {
      href: '/terms',
      title: labels.navLabels.terms,
      description: content.policyDescriptions.terms,
    },
    {
      href: '/privacy-policy',
      title: labels.navLabels.privacy,
      description: content.policyDescriptions.privacy,
    },
    {
      href: '/refund-policy',
      title: labels.navLabels.refund,
      description: content.policyDescriptions.refund,
    },
  ] as const;

  return (
    <div>
      <section className="grid gap-10 border-b border-slate-200 pb-14 md:grid-cols-3">
        {content.channels.map((ch) => {
          const isWhatsapp = ch.key === 'whatsapp';
          const isPhone = ch.key === 'phone';
          const Icon = isWhatsapp ? MessageCircle : isPhone ? Phone : MessageSquareText;

          return (
            <div
              key={ch.key}
              className={cn(
                'flex flex-col pt-6',
                isWhatsapp ? 'border-t-2 border-[#1566b8]' : 'border-t border-slate-200',
              )}
            >
              <div className="flex items-center gap-2 text-[#1566b8]">
                <Icon className="h-4 w-4 shrink-0" />
                <h2 className="text-base font-bold text-[#0a2f5b]">{ch.title}</h2>
              </div>
              <p className="mt-2.5 text-sm leading-relaxed text-slate-600">{ch.subtitle}</p>
              <p className="mt-5 text-lg font-extrabold tracking-tight text-[#0a2f5b]">
                {ch.value}
              </p>
              <p className="mt-0.5 text-xs text-slate-400">{ch.meta}</p>

              <div className="mt-auto pt-5">
                {isWhatsapp ? (
                  <a
                    href={supportWhatsAppHref('Hello ProAssist Support, I need assistance with: ')}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1566b8] hover:underline"
                  >
                    {ch.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ) : isPhone ? (
                  <a
                    href={HELPLINE_TEL}
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1566b8] hover:underline"
                  >
                    {ch.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <Link
                    href="/user-questions"
                    className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1566b8] hover:underline"
                  >
                    {ch.ctaLabel}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>
            </div>
          );
        })}
      </section>

      <section className="grid gap-12 border-b border-slate-200 py-14 lg:grid-cols-[1fr_1.25fr] lg:items-start">
        <div className="space-y-8">
          <div className="border-l-[3px] border-[#2bb5d8] pl-5">
            <h2 className="text-lg font-bold tracking-tight text-[#0a2f5b]">
              {content.hoursTitle}
            </h2>
            <p className="mt-2.5 text-base font-semibold text-[#1566b8]">{content.hoursValue}</p>
            <p className="mt-3 text-[15px] leading-7 text-slate-600">{content.hoursNote}</p>
          </div>

          <div className="border-l-[3px] border-[#1566b8] pl-5">
            <h2 className="flex items-center gap-2 text-lg font-bold tracking-tight text-[#0a2f5b]">
              <MapPin className="h-4 w-4 shrink-0 text-[#1566b8]" />
              {content.addressTitle}
            </h2>
            <p className="mt-2 text-[15px] font-medium leading-7 text-slate-700">
              {content.addressValue}
            </p>
          </div>
        </div>

        <div>
          <h2 className="text-lg font-bold tracking-tight text-[#0a2f5b]">
            {content.checklistTitle}
          </h2>
          <p className="mt-1.5 text-sm text-slate-500">{content.checklistSubtitle}</p>
          <ul className="mt-5 divide-y divide-slate-100 border-t border-slate-100">
            {content.checklistItems.map((item) => (
              <li key={item} className="flex items-start gap-3 py-3 text-sm leading-6 text-slate-600">
                <Check className="mt-1 h-4 w-4 shrink-0 text-[#1566b8]" strokeWidth={2.5} />
                <span>{item}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>

      <section className="grid gap-10 border-b border-slate-200 py-14 lg:grid-cols-[320px_minmax(0,1fr)] lg:gap-16">
        <div className="lg:sticky lg:top-28 lg:self-start">
          <h2 className="text-xl font-bold tracking-tight text-[#0a2f5b]">{content.faqTitle}</h2>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{content.faqSubtitle}</p>

          <label className="relative mt-6 block w-full">
            <Search className="pointer-events-none absolute left-0 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={content.searchPlaceholder}
              aria-label={content.searchPlaceholder}
              className="w-full border-b border-slate-300 bg-transparent py-2 pl-6 text-sm text-[#0a2f5b] placeholder:text-slate-400 focus:border-[#1566b8] focus:outline-none"
            />
          </label>
        </div>

        <div>
          {filteredFaqs.length === 0 ? (
            <p className="border-l-2 border-slate-300 pl-4 text-sm text-slate-500">
              {content.noFaqResults}
            </p>
          ) : (
            <div className="divide-y divide-slate-200 border-t border-slate-200">
              {filteredFaqs.map((faq) => (
                <details key={faq.question} className="group py-4.5">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-left text-[15px] font-semibold text-[#0a2f5b] transition hover:text-[#1566b8]">
                    <span>{faq.question}</span>
                    <ChevronDown className="h-4 w-4 shrink-0 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
                  </summary>
                  <p className="mt-3 text-sm leading-7 text-slate-600">{faq.answer}</p>
                </details>
              ))}
            </div>
          )}
        </div>
      </section>

      <section className="pt-14">
        <h2 className="text-lg font-bold tracking-tight text-[#0a2f5b]">
          {content.policiesTitle}
        </h2>
        <p className="mt-1 text-sm text-slate-500">{content.policiesSubtitle}</p>

        <div className="mt-8 grid gap-8 md:grid-cols-3">
          {policyLinks.map((p) => (
            <div key={p.href} className="flex flex-col border-t border-slate-200 pt-5">
              <h3 className="text-base font-bold text-[#0a2f5b]">{p.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{p.description}</p>
              <div className="mt-auto pt-4">
                <Link
                  href={p.href}
                  className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#1566b8] hover:underline"
                >
                  {content.readPolicyCta}
                  <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}

export function SupportPageView() {
  const getMeta = useCallback((locale: LandingLocale): PublicPageMeta => {
    const content = getSupportPageContent(locale);
    return {
      badge: content.badge,
      title: content.title,
      subtitle: content.subtitle,
      updatedLabel: content.updatedLabel,
    };
  }, []);

  return (
    <PublicPageShell activePage="support" getMeta={getMeta}>
      {(locale) => <SupportInner locale={locale} />}
    </PublicPageShell>
  );
}
