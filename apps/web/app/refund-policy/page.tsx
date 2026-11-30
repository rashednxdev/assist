import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/marketing/legal-document-view';

export const metadata: Metadata = {
  title: 'Refund Policy — ProAssist',
  description: 'Refund eligibility, timelines, and billing guidelines for ProAssist packages and subscriptions.',
};

export default function RefundPolicyPage() {
  return <LegalDocumentView pageKey="refund" />;
}
