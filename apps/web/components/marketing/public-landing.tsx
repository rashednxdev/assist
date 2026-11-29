'use client';

import { useEffect, useMemo, useState, type ReactNode } from 'react';
import Link from 'next/link';
import {
  ArrowRight,
  BookOpen,
  Calculator,
  CalendarDays,
  Check,
  ChevronRight,
  ClipboardCheck,
  Library,
  Video,
} from 'lucide-react';
import { BrandMark } from '@/components/brand/brand-mark';
import { WEB_REGISTRATION_OPEN } from '@/lib/registration';
import {
  landingCopy,
  readLandingLocale,
  writeLandingLocale,
  type LandingLocale,
} from '@/lib/landing-i18n';
import { cn } from '@/lib/utils';

const LOGIN = '/login';
const START = WEB_REGISTRATION_OPEN ? '/register' : '/login';
const PACKAGES = '/packages';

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

function HeroArt() {
  return (
    <div className="grid h-72 w-full grid-cols-[1.15fr_1fr] grid-rows-2 gap-3 sm:h-80 lg:h-[22rem]" aria-hidden>
      <div className="row-span-2 flex items-center justify-center rounded-[1.75rem] bg-[#1566b8]">
        <div className="h-24 w-24 rounded-full bg-[#9cc8ef] sm:h-28 sm:w-28" />
      </div>
      <div className="rounded-[1.75rem] bg-[#2bb5d8]" />
      <div className="flex items-end rounded-[1.75rem] bg-[#cfe3f7] p-5">
        <div className="flex flex-wrap gap-1.5">
          {Array.from({ length: 8 }).map((_, i) => (
            <span key={i} className="h-2.5 w-2.5 rounded-full bg-[#2bb5d8]" />
          ))}
        </div>
      </div>
    </div>
  );
}

function SectionHeading({ title, action }: { title: string; action?: ReactNode }) {
  return (
    <div className="flex items-end justify-between gap-4">
      <h2 className="text-xl font-extrabold text-[#0a2f5b] sm:text-2xl">{title}</h2>
      {action}
    </div>
  );
}

export function PublicLanding() {
  const [locale, setLocale] = useState<LandingLocale>('bn');
  const t = useMemo(() => landingCopy(locale), [locale]);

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

  const nav = [
    { href: '#courses', label: t.navCourse },
    { href: '#features', label: t.navRules },
    { href: '#exams', label: t.navExam },
    { href: '#subscription', label: t.navSubscription },
  ] as const;

  const features = [
    { icon: Library, title: t.featPrepTitle, text: t.featPrepText },
    { icon: ClipboardCheck, title: t.featRulesTitle, text: t.featRulesText },
    { icon: Video, title: t.featLiveTitle, text: t.featLiveText },
    { icon: Calculator, title: t.featCalcTitle, text: t.featCalcText },
  ] as const;

  const courses = [
    { title: t.course1Title, meta: t.course1Meta, price: t.course1Price, dark: false },
    { title: t.course2Title, meta: t.course2Meta, price: t.course2Price, dark: false },
    { title: t.course3Title, meta: t.course3Meta, price: t.course3Price, dark: true },
  ] as const;

  const exams = [
    { title: t.exam1Title, sub: t.exam1Sub, when: t.exam1When, soon: true },
    { title: t.exam2Title, sub: t.exam2Sub, when: t.exam2When, soon: false },
    { title: t.exam3Title, sub: t.exam3Sub, when: t.exam3When, soon: false },
  ] as const;

  const subFeats = [t.subFeat1, t.subFeat2, t.subFeat3] as const;

  return (
    <div className="min-h-screen bg-white text-[#0a2f5b]">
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
            <LangToggle locale={locale} onChange={changeLocale} bnLabel={t.langBn} enLabel={t.langEn} />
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

      <main>
        <section className="bg-[#e8f1fa]">
          <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-12 sm:px-6 lg:grid-cols-[1.1fr_0.9fr] lg:gap-14 lg:py-16">
            <div>
              <p className="inline-flex rounded-md bg-[#0a2f5b] px-3 py-1 text-xs font-bold text-white">
                {t.heroBadge}
              </p>
              <h1 className="mt-5 text-3xl font-extrabold leading-[1.25] text-[#0a2f5b] sm:text-[2.75rem]">
                {t.heroTitle}
              </h1>
              <p className="mt-4 max-w-xl text-base leading-relaxed text-slate-600 sm:text-lg">{t.heroBody}</p>
              <div className="mt-7 flex flex-wrap gap-3">
                <a
                  href={START}
                  className="inline-flex items-center gap-2 rounded-lg bg-[#0a2f5b] px-5 py-3 text-sm font-bold text-white transition hover:bg-[#123f75]"
                >
                  {t.heroCta}
                  <ArrowRight className="h-4 w-4" />
                </a>
                <a
                  href="#features"
                  className="inline-flex items-center rounded-lg border border-[#9fbcd9] bg-white px-5 py-3 text-sm font-bold text-[#0a2f5b] transition hover:border-[#1566b8]"
                >
                  {t.heroSecondary}
                </a>
              </div>
              {t.heroNote ? <p className="mt-4 text-xs text-slate-500">{t.heroNote}</p> : null}
            </div>
            <HeroArt />
          </div>
        </section>

        <section id="features" className="scroll-mt-24 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <SectionHeading title={t.panelTitle} />
            <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {features.map((item) => (
                <div key={item.title} className="rounded-xl border border-[#e2ebf3] bg-white p-5">
                  <span className="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-[#e8f1fa] text-[#1566b8]">
                    <item.icon className="h-5 w-5" />
                  </span>
                  <p className="mt-4 font-bold text-[#0a2f5b]">{item.title}</p>
                  <p className="mt-1.5 text-sm leading-relaxed text-slate-500">{item.text}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section id="courses" className="scroll-mt-24 bg-[#f4f8fc]">
          <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
            <SectionHeading
              title={t.popularTitle}
              action={
                <a
                  href={LOGIN}
                  className="inline-flex items-center gap-0.5 text-sm font-semibold text-[#1566b8] hover:underline"
                >
                  {t.popularAll}
                  <ChevronRight className="h-4 w-4" />
                </a>
              }
            />
            <div className="mt-6 grid gap-5 md:grid-cols-3">
              {courses.map((course) => (
                <article
                  key={course.title}
                  className="flex flex-col overflow-hidden rounded-xl border border-[#e2ebf3] bg-white"
                >
                  <div
                    className={cn(
                      'flex h-36 items-center justify-center',
                      course.dark ? 'bg-[#0a2f5b]' : 'bg-[#d6e7f8]',
                    )}
                  >
                    {course.dark ? (
                      <Video className="h-11 w-11 text-[#9cc8ef]" strokeWidth={1.5} />
                    ) : (
                      <BookOpen className="h-11 w-11 text-[#1566b8]" strokeWidth={1.5} />
                    )}
                  </div>
                  <div className="flex flex-1 flex-col p-5">
                    <div className="flex flex-wrap gap-1.5 text-[11px] font-bold">
                      {course.dark ? (
                        <>
                          <span className="rounded bg-[#0a2f5b] px-2 py-0.5 text-white">{t.courseExamTag}</span>
                          <span className="inline-flex items-center gap-1 rounded bg-[#d9f3fa] px-2 py-0.5 text-[#0b7a96]">
                            <span className="h-1.5 w-1.5 rounded-full bg-[#2bb5d8]" />
                            {t.courseLiveBadge}
                          </span>
                        </>
                      ) : (
                        <>
                          <span className="rounded bg-[#eef2f6] px-2 py-0.5 text-slate-600">{t.courseTag}</span>
                          <span className="inline-flex items-center gap-1 rounded bg-[#e3f6ec] px-2 py-0.5 text-[#1b7f4b]">
                            <Check className="h-3 w-3" strokeWidth={3} />
                            {t.courseFreeTrial}
                          </span>
                        </>
                      )}
                    </div>
                    <h3 className="mt-3 text-lg font-bold leading-snug text-[#0a2f5b]">{course.title}</h3>
                    <p className="mb-5 mt-1 text-sm text-slate-500">{course.meta}</p>
                    <div className="mt-auto flex items-end justify-between gap-3 border-t border-[#eef2f6] pt-4">
                      <div>
                        <p className="text-xl font-extrabold text-[#0a2f5b]">{course.price}</p>
                        <p className="text-xs text-slate-500">{t.courseOneTime}</p>
                      </div>
                      <a
                        href={LOGIN}
                        className="rounded-lg border border-[#c5d4e4] px-4 py-2 text-sm font-semibold text-[#0a2f5b] transition hover:border-[#1566b8] hover:text-[#1566b8]"
                      >
                        {t.courseDetails}
                      </a>
                    </div>
                  </div>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section className="bg-[#f4f8fc] pb-14">
          <div className="mx-auto grid max-w-6xl gap-5 px-4 sm:px-6 lg:grid-cols-[1.25fr_1fr]">
            <div id="exams" className="scroll-mt-24 rounded-xl border border-[#e2ebf3] bg-white p-6">
              <h2 className="text-lg font-extrabold text-[#0a2f5b] sm:text-xl">{t.examsTitle}</h2>
              <ul className="mt-4 divide-y divide-[#eef2f6]">
                {exams.map((exam) => (
                  <li key={exam.title} className="flex items-center gap-3 py-3.5">
                    <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-[#e8f1fa] text-[#1566b8]">
                      <CalendarDays className="h-5 w-5" />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-bold text-[#0a2f5b]">{exam.title}</span>
                      <span className="block truncate text-xs text-slate-500">{exam.sub}</span>
                    </span>
                    <span
                      className={cn(
                        'shrink-0 rounded-full px-2.5 py-1 text-xs font-bold',
                        exam.soon ? 'bg-[#fdf0d5] text-[#a15c07]' : 'bg-[#e8f1fa] text-[#1566b8]',
                      )}
                    >
                      {exam.when}
                    </span>
                  </li>
                ))}
              </ul>
            </div>

            <div id="subscription" className="scroll-mt-24 rounded-xl bg-[#0a2f5b] p-6 text-white">
              <p className="inline-flex rounded bg-[#2bb5d8] px-2.5 py-0.5 text-xs font-bold text-[#0a2f5b]">
                {t.subTitle}
              </p>
              <p className="mt-4 flex flex-wrap items-baseline gap-x-2">
                <span className="text-4xl font-extrabold">{t.subPrice}</span>
                <span className="text-sm text-white/70">{t.subPer}</span>
              </p>
              <ul className="mt-5 space-y-3">
                {subFeats.map((feat) => (
                  <li key={feat} className="flex items-center gap-2.5 text-sm text-white/90">
                    <Check className="h-4 w-4 shrink-0 text-[#2bb5d8]" strokeWidth={3} />
                    {feat}
                  </li>
                ))}
              </ul>
              <a
                href={PACKAGES}
                className="mt-6 inline-flex w-full items-center justify-center rounded-lg bg-[#2bb5d8] px-4 py-3 text-sm font-extrabold text-[#0a2f5b] transition hover:bg-[#5ccbe6]"
              >
                {t.subCta}
              </a>
            </div>
          </div>
        </section>
      </main>

      <footer className="bg-[#0a2f5b] text-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-6 sm:px-6">
          <BrandMark tone="white" />
          <nav className="flex flex-wrap gap-x-6 gap-y-2 text-sm text-white/80">
            {[t.footerSupport, t.footerTerms, t.footerPrivacy, t.footerRefund].map((label) => (
              <a key={label} href="#" className="hover:text-white">
                {label}
              </a>
            ))}
          </nav>
        </div>
        <div className="mx-auto max-w-6xl border-t border-white/15 px-4 py-4 sm:px-6">
          <p className="text-xs text-white/60">{t.footerNote}</p>
        </div>
      </footer>
    </div>
  );
}
