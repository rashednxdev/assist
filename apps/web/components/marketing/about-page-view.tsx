'use client';

import { useCallback } from 'react';
import { BookOpen, Calculator, ClipboardCheck, Video } from 'lucide-react';
import type { LandingLocale } from '@/lib/landing-i18n';
import { getAboutPageContent, type AboutPillar } from '@/lib/legal-pages-content';
import { PublicPageShell, type PublicPageMeta } from '@/components/marketing/public-page-shell';

const PILLAR_ICONS: Record<AboutPillar['icon'], typeof BookOpen> = {
  rules: BookOpen,
  exams: ClipboardCheck,
  live: Video,
  calc: Calculator,
};

function AboutInner({ locale }: { locale: LandingLocale }) {
  const content = getAboutPageContent(locale);

  return (
    <div>
      <section className="grid gap-8 border-b border-slate-200 pb-14 lg:grid-cols-[340px_minmax(0,1fr)] lg:items-start lg:gap-16">
        <h2 className="text-xl font-bold leading-snug tracking-tight text-[#0a2f5b] sm:text-2xl">
          {content.missionHeading}
        </h2>
        <div className="space-y-4 text-[15.5px] leading-[1.8] text-slate-600">
          {content.missionParagraphs.map((para, idx) => (
            <p key={idx}>{para}</p>
          ))}
        </div>
      </section>

      <dl className="grid gap-8 border-b border-slate-200 py-12 sm:grid-cols-2 lg:grid-cols-4">
        {content.facts.map((fact) => (
          <div key={fact.label} className="border-t-2 border-[#1566b8]/30 pt-4">
            <dt className="text-xs font-semibold uppercase tracking-[0.1em] text-slate-400">
              {fact.label}
            </dt>
            <dd className="mt-2 text-lg font-bold text-[#0a2f5b]">{fact.value}</dd>
          </div>
        ))}
      </dl>

      <section className="grid gap-10 border-b border-slate-200 py-14 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
        <div>
          <h2 className="text-xl font-bold tracking-tight text-[#0a2f5b] sm:text-2xl">
            {content.pillarsHeading}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-slate-500">{content.pillarsSubtitle}</p>
        </div>

        <div className="grid gap-x-10 gap-y-10 sm:grid-cols-2">
          {content.pillars.map((pillar) => {
            const Icon = PILLAR_ICONS[pillar.icon];
            return (
              <div key={pillar.title} className="border-t border-slate-200 pt-5">
                <div className="flex items-center gap-2.5 text-[#1566b8]">
                  <Icon className="h-4 w-4 shrink-0" />
                  <h3 className="text-base font-bold text-[#0a2f5b]">{pillar.title}</h3>
                </div>
                <p className="mt-2.5 text-[15px] leading-7 text-slate-600">
                  {pillar.description}
                </p>
              </div>
            );
          })}
        </div>
      </section>

      <section className="border-b border-slate-200 py-14">
        <h2 className="text-xl font-bold tracking-tight text-[#0a2f5b] sm:text-2xl">
          {content.principlesHeading}
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">{content.principlesSubtitle}</p>

        <div className="mt-10 grid gap-10 md:grid-cols-3">
          {content.principles.map((item) => (
            <div key={item.title} className="border-t border-slate-200 pt-5">
              <h3 className="text-base font-bold text-[#0a2f5b]">{item.title}</h3>
              <p className="mt-2 text-sm leading-7 text-slate-600">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="border-b border-slate-200 py-14">
        <h2 className="text-xl font-bold tracking-tight text-[#0a2f5b] sm:text-2xl">
          {content.teamHeading}
        </h2>
        <p className="mt-1.5 text-sm text-slate-500">{content.teamSubtitle}</p>

        <div className="mt-10 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
          {content.team.map((member) => (
            <article
              key={member.name}
              className="group overflow-hidden rounded-2xl border border-slate-200 bg-white transition hover:border-[#1566b8]/40 hover:shadow-md"
            >
              <div className="aspect-square w-full overflow-hidden bg-gradient-to-b from-[#f3f7fb] to-[#e6eff8]">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={member.image}
                  alt={`${member.name} — ${member.role}`}
                  loading="lazy"
                  className="h-full w-full object-cover object-top transition duration-300 group-hover:scale-[1.03]"
                />
              </div>
              <div className="p-4">
                <h3 className="text-base font-bold text-[#0a2f5b]">{member.name}</h3>
                <p className="mt-0.5 text-xs font-semibold uppercase tracking-[0.06em] text-[#1566b8]">
                  {member.role}
                </p>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-8 pt-14 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
        <h2 className="text-lg font-bold tracking-tight text-[#0a2f5b]">{content.studioTitle}</h2>
        <div className="space-y-4 border-l-[3px] border-[#1566b8] pl-5">
          <p className="text-[15px] leading-7 text-slate-600">{content.studioBody}</p>
          <p className="text-sm font-semibold text-[#0a2f5b]">
            <span className="text-slate-500">{content.tradeLicenseLabel}:</span>{' '}
            <span className="font-mono tracking-tight">{content.tradeLicenseNumber}</span>
          </p>
        </div>
      </section>
    </div>
  );
}

export function AboutPageView() {
  const getMeta = useCallback((locale: LandingLocale): PublicPageMeta => {
    const content = getAboutPageContent(locale);
    return {
      badge: content.badge,
      title: content.title,
      subtitle: content.subtitle,
      updatedLabel: content.updatedLabel,
    };
  }, []);

  return (
    <PublicPageShell activePage="about" getMeta={getMeta} showHelpBand>
      {(locale) => <AboutInner locale={locale} />}
    </PublicPageShell>
  );
}
