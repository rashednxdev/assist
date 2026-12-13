'use client';

import './last-pay-certificate.css';
import { takaInWords } from '@/lib/amount-words';

function amountNumber(raw: string): number | null {
  const ascii = raw
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/,/g, '')
    .trim();
  if (!/^\d*\.?\d*$/.test(ascii) || ascii === '' || ascii === '.') return null;
  return Number(ascii);
}

/** "১১০" or "110" → "একশত দশ টাকা।" Empty or non-numeric stays blank. */
export function takaSentence(raw: string): string {
  const amount = amountNumber(raw);
  if (amount == null) return '';
  const words = takaInWords('bn', amount).replace(/ মাত্র$/, '');
  return `${words}।`;
}

/** Closing balance + period deposit. Blank when both amounts are empty. */
export function sumTaka(a: string, b: string): string {
  const left = amountNumber(a);
  const right = amountNumber(b);
  if (left == null && right == null) return '';
  const total = (left ?? 0) + (right ?? 0);
  const text = Number.isInteger(total) ? String(total) : String(total);
  return text.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);
}

export interface LpcAdvance {
  name: string;
  sanctioned: string;
  recoveredInstallments: string;
  recoveredCount: string;
  recoverableCount: string;
  interest: string;
}

export interface LpcPosting {
  date: string;
  pay: string;
  scale: string;
  remarks: string;
}

export interface LpcServiceRow {
  post: string;
  permanent: string;
  date: string;
  dateTo: string;
  payScale: string;
  postings: LpcPosting[];
  remarks: string;
}

export interface LastPayCertificateData {
  nid: string;
  verificationNo: string;
  name: string;
  order: string;
  orderDate: string;
  workingOffice: string;
  transferredOffice: string;
  relievingDate: string;
  joiningDays: string;
  payScale: string;
  nextIncrement: string;
  paidThrough: string;
  basic: string;
  special: string;
  duty: string;
  house: string;
  medical: string;
  education: string;
  transport: string;
  tiffin: string;
  other: string;
  allowanceJ: string;
  pf: string;
  gpf: string;
  gi: string;
  houseRentDed: string;
  gas: string;
  benevolent: string;
  water: string;
  incomeTax: string;
  gpfContrib: string;
  dedI: string;
  dedJ: string;
  fullFrom1: string;
  fullTo1: string;
  fullAmt1: string;
  fullFrom2: string;
  fullTo2: string;
  fullAmt2: string;
  halfFrom1: string;
  halfTo1: string;
  halfAmt1: string;
  halfFrom2: string;
  halfTo2: string;
  halfAmt2: string;
  policyNo: string;
  premiumRate: string;
  advances: LpcAdvance[];
  balanceYear: string;
  balanceAmount: string;
  intFromYear: string;
  intFromMonth: string;
  intToYear: string;
  intToMonth: string;
  intTotal: string;
  intWords: string;
  provAmount: string;
  provWords: string;
  provOrder: string;
  provInstallments: string;
  provMonthsWords: string;
  provRecoveredMonths: string;
  provRecoveredYear: string;
  provActualYear: string;
  provInterest: string;
  provPenal: string;
  provRecoveredInst: string;
  provRecoveredAmt: string;
  provDueInst: string;
  provDueAmt: string;
  provInterestDue: string;
  motorAmount: string;
  motorWords: string;
  motorOrder: string;
  motorInstallments: string;
  motorMonthsWords: string;
  motorStartYear: string;
  motorRecoveredMonths: string;
  motorRecoveredYear: string;
  motorInterest: string;
  motorPenal: string;
  motorRecoveredInst: string;
  motorRecoveredAmt: string;
  motorDueInst: string;
  motorDueAmt: string;
  motorInterestDue: string;
  welfareAmount: string;
  welfareWords: string;
  advancePay: string;
  advanceWords: string;
  advanceSource: string;
  leaveFrom: string;
  leaveUpto: string;
  fullYears: string;
  fullMonths: string;
  fullDays: string;
  halfYears: string;
  halfMonths: string;
  halfDays: string;
  extraFrom: string;
  extraTo: string;
  firstJoin: string;
  currentJoin: string;
  birthDate: string;
  service: LpcServiceRow[];
  place: string;
  signature: string;
  signDate: string;
  designation: string;
  memoNo: string;
  memoDate: string;
  addresseeOffice: string;
  addressee1: string;
  addressee2: string;
  auditVolume: string;
  auditPage: string;
  gpfVolume: string;
  gpfPage: string;
  ledgerYear: string;
  ledgerAmounts: string[];
}

const emptyAdvance = (): LpcAdvance => ({
  name: '',
  sanctioned: '',
  recoveredInstallments: '',
  recoveredCount: '',
  recoverableCount: '',
  interest: '',
});

export const ADDRESSEE_OFFICES = [
  ['সিএএফও', 'চিফ একাউন্টস্ এন্ড ফিন্যান্স অফিসার'],
  ['ডিসিএ', 'ডিভিশনাল কন্ট্রোলার অব একাউন্টস্'],
  ['ডিএএফও', 'ডিস্ট্রিক্ট একাউন্টস্ এন্ড ফিন্যান্স অফিসার'],
  ['ইউএও', 'উপজেলা হিসাবরক্ষণ কর্মকর্তা'],
  ['এএন্ডএও', 'নিরীক্ষা ও হিসাবরক্ষণ কর্মকর্তা'],
] as const;

export function addresseeTitle(code: string): string {
  return ADDRESSEE_OFFICES.find(([key]) => key === code)?.[1] ?? '';
}

export const SERVICE_REMARK_OPTIONS = [
  '১ম যোগদান',
  'বার্ষিক ইনক্রিমেন্ট',
  'সিলেকশন গ্রেড',
  'টাইমস্কেল',
  'পদোন্নতি',
  'দক্ষতাজনিত ইনক্রিমেন্ট',
  'অন্যান্য',
] as const;

export function emptyPosting(): LpcPosting {
  return { date: '', pay: '', scale: '', remarks: '' };
}

function visiblePostings(rows: LpcPosting[]): LpcPosting[] {
  let last = -1;
  rows.forEach((row, index) => {
    if (row.date || row.pay || row.scale || row.remarks) last = index;
  });
  return rows.slice(0, last + 1);
}

function isPayFixation2026Date(dateText: string): boolean {
  const ascii = dateText.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  return ascii === '01-07-2026';
}

const emptyService = (): LpcServiceRow => ({
  post: '',
  permanent: '',
  date: '',
  dateTo: '',
  payScale: '',
  postings: [],
  remarks: '',
});

export function emptyLastPayCertificate(): LastPayCertificateData {
  return {
    nid: '',
    verificationNo: '',
    name: '',
    order: '',
    orderDate: '',
    workingOffice: '',
    transferredOffice: '',
    relievingDate: '',
    joiningDays: 'বিধি মোতাবেক',
    payScale: '',
    nextIncrement: '০১/০৭ প্রতিবছর',
    paidThrough: '',
    basic: '',
    special: '',
    duty: '',
    house: '',
    medical: '১৫০০',
    education: '',
    transport: '',
    tiffin: '',
    other: '',
    allowanceJ: '',
    pf: '১৫০',
    gpf: '১০০',
    gi: '',
    houseRentDed: '',
    gas: '',
    benevolent: '১০',
    water: '',
    incomeTax: '',
    gpfContrib: '',
    dedI: '',
    dedJ: '',
    fullFrom1: '',
    fullTo1: '',
    fullAmt1: '',
    fullFrom2: '',
    fullTo2: '',
    fullAmt2: '',
    halfFrom1: '',
    halfTo1: '',
    halfAmt1: '',
    halfFrom2: '',
    halfTo2: '',
    halfAmt2: '',
    policyNo: '',
    premiumRate: '',
    advances: [emptyAdvance(), emptyAdvance(), emptyAdvance(), emptyAdvance()],
    provActualYear: '',
    balanceYear: currentFiscalYear().split('-')[0] ?? '',
    balanceAmount: '',
    intFromYear: '',
    intFromMonth: '',
    intToYear: '',
    intToMonth: '',
    intTotal: '',
    intWords: '',
    provAmount: '',
    provWords: '',
    provOrder: '',
    provInstallments: '',
    provMonthsWords: '',
    provRecoveredMonths: '',
    provRecoveredYear: '',
    provInterest: '',
    provPenal: '',
    provRecoveredInst: '',
    provRecoveredAmt: '',
    provDueInst: '',
    provDueAmt: '',
    provInterestDue: '',
    motorAmount: '',
    motorWords: '',
    motorOrder: '',
    motorInstallments: '',
    motorStartYear: '',
    motorMonthsWords: '',
    motorRecoveredMonths: '',
    motorRecoveredYear: '',
    motorInterest: '',
    motorPenal: '',
    motorRecoveredInst: '',
    motorRecoveredAmt: '',
    motorDueInst: '',
    motorDueAmt: '',
    motorInterestDue: '',
    welfareAmount: '',
    welfareWords: '',
    advancePay: '',
    advanceWords: '',
    advanceSource: '',
    leaveFrom: '',
    leaveUpto: '',
    fullYears: '',
    fullMonths: '',
    fullDays: '',
    halfYears: '',
    halfMonths: '',
    halfDays: '',
    extraFrom: '',
    extraTo: '',
    firstJoin: '',
    currentJoin: '',
    birthDate: '',
    service: [emptyService()],
    place: '',
    signature: '',
    signDate: '',
    designation: '',
    memoNo: '',
    memoDate: '',
    addresseeOffice: '',
    addressee1: '',
    addressee2: '',
    auditVolume: '',
    auditPage: '',
    gpfVolume: '',
    gpfPage: '',
    ledgerYear: currentFiscalYear(),
    ledgerAmounts: Array.from({ length: 12 }, () => ''),
  };
}

function bnNum(value: string): string {
  return value.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);
}

/** 10 digits as ৩ ৩ ৪, 17 digits as ৪ ৩ ৩ ৩ ৪. Other lengths stay ungrouped. */
export function formatNid(raw: string): string {
  const digits = raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/\D/g, '').slice(0, 17);
  const groups = digits.length === 17 ? [4, 3, 3, 3, 4] : digits.length === 10 ? [3, 3, 4] : null;
  if (!groups) return bnNum(digits);
  let index = 0;
  const parts = groups.map((size) => {
    const part = digits.slice(index, index + size);
    index += size;
    return part;
  });
  return bnNum(parts.join(' '));
}

function V({ value, spot }: { value: string; spot?: string }) {
  return (
    <span className="lpc-fill" data-lpc-spot={spot}>
      {value ? bnNum(value) : '\u00a0'}
    </span>
  );
}

function bnMoneyText(ascii: string): string {
  return ascii.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);
}

function takaMark(value: string): string {
  const ascii = value.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d))).replace(/[^\d.]/g, '');
  if (!ascii || ascii === '.') return '';
  return `${bnMoneyText(ascii)}/-`;
}

function asciiMoney(raw: string): string {
  return raw.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
}

/** One amount: digits and a single decimal of at most two places. */
function ledgerPart(raw: string): string {
  const ascii = raw.replace(/[^\d.]/g, '');
  const dot = ascii.indexOf('.');
  if (dot < 0) return ascii;
  return `${ascii.slice(0, dot)}.${ascii.slice(dot + 1).replace(/\./g, '').slice(0, 2)}`;
}

/** Ledger month text. One plus may stand between two amounts, as in `১০০+৫০`. */
export function ledgerMoneyDigits(raw: string): string {
  const ascii = asciiMoney(raw).replace(/[^\d.+]/g, '');
  const plus = ascii.indexOf('+');
  let text = plus < 0 ? ledgerPart(ascii) : `${ledgerPart(ascii.slice(0, plus))}+${ledgerPart((ascii.slice(plus + 1).split('+')[0] ?? ''))}`;
  if (text.startsWith('+')) text = ledgerPart(text.slice(1));
  return bnMoneyText(text);
}

function ledgerPieces(value: string): string[] {
  return asciiMoney(ledgerMoneyDigits(value))
    .split('+')
    .filter((part) => amountNumber(part) != null);
}

function ledgerHasMoney(value: string): boolean {
  return ledgerPieces(value).length > 0;
}

function ledgerSumNumber(value: string): number {
  return ledgerPieces(value).reduce((sum, part) => sum + (amountNumber(part) ?? 0), 0);
}

function ledgerSheetAmount(value: string): string {
  if (!ledgerHasMoney(value)) return '';
  return `${ledgerMoneyDigits(value)}/-`;
}

/** Monthly rate is the last filled month, and only the amount before a plus. */
function premiumFromLedger(value: string): string {
  const head = asciiMoney(ledgerMoneyDigits(value)).split('+')[0] ?? '';
  if (amountNumber(head) == null) return '';
  return bnMoneyText(head);
}

/** Sum of the filled ledger span, in Bangla digits. Blank when every month is empty. */
export function ledgerTotalText(amounts: string[]): string {
  const first = amounts.findIndex((amount) => ledgerHasMoney(amount));
  if (first < 0) return '';
  let last = -1;
  amounts.forEach((amount, i) => {
    if (ledgerHasMoney(amount)) last = i;
  });
  if (last < first) return '';
  const total = amounts.slice(first, last + 1).reduce((sum, amount) => sum + ledgerSumNumber(amount), 0);
  const rounded = Math.round((total + Number.EPSILON) * 100) / 100;
  const text = Number.isInteger(rounded) ? String(rounded) : rounded.toFixed(2).replace(/\.?0+$/, '');
  return bnMoneyText(text);
}

function Tk({ value, spot }: { value: string; spot?: string }) {
  return <V value={takaMark(value)} spot={spot} />;
}

function Line({ children }: { children: React.ReactNode }) {
  return <div className="lpc-line">{children}</div>;
}

function RegisterTable({
  title,
  volume,
  page,
  volumeSpot,
  pageSpot,
}: {
  title: string;
  volume: string;
  page: string;
  volumeSpot: string;
  pageSpot: string;
}) {
  return (
    <table className="lpc-reg">
      <colgroup>
        <col className="lpc-reg-label" />
        <col className="lpc-reg-value" />
      </colgroup>
      <thead>
        <tr>
          <th colSpan={2}>{title}</th>
        </tr>
      </thead>
      <tbody>
        <tr>
          <td>ভলিয়ম-</td>
          <td data-lpc-spot={volumeSpot}>{bnNum(volume) || '\u00a0'}</td>
        </tr>
        <tr>
          <td>পেজ-</td>
          <td data-lpc-spot={pageSpot}>{bnNum(page) || '\u00a0'}</td>
        </tr>
      </tbody>
    </table>
  );
}

const LEDGER_MONTH_NAMES = [
  'জুলাই',
  'আগষ্ট',
  'সেপ্টেম্বর',
  'অক্টোবর',
  'নভেম্বর',
  'ডিসেম্বর',
  'জানুয়ারি',
  'ফেব্রুয়ারি',
  'মার্চ',
  'এপ্রিল',
  'মে',
  'জুন',
];

/** Bangladesh fiscal year starts in July. Current year, then the previous five. */
export function fiscalYearOptions(now = new Date()): string[] {
  const start = now.getMonth() >= 6 ? now.getFullYear() : now.getFullYear() - 1;
  return Array.from({ length: 6 }, (_, i) => {
    const year = start - i;
    return `${bnNum(String(year))}-${bnNum(String(year + 1))}`;
  });
}

export function currentFiscalYear(now = new Date()): string {
  return fiscalYearOptions(now)[0] ?? '';
}

export function ledgerMonthLabels(fiscalYear: string): string[] {
  const [from = '', to = ''] = fiscalYear.split('-');
  const first = from.slice(-2);
  const second = to.slice(-2);
  return LEDGER_MONTH_NAMES.map((name, i) => `${name}/${i < 6 ? first : second}`);
}

/** Provident-fund fields that follow the ledger. Closing year is the fiscal year's first year. */
export function ledgerFundFields(fiscalYear: string, amounts: string[]) {
  const [from = '', to = ''] = fiscalYear.split('-');
  const first = amounts.findIndex((amount) => ledgerHasMoney(amount));
  let last = -1;
  amounts.forEach((amount, i) => {
    if (ledgerHasMoney(amount)) last = i;
  });
  const yearOf = (index: number) => (index < 6 ? from : to);
  const filled = first >= 0 && last >= first;
  return {
    premiumRate: filled ? premiumFromLedger(amounts[last] ?? '') : '',
    balanceYear: from,
    intFromYear: filled ? yearOf(first) : '',
    intFromMonth: filled ? (LEDGER_MONTH_NAMES[first] ?? '') : '',
    intToYear: filled ? yearOf(last) : '',
    intToMonth: filled ? (LEDGER_MONTH_NAMES[last] ?? '') : '',
    intTotal: ledgerTotalText(amounts),
  };
}

export function LastPayCertificateSheet({ data }: { data: LastPayCertificateData }) {
  const adv = data.advances;
  const depositTotal = sumTaka(data.balanceAmount, data.intTotal);
  const ledgerYear = data.ledgerYear || currentFiscalYear();
  const ledgerMonths = ledgerMonthLabels(ledgerYear);
  return (
    <div className="lpc-sheet salary-tr-form">
      <section className="tr-page lpc-page">
        <header className="lpc-head" data-lpc-anchor="0">
          <div className="lpc-kicker">ফরম নং-এটিসি ৫ (ক)</div>
          <div className="lpc-nid">
            <div className="lpc-nid-line">জাতীয় পরিচয়পত্র নম্বরঃ <span className="lpc-fill lpc-nid-no" data-lpc-spot="nid">{formatNid(data.nid) || '\u00a0'}</span></div>
            <div>ভেরিফিকেশন নম্বরঃ <V value={data.verificationNo} spot="verificationNo" /></div>
          </div>
          <h1 className="lpc-title">শেষ বেতনের প্রত্যয়ন পত্র</h1>
          <p className="lpc-sub">[অডিট কোড-এর এপেন্ডিক্স ৩-এর ৫ম অনুচ্ছেদ দ্রষ্টব্য]</p>
        </header>

        <div className="lpc-sec" data-lpc-anchor="1">
          <div className="lpc-no">১|</div>
          <div>
            <Line>জনাব/বেগম <V value={data.name} spot="name" /></Line>
            <Line>ক. বদলীর আদেশ নম্বর: <V value={data.order} spot="order" /> তারিখ: <V value={data.orderDate} spot="orderDate" /></Line>
            <Line>খ. কর্মরত অফিসের নাম: <V value={data.workingOffice} spot="workingOffice" /></Line>
            <div className="lpc-reg-anchor">
              <RegisterTable title="অডিট রেজিস্টার" volume={data.auditVolume} page={data.auditPage} volumeSpot="auditVolume" pageSpot="auditPage" />
              <Line>গ. বদলীকৃত অফিসের নাম: <V value={data.transferredOffice} spot="transferredOffice" /></Line>
              <Line>ঘ. কর্মরত অফিসে দায়িত্বভার প্রদানের/অব্যাহতির তারিখ: <V value={data.relievingDate} spot="relievingDate" /></Line>
              <Line>ঙ. বদলীকৃত অফিসে যোগদানের জন্য প্রাপ্য সময়: <V value={data.joiningDays} spot="joiningDays" /></Line>
              <Line>চ. বেতন স্কেল টাকা: <V value={data.payScale} spot="payScale" /></Line>
              <Line>ছ. বার্ষিক বেতন বৃদ্ধির পরবর্তী তারিখ: <V value={data.nextIncrement} spot="nextIncrement" /></Line>
            </div>
          </div>
        </div>

        <div className="lpc-band">
          <div className="lpc-band-main">
            <div className="lpc-sec" data-lpc-anchor="2">
              <div className="lpc-no">২|</div>
              <div>
                <Line>তাহাকে খ্রি: <V value={data.paidThrough} spot="paidThrough" /> তারিখ পর্যন্ত নিম্নবর্ণিত বেতন-ভাতাদি পরিশোধ করা হইয়াছেঃ</Line>
                <div className="lpc-grid2">
                  <Line>ক. (৩১১১১০১) মূল বেতন টাকা: <Tk value={data.basic} spot="basic" /></Line>
                  <Line>খ. (৩১১১৩৫২) বিশেষ সুবিধা টাকা: <Tk value={data.special} spot="special" /></Line>
                  <Line>গ. (৩১১১৩১০) বাড়ি ভাড়া ভাতা: <Tk value={data.house} spot="house" /></Line>
                  <Line>ঘ. (৩২১১১০৬) আপ্যায়ন ভাতা: <Tk value={data.duty} spot="duty" /></Line>
                  <Line>ঙ. (৩১১১৩১১) চিকিৎসাভাতা: <Tk value={data.medical} /></Line>
                  <Line>চ. (৩১১১৩০৬) শিক্ষা ভাতা: <Tk value={data.education} spot="education" /></Line>
                  <Line>ছ. (৩১১১৩০১) দায়িত্ব ভাতা: <Tk value={data.transport} spot="transport" /></Line>
                  <Line>জ. (৩১১১৩১২) মোবাইল ভাতা: <Tk value={data.tiffin} spot="tiffin" /></Line>
                  <Line>ঝ. (৩১১১৩১৩) টেলিফোন নগদায়ন ভাতা: <Tk value={data.other} spot="other" /></Line>
                  <Line>ঞ. <Tk value={data.allowanceJ} spot="allowanceJ" /></Line>
                </div>
              </div>
            </div>

            <div className="lpc-sec" data-lpc-anchor="3">
              <div className="lpc-no">৩|</div>
              <div>
                <div>কর্তনসমূহের বিবরণঃ</div>
                <div className="lpc-grid2">
                  <Line>ক. (৮১৭২৫০৩) কল্যাণ তহবিল টাকা: <Tk value={data.pf} /></Line>
                  <Line>খ. (৮১৭২৫০৪) যৌথ বীমা টাকা: <Tk value={data.gpf} /></Line>
                  <Line>গ. (৩৮২১১০৩) পৌর কর টাকা: <Tk value={data.gi} spot="gi" /></Line>
                  <Line>ঘ. (৮১৭২৪০১) গ্যাস ভাড়া বাবদ টাকা: <Tk value={data.houseRentDed} spot="houseRentDed" /></Line>
                  <Line>ঙ. (১৪২২৪০৪) পানি/পয়ঃপ্রনালী টাকা: <Tk value={data.water} spot="water" /></Line>
                  <Line>চ. (১১৬২১০১) স্ট্যাম্প: <Tk value={data.benevolent} /></Line>
                  <Line>ছ. (১১১১১০১) আয়কর টাকা: <Tk value={data.incomeTax} spot="incomeTax" /></Line>
                  <Line>জ. (৮১১২২০১) জিপিএফ টাকা: <Tk value={data.gpfContrib} spot="gpfContrib" /></Line>
                  <Line>ঝ. <Tk value={data.dedI} spot="dedI" /></Line>
                  <Line>ঞ. <Tk value={data.dedJ} spot="dedJ" /></Line>
                </div>
              </div>
            </div>

            <div className="lpc-sec" data-lpc-anchor="4">
              <div className="lpc-no">৪|</div>
              <div>
                <div>তাহাকে নিম্ন বর্ণিত ছুটির বেতন প্রদান করা হইয়াছেঃ প্রযোজ্য নহে।</div>
                <Line>ক. পূর্ণ বেতনে <V value={data.fullFrom1} spot="fullFrom1" /> হইতে <V value={data.fullTo1} spot="fullTo1" /> পর্যন্ত মাসিক <Tk value={data.fullAmt1} spot="fullAmt1" /> টাকা হারে</Line>
                <Line>খ. অর্ধ বেতনে <V value={data.halfFrom1} spot="halfFrom1" /> হইতে <V value={data.halfTo1} spot="halfTo1" /> পর্যন্ত মাসিক <Tk value={data.halfAmt1} spot="halfAmt1" /> টাকা হারে</Line>
              </div>
            </div>
          </div>
          <aside className="lpc-ledger" data-lpc-anchor="ledger">
            <div className="lpc-ledger-title" data-lpc-spot="ledgerYear">লেজার কার্ড ({ledgerYear.replace('-', '- ')})</div>
            {(() => {
              const amounts = data.ledgerAmounts;
              const first = amounts.findIndex((amount) => ledgerHasMoney(amount));
              let last = -1;
              amounts.forEach((amount, i) => {
                if (ledgerHasMoney(amount)) last = i;
              });
              if (first < 0 || last < first) return null;
              const shown = amounts.slice(first, last + 1);
              const totalText = ledgerTotalText(amounts);
              return (
                <>
                  {ledgerMonths.slice(first, last + 1).map((month, i) => (
                    <div key={month} className="lpc-ledger-row" data-lpc-spot={`ledger-${first + i}`}>
                      <span>{bnNum(String(first + i + 1))}. {month} =</span>
                      <span className="lpc-ledger-amt">{ledgerSheetAmount(shown[i] ?? '')}</span>
                    </div>
                  ))}
                  <div className="lpc-ledger-row lpc-ledger-total">
                    <span>মোট =</span>
                    <span className="lpc-ledger-amt">{totalText}/-</span>
                  </div>
                  <div className="lpc-ledger-words">কথায়- {takaSentence(totalText)}</div>
                </>
              );
            })()}
          </aside>
        </div>

        <div className="lpc-sec" data-lpc-anchor="5">
          <div className="lpc-no">৫|</div>
          <div>
            <div>ভবিষ্য তহবিলের হিসাব সংক্রান্ত বিবরণঃ</div>
            <Line>ক. ভবিষ্য তহবিলের হিসাব নম্বর <V value={data.policyNo} spot="policyNo" /></Line>
            <Line>খ. ভবিষ্য তহবিলের বর্তমান মাসিক চাঁদার হার <V value={data.premiumRate} spot="premiumRate" /></Line>
            <div className="lpc-reg-anchor">
              <RegisterTable title="জিপিএফ রেজিস্টার" volume={data.gpfVolume} page={data.gpfPage} volumeSpot="gpfVolume" pageSpot="gpfPage" />
              <div>গ. ভবিষ্য তহবিল অগ্রিমসমূহ :</div>
            </div>
            <table className="lpc-table">
              <thead>
                <tr>
                  <th>অগ্রিমের নম্বর</th>
                  <th>মঞ্জুরীকৃত অগ্রিমের পরিমাণ</th>
                  <th>পরিশোধের মোট কিস্তির সংখ্যা</th>
                  <th>আদায়কৃত কিস্তির সংখ্যা</th>
                  <th>আদায়যোগ্য কিস্তির সংখ্যা</th>
                  <th>সুদের পরিমাণ</th>
                </tr>
              </thead>
              <tbody>
                {['১ম অগ্রিম', '২য় অগ্রিম', '৩য় অগ্রিম', '৪র্থ অগ্রিম'].map((label, i) => (
                  <tr key={label}>
                    <td className="left">{label}</td>
                    <td data-lpc-spot={`adv-${i}-sanctioned`}>{takaMark(adv[i]?.sanctioned ?? '')}</td>
                    <td data-lpc-spot={`adv-${i}-recoveredInstallments`}>{bnNum(adv[i]?.recoveredInstallments ?? '')}</td>
                    <td data-lpc-spot={`adv-${i}-recoveredCount`}>{bnNum(adv[i]?.recoveredCount ?? '')}</td>
                    <td data-lpc-spot={`adv-${i}-recoverableCount`}>{bnNum(adv[i]?.recoverableCount ?? '')}</td>
                    <td data-lpc-spot={`adv-${i}-interest`}>{takaMark(adv[i]?.interest ?? '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Line>ঘ. <V value={data.balanceYear} spot="balanceYear" /> সালের ৩০ শে জুন তারিখে ৫ (ক)-এ বর্ণিত ভবিষ্য তহবিলে সমাপনী স্থিতির পরিমাণ টাকা <Tk value={data.balanceAmount} spot="balanceAmount" /></Line>
            <Line>(কথায়) <V value={takaSentence(data.balanceAmount)} /></Line>
            <p className="lpc-flow">
              ঙ. <V value={data.intFromYear} spot="intFromYear" /> সালের <V value={data.intFromMonth} spot="intFromMonth" /> মাস হইতে <V value={data.intToYear} spot="intToYear" /> সালের <V value={data.intToMonth} spot="intToMonth" /> মাস পর্যন্ত জমা = <Tk value={data.intTotal} spot="intTotal" /> (কথায়) <span className="lpc-words">{takaSentence(data.intTotal) || '\u00a0'}</span>
            </p>
            <p className="lpc-flow">
              মাস পর্যন্ত মোট জমার পরিমাণ <Tk value={depositTotal} /> (কথায়) <span className="lpc-words">{takaSentence(depositTotal) || '\u00a0'}</span>
            </p>
          </div>
        </div>

        <div className="lpc-sec" data-lpc-anchor="6">
          <div className="lpc-no">৬|</div>
          <div>
            <div>গৃহনির্মাণ অগ্রিমের বিবরণঃ</div>
            <Line>ক. মঞ্জুরীকৃত অগ্রিমের পরিমাণ টাকা <Tk value={data.provAmount} spot="provAmount" /> (কথায়) <V value={takaSentence(data.provAmount)} /></Line>
            <Line>খ. মঞ্জুরীর আদেশ নম্বর ও তারিখ <V value={data.provOrder} spot="provOrder" /></Line>
            <Line>গ. পরিশোধের মোট কিশ্তির সংখ্যা <V value={data.provInstallments} spot="provInstallments" /> <span className="lpc-fixed">প্রযোজ্য নয়</span></Line>
            <Line>ঘ. মঞ্জুরি আদেশ অনুযায়ী কর্তন আরম্ভ হওয়ার মাস <V value={data.provMonthsWords} spot="provMonthsWords" /> সাল <V value={data.provRecoveredYear} spot="provRecoveredYear" /></Line>
            <Line>ঙ. কর্তন আরম্ভ হওয়ার প্রকৃত মাস <V value={data.provRecoveredMonths} spot="provRecoveredMonths" /> সাল <V value={data.provActualYear} spot="provActualYear" /></Line>
            <Line>চ. সুদের হার <V value={data.provInterest} spot="provInterest" /> ছ. দন্ড সুদের হার <V value={data.provPenal} spot="provPenal" /></Line>
            <Line>জ. আদায়কৃত মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.provRecoveredInst} spot="provRecoveredInst" /> <Tk value={data.provRecoveredAmt} spot="provRecoveredAmt" /> (কথায়) <V value={takaSentence(data.provRecoveredAmt)} /></Line>
            <Line>ঝ. আদায়যোগ্য মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.provDueInst} spot="provDueInst" /> <Tk value={data.provDueAmt} spot="provDueAmt" /> (কথায়) <V value={takaSentence(data.provDueAmt)} /></Line>
            <Line>ঞ. অগ্রিমের উপর অর্জিত সুদ আদায়যোগ্য <Tk value={data.provInterestDue} spot="provInterestDue" /></Line>
          </div>
        </div>
        <p className="lpc-continued">(চলমান পাতা)</p>
      </section>

      <section className="tr-page lpc-page lpc-page-2">
        <div className="lpc-sec" data-lpc-anchor="7">
          <div className="lpc-no">৭|</div>
          <div>
            <div>মোটর কার/মোটর সাইকেল/বাই সাইকেল অগ্রিমের বিবরণঃ সুদমুক্ত</div>
            <Line>ক. মঞ্জুরীকৃত অগ্রিমের পরিমাণ টাকা <Tk value={data.motorAmount} spot="motorAmount" /> (কথায়) <V value={takaSentence(data.motorAmount)} /></Line>
            <Line>খ. মঞ্জুরীর আদেশ নম্বর ও তারিখ <V value={data.motorOrder} spot="motorOrder" /></Line>
            <Line>গ. পরিশোধের মোট কিশ্তির সংখ্যা <V value={data.motorInstallments} spot="motorInstallments" /> <span className="lpc-fixed">প্রযোজ্য নহে</span></Line>
            <Line>ঘ. মঞ্জুরি আদেশ অনুযায়ী কর্তন আরম্ভ হওয়ার মাস <V value={data.motorMonthsWords} spot="motorMonthsWords" /> সাল <V value={data.motorStartYear} spot="motorStartYear" /></Line>
            <Line>ঙ. কর্তন আরম্ভ হওয়ার প্রকৃত মাস <V value={data.motorRecoveredMonths} spot="motorRecoveredMonths" /> সাল <V value={data.motorRecoveredYear} spot="motorRecoveredYear" /></Line>
            <Line>চ. সুদের হার <V value={data.motorInterest} spot="motorInterest" /> ছ. দন্ড সুদের হার <V value={data.motorPenal} spot="motorPenal" /></Line>
            <Line>জ. আদায়কৃত মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.motorRecoveredInst} spot="motorRecoveredInst" /> <Tk value={data.motorRecoveredAmt} spot="motorRecoveredAmt" /> (কথায়) <V value={takaSentence(data.motorRecoveredAmt)} /></Line>
            <Line>ঝ. আদায়যোগ্য মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.motorDueInst} spot="motorDueInst" /> <Tk value={data.motorDueAmt} spot="motorDueAmt" /> (কথায়) <V value={takaSentence(data.motorDueAmt)} /></Line>
            <Line>ঞ. অগ্রিমের উপর অর্জিত সুদ আদায়যোগ্য <Tk value={data.motorInterestDue} spot="motorInterestDue" /></Line>
          </div>
        </div>

        <div className="lpc-sec" data-lpc-anchor="8">
          <div className="lpc-no">৮।</div>
          <div>
            <Line>ভ্রমণ ভাতা/দৈনিক ভাতা বাবদ প্রদত্ত অগ্রিম টাকা <Tk value={data.welfareAmount} spot="welfareAmount" /></Line>
            <div>যাহা ভ্রমণ ভাত বিলের মাধ্যমে সমন্বয়যোগ্য।</div>
          </div>
        </div>

        <div className="lpc-sec" data-lpc-anchor="9">
          <div className="lpc-no">৯।</div>
          <div>
            <Line>অগ্রিম বেতন টাকা <Tk value={data.advancePay} spot="advancePay" /> প্রযোজ্য নহে। (কথায়) <V value={takaSentence(data.advancePay)} /></Line>
            <Line>যাহা <V value={data.advanceSource} spot="advanceSource" /> কিস্তিতে মাসিক বেতন বিল হইতে সমন্বয়যোগ্য।</Line>
          </div>
        </div>

        <div className="lpc-sec" data-lpc-anchor="10">
          <div className="lpc-no">১০।</div>
          <div>
            <Line>খ্রি: <V value={data.leaveFrom} spot="leaveFrom" /> হতে খ্রি: <V value={data.leaveUpto} spot="leaveUpto" /> তারিখ পর্যন্ত তাহার প্রাপ্য ছুটির বিবরণঃ</Line>
            <Line>ক. পূর্ণ গড় বেতনে <V value={data.fullYears} spot="fullYears" /> বছর <V value={data.fullMonths} spot="fullMonths" /> মাস <V value={data.fullDays} spot="fullDays" /> দিন</Line>
            <Line>খ. অর্ধ গড় বেতনে <V value={data.halfYears} spot="halfYears" /> বছর <V value={data.halfMonths} spot="halfMonths" /> মাস <V value={data.halfDays} spot="halfDays" /> দিন</Line>
          </div>
        </div>

        <div className="lpc-sec" data-lpc-anchor="11">
          <div className="lpc-no">১১|</div>
          <div>
            <div>অননুমোদিত ছুটির বিবরণ প্রযোজ্য নহে।</div>
            <Line><V value={data.extraFrom} spot="extraFrom" /> তারিখ হইতে <V value={data.extraTo} spot="extraTo" /> পর্যন্ত।</Line>
          </div>
        </div>

        <div className="lpc-sec" data-lpc-anchor="12">
          <div className="lpc-no">১২|</div>
          <div>
            <div>চাকুরির বিবরণীঃ</div>
            <Line>ক. চাকুরিতে প্রথম যোগদান: <V value={data.firstJoin} spot="firstJoin" /> খ. বর্তমান পদে যোগদান: <V value={data.currentJoin} spot="currentJoin" /></Line>
            <Line>গ. জন্ম তারিখ <V value={data.birthDate} spot="birthDate" /></Line>
            <table className="lpc-table lpc-service">
              <thead>
                <tr>
                  <th>চাকুরিস্থল</th>
                  <th>স্থায়ী নিয়োগ</th>
                  <th>তারিখ</th>
                  <th>অফিসিয়েটিং নিয়োগ</th>
                  <th>তারিখ</th>
                  <th>বেতন</th>
                  <th>অফিসিয়েটিং বেতন</th>
                  <th>মন্তব্য</th>
                </tr>
              </thead>
              <tbody>
                {data.service.slice(0, 1).map((row, i) => {
                  const postings = visiblePostings(row.postings);
                  return (
                    <tr key={i}>
                      <td className="lpc-rise lpc-rise-up" data-lpc-spot="service-post"><span>{bnNum(row.post)}</span></td>
                      <td className="lpc-rise lpc-rise-up" data-lpc-spot="service-permanent"><span>{bnNum(row.permanent)}</span></td>
                      <td className="lpc-date-range" data-lpc-spot="service-date">
                        {row.date || row.dateTo ? (
                          <>
                            <span>{bnNum(row.date) || '\u00a0'}</span>
                            <span>হতে</span>
                            <span>{bnNum(row.dateTo) || '\u00a0'}</span>
                          </>
                        ) : null}
                      </td>
                      <td className="lpc-stack" data-lpc-spot="service-officiating">{bnNum(row.payScale)}</td>
                      <td className="lpc-stack">
                        {postings.map((item, n) => (
                          <div key={n} className="lpc-slot">{bnNum(item.date) || '\u00a0'}</div>
                        ))}
                      </td>
                      <td className="lpc-stack">
                        {postings.map((item, n) => (
                          <div
                            key={n}
                            className={`lpc-slot${isPayFixation2026Date(item.date) ? ' lpc-pay-fix-print' : ''}`}
                            data-lpc-spot={`posting-${n}-pay`}
                          >
                            {takaMark(item.pay) || '\u00a0'}
                          </div>
                        ))}
                      </td>
                      <td className="lpc-stack">
                        {postings.map((item, n) => (
                          <div key={n} className="lpc-slot" data-lpc-spot={`posting-${n}-scale`}>{bnNum(item.scale) || '\u00a0'}</div>
                        ))}
                      </td>
                      <td className="lpc-stack">
                        {postings.map((item, n) => (
                          <div key={n} className="lpc-slot" data-lpc-spot={`posting-${n}-remarks`}>{bnNum(item.remarks) || '\u00a0'}</div>
                        ))}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lpc-memo">
          <div className="lpc-memo-top">
            <div>স্মারকঃ <span className="lpc-fill" data-lpc-spot="memoNo">{bnNum(data.memoNo) || '\u00a0'}</span></div>
            <div className="lpc-memo-date">
              তারিখঃ <span className="lpc-fill" data-lpc-spot="memoDate">{bnNum(data.memoDate) || '\u00a0'}</span>
              <span className="lpc-memo-dots" />
            </div>
          </div>
          <div className="lpc-memo-gap" />
          <div>বরাবর</div>
          <div>১। <span className="lpc-fill" data-lpc-spot="addressee1">{bnNum([addresseeTitle(data.addresseeOffice), data.addressee1].filter((part) => part.trim()).join(', ')) || '\u00a0'}</span></div>
          <div>২। <span className="lpc-fill" data-lpc-spot="addressee2">{bnNum([data.name, data.addressee2, data.transferredOffice].filter((part) => part.trim()).join(', ')) || '\u00a0'}</span></div>
          <div>৩। অফিস কপি।</div>
        </div>

        <div className="lpc-note">
          <div>নোটঃ</div>
          <div>ক. যদি উক্ত তথ্যাবলি অফিস রেকর্ড হইতে পাওয়া না যায় তবে সংশ্লিষ্ট কর্মকর্তা/কর্মচারীর ঘোষণা অনুযায়ী পূরণযোগ্য। সেক্ষেত্রে মন্তব্য কলামে তাহা সুস্পষ্টভাবে উল্লেখ থাকিতে হইবে।</div>
          <div>খ. স্থান সংকুলান না হইলে এই প্রত্যয়নপত্রের সঙ্গে অতিরিক্ত কাগজ ব্যবহার করা যাইতে পারে।</div>
        </div>

        <div className="lpc-sign">
          <div><span className="lpc-sign-line" />অডিটর</div>
          <div><span className="lpc-sign-line" />সুপার</div>
          <div><span className="lpc-sign-line" />নিরীক্ষা ও হিসাবরক্ষণ কর্মকর্তা</div>
        </div>
      </section>
    </div>
  );
}
