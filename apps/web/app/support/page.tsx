import type { Metadata } from 'next';
import { SupportPageView } from '@/components/marketing/support-page-view';

export const metadata: Metadata = {
  title: 'Support — ProAssist',
  description: 'Contact ProAssist support via WhatsApp, phone helpline, or Ask ProAssist and browse FAQs.',
};

export default function SupportPage() {
  return <SupportPageView />;
}
