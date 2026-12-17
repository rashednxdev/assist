'use client';

import Link from 'next/link';
import { FileText, ListChecks, ScrollText } from 'lucide-react';
import { PageHeader } from '@/components/shared/page-header';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';

const LINKS = [
  {
    href: '/admin/form-21/economic-codes',
    title: 'অর্থনৈতিক কোড',
    description: 'উপখাত, বরাদ্দ ও কর্তন নিয়ম (হার লক/আনলক)',
    icon: FileText,
  },
  {
    href: '/admin/form-21/clauses',
    title: 'সত্যায়ন ধারা',
    description: 'বিল চূড়ান্তকরণের আবশ্যক ধারাসমূহ',
    icon: ListChecks,
  },
  {
    href: '/forms/form-21',
    title: 'ব্যবহারকারী উইজার্ড',
    description: 'অপারেশন কোড ও দপ্তর ইউজার নিজে সেট করে',
    icon: ScrollText,
  },
] as const;

export default function Form21AdminHubPage() {
  return (
    <div className="space-y-6">
      <PageHeader
        title="Form 21"
        description="টি. আর. ফরম নং ২১ — মাস্টার ডেটা ও বিল উইজার্ড। সিড: pnpm --filter @ibas/api seed:form21"
      />
      <div className="grid gap-4 sm:grid-cols-2">
        {LINKS.map((item) => (
          <Link key={item.href} href={item.href} className="block transition hover:opacity-95">
            <Card className="h-full">
              <CardHeader className="flex flex-row items-start gap-3 space-y-0">
                <item.icon className="mt-0.5 h-5 w-5 text-primary" />
                <div>
                  <CardTitle className="text-base">{item.title}</CardTitle>
                  <p className="mt-1 text-sm text-muted">{item.description}</p>
                </div>
              </CardHeader>
              <CardContent className="pt-0 text-sm font-medium text-primary">খুলুন →</CardContent>
            </Card>
          </Link>
        ))}
      </div>
    </div>
  );
}
