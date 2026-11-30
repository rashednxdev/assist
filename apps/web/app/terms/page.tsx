import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/marketing/legal-document-view';

export const metadata: Metadata = {
  title: 'Terms & Conditions — ProAssist',
  description: 'Terms and conditions for using the ProAssist web and mobile study companion.',
};

export default function TermsPage() {
  return <LegalDocumentView pageKey="terms" />;
}
