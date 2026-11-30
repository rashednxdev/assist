'use client';

import { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, Printer, RotateCcw, TrendingUp, X } from 'lucide-react';
import type { VivaScorecard } from '@ibas/shared-types';
import { Button } from '@/components/ui/button';
import { preparedStampBn, toBanglaDigits } from '@/lib/bangla-format';
import { cn } from '@/lib/utils';

const CRITERIA: Array<{ key: keyof Pick<VivaScorecard, 'accuracyScore' | 'analyticalScore' | 'confidenceScore' | 'fluencyScore'>; label: string; weight: number }> = [
  { key: 'accuracyScore', label: 'তথ্যের নির্ভুলতা', weight: 35 },
  { key: 'analyticalScore', label: 'বিশ্লেষণী গভীরতা', weight: 25 },
  { key: 'confidenceScore', label: 'উপস্থিত বুদ্ধি ও আত্মবিশ্বাস', weight: 20 },
  { key: 'fluencyScore', label: 'বাংলা / ইংরেজি সাবলীলতা', weight: 20 },
];

function verdict(score: number): { label: string; tone: string; bar: string } {
  if (score >= 80) return { label: 'অসাধারণ', tone: 'text-emerald-700 bg-emerald-50', bar: 'bg-emerald-500' };
  if (score >= 65) return { label: 'ভালো — উত্তীর্ণ', tone: 'text-[#1566b8] bg-[#e8f1fa]', bar: 'bg-[#1566b8]' };
  if (score >= 50) return { label: 'সীমান্তবর্তী — উত্তীর্ণ', tone: 'text-amber-700 bg-amber-50', bar: 'bg-amber-500' };
  return { label: 'উত্তীর্ণ নয় — আরও প্রস্তুতি প্রয়োজন', tone: 'text-red-700 bg-red-50', bar: 'bg-red-500' };
}

export function ScorecardModal({
  scorecard,
  examLabel,
  onClose,
  onRestart,
}: {
  scorecard: VivaScorecard;
  examLabel: string;
  onClose: () => void;
  onRestart: () => void;
}) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const overall = verdict(scorecard.totalScore);

  useEffect(() => {
    closeRef.current?.focus();
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [onClose]);

  return createPortal(
    <div
      className="viva-print-root fixed inset-0 z-[60] flex items-start justify-center overflow-y-auto bg-slate-900/60 p-4 backdrop-blur-sm sm:p-8"
      role="dialog"
      aria-modal="true"
      aria-labelledby="viva-scorecard-title"
    >
      <article className="w-full max-w-2xl overflow-hidden rounded-2xl bg-white shadow-2xl print:max-w-none print:rounded-none print:shadow-none">
        <header className="flex items-start justify-between gap-4 bg-[#0a2f5b] px-6 py-5 text-white">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-[#9cc8ef]">ProAssist · মক ভাইভা</p>
            <h2 id="viva-scorecard-title" className="mt-1 text-xl font-extrabold sm:text-2xl">
              ভাইভা স্কোরকার্ড
            </h2>
            <p className="mt-1 text-sm text-white/75">
              {examLabel} · {preparedStampBn()}
            </p>
          </div>
          <button
            ref={closeRef}
            type="button"
            onClick={onClose}
            className="rounded-lg p-1.5 text-white/80 transition hover:bg-white/10 hover:text-white print:hidden"
            aria-label="বন্ধ করুন"
          >
            <X className="h-5 w-5" />
          </button>
        </header>

        <div className="space-y-6 px-6 py-6">
          <section className="flex flex-col items-center gap-5 sm:flex-row">
            <div
              className="flex h-32 w-32 shrink-0 items-center justify-center rounded-full"
              style={{
                background: `conic-gradient(#1566b8 ${scorecard.totalScore * 3.6}deg, #e8f1fa 0deg)`,
              }}
            >
              <div className="flex h-24 w-24 flex-col items-center justify-center rounded-full bg-white">
                <span className="text-3xl font-extrabold text-[#0a2f5b]">{toBanglaDigits(scorecard.totalScore)}</span>
                <span className="text-xs font-semibold text-slate-500">/ ১০০</span>
              </div>
            </div>
            <div className="text-center sm:text-left">
              <p className="text-sm font-semibold text-slate-500">মোট নম্বর</p>
              <p className={cn('mt-1 inline-flex rounded-full px-3 py-1 text-sm font-bold', overall.tone)}>{overall.label}</p>
              <p className="mt-2 text-xs text-slate-500">
                উত্তীর্ণ নম্বর ৫০ (বিপিএসসি ভাইভা মান অনুযায়ী)। মোট নম্বর চারটি মানদণ্ডের ভারযুক্ত গড়।
              </p>
            </div>
          </section>

          <section className="space-y-3">
            <h3 className="text-sm font-bold text-[#0a2f5b]">মানদণ্ডভিত্তিক নম্বর</h3>
            {CRITERIA.map(({ key, label, weight }) => {
              const value = scorecard[key];
              return (
                <div key={key}>
                  <div className="flex items-baseline justify-between gap-3 text-sm">
                    <span className="font-semibold text-slate-700">
                      {label} <span className="text-xs font-normal text-slate-400">({toBanglaDigits(weight)}%)</span>
                    </span>
                    <span className="font-bold text-[#0a2f5b]">
                      {toBanglaDigits(value)}
                      <span className="text-xs font-normal text-slate-400"> / ১০০</span>
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-slate-100">
                    <div className={cn('h-full rounded-full', verdict(value).bar)} style={{ width: `${value}%` }} />
                  </div>
                </div>
              );
            })}
          </section>

          <section className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/60 p-4 print:break-inside-avoid">
              <h3 className="flex items-center gap-2 text-sm font-bold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> শক্তির দিক
              </h3>
              <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700">
                {scorecard.strengths.map((s) => (
                  <li key={s} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-500" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
            <div className="rounded-xl border border-amber-100 bg-amber-50/60 p-4 print:break-inside-avoid">
              <h3 className="flex items-center gap-2 text-sm font-bold text-amber-800">
                <TrendingUp className="h-4 w-4" /> উন্নতির জায়গা
              </h3>
              <ul className="mt-2 space-y-2 text-sm leading-relaxed text-slate-700">
                {scorecard.improvements.map((s) => (
                  <li key={s} className="flex gap-2">
                    <span className="mt-2 h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
                    {s}
                  </li>
                ))}
              </ul>
            </div>
          </section>

          <section className="print:break-inside-avoid">
            <h3 className="text-sm font-bold text-[#0a2f5b]">বিস্তারিত মূল্যায়ন</h3>
            <p className="mt-2 text-sm leading-7 text-slate-700">{scorecard.detailedFeedback}</p>
          </section>

          <p className="border-t border-slate-100 pt-4 text-xs text-slate-400">
            এটি অনুশীলনের জন্য AI-ভিত্তিক মূল্যায়ন; বিপিএসসি বা কোনো দপ্তরের অফিসিয়াল ফলাফল নয়।
          </p>
        </div>

        <footer className="flex flex-wrap justify-end gap-2 border-t border-slate-100 bg-slate-50 px-6 py-4 print:hidden">
          <Button variant="outline" onClick={onClose}>
            বন্ধ করুন
          </Button>
          <Button variant="outline" onClick={onRestart}>
            <RotateCcw className="h-4 w-4" /> নতুন ভাইভা
          </Button>
          <Button onClick={() => window.print()}>
            <Printer className="h-4 w-4" /> প্রিন্ট / PDF
          </Button>
        </footer>
      </article>
    </div>,
    document.body,
  );
}
