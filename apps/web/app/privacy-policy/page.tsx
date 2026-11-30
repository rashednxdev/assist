import type { Metadata } from 'next';
import { LegalDocumentView } from '@/components/marketing/legal-document-view';

export const metadata: Metadata = {
  title: 'Privacy Policy — ProAssist',
  description: 'How ProAssist collects, protects, and uses your personal and study information.',
};

export default function PrivacyPolicyPage() {
  return <LegalDocumentView pageKey="privacy" />;
}
