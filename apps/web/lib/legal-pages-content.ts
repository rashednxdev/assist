import type { LandingLocale } from '@/lib/landing-i18n';

export type PublicInfoPageKey = 'about' | 'support' | 'terms' | 'privacy' | 'refund';
export type LegalDocKey = 'terms' | 'privacy' | 'refund';

export interface LegalSection {
  id: string;
  title: string;
  paragraphs: string[];
  bullets?: string[];
  note?: string;
}

export interface LegalHighlight {
  label: string;
  value: string;
}

export interface LegalDocContent {
  badge: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
  summary: string;
  highlights?: LegalHighlight[];
  sections: LegalSection[];
}

export interface SupportChannel {
  key: 'whatsapp' | 'phone' | 'ask';
  title: string;
  subtitle: string;
  value: string;
  ctaLabel: string;
  meta: string;
}

export interface SupportFaq {
  question: string;
  answer: string;
}

export interface SupportPageContent {
  badge: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
  hoursTitle: string;
  hoursValue: string;
  hoursNote: string;
  addressTitle: string;
  addressValue: string;
  channels: SupportChannel[];
  checklistTitle: string;
  checklistSubtitle: string;
  checklistItems: string[];
  faqTitle: string;
  faqSubtitle: string;
  faqs: SupportFaq[];
  policiesTitle: string;
  policiesSubtitle: string;
  searchPlaceholder: string;
  noFaqResults: string;
  readPolicyCta: string;
  policyDescriptions: Record<LegalDocKey, string>;
}

export interface PublicShellLabels {
  backHome: string;
  homeBreadcrumb: string;
  quickJump: string;
  helpEyebrow: string;
  needHelpTitle: string;
  needHelpBody: string;
  helpHours: string;
  helplineLabel: string;
  supportPageCta: string;
  whatsappCta: string;
  adminTermsTitle: string;
  adminTermsSubtitle: string;
  adminTermsUpdated: string;
  navLabels: Record<PublicInfoPageKey, string>;
}

const SHELL_LABELS: Record<LandingLocale, PublicShellLabels> = {
  bn: {
    backHome: 'হোমে ফিরুন',
    homeBreadcrumb: 'হোম',
    quickJump: 'সূচিপত্র',
    helpEyebrow: 'সহায়তা কেন্দ্র',
    needHelpTitle: 'আরও কোনো প্রশ্ন বা সহায়তার প্রয়োজন?',
    needHelpBody:
      'অ্যাকাউন্ট, পেমেন্ট যাচাই, অথবা কোর্স অ্যাক্সেস নিয়ে যেকোনো সমস্যায় আমাদের সাপোর্ট টিমের সাথে সরাসরি যোগাযোগ করুন।',
    helpHours: 'সাপোর্ট সময়: শনি – বৃহস্পতি, সকাল ১০:০০ – রাত ৮:০০ (বাংলাদেশ সময়)',
    helplineLabel: 'অথবা হেল্পলাইনে কল করুন:',
    supportPageCta: 'সহায়তা কেন্দ্রে যান',
    whatsappCta: 'হোয়াটসঅ্যাপে বার্তা দিন',
    adminTermsTitle: 'প্রকাশিত প্ল্যাটফর্ম শর্তাবলী ও ব্যবহার নির্দেশিকা',
    adminTermsSubtitle: 'অ্যাডমিন প্যানেল থেকে সরাসরি প্রকাশিত সর্বশেষ নির্দেশনা ও শর্তাবলী',
    adminTermsUpdated: 'সর্বশেষ হালনাগাদ',
    navLabels: {
      about: 'আমাদের সম্পর্কে',
      support: 'সহায়তা',
      terms: 'শর্তাবলী',
      privacy: 'গোপনীয়তা নীতি',
      refund: 'রিফান্ড নীতি',
    },
  },
  en: {
    backHome: 'Back to home',
    homeBreadcrumb: 'Home',
    quickJump: 'On this page',
    helpEyebrow: 'Support & Assistance',
    needHelpTitle: 'Need help or have a question?',
    needHelpBody:
      'Reach out directly to our support team for any issue regarding your account, payment verification, or course access.',
    helpHours: 'Support hours: Sat – Thu, 10:00 AM – 8:00 PM (Bangladesh Time)',
    helplineLabel: 'Or call helpline:',
    supportPageCta: 'Go to Support Center',
    whatsappCta: 'Message on WhatsApp',
    adminTermsTitle: 'Published Platform Terms & User Guide',
    adminTermsSubtitle: 'Live terms and user guide published directly from the platform administration panel',
    adminTermsUpdated: 'Last updated',
    navLabels: {
      about: 'About us',
      support: 'Support',
      terms: 'Terms',
      privacy: 'Privacy policy',
      refund: 'Refund policy',
    },
  },
};

export function getPublicShellLabels(locale: LandingLocale): PublicShellLabels {
  return SHELL_LABELS[locale];
}

const LEGAL_DOCS: Record<LandingLocale, Record<LegalDocKey, LegalDocContent>> = {
  bn: {
    terms: {
      badge: 'আইনগত শর্তাবলী',
      title: 'ব্যবহারের শর্তাবলী',
      subtitle:
        'ProAssist ওয়েব এবং মোবাইল অ্যাপ ব্যবহারের পূর্বে অনুগ্রহ করে নিচের শর্তাবলী মনোযোগ দিয়ে পড়ুন।',
      updatedLabel: 'কার্যকর ও হালনাগাদ: নভেম্বর ২০২৬',
      summary:
        'ProAssist হলো কর্মকর্তা ও পেশাজীবীদের পরীক্ষা প্রস্তুতি, বিধি-বিধান চর্চা এবং বেতন-পেনশন হিসাব সহজ করার একটি অধ্যয়ন-সহায়ক প্ল্যাটফর্ম (Developed by Bitnest Lab)। এটি কোনো দাপ্তরিক বা প্রাতিষ্ঠানিক অফিসিয়াল পোর্টাল নয় এবং আইনি পরামর্শ প্রদান করে না।',
      highlights: [
        { label: 'প্ল্যাটফর্ম', value: 'ProAssist · Bitnest Lab' },
        { label: 'সেবার ধরন', value: 'শিক্ষামূলক ও পরীক্ষা প্রস্তুতি সহায়ক' },
        { label: 'প্রযোজ্য আইন', value: 'বাংলাদেশের প্রচলিত আইন' },
      ],
      sections: [
        {
          id: 'acceptance',
          title: '১. শর্তাবলী গ্রহণ',
          paragraphs: [
            'ProAssist প্ল্যাটফর্মে নিবন্ধন, লগইন বা যেকোনো সেবা ব্যবহার করার মাধ্যমে আপনি এই শর্তাবলী এবং আমাদের গোপনীয়তা ও রিফান্ড নীতিতে সম্মতি প্রদান করছেন।',
            'আপনি যদি এই শর্তগুলোর কোনো অংশের সাথে একমত না হন, তবে অনুগ্রহ করে প্ল্যাটফর্মটি ব্যবহার করা থেকে বিরত থাকুন।',
          ],
        },
        {
          id: 'eligibility-account',
          title: '২. যোগ্যতা ও অ্যাকাউন্ট নিরাপত্তা',
          paragraphs: [
            'অ্যাকাউন্ট তৈরির সময় আপনাকে সঠিক নাম, সচল মোবাইল নম্বর এবং প্রয়োজনীয় তথ্য প্রদান করতে হবে। আপনার অ্যাকাউন্টের পাসওয়ার্ড ও ওটিপি (OTP) গোপন রাখার সম্পূর্ণ দায়িত্ব আপনার।',
          ],
          bullets: [
            'একটি অ্যাকাউন্ট শুধুমাত্র একজন নিবন্ধিত ব্যবহারকারীর ব্যক্তিগত ব্যবহারের জন্য।',
            'পাসওয়ার্ড, ওটিপি বা লগইন সেশন অন্য কারো সাথে শেয়ার করা নিষিদ্ধ।',
            'অননুমোদিত প্রবেশ বা সন্দেহজনক কার্যক্রম সন্দেহ হলে তাৎক্ষণিক পাসওয়ার্ড পরিবর্তন করুন এবং সাপোর্টে জানান।',
          ],
        },
        {
          id: 'educational-disclaimer',
          title: '৩. অধ্যয়ন-সহায়ক ও অফিসিয়াল সূত্রের দায়মুক্তি',
          paragraphs: [
            'ProAssist-এ প্রদত্ত নোট, প্রশ্নোত্তর, মডেল টেস্ট, ভাইভা অনুশীলন এবং বেতন/পেনশন/যোগদানকাল ক্যালকুলেটর শুধুমাত্র শিক্ষাগত ও প্রস্তুতিমূলক সহায়তার জন্য তৈরি।',
          ],
          note: 'চূড়ান্ত দাপ্তরিক সিদ্ধান্ত বা আর্থিক বিল দাখিলের ক্ষেত্রে সর্বদা সংশ্লিষ্ট অফিসিয়াল গেজেট, প্রজ্ঞাপন, বিধি-বিধান ও কর্তৃপক্ষের নির্দেশনাই চূড়ান্ত ও প্রামাণ্য হিসেবে গণ্য হবে।',
        },
        {
          id: 'packages-payments',
          title: '৪. পেইড প্যাকেজ, সাবস্ক্রিপশন ও পেমেন্ট',
          paragraphs: [
            'প্ল্যাটফর্মের নির্ধারিত কোর্স, পরীক্ষার প্রস্তুতি প্যাকেজ, লাইভ ক্লাস বা মাসিক সাবস্ক্রিপশন ব্যবহার করতে চেকআউটে প্রদর্শিত মূল্য ও প্রযোজ্য চার্জ পরিশোধ করতে হবে।',
          ],
          bullets: [
            'বিকাশ বা ম্যানুয়াল পেমেন্টের ক্ষেত্রে সঠিক ট্রানজেকশন আইডি (TrxID) জমা দেওয়ার পর যাচাই সাপেক্ষে অ্যাক্সেস চালু করা হয়।',
            'অ্যাক্টিভেশন সম্পন্ন হওয়ার পর মেয়াদ শেষ না হওয়া পর্যন্ত সংশ্লিষ্ট মডিউল ও কনটেন্ট ব্যবহার করা যাবে।',
            'প্যাকেজের মূল্য, মেয়াদ বা সুবিধাসমূহ পূর্বঘোষণাসহ বা সময়ের সাথে হালনাগাদ হতে পারে (ইতিমধ্যে সক্রিয় প্যাকেজের মেয়াদে তা প্রভাব ফেলবে না)।',
          ],
        },
        {
          id: 'acceptable-use-ip',
          title: '৫. মেধাস্বত্ব ও গ্রহণযোগ্য ব্যবহার',
          paragraphs: [
            'ProAssist-এর সমস্ত প্রশ্নব্যাংক, ব্যাখ্যা, পিডিএফ, ভিডিও রেকর্ডিং, সফটওয়্যার কোড এবং ক্যালকুলেটর ডিজাইন ProAssist / Bitnest Lab-এর মেধাস্বত্ব দ্বারা সংরক্ষিত।',
          ],
          bullets: [
            'প্ল্যাটফর্মের কোনো কনটেন্ট, পিডিএফ, প্রশ্নোত্তর বা লাইভ ক্লাস রেকর্ডিং বাণিজ্যিকভাবে পুনর্বিতরণ, স্ক্র্যাপ বা অনুমতি ছাড়া প্রকাশ করা যাবে না।',
            'একাধিক ডিভাইস বা অ্যাকাউন্ট শেয়ারিং, অটোমেটেড বট ব্যবহার বা নিরাপত্তা ব্যবস্থা পাশ কাটানোর চেষ্টা করলে অ্যাকাউন্ট স্থগিত বা বাতিল করা হতে পারে।',
            'কমিউনিটি বা Ask ProAssist সেকশনে শালীন ও প্রাসঙ্গিক ভাষা ব্যবহার করতে হবে।',
          ],
        },
        {
          id: 'availability-termination',
          title: '৬. সেবার প্রাপ্যতা ও অ্যাকাউন্ট স্থগিতকরণ',
          paragraphs: [
            'রক্ষণাবেক্ষণ, নিরাপত্তা হালনাগাদ বা প্রযুক্তিগত উন্নয়নের জন্য সাময়িকভাবে কোনো ফিচার বা সেবা বন্ধ থাকতে পারে।',
            'শর্তাবলী লঙ্ঘন বা ভুয়া পেমেন্ট তথ্য প্রদানের ক্ষেত্রে ProAssist কর্তৃপক্ষ পূর্ব নোটিশ ছাড়াই অ্যাকাউন্ট সাময়িক বা স্থায়ীভাবে স্থগিত করার অধিকার সংরক্ষণ করে।',
          ],
        },
        {
          id: 'liability-law',
          title: '৭. দায়বদ্ধতার সীমা ও প্রযোজ্য আইন',
          paragraphs: [
            'আইনের অনুমোদিত সর্বোচ্চ সীমা পর্যন্ত, প্ল্যাটফর্ম ব্যবহারের ফলে সৃষ্ট কোনো পরোক্ষ বা আনুষঙ্গিক ক্ষতির জন্য ProAssist বা এর ডেভেলপার দল দায়ী থাকবে না।',
            'এই শর্তাবলী বাংলাদেশের প্রচলিত আইন অনুযায়ী পরিচালিত ও ব্যাখ্যা করা হবে।',
          ],
        },
        {
          id: 'contact',
          title: '৮. যোগাযোগ',
          paragraphs: [
            'এই শর্তাবলী সংক্রান্ত যেকোনো প্রশ্ন বা অভিযোগের জন্য হোয়াটসঅ্যাপে 01911 120 610 নম্বরে অথবা সাপোর্ট হেল্পলাইনে 01866 738 860 নম্বরে যোগাযোগ করুন।',
          ],
        },
      ],
    },
    privacy: {
      badge: 'তথ্য সুরক্ষা',
      title: 'গোপনীয়তা নীতি',
      subtitle:
        'ProAssist কীভাবে আপনার ব্যক্তিগত তথ্য সংগ্রহ, ব্যবহার এবং সুরক্ষিত রাখে তা এখানে স্পষ্টভাবে উল্লেখ করা হয়েছে।',
      updatedLabel: 'কার্যকর ও হালনাগাদ: নভেম্বর ২০২৬',
      summary:
        'আমরা শুধুমাত্র আপনার অ্যাকাউন্ট পরিচালনা, পরীক্ষা প্রস্তুতি, লাইভ ক্লাস, পেমেন্ট যাচাই এবং সহকর্মী ডিরেক্টরির মতো প্রয়োজনীয় সেবা প্রদানের জন্য ন্যূনতম তথ্য সংগ্রহ করি। আপনার ব্যক্তিগত তথ্য কখনোই তৃতীয় পক্ষের কাছে বিক্রি করা হয় না।',
      highlights: [
        { label: 'তথ্য নিয়ন্ত্রক', value: 'ProAssist · Bitnest Lab' },
        { label: 'ডিরেক্টরি নিয়ন্ত্রণ', value: 'Profile → Privacy থেকে যেকোনো সময় পরিবর্তনযোগ্য' },
        { label: 'তৃতীয় পক্ষের কাছে বিক্রি', value: 'কখনোই বিজ্ঞাপনদাতার কাছে বিক্রি করা হয় না' },
      ],
      sections: [
        {
          id: 'collected-data',
          title: '১. আমরা যে তথ্য সংগ্রহ করি',
          paragraphs: [
            'ProAssist সেবা প্রদানের জন্য নিচের তথ্যগুলো সংগ্রহ করা হতে পারে:',
          ],
          bullets: [
            'অ্যাকাউন্ট তথ্য: পূর্ণ নাম (বাংলা ও ইংরেজি), মোবাইল নম্বর, ইমেইল ঠিকানা এবং পাসওয়ার্ড (এনক্রিপ্টেড হ্যাশ আকারে সংরক্ষিত)।',
            'দাপ্তরিক ও প্রোফাইল তথ্য (ঐচ্ছিক): পদবি, বর্তমান কর্মস্থল/দপ্তর, জেলা ও রক্তের গ্রুপ (যদি আপনি ডিরেক্টরি বা ব্লাড ব্যাংক ফিচারে যুক্ত করেন)।',
            'পেমেন্ট ও এনরোলমেন্ট তথ্য: ক্রয়কৃত প্যাকেজ, টাকার পরিমাণ এবং বিকাশ/পেমেন্ট ট্রানজেকশন আইডি (TrxID)। আমরা কখনোই আপনার বিকাশ পিন বা কার্ডের গোপন নম্বর সংগ্রহ করি না।',
            'অধ্যয়ন ও ব্যবহারের তথ্য: পরীক্ষার উত্তর, মডেল টেস্টের স্কোর, সংরক্ষিত প্রশ্ন, শেখার অগ্রগতি এবং মক ভাইভা ব্যবহার করলে অডিও ট্রান্সক্রিপশন।',
            'কারিগরি তথ্য: অ্যাপ ভার্সন, ডিভাইস বা ব্রাউজারের সাধারণ তথ্য এবং নিরাপত্তা লগ।',
          ],
        },
        {
          id: 'how-used',
          title: '২. তথ্যের ব্যবহার',
          paragraphs: [
            'সংগ্রহকৃত তথ্য নিচের উদ্দেশ্যগুলোতে ব্যবহৃত হয়:',
          ],
          bullets: [
            'মোবাইল ওটিপি (OTP) এবং পাসওয়ার্ড রিসেট কোড পাঠিয়ে নিরাপদ লগইন নিশ্চিত করা।',
            'ক্রয়কৃত কোর্স, প্যাকেজ এবং সাবস্ক্রিপশন যাচাই ও চালু করা।',
            'মডেল টেস্টের ফলাফল, প্রগ্রেস ড্যাশবোর্ড এবং ব্যক্তিগতকৃত অধ্যয়ন অভিজ্ঞতা প্রদান করা।',
            'জুম (Zoom) লাইভ ক্লাসে অংশগ্রহণ নিশ্চিত করা এবং গুরুত্বপূর্ণ পরীক্ষার রুটিন বা বিজ্ঞপ্তি পাঠানো।',
            'গ্রাহক সহায়তা প্রদান, কারিগরি ত্রুটি সমাধান এবং প্রতারণা প্রতিরোধ করা।',
          ],
        },
        {
          id: 'directory-privacy',
          title: '৩. সহকর্মী ডিরেক্টরি ও গোপনীয়তা নিয়ন্ত্রণ',
          paragraphs: [
            'ProAssist-এর কন্টাক্ট ডিরেক্টরি বা ব্লাড ব্যাংক ফিচারে আপনার তথ্য দৃশ্যমান হবে কি না, তার ওপর আপনার পূর্ণ নিয়ন্ত্রণ রয়েছে।',
          ],
          bullets: [
            'প্রোফাইল সেটিংস বা ডিরেক্টরির Privacy অপশন থেকে আপনি যেকোনো সময় আপনার মোবাইল নম্বর বা ইমেইল লুকিয়ে রাখতে পারেন।',
            'আপনি চাইলে ডিরেক্টরিতে তথ্য শেয়ার করা সম্পূর্ণভাবে বন্ধও করতে পারেন।',
          ],
        },
        {
          id: 'third-party',
          title: '৪. তৃতীয় পক্ষের সেবাদাতা ও তথ্য আদান-প্রদান',
          paragraphs: [
            'অ্যাপের মূল কার্যক্রম পরিচালনার জন্য বিশ্বস্ত কিছু অবকাঠামো ও সেবা অংশীদার ব্যবহৃত হয় (যেমন: ক্লাউড ডাটাবেস হোস্টিং, এসএমএস ওটিপি গেটওয়ে, ইমেইল সার্ভার, জুম লাইভ ক্লাস এবং এআই ভাইভা প্রক্রিয়াকরণ)।',
            'আমরা আপনার ব্যক্তিগত তথ্য কখনোই বিজ্ঞাপনদাতা বা ডেটা ব্রোকারদের কাছে বিক্রি বা ভাড়া দিই না। কেবল আইনি বাধ্যবাধকতা থাকলে প্রযোজ্য আইন অনুযায়ী তথ্য সরবরাহ করা হতে পারে।',
          ],
        },
        {
          id: 'security-retention',
          title: '৫. তথ্য নিরাপত্তা ও সংরক্ষণ',
          paragraphs: [
            'আপনার ডেটা সুরক্ষিত রাখতে এনক্রিপ্টেড ট্রান্সমিশন (HTTPS), হ্যাশকৃত পাসওয়ার্ড এবং ভূমিকা-ভিত্তিক অ্যাক্সেস নিয়ন্ত্রণ ব্যবহার করা হয়।',
            'আপনার অ্যাকাউন্ট সক্রিয় থাকা পর্যন্ত অথবা সেবা প্রদান ও আইনি/হিসাবরক্ষণের প্রয়োজনে যতদিন আবশ্যক, ততদিন তথ্য সংরক্ষণ করা হয়।',
          ],
        },
        {
          id: 'your-rights',
          title: '৬. আপনার অধিকার ও অ্যাকাউন্ট মুছে ফেলা',
          paragraphs: [
            'আপনি যেকোনো সময় প্রোফাইল পেজ থেকে আপনার ব্যক্তিগত তথ্য সংশোধন করতে পারবেন অথবা আপনার অ্যাকাউন্ট ও সংশ্লিষ্ট তথ্য মুছে ফেলার অনুরোধ করতে পারবেন।',
          ],
          note: 'অ্যাকাউন্ট ডিলিট বা ডেটা-সংক্রান্ত যেকোনো অনুরোধের জন্য হোয়াটসঅ্যাপে 01911 120 610 নম্বরে আপনার নিবন্ধিত মোবাইল নম্বরসহ যোগাযোগ করুন।',
        },
        {
          id: 'updates-contact',
          title: '৭. নীতিমালার পরিবর্তন ও যোগাযোগ',
          paragraphs: [
            'সময়ের সাথে সেবার উন্নতির জন্য এই গোপনীয়তা নীতি হালনাগাদ হতে পারে। গুরুত্বপূর্ণ পরিবর্তন হলে অ্যাপ বা ওয়েবসাইটে বিজ্ঞপ্তির মাধ্যমে জানানো হবে।',
          ],
        },
      ],
    },
    refund: {
      badge: 'পেমেন্ট ও রিফান্ড',
      title: 'রিফান্ড নীতি',
      subtitle:
        'ProAssist-এর ডিজিটাল কোর্স, পরীক্ষার প্যাকেজ এবং মাসিক সাবস্ক্রিপশনের ক্ষেত্রে রিফান্ড প্রযোজ্যতার নিয়মাবলী।',
      updatedLabel: 'কার্যকর ও হালনাগাদ: নভেম্বর ২০২৬',
      summary:
        'ডিজিটাল শিক্ষা সামগ্রী ও তাৎক্ষণিক অ্যাক্সেসের প্রকৃতির কারণে প্যাকেজ চালু ও ব্যবহার শুরু হওয়ার পর সাধারণত রিফান্ড প্রযোজ্য নয়। তবে ডাবল পেমেন্ট বা অমীমাংসিত কারিগরি ত্রুটির ক্ষেত্রে আমরা দ্রুত রিফান্ড নিশ্চিত করি।',
      highlights: [
        { label: 'আবেদনের সময়সীমা', value: 'পেমেন্টের ৭ দিনের মধ্যে' },
        { label: 'যাচাই সময়', value: '২–৩ কর্মদিবস' },
        { label: 'অর্থ ফেরত', value: '৭–১০ কর্মদিবসে মূল পেমেন্ট মাধ্যমে' },
      ],
      sections: [
        {
          id: 'overview',
          title: '১. সাধারণ নীতিমালা',
          paragraphs: [
            'ProAssist ডিজিটাল নোট, প্রশ্নব্যাংক, মডেল টেস্ট, লাইভ ক্লাস এবং অনলাইন ক্যালকুলেটর সুবিধা প্রদান করে। কোনো প্যাকেজ কেনার আগে প্যাকেজের বিবরণ, মেয়াদ এবং প্রযোজ্য ফ্রি ট্রায়াল ভালোভাবে দেখে নেওয়ার অনুরোধ করা হচ্ছে।',
          ],
        },
        {
          id: 'eligible-cases',
          title: '২. যেসব ক্ষেত্রে রিফান্ড প্রযোজ্য হবে',
          paragraphs: [
            'নিচের যেকোনো একটি পরিস্থিতি ঘটলে আপনি পূর্ণ বা আংশিক রিফান্ডের জন্য যোগ্য বিবেচিত হবেন:',
          ],
          bullets: [
            'দ্বৈত পেমেন্ট (Duplicate Payment): একই প্যাকেজ বা সাবস্ক্রিপশনের জন্য কারিগরি কারণে একাধিকবার টাকা কেটে নেওয়া হলে অতিরিক্ত অর্থ ফেরত দেওয়া হবে।',
            'অ্যাক্টিভেশন ব্যর্থতা: সঠিক ট্রানজেকশন আইডি (TrxID) জমা দেওয়ার পরও যদি আমাদের কারিগরি সমস্যার কারণে ৭২ ঘণ্টার মধ্যে প্যাকেজ চালু না হয় এবং সাপোর্ট টিম তা সমাধান করতে ব্যর্থ হয়।',
            'অতিরিক্ত অর্থ প্রেরণ: প্যাকেজের নির্ধারিত মূল্যের চেয়ে ভুলবশত বেশি টাকা পাঠানো হলে (অ্যাক্সেস ব্যবহারের পূর্বে যাচাই সাপেক্ষে অতিরিক্ত অংশ)।',
            'কোর্স/ব্যাচ বাতিল: নির্ধারিত কোনো লাইভ ব্যাচ বা প্রোগ্রাম ProAssist কর্তৃপক্ষ কর্তৃক সম্পূর্ণ বাতিল ঘোষণা করা হলে।',
          ],
        },
        {
          id: 'non-refundable',
          title: '৩. যেসব ক্ষেত্রে রিফান্ড প্রযোজ্য নয়',
          paragraphs: [
            'নিম্নলিখিত ক্ষেত্রে রিফান্ড অনুরোধ গ্রহণ করা হবে না:',
          ],
          bullets: [
            'প্যাকেজ বা কোর্স অ্যাক্সেস চালু হওয়ার পর কনটেন্ট, প্রশ্নব্যাংক, পিডিএফ বা মডেল টেস্ট ব্যবহার করা হয়ে থাকলে।',
            'নির্ধারিত লাইভ ক্লাস ইতিমধ্যে সম্পন্ন হয়ে থাকলে বা রেকর্ডিং অ্যাক্সেস চালু হয়ে থাকলে।',
            'কেনার পর ব্যক্তিগত মত পরিবর্তনের কারণে বা প্যাকেজের মেয়াদ শেষ হয়ে যাওয়ার পর আবেদন করলে।',
            'অ্যাকাউন্ট শেয়ারিং বা শর্তাবলী লঙ্ঘনের কারণে অ্যাকাউন্ট স্থগিত বা বাতিল হলে।',
          ],
        },
        {
          id: 'how-to-request',
          title: '৪. রিফান্ড আবেদনের প্রক্রিয়া',
          paragraphs: [
            'যোগ্য রিফান্ডের জন্য পেমেন্টের তারিখ থেকে সর্বোচ্চ ৭ (সাত) দিনের মধ্যে আমাদের সাপোর্ট টিমে আবেদন করতে হবে। আবেদনের সময় নিচের তথ্যগুলো সংযুক্ত করুন:',
          ],
          bullets: [
            'আপনার ProAssist অ্যাকাউন্টে নিবন্ধিত মোবাইল নম্বর এবং পূর্ণ নাম।',
            'ক্রয়কৃত প্যাকেজ বা সাবস্ক্রিপশনের নাম।',
            'পেমেন্টের তারিখ, টাকার পরিমাণ এবং বিকাশ/পেমেন্ট ট্রানজেকশন আইডি (TrxID) বা স্ক্রিনশট।',
            'রিফান্ড অনুরোধের সংক্ষিপ্ত কারণ।',
          ],
          note: 'হোয়াটসঅ্যাপে (01911 120 610) অথবা সাপোর্ট নম্বরে (01866 738 860) উপরোক্ত তথ্য পাঠিয়ে রিফান্ড আবেদন করুন।',
        },
        {
          id: 'timeline',
          title: '৫. যাচাই ও অর্থ ফেরতের সময়সীমা',
          paragraphs: [
            'আবেদন পাওয়ার পর আমাদের বিলিং টিম ২ থেকে ৩ কর্মদিবসের মধ্যে তথ্য যাচাই করে সিদ্ধান্ত জানাবে।',
            'রিফান্ড অনুমোদিত হলে ৭ থেকে ১০ কর্মদিবসের মধ্যে মূল পেমেন্ট মাধ্যমে (যেমন: বিকাশ বা সংশ্লিষ্ট অ্যাকাউন্টে) অর্থ ফেরত পাঠানো হবে। প্রযোজ্য ক্ষেত্রে পেমেন্ট গেটওয়ে বা এমএফএস চার্জ সমন্বয় হতে পারে।',
          ],
        },
        {
          id: 'subscription-cancel',
          title: '৬. মাসিক সাবস্ক্রিপশন ও মেয়াদ',
          paragraphs: [
            'মাসিক সাবস্ক্রিপশন চলমান মেয়াদের জন্য প্রযোজ্য। পরবর্তী মাসে নবায়ন না করতে চাইলে বর্তমান মেয়াদ শেষ হওয়ার পর নতুন পেমেন্ট না করলেই চলবে; চলমান মাসের ব্যবহৃত সময়ের জন্য আংশিক রিফান্ড প্রযোজ্য নয়।',
          ],
        },
      ],
    },
  },
  en: {
    terms: {
      badge: 'Legal Terms',
      title: 'Terms & Conditions',
      subtitle:
        'Please read these terms carefully before registering or using the ProAssist web and mobile platform.',
      updatedLabel: 'Effective & updated: November 2026',
      summary:
        'ProAssist is a study and productivity companion built for officers and professionals (Developed by Bitnest Lab). It provides exam preparation materials, rules references, and calculation utilities, and does not constitute an official institutional portal or legal advice.',
      highlights: [
        { label: 'Platform', value: 'ProAssist · Bitnest Lab' },
        { label: 'Nature', value: 'Educational & Exam Prep Aid' },
        { label: 'Governing Law', value: 'Bangladesh' },
      ],
      sections: [
        {
          id: 'acceptance',
          title: '1. Acceptance of Terms',
          paragraphs: [
            'By creating an account, signing in, or accessing any feature of ProAssist, you agree to be bound by these Terms & Conditions as well as our Privacy Policy and Refund Policy.',
            'If you do not agree with any part of these terms, please discontinue use of the platform.',
          ],
        },
        {
          id: 'eligibility-account',
          title: '2. Eligibility & Account Security',
          paragraphs: [
            'You must provide accurate information—including your name and an active mobile number—when registering. You are responsible for keeping your password and one-time verification codes (OTP) confidential.',
          ],
          bullets: [
            'Each account is strictly for individual personal use by one registered user.',
            'Sharing login credentials, OTP codes, or active sessions with others is prohibited.',
            'If you suspect unauthorized access, change your password immediately and notify support.',
          ],
        },
        {
          id: 'educational-disclaimer',
          title: '3. Educational Aid & Official Source Disclaimer',
          paragraphs: [
            'All study notes, question banks, model tests, mock viva sessions, and salary, pension, and joining-period calculators on ProAssist are compiled for educational and preparation convenience.',
          ],
          note: 'Official published gazettes, circulars, financial rules, and departmental orders always remain the sole authoritative source for formal decisions and official bill submissions.',
        },
        {
          id: 'packages-payments',
          title: '4. Paid Packages, Subscriptions & Payments',
          paragraphs: [
            'Access to paid courses, exam-prep packages, live classes, or monthly subscriptions requires payment of the listed fee and any applicable checkout charges.',
          ],
          bullets: [
            'For bKash or manual transfers, access is activated after verification of the submitted Transaction ID (TrxID).',
            'Once activated, your access remains valid for the stated duration of that package or subscription period.',
            'Package pricing and features may be updated over time; existing active enrollments retain their granted validity.',
          ],
        },
        {
          id: 'acceptable-use-ip',
          title: '5. Intellectual Property & Acceptable Use',
          paragraphs: [
            'All curated questions, explanations, PDFs, live-class recordings, software interfaces, and calculator implementations are the intellectual property of ProAssist / Bitnest Lab.',
          ],
          bullets: [
            'You may not copy, scrape, resell, redistribute, or publicly republish course content or recordings without written permission.',
            'Account sharing, automated scraping, or attempting to bypass access controls may result in immediate account suspension.',
            'Users must maintain respectful and relevant conduct in Ask ProAssist and community spaces.',
          ],
        },
        {
          id: 'availability-termination',
          title: '6. Service Availability & Suspension',
          paragraphs: [
            'Certain features or live services may occasionally be unavailable during scheduled maintenance, security updates, or third-party provider outages.',
            'ProAssist reserves the right to suspend or terminate accounts involved in policy violations, fraudulent payment claims, or unauthorized content distribution.',
          ],
        },
        {
          id: 'liability-law',
          title: '7. Limitation of Liability & Governing Law',
          paragraphs: [
            'To the fullest extent permitted by law, ProAssist and its team shall not be liable for any indirect, incidental, or consequential damages arising from use of the platform.',
            'These terms are governed by and construed in accordance with the laws of Bangladesh.',
          ],
        },
        {
          id: 'contact',
          title: '8. Contact',
          paragraphs: [
            'For questions about these Terms & Conditions, contact us on WhatsApp at 01911 120 610 or call our support line at 01866 738 860.',
          ],
        },
      ],
    },
    privacy: {
      badge: 'Data Protection',
      title: 'Privacy Policy',
      subtitle:
        'How ProAssist collects, uses, stores, and protects your personal information across web and mobile.',
      updatedLabel: 'Effective & updated: November 2026',
      summary:
        'We collect only the information needed to authenticate your account, deliver study modules and live classes, verify package payments, and support optional directory features. We never sell your personal data.',
      highlights: [
        { label: 'Data Controller', value: 'ProAssist · Bitnest Lab' },
        { label: 'Directory Controls', value: 'Manage anytime in Profile → Privacy' },
        { label: 'Third-Party Sharing', value: 'Never sold to advertisers' },
      ],
      sections: [
        {
          id: 'collected-data',
          title: '1. Information We Collect',
          paragraphs: [
            'When you use ProAssist, we may collect the following categories of information:',
          ],
          bullets: [
            'Account details: Full name (Bangla and English), mobile phone number, email address, and securely hashed password.',
            'Optional profile & posting details: Designation, office/posting, district, and blood group if you choose to participate in the directory or blood bank.',
            'Payment & enrollment records: Selected package, payable amount, and bKash/payment Transaction ID (TrxID). We never collect or store MFS PINs or card CVV codes.',
            'Study & activity data: Practice attempts, model test scores, saved questions, progress metrics, and viva audio transcriptions when using the mock viva feature.',
            'Technical diagnostics: App version, browser/device metadata, and security logs.',
          ],
        },
        {
          id: 'how-used',
          title: '2. How We Use Your Information',
          paragraphs: [
            'We process your data strictly to operate and improve ProAssist:',
          ],
          bullets: [
            'Delivering SMS login OTPs and password reset verification emails.',
            'Verifying manual/gateway payments and unlocking enrolled modules and packages.',
            'Saving your exam progress, scores, bookmarks, and calculator workflows.',
            'Enabling live class participation (Zoom) and sending important exam or schedule reminders.',
            'Providing customer support, preventing misuse, and maintaining platform security.',
          ],
        },
        {
          id: 'directory-privacy',
          title: '3. Colleague Directory Privacy Controls',
          paragraphs: [
            'You remain in control of what colleagues can see in the optional contact directory:',
          ],
          bullets: [
            'You can hide your phone number or email address at any time from Profile or the Contacts Privacy settings.',
            'You can opt out of directory sharing completely whenever you choose.',
          ],
        },
        {
          id: 'third-party',
          title: '4. Third-Party Service Providers',
          paragraphs: [
            'We rely on trusted infrastructure providers to deliver core capabilities—including cloud database hosting, BulkSMS BD for SMS OTP delivery, transactional email, Zoom for live classes, and AI processing for mock viva evaluation.',
            'We never sell, rent, or trade your personal data to advertisers or third-party marketers. Data is disclosed only when required to operate the service or comply with applicable law.',
          ],
        },
        {
          id: 'security-retention',
          title: '5. Data Security & Retention',
          paragraphs: [
            'We protect your information using encrypted HTTPS transport, salted password hashing, and role-based access controls.',
            'Account and transaction records are retained for as long as your account stays active or as required for operational auditing and legal compliance.',
          ],
        },
        {
          id: 'your-rights',
          title: '6. Your Rights & Account Deletion',
          paragraphs: [
            'You may update your profile information directly in Settings at any time, or request correction or deletion of your account data.',
          ],
          note: 'To request account deletion or a data inquiry, message our support team on WhatsApp at 01911 120 610 from or mentioning your registered mobile number.',
        },
        {
          id: 'updates-contact',
          title: '7. Policy Updates & Contact',
          paragraphs: [
            'We may update this Privacy Policy as features evolve. Material changes will be posted on this page with an updated effective date.',
          ],
        },
      ],
    },
    refund: {
      badge: 'Billing & Refunds',
      title: 'Refund Policy',
      subtitle:
        'Clear guidelines on refund eligibility, non-refundable digital access, and processing timelines for ProAssist.',
      updatedLabel: 'Effective & updated: November 2026',
      summary:
        'Because digital study materials, exam banks, and live class portals are accessible immediately upon activation, activated packages are generally non-refundable. However, duplicate charges and unresolved technical failures are promptly refunded.',
      highlights: [
        { label: 'Request Window', value: 'Within 7 days of payment' },
        { label: 'Verification Time', value: '2–3 business days' },
        { label: 'Refund Transfer', value: '7–10 working days to original method' },
      ],
      sections: [
        {
          id: 'overview',
          title: '1. Digital Access Overview',
          paragraphs: [
            'ProAssist provides digital courses, question banks, model tests, live classes, and calculation tools. Please review package descriptions, validity periods, and any free trial content carefully before completing payment.',
          ],
        },
        {
          id: 'eligible-cases',
          title: '2. When a Refund Is Eligible',
          paragraphs: [
            'You are eligible for a refund under any of the following verified circumstances:',
          ],
          bullets: [
            'Duplicate payment: You were charged more than once for the same package or subscription due to a technical or network error.',
            'Activation failure: Your payment was verified (valid TrxID), yet ProAssist failed to activate access within 72 hours and support could not resolve the issue.',
            'Excess transfer: You accidentally paid more than the listed package price (eligible for refund of the excess amount prior to or upon verification).',
            'Cancelled live program: A scheduled live batch or paid event is cancelled entirely by ProAssist.',
          ],
        },
        {
          id: 'non-refundable',
          title: '3. Non-Refundable Situations',
          paragraphs: [
            'Refunds cannot be issued in the following situations:',
          ],
          bullets: [
            'The purchased package or module has already been activated and accessed (questions viewed, exams attempted, or materials opened).',
            'Live classes in the enrolled batch have already taken place or recording access has been opened.',
            'Change of mind after activation, or requests submitted after the package validity window has expired.',
            'Accounts suspended or terminated due to account sharing or violation of the Terms & Conditions.',
          ],
        },
        {
          id: 'how-to-request',
          title: '4. How to Request a Refund',
          paragraphs: [
            'Submit your refund request within 7 (seven) days of the payment date through our support team with the following details:',
          ],
          bullets: [
            'Your registered ProAssist mobile number and full name.',
            'The name of the purchased package or subscription.',
            'Payment date, amount paid, and bKash / payment Transaction ID (TrxID) or screenshot.',
            'A brief explanation of the issue.',
          ],
          note: 'Send your refund details on WhatsApp at 01911 120 610 or call our helpline at 01866 738 860.',
        },
        {
          id: 'timeline',
          title: '5. Review & Processing Timeline',
          paragraphs: [
            'Our billing team reviews verified refund requests within 2 to 3 business days and notifies you of the outcome.',
            'Approved refunds are returned to the original payment account (such as your bKash wallet or original payment channel) within 7 to 10 working days. Any non-recoverable third-party gateway/MFS fee may be adjusted where applicable.',
          ],
        },
        {
          id: 'subscription-cancel',
          title: '6. Monthly Subscriptions',
          paragraphs: [
            'Monthly subscriptions cover the active billing cycle. You can stop using or choose not to renew before the next cycle; partial refunds are not provided for unused days within an already-active month.',
          ],
        },
      ],
    },
  },
};

export function getLegalDocContent(locale: LandingLocale, key: LegalDocKey): LegalDocContent {
  return LEGAL_DOCS[locale][key];
}

const SUPPORT_CONTENT: Record<LandingLocale, SupportPageContent> = {
  bn: {
    badge: 'গ্রাহক সহায়তা কেন্দ্র',
    title: 'সহায়তা ও যোগাযোগ',
    subtitle:
      'অ্যাকাউন্ট লগইন, পেমেন্ট যাচাই, প্যাকেজ অ্যাক্টিভেশন বা কারিগরি যেকোনো সমস্যায় দ্রুত সমাধান পেতে যোগাযোগ করুন।',
    updatedLabel: 'সাপোর্ট সময়: শনি – বৃহস্পতি, সকাল ১০:০০ – রাত ৮:০০',
    hoursTitle: 'সাপোর্ট সময় ও সাড়া প্রদানের হার',
    hoursValue: 'শনিবার থেকে বৃহস্পতিবার · সকাল ১০:০০ – রাত ৮:০০ (বাংলাদেশ সময়)',
    hoursNote:
      'হোয়াটসঅ্যাপে পাঠানো বার্তার উত্তর সাধারণত ৩০ মিনিট থেকে ২ ঘণ্টার মধ্যে দেওয়া হয়। জরুরি পরীক্ষার দিনে অগ্রাধিকারভিত্তিতে সহায়তা দেওয়া হয়।',
    addressTitle: 'নিবন্ধিত কার্যালয়ের ঠিকানা',
    addressValue: '১৬৯/১/এ/২, দোলাইর পাড়, (১০ তলা), জুরাইন, ঢাকা',
    channels: [
      {
        key: 'whatsapp',
        title: 'হোয়াটসঅ্যাপ সাপোর্ট',
        subtitle: 'পেমেন্ট যাচাই, মডিউল আনলক ও দ্রুত সহায়তার জন্য সবচেয়ে সহজ মাধ্যম।',
        value: '01911 120 610',
        ctaLabel: 'হোয়াটসঅ্যাপে চ্যাট করুন',
        meta: 'দ্রুত উত্তর · স্ক্রিনশট পাঠানো যায়',
      },
      {
        key: 'phone',
        title: 'ফোন হেল্পলাইন',
        subtitle: 'জরুরি অ্যাকাউন্ট বা এনরোলমেন্ট সমস্যার জন্য সরাসরি কল করুন।',
        value: '01866 738 860',
        ctaLabel: 'এখনই কল করুন',
        meta: 'সকাল ১০:০০ – রাত ৮:০০ (শনি–বৃহস্পতি)',
      },
      {
        key: 'ask',
        title: 'Ask ProAssist (অ্যাপের ভেতর)',
        subtitle: 'লগইন করা অবস্থায় সরাসরি প্রশ্ন বা সহায়তা টিকিট পাঠান।',
        value: 'অ্যাপের প্রশ্নোত্তর ও সাপোর্ট পোর্টাল',
        ctaLabel: 'Ask ProAssist খুলুন',
        meta: 'লগইন প্রয়োজন · উত্তর প্রোফাইলে সংরক্ষিত থাকে',
      },
    ],
    checklistTitle: 'সাপোর্টে বার্তা পাঠানোর আগে যে তথ্যগুলো সাথে রাখুন',
    checklistSubtitle: 'নিচের তথ্যগুলো দিলে আমাদের টিম কয়েক মিনিটের মধ্যেই আপনার সমস্যাটি যাচাই করতে পারবে:',
    checklistItems: [
      'আপনার ProAssist অ্যাকাউন্টে নিবন্ধিত ১১ সংখ্যার মোবাইল নম্বর।',
      'যে প্যাকেজ, মডিউল বা লাইভ ক্লাস নিয়ে সমস্যা হচ্ছে তার নাম।',
      'পেমেন্ট সংক্রান্ত হলে বিকাশ/গেটওয়ে ট্রানজেকশন আইডি (TrxID) ও পেমেন্টের স্ক্রিনশট।',
      'সমস্যার স্ক্রিনশট (যেমন কোনো এরর মেসেজ দেখালে)।',
    ],
    faqTitle: 'সচরাচর জিজ্ঞাসিত প্রশ্ন (FAQ)',
    faqSubtitle: 'সাধারণ সমস্যার তাৎক্ষণিক সমাধান এখানে দেখুন',
    faqs: [
      {
        question: 'বিকাশে পেমেন্ট করার পর আমার প্যাকেজ কখন চালু হবে?',
        answer:
          'চেকআউটে সঠিক ট্রানজেকশন আইডি (TrxID) জমা দেওয়ার পর আমাদের টিম যাচাই করে সাধারণত স্বল্প সময়ের মধ্যেই (সাধারণত ১৫–৬০ মিনিটের মধ্যে, কর্মঘণ্টায়) প্যাকেজ চালু করে দেয়। দেরি হলে TrxID সহ 01911 120 610 নম্বরে হোয়াটসঅ্যাপ করুন।',
      },
      {
        question: 'লগইন ওটিপি (OTP) না পেলে কী করব?',
        answer:
          'মোবাইল নম্বরটি সঠিক ফরম্যাটে (01XXXXXXXXX) দেওয়া হয়েছে কি না পরীক্ষা করুন এবং ২–৩ মিনিট অপেক্ষা করুন। মোবাইল নেটওয়ার্ক সমস্যার কারণে এসএমএস না এলে পুনরায় চেষ্টা করুন অথবা 01866 738 860 নম্বরে যোগাযোগ করুন।',
      },
      {
        question: 'লার্নিং বা কোনো মডিউল লক দেখালে কীভাবে আনলক করব?',
        answer:
          'লক থাকা মডিউলে ক্লিক করলে প্রযোজ্য প্যাকেজ বা সাপোর্ট অপশন দেখাবে। প্যাকেজস পেজ (/packages) থেকে পছন্দের প্যাকেজ বেছে নিতে পারেন অথবা সরাসরি হোয়াটসঅ্যাপে যোগাযোগ করে সহায়তা নিতে পারেন।',
      },
      {
        question: 'পাসওয়ার্ড ভুলে গেলে কীভাবে রিসেট করব?',
        answer:
          'লগইন পেজের "Forgot password" লিংকে গিয়ে আপনার নিবন্ধিত ইমেইল বা তথ্য দিন। প্রাপ্ত কোড ব্যবহার করে নতুন পাসওয়ার্ড সেট করতে পারবেন। অস্থায়ী পাসওয়ার্ডের প্রয়োজন হলে সাপোর্টে যোগাযোগ করুন।',
      },
      {
        question: 'জুম (Zoom) লাইভ ক্লাসে কীভাবে যুক্ত হব?',
        answer:
          'লগইন করে Live ক্লাস সেকশনে যান এবং নির্ধারিত ক্লাসের পাশে "Join" বাটনে ক্লিক করুন। আলাদা জুম অ্যাকাউন্টে লগইন ছাড়াই অ্যাপ বা ব্রাউজার থেকে ক্লাসে যুক্ত হওয়া যায়।',
      },
      {
        question: 'ডাবল পেমেন্ট বা ভুল অ্যামাউন্ট পাঠালে রিফান্ড কীভাবে পাব?',
        answer:
          'পেমেন্টের ৭ দিনের মধ্যে আপনার নিবন্ধিত মোবাইল নম্বর ও TrxID সহ হোয়াটসঅ্যাপে (01911 120 610) যোগাযোগ করুন। বিস্তারিত নিয়মাবলী আমাদের রিফান্ড নীতি পেজে দেওয়া আছে।',
      },
    ],
    policiesTitle: 'সংশ্লিষ্ট নীতিমালা',
    policiesSubtitle: 'সেবা ব্যবহার ও পেমেন্ট সংক্রান্ত বিস্তারিত নিয়মাবলী পড়ুন',
    searchPlaceholder: 'প্রশ্ন খুঁজুন (যেমন: বিকাশ, ওটিপি, জুম)...',
    noFaqResults: 'আপনার খোঁজা শব্দ অনুযায়ী কোনো প্রশ্ন পাওয়া যায়নি। অনুগ্রহ করে অন্য শব্দ দিয়ে চেষ্টা করুন অথবা হোয়াটসঅ্যাপে যোগাযোগ করুন।',
    readPolicyCta: 'নীতিমালা পড়ুন',
    policyDescriptions: {
      terms: 'অ্যাকাউন্ট নিরাপত্তা, অধ্যয়ন-সহায়ক দায়মুক্তি ও ব্যবহারবিধি।',
      privacy: 'ব্যক্তিগত তথ্য সংগ্রহ, সুরক্ষা এবং ডিরেক্টরি গোপনীয়তা নিয়ন্ত্রণ।',
      refund: 'রিফান্ড যোগ্যতা, আবেদন প্রক্রিয়া ও অর্থ ফেরতের সময়সীমা।',
    },
  },
  en: {
    badge: 'Help & Support Center',
    title: 'Support & Contact',
    subtitle:
      'Get quick help with account login, payment verification, course access, or live classes.',
    updatedLabel: 'Support hours: Sat – Thu, 10:00 AM – 8:00 PM (BST)',
    hoursTitle: 'Support Hours & Response Time',
    hoursValue: 'Saturday – Thursday · 10:00 AM – 8:00 PM (Bangladesh Time)',
    hoursNote:
      'WhatsApp messages are typically answered within 30 minutes to 2 hours during support hours, with priority support on exam days.',
    addressTitle: 'Registered Office Address',
    addressValue: '169/1/A/2, Dholaipar (10th Floor), Jurain, Dhaka',
    channels: [
      {
        key: 'whatsapp',
        title: 'WhatsApp Support',
        subtitle: 'Fastest way for payment verification, unlocking modules, and screenshots.',
        value: '01911 120 610',
        ctaLabel: 'Chat on WhatsApp',
        meta: 'Fastest response · supports screenshots',
      },
      {
        key: 'phone',
        title: 'Phone Helpline',
        subtitle: 'Call directly for urgent login, enrollment, or live-class issues.',
        value: '01866 738 860',
        ctaLabel: 'Call Helpline',
        meta: '10:00 AM – 8:00 PM (Sat–Thu)',
      },
      {
        key: 'ask',
        title: 'Ask ProAssist (In-App)',
        subtitle: 'Submit your study or account question directly after signing in.',
        value: 'In-app Q&A and support portal',
        ctaLabel: 'Open Ask ProAssist',
        meta: 'Sign-in required · replies saved to your account',
      },
    ],
    checklistTitle: 'What to include when contacting support',
    checklistSubtitle: 'Sharing these details helps our team resolve your request in one reply:',
    checklistItems: [
      'Your registered 11-digit mobile number on ProAssist.',
      'The package, module, or live class name you are trying to access.',
      'For billing issues: the payment date, amount, and bKash / gateway Transaction ID (TrxID).',
      'A screenshot of any error screen if applicable.',
    ],
    faqTitle: 'Frequently Asked Questions',
    faqSubtitle: 'Quick answers to common account, billing, and study questions',
    faqs: [
      {
        question: 'When will my package be activated after bKash payment?',
        answer:
          'After you submit your Transaction ID (TrxID) at checkout, our team verifies it and activates access promptly (typically within 15–60 minutes during support hours). If delayed, send your TrxID on WhatsApp to 01911 120 610.',
      },
      {
        question: 'I did not receive my login SMS OTP. What should I do?',
        answer:
          'Confirm your number is entered in the 01XXXXXXXXX format and wait 2–3 minutes for network delivery. If it still does not arrive, retry once or call 01866 738 860 for assistance.',
      },
      {
        question: 'How do I unlock a locked learning module?',
        answer:
          'Selecting a locked module displays the required package and a quick WhatsApp support link. You can also browse available plans on the Packages page (/packages) or message our team.',
      },
      {
        question: 'How can I reset a forgotten password?',
        answer:
          'Use the Forgot Password link on the Login page to request a reset code, or contact support on WhatsApp if you need help recovering access.',
      },
      {
        question: 'How do I join a Zoom live class?',
        answer:
          'Sign in and open the Live section, then click Join next to your scheduled session. You can join inside ProAssist without needing a separate Zoom login.',
      },
      {
        question: 'How do I request a refund for a duplicate payment?',
        answer:
          'Message us on WhatsApp at 01911 120 610 within 7 days of payment with your registered phone number and TrxID. See our Refund Policy page for full eligibility details.',
      },
    ],
    policiesTitle: 'Related Policies',
    policiesSubtitle: 'Review our legal terms, data protection, and refund rules',
    searchPlaceholder: 'Search questions (e.g. bKash, OTP, Zoom)...',
    noFaqResults: 'No matching questions found. Try another keyword or message us directly on WhatsApp.',
    readPolicyCta: 'Read policy',
    policyDescriptions: {
      terms: 'Account rules, educational disclaimer, and platform usage terms.',
      privacy: 'How we collect, protect, and control your personal data.',
      refund: 'Eligibility rules, 7-day request window, and refund timelines.',
    },
  },
};

export function getSupportPageContent(locale: LandingLocale): SupportPageContent {
  return SUPPORT_CONTENT[locale];
}

export interface AboutPillar {
  icon: 'rules' | 'exams' | 'live' | 'calc';
  title: string;
  description: string;
}

export interface AboutPrinciple {
  title: string;
  body: string;
}

export interface AboutTeamMember {
  name: string;
  role: string;
  image: string;
}

export interface AboutPageContent {
  badge: string;
  title: string;
  subtitle: string;
  updatedLabel: string;
  missionHeading: string;
  missionParagraphs: string[];
  facts: Array<{ label: string; value: string }>;
  pillarsHeading: string;
  pillarsSubtitle: string;
  pillars: AboutPillar[];
  principlesHeading: string;
  principlesSubtitle: string;
  principles: AboutPrinciple[];
  teamHeading: string;
  teamSubtitle: string;
  team: AboutTeamMember[];
  studioTitle: string;
  studioBody: string;
  tradeLicenseLabel: string;
  tradeLicenseNumber: string;
}

const MANAGEMENT_TEAM: AboutTeamMember[] = [
  {
    name: 'Saiful Rahman',
    role: 'CEO',
    image: '/team/saiful-rahman.png',
  },
  {
    name: 'Imran Hossain',
    role: 'Head of Growth',
    image: '/team/imran-hossain.jpg',
  },
  {
    name: 'Moinul Islam',
    role: 'Engineering Lead',
    image: '/team/moinul-islam.jpg',
  },
  {
    name: 'Borhan Uddin Arman',
    role: 'Developer',
    image: '/team/borhan-uddin-arman.png',
  },
];

const ABOUT_CONTENT: Record<LandingLocale, AboutPageContent> = {
  bn: {
    badge: 'আমাদের সম্পর্কে',
    title: 'কর্মকর্তা ও পেশাজীবীদের জন্য আধুনিক অধ্যয়ন ও কর্মসহায়ক',
    subtitle:
      'ProAssist তৈরি করা হয়েছে বিধি-বিধানের সহজ অনুসন্ধান, বিভাগীয় ও পদোন্নতি পরীক্ষার সুশৃঙ্খল প্রস্তুতি এবং দৈনন্দিন বেতন-পেনশন হিসাব এক জায়গায় আনার জন্য।',
    updatedLabel: 'Developed by Bitnest Lab · www.proassistbd.com',
    missionHeading: 'জটিল বিধি ও হিসাবকে সহজ, দ্রুত এবং হাতের নাগালে আনার লক্ষ্য',
    missionParagraphs: [
      'চাকরির পদোন্নতি ও বিভাগীয় পরীক্ষা প্রস্তুতি এবং আর্থিক বিধি-বিধান চর্চায় নির্ভরযোগ্য তথ্য ও প্রাসঙ্গিক উদাহরণ একসাথে খুঁজে পাওয়া প্রায়ই সময়সাপেক্ষ। ProAssist সেই শূন্যস্থান পূরণে কাজ করছে।',
      'ওয়েব এবং মোবাইল অ্যাপ—উভয় মাধ্যমেই কর্মকর্তারা অধ্যায়ভিত্তিক প্রশ্নব্যাংক, মডেল টেস্ট, মক ভাইভা, অভিজ্ঞ মেন্টরদের লাইভ ক্লাস এবং T.R. ফরমসহ নির্ভুল ক্যালকুলেটর টুল ব্যবহার করতে পারেন।',
    ],
    facts: [
      { label: 'নির্মাতা', value: 'Bitnest Lab' },
      { label: 'প্ল্যাটফর্ম', value: 'ওয়েব ও মোবাইল অ্যাপ' },
      { label: 'মূল ফোকাস', value: 'বিধি, পরীক্ষা ও ক্যালকুলেটর' },
      { label: 'ভাষা সহায়তা', value: 'বাংলা ও ইংরেজি' },
    ],
    pillarsHeading: 'ProAssist-এ যা যা রয়েছে',
    pillarsSubtitle: 'প্রস্তুতি থেকে শুরু করে দৈনন্দিন হিসাব—সবকিছু সাজানো একটি একক প্ল্যাটফর্মে',
    pillars: [
      {
        icon: 'rules',
        title: 'রুলস ও সার্কুলার লাইব্রেরি',
        description:
          'প্রতিটি বিধি ও প্রজ্ঞাপন ধারা, টীকা এবং রেফারেন্সসহ গুছিয়ে রাখা, যাতে দরকারি অংশ মুহূর্তেই খুঁজে পাওয়া যায়।',
      },
      {
        icon: 'exams',
        title: 'পরীক্ষা প্রস্তুতি ও মক ভাইভা',
        description:
          'MCQ, লিখিত ও তুলনামূলক টেবিলসহ প্রশ্নব্যাংক, সময়ভিত্তিক মডেল টেস্ট এবং এআই-সহায়তায় ভাইভা অনুশীলন।',
      },
      {
        icon: 'live',
        title: 'লাইভ ক্লাস ও রেকর্ডিং',
        description:
          'অভিজ্ঞ কর্মকর্তাদের পরিচালনায় সরাসরি ইন-অ্যাপ জুম ক্লাস এবং পরবর্তী রিভিশনের জন্য সংরক্ষিত রেকর্ডিং।',
      },
      {
        icon: 'calc',
        title: 'বেতন, পেনশন ও যোগদানকাল ক্যালকুলেটর',
        description:
          'বকেয়া বিল, পেনশন ছুটি ও ল্যাম্প গ্রান্ট, এবং যোগদানকাল হিসাব—প্রিন্টযোগ্য T.R. ফরমসহ।',
      },
    ],
    principlesHeading: 'আমাদের মূলনীতি',
    principlesSubtitle: 'প্রতিটি ফিচার তৈরির পেছনে যে মানদণ্ড আমরা মেনে চলি',
    principles: [
      {
        title: 'সহজবোধ্যতা ও শৃঙ্খলা',
        body: 'দীর্ঘ ও জটিল নিয়মাবলীকে ছোট ধাপ, পরিষ্কার সারসংক্ষেপ এবং দ্রুত সার্চযোগ্য কাঠামোতে উপস্থাপন করা হয়।',
      },
      {
        title: 'দাপ্তরিক সূত্রের প্রতি শ্রদ্ধা',
        body: 'ProAssist একটি অধ্যয়ন-সহায়ক মাধ্যম; চূড়ান্ত দাপ্তরিক সিদ্ধান্তে সর্বদা সংশ্লিষ্ট অফিসিয়াল গেজেট ও প্রজ্ঞাপনই প্রামাণ্য হিসেবে অনুসরণের পরামর্শ দেওয়া হয়।',
      },
      {
        title: 'তথ্যের গোপনীয়তা প্রথম',
        body: 'ব্যবহারকারীর ব্যক্তিগত ও দাপ্তরিক তথ্য নিরাপদ রাখা হয় এবং ডিরেক্টরি শেয়ারিংয়ের ওপর পূর্ণ নিয়ন্ত্রণ ব্যবহারকারীর হাতেই থাকে।',
      },
    ],
    teamHeading: 'টিম',
    teamSubtitle: 'ProAssist-এর পণ্য, প্রবৃদ্ধি এবং প্রযুক্তির নেতৃত্বে থাকা আমাদের টিম',
    team: MANAGEMENT_TEAM,
    studioTitle: 'Bitnest Lab সম্পর্কে',
    studioBody:
      'ProAssist নিয়মিতভাবে Bitnest Lab দ্বারা ডিজাইন, ডেভেলপ ও রক্ষণাবেক্ষণ করা হয়। ব্যবহারকারীদের বাস্তব চাহিদা ও ফিডব্যাকের ভিত্তিতে প্ল্যাটফর্মটি প্রতিনিয়ত আরও সমৃদ্ধ করা হচ্ছে।',
    tradeLicenseLabel: 'ট্রেড লাইসেন্স নং',
    tradeLicenseNumber: 'TRAD/DSCC/020544/2026',
  },
  en: {
    badge: 'About ProAssist',
    title: 'A focused study and calculation companion for officers & professionals',
    subtitle:
      'ProAssist brings structured rules references, departmental and promotion exam preparation, and everyday salary & pension utilities into one clear workspace.',
    updatedLabel: 'Developed by Bitnest Lab · www.proassistbd.com',
    missionHeading: 'Making complex rules and calculations clear, fast, and accessible',
    missionParagraphs: [
      'Preparing for service examinations while navigating financial rules, circulars, and leave calculations often means piecing together scattered documents. ProAssist organizes those essentials in one dependable place.',
      'Across both web and mobile, officers can study curated question banks, sit timed model tests, practice mock viva boards, join live sessions with experienced mentors, and generate salary or pension workings with T.R. forms.',
    ],
    facts: [
      { label: 'Developed by', value: 'Bitnest Lab' },
      { label: 'Availability', value: 'Web & Mobile' },
      { label: 'Core Focus', value: 'Rules, Exams & Calculators' },
      { label: 'Languages', value: 'Bangla & English' },
    ],
    pillarsHeading: 'What we build',
    pillarsSubtitle: 'Four core capabilities designed around real preparation and service workflows',
    pillars: [
      {
        icon: 'rules',
        title: 'Rules & Circulars Library',
        description:
          'Organized chapters, sections, and references so you can locate specific provisions quickly without sifting through raw PDFs.',
      },
      {
        icon: 'exams',
        title: 'Exam Prep & Mock Viva',
        description:
          'Chapter-wise practice, timed model tests with explanations, progress tracking, and interactive mock viva practice.',
      },
      {
        icon: 'live',
        title: 'Live Classes & Recordings',
        description:
          'Direct in-app Zoom sessions led by experienced officers, paired with on-demand recordings for revision.',
      },
      {
        icon: 'calc',
        title: 'Salary, Pension & Joining Calculators',
        description:
          'Structured arrears, pension leave & lamp grant, and joining-period calculators complete with printable T.R. forms.',
      },
    ],
    principlesHeading: 'How we build',
    principlesSubtitle: 'The standards behind every tool and study module on ProAssist',
    principles: [
      {
        title: 'Clarity over clutter',
        body: 'Dense regulations are broken down into readable sections, clear comparisons, and fast search so study time goes to understanding.',
      },
      {
        title: 'Respect for official sources',
        body: 'ProAssist is strictly a study aid; official published gazettes, circulars, and departmental orders always remain the final authority.',
      },
      {
        title: 'Privacy by default',
        body: 'Personal information is safeguarded with strict access controls, and colleague directory visibility stays under your control.',
      },
    ],
    teamHeading: 'Team',
    teamSubtitle: 'The people leading product, growth, and engineering behind ProAssist',
    team: MANAGEMENT_TEAM,
    studioTitle: 'Built by Bitnest Lab',
    studioBody:
      'ProAssist is designed, engineered, and maintained by Bitnest Lab, continuously evolving alongside feedback from officers across departments.',
    tradeLicenseLabel: 'Trade License No',
    tradeLicenseNumber: 'TRAD/DSCC/020544/2026',
  },
};

export function getAboutPageContent(locale: LandingLocale): AboutPageContent {
  return ABOUT_CONTENT[locale];
}
