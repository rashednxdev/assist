'use client';

import { useCallback, useEffect, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import type { TermsRecord } from '@ibas/shared-types';
import { apiFetch } from '@/lib/api-client';
import type { LandingLocale } from '@/lib/landing-i18n';
import {
  getLegalDocContent,
  getPublicShellLabels,
  type LegalDocKey,
} from '@/lib/legal-pages-content';
import { PublicPageShell, type PublicPageMeta } from '@/components/marketing/public-page-shell';
import { cn } from '@/lib/utils';

function LegalDocumentInner({
  pageKey,
  locale,
  publishedTerms,
}: {
  pageKey: LegalDocKey;
  locale: LandingLocale;
  publishedTerms: TermsRecord | null;
}) {
  const doc = getLegalDocContent(locale, pageKey);
  const labels = getPublicShellLabels(locale);
  const [activeId, setActiveId] = useState<string>(doc.sections[0]?.id ?? '');

  useEffect(() => {
    setActiveId(doc.sections[0]?.id ?? '');
    if (typeof window === 'undefined' || !('IntersectionObserver' in window)) return;

    const elements = doc.sections
      .map((s) => document.getElementById(s.id))
      .filter((el): el is HTMLElement => el !== null);
    if (elements.length === 0) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((e) => e.isIntersecting)
          .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
        if (visible[0]?.target.id) {
          setActiveId(visible[0].target.id);
        }
      },
      { rootMargin: '-96px 0px -65% 0px', threshold: 0 },
    );

    for (const el of elements) observer.observe(el);
    return () => observer.disconnect();
  }, [doc.sections]);

  return (
    <div className="grid gap-12 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-16">
      <div className="min-w-0 max-w-3xl">
        <details className="group mb-8 border-b border-slate-200 pb-4 lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between text-xs font-semibold uppercase tracking-[0.1em] text-slate-500">
            <span>{labels.quickJump}</span>
            <ChevronDown className="h-4 w-4 text-slate-400 transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <ul className="mt-3 space-y-2 border-l border-slate-200 pl-3.5 text-sm">
            {doc.sections.map((section) => (
              <li key={section.id}>
                <a href={`#${section.id}`} className="text-slate-600 hover:text-[#0a2f5b]">
                  {section.title}
                </a>
              </li>
            ))}
          </ul>
        </details>

        <p className="border-l-[3px] border-[#1566b8] pl-5 text-[15.5px] leading-7 text-slate-700">
          {doc.summary}
        </p>

        {doc.highlights && doc.highlights.length > 0 ? (
          <dl className="mt-8 grid gap-6 border-y border-slate-200 py-5 sm:grid-cols-3">
            {doc.highlights.map((row) => (
              <div key={row.label}>
                <dt className="text-xs font-medium text-slate-400">{row.label}</dt>
                <dd className="mt-1 text-sm font-semibold text-[#0a2f5b]">{row.value}</dd>
              </div>
            ))}
          </dl>
        ) : null}

        <div className="mt-10 divide-y divide-slate-100">
          {doc.sections.map((section) => (
            <section
              key={section.id}
              id={section.id}
              className="scroll-mt-28 py-8 first:pt-0"
            >
              <h2 className="text-lg font-bold tracking-tight text-[#0a2f5b] sm:text-xl">
                {section.title}
              </h2>

              <div className="mt-3 space-y-3.5 text-[15px] leading-7 text-slate-600">
                {section.paragraphs.map((para, pIdx) => (
                  <p key={pIdx}>{para}</p>
                ))}
              </div>

              {section.bullets && section.bullets.length > 0 ? (
                <ul className="mt-4 list-disc space-y-2.5 pl-5 text-[15px] leading-7 text-slate-600 marker:text-[#1566b8]">
                  {section.bullets.map((bullet, bIdx) => (
                    <li key={bIdx}>{bullet}</li>
                  ))}
                </ul>
              ) : null}

              {section.note ? (
                <p className="mt-5 border-l-[3px] border-[#0a2f5b] bg-[#f4f8fc] py-3 pl-4 pr-4 text-sm leading-7 text-slate-700">
                  {section.note}
                </p>
              ) : null}
            </section>
          ))}
        </div>

        {pageKey === 'terms' && publishedTerms && publishedTerms.sections.length > 0 ? (
          <section className="mt-10 border-t border-slate-200 pt-10">
            <h2 className="text-xl font-bold tracking-tight text-[#0a2f5b]">
              {publishedTerms.header || labels.adminTermsTitle}
            </h2>
            <p className="mt-1.5 text-xs text-slate-500">
              {labels.adminTermsSubtitle}
              {publishedTerms.updated_at
                ? ` · ${labels.adminTermsUpdated}: ${new Date(
                    publishedTerms.updated_at,
                  ).toLocaleDateString(locale === 'bn' ? 'bn-BD' : 'en-US', {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  })}`
                : ''}
            </p>

            <div className="mt-6 divide-y divide-slate-100">
              {publishedTerms.sections.map((section, idx) => (
                <div key={idx} className="py-6 first:pt-2">
                  {section.title?.trim() ? (
                    <h3 className="text-base font-bold text-[#0a2f5b]">{section.title}</h3>
                  ) : null}
                  {section.details?.trim() ? (
                    <p className="mt-2 whitespace-pre-line text-[15px] leading-7 text-slate-600">
                      {section.details}
                    </p>
                  ) : null}
                  {section.note?.trim() ? (
                    <p className="mt-3 border-l-2 border-slate-300 py-1 pl-4 whitespace-pre-line text-sm leading-7 text-slate-600">
                      {section.note}
                    </p>
                  ) : null}
                  {section.subsections && section.subsections.length > 0 ? (
                    <div className="mt-4 space-y-4 border-l border-slate-200 pl-4">
                      {section.subsections.map((sub, sIdx) => (
                        <div key={sIdx}>
                          {sub.subtitle?.trim() ? (
                            <p className="text-sm font-semibold text-[#0a2f5b]">{sub.subtitle}</p>
                          ) : null}
                          {sub.details?.trim() ? (
                            <p className="mt-1 whitespace-pre-line text-sm leading-7 text-slate-600">
                              {sub.details}
                            </p>
                          ) : null}
                          {sub.note?.trim() ? (
                            <p className="mt-1 whitespace-pre-line text-xs leading-6 text-slate-500">
                              {sub.note}
                            </p>
                          ) : null}
                        </div>
                      ))}
                    </div>
                  ) : null}
                </div>
              ))}
            </div>
          </section>
        ) : null}
      </div>

      <aside className="hidden lg:sticky lg:top-28 lg:block lg:self-start">
        <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-slate-400">
          {labels.quickJump}
        </p>
        <nav aria-label={labels.quickJump} className="mt-4">
          <ul className="space-y-1">
            {doc.sections.map((section) => {
              const isActive = activeId === section.id;
              return (
                <li key={section.id}>
                  <a
                    href={`#${section.id}`}
                    className={cn(
                      'block border-l-2 py-1.5 pl-3.5 text-sm leading-snug transition',
                      isActive
                        ? 'border-[#1566b8] font-semibold text-[#0a2f5b]'
                        : 'border-slate-200 text-slate-500 hover:border-slate-300 hover:text-[#0a2f5b]',
                    )}
                  >
                    {section.title}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>
      </aside>
    </div>
  );
}

export function LegalDocumentView({ pageKey }: { pageKey: LegalDocKey }) {
  const [publishedTerms, setPublishedTerms] = useState<TermsRecord | null>(null);

  useEffect(() => {
    if (pageKey !== 'terms') return;
    let active = true;
    apiFetch<{ data: TermsRecord }>('/terms')
      .then((res) => {
        if (active) setPublishedTerms(res.data);
      })
      .catch(() => {
        /* Fallback cleanly to static bilingual terms if API is unreachable */
      });
    return () => {
      active = false;
    };
  }, [pageKey]);

  const getMeta = useCallback(
    (locale: LandingLocale): PublicPageMeta => {
      const doc = getLegalDocContent(locale, pageKey);
      return {
        badge: doc.badge,
        title: doc.title,
        subtitle: doc.subtitle,
        updatedLabel: doc.updatedLabel,
      };
    },
    [pageKey],
  );

  return (
    <PublicPageShell activePage={pageKey} getMeta={getMeta} showHelpBand>
      {(locale) => (
        <LegalDocumentInner
          pageKey={pageKey}
          locale={locale}
          publishedTerms={publishedTerms}
        />
      )}
    </PublicPageShell>
  );
}
