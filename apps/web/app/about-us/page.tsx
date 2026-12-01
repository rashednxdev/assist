import type { Metadata } from 'next';
import { AboutPageView } from '@/components/marketing/about-page-view';

export const metadata: Metadata = {
  title: 'About Us — ProAssist',
  description:
    'Learn about ProAssist by Bitnest Lab — rules library, exam prep, live classes, and calculators built for officers and professionals.',
};

export default function AboutUsPage() {
  return <AboutPageView />;
}
