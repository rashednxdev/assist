'use client';

import './last-pay-certificate.css';
import { takaInWords } from '@/lib/amount-words';

/** "১১০" or "110" → "একশত দশ টাকা।" Empty or non-numeric stays blank. */
export function takaSentence(raw: string): string {
  const ascii = raw
    .replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)))
    .replace(/,/g, '')
    .trim();
  if (!/^\d+(\.\d+)?$/.test(ascii)) return '';
  const words = takaInWords('bn', Number(ascii)).replace(/ মাত্র$/, '');
  return `${words}।`;
}

export interface LpcAdvance {
  name: string;
  sanctioned: string;
  recoveredInstallments: string;
  recoveredCount: string;
  recoverableCount: string;
  interest: string;
}

export interface LpcServiceRow {
  post: string;
  permanent: string;
  date: string;
  payScale: string;
  officiatingDate: string;
  pay: string;
  payScalePay: string;
  remarks: string;
}

export interface LastPayCertificateData {
  nid: string;
  verificationNo: string;
  name: string;
  order: string;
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
  pf: string;
  gpf: string;
  gi: string;
  houseRentDed: string;
  gas: string;
  benevolent: string;
  water: string;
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
}

const emptyAdvance = (): LpcAdvance => ({
  name: '',
  sanctioned: '',
  recoveredInstallments: '',
  recoveredCount: '',
  recoverableCount: '',
  interest: '',
});

const emptyService = (): LpcServiceRow => ({
  post: '',
  permanent: '',
  date: '',
  payScale: '',
  officiatingDate: '',
  pay: '',
  payScalePay: '',
  remarks: '',
});

export function emptyLastPayCertificate(): LastPayCertificateData {
  return {
    nid: '',
    verificationNo: '',
    name: '',
    order: '',
    workingOffice: '',
    transferredOffice: '',
    relievingDate: '',
    joiningDays: '',
    payScale: '',
    nextIncrement: '',
    paidThrough: '',
    basic: '',
    special: '',
    duty: '',
    house: '',
    medical: '1500/=',
    education: '',
    transport: '',
    tiffin: '',
    other: '',
    pf: '',
    gpf: '',
    gi: '',
    houseRentDed: '',
    gas: '',
    benevolent: '',
    water: '',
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
    balanceYear: '',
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
  };
}

function bnNum(value: string): string {
  return value.replace(/\d/g, (d) => '০১২৩৪৫৬৭৮৯'[Number(d)] ?? d);
}

function V({ value }: { value: string }) {
  return <span className="lpc-fill">{value ? bnNum(value) : '\u00a0'}</span>;
}

function Line({ children }: { children: React.ReactNode }) {
  return <div className="lpc-line">{children}</div>;
}

export function LastPayCertificateSheet({ data }: { data: LastPayCertificateData }) {
  const adv = data.advances;
  return (
    <div className="lpc-sheet salary-tr-form">
      <section className="tr-page lpc-page">
        <header className="lpc-head">
          <div className="lpc-nid">
            <div>এনআইডি : <V value={data.nid} /></div>
            <div>ভেরিফিকেশন নং- <V value={data.verificationNo} /></div>
          </div>
          <div className="lpc-kicker">ফরম নং-এটিসি ৫ (ক)</div>
          <h1 className="lpc-title">শেষ বেতনের প্রত্যয়নপত্র</h1>
          <p className="lpc-sub">[অডিট কোড-এর অ্যাপেন্ডিক্স ৩-এর ৫ম অনুচ্ছেদ দ্রষ্টব্য]</p>
        </header>

        <div className="lpc-sec">
          <div className="lpc-no">১।</div>
          <div>
            <Line>জনাব/বেগম <V value={data.name} /></Line>
            <Line>ক. বদলির আদেশ নম্বর ও তারিখ <V value={data.order} /></Line>
            <Line>খ. কর্মরত অফিসের নাম <V value={data.workingOffice} /></Line>
            <Line>গ. বদলিকৃত অফিসের নাম <V value={data.transferredOffice} /></Line>
            <Line>ঘ. কর্মরত অফিসে শেষ কর্মদিবস/অব্যাহতির তারিখ <V value={data.relievingDate} /></Line>
            <Line>ঙ. বদলিকৃত অফিসে যোগদানের জন্য প্রদত্ত সময় <V value={data.joiningDays} /> দিন</Line>
            <Line>চ. বেতন স্কেল টাকা <V value={data.payScale} /></Line>
            <Line>ছ. বার্ষিক বেতন বৃদ্ধির পরবর্তী তারিখ <V value={data.nextIncrement} /></Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">২।</div>
          <div>
            <Line>তাঁহাকে <V value={data.paidThrough} /> তারিখ পর্যন্ত নিম্নবর্ণিত বেতন-ভাতাদি পরিশোধ করা হইয়াছে :</Line>
            <div className="lpc-grid2">
              <Line>ক. মূল বেতন টাকা <V value={data.basic} /></Line>
              <Line>খ. বিশেষ বেতন টাকা <V value={data.special} /></Line>
              <Line>গ. দায়িত্ব/বিশেষ ভাতা টাকা <V value={data.duty} /></Line>
              <Line>ঘ. বাড়ি ভাড়া ভাতা টাকা <V value={data.house} /></Line>
              <Line>ঙ. চিকিৎসা ভাতা টাকা <V value={data.medical} /></Line>
              <Line>চ. মহার্ঘ ভাতা টাকা <V value={data.education} /></Line>
              <Line>ছ. যাতায়াত ভাতা টাকা <V value={data.transport} /></Line>
              <Line>জ. টিফিন ভাতা টাকা <V value={data.tiffin} /></Line>
            </div>
            <Line>ঝ. অন্যান্য ভাতা (যদি থাকে) টাকা <V value={data.other} /></Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">৩।</div>
          <div>
            <div>কর্তনসমূহের বিবরণ :</div>
            <div className="lpc-grid2">
              <Line>ক. কল্যাণ তহবিল টাকা <V value={data.pf} /></Line>
              <Line>খ. যৌথ বীমা টাকা <V value={data.gpf} /></Line>
              <Line>গ. ডাক জীবন বীমা টাকা <V value={data.gi} /></Line>
              <Line>ঘ. বাড়ি ভাড়া টাকা <V value={data.houseRentDed} /></Line>
              <Line>ঙ. গ্যাস বিল বাবদ টাকা <V value={data.gas} /></Line>
              <Line>চ. পৌরকর টাকা <V value={data.benevolent} /></Line>
            </div>
            <Line>ছ. পানি/পয়ঃপ্রণালী টাকা <V value={data.water} /></Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">৪।</div>
          <div>
            <div>তাঁহাকে নিম্নরূপ ছুটিতে বেতন প্রদান করা হইয়াছে :</div>
            <Line>ক. পূর্ণ বেতনে <V value={data.fullFrom1} /> হইতে <V value={data.fullTo1} /> পর্যন্ত মাসিক <V value={data.fullAmt1} /> টাকা হারে</Line>
            <Line><V value={data.fullFrom2} /> হইতে <V value={data.fullTo2} /> পর্যন্ত মাসিক <V value={data.fullAmt2} /> টাকা হারে</Line>
            <Line>খ. অর্ধ বেতনে <V value={data.halfFrom1} /> হইতে <V value={data.halfTo1} /> পর্যন্ত মাসিক <V value={data.halfAmt1} /> টাকা হারে</Line>
            <Line><V value={data.halfFrom2} /> হইতে <V value={data.halfTo2} /> পর্যন্ত মাসিক <V value={data.halfAmt2} /> টাকা হারে</Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">৫।</div>
          <div>
            <div>ভবিষ্য তহবিলের হিসাব সংক্রান্ত বিবরণ :</div>
            <Line>ক. ভবিষ্য তহবিলের হিসাব নম্বর <V value={data.policyNo} /></Line>
            <Line>খ. ভবিষ্য তহবিলের বর্তমান মাসিক চাঁদার হার <V value={data.premiumRate} /></Line>
            <div>গ. ভবিষ্য তহবিল অগ্রিমসমূহ :</div>
            <table className="lpc-table">
              <thead>
                <tr>
                  <th>অগ্রিমের নম্বর</th>
                  <th>মঞ্জুরিকৃত অগ্রিমের পরিমাণ</th>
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
                    <td>{bnNum(adv[i]?.sanctioned ?? '')}</td>
                    <td>{bnNum(adv[i]?.recoveredInstallments ?? '')}</td>
                    <td>{bnNum(adv[i]?.recoveredCount ?? '')}</td>
                    <td>{bnNum(adv[i]?.recoverableCount ?? '')}</td>
                    <td>{bnNum(adv[i]?.interest ?? '')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <Line>ঘ. <V value={data.balanceYear} /> সালের ৩০শে জুন তারিখে ৫ (ক)-এ বর্ণিত ভবিষ্য তহবিলে সমাপনী স্থিতির পরিমাণ টাকা <V value={data.balanceAmount} /> (কথায়) <V value={takaSentence(data.balanceAmount)} /></Line>
            <Line>
              ঙ. <V value={data.intFromYear} /> সালের <V value={data.intFromMonth} /> মাস হইতে <V value={data.intToYear} /> সালের <V value={data.intToMonth} /> মাস পর্যন্ত সুদ <V value={data.intTotal} /> মোট সুদের পরিমাণ <V value={takaSentence(data.intTotal)} /> (কথায়)
            </Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">৬।</div>
          <div>
            <div>গৃহনির্মাণ অগ্রিমের বিবরণ :</div>
            <Line>ক. মঞ্জুরিকৃত অগ্রিমের পরিমাণ টাকা <V value={data.provAmount} /> (কথায়) <V value={takaSentence(data.provAmount)} /></Line>
            <Line>খ. মঞ্জুরি আদেশ নম্বর ও তারিখ <V value={data.provOrder} /></Line>
            <Line>গ. পরিশোধের মোট কিস্তির সংখ্যা <V value={data.provInstallments} /></Line>
            <Line>ঘ. মঞ্জুরি আদেশ অনুযায়ী কর্তন আরম্ভ হওয়ার মাস <V value={data.provMonthsWords} /> সাল <V value={data.provRecoveredYear} /></Line>
            <Line>ঙ. কর্তন আরম্ভ হওয়ার প্রকৃত মাস <V value={data.provRecoveredMonths} /> সাল</Line>
            <Line>চ. সুদের হার <V value={data.provInterest} /> ছ. দণ্ড সুদের হার <V value={data.provPenal} /></Line>
            <Line>জ. আদায়কৃত মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.provRecoveredInst} /> (কথায়) <V value={takaSentence(data.provRecoveredAmt)} /></Line>
            <Line>ঝ. আদায়যোগ্য মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.provDueInst} /> (কথায়) <V value={takaSentence(data.provDueAmt)} /></Line>
            <Line>ঞ. অগ্রিমের উপর আরোপিত সুদ আদায়যোগ্য <V value={data.provInterestDue} /></Line>
          </div>
        </div>
        <p style={{ textAlign: 'right', marginTop: '1mm', fontSize: '8pt' }}>চলমান পাতা</p>
      </section>

      <section className="tr-page lpc-page lpc-page-2">
        <div className="lpc-sec">
          <div className="lpc-no">৭।</div>
          <div>
            <div>মোটর কার/মোটর সাইকেল/বাই সাইকেল অগ্রিমের বিবরণ :</div>
            <Line>ক. মঞ্জুরিকৃত অগ্রিমের পরিমাণ টাকা <V value={data.motorAmount} /> (কথায়) <V value={takaSentence(data.motorAmount)} /></Line>
            <Line>খ. মঞ্জুরি আদেশ নম্বর ও তারিখ <V value={data.motorOrder} /></Line>
            <Line>গ. পরিশোধের মোট কিস্তির সংখ্যা <V value={data.motorInstallments} /></Line>
            <Line>ঘ. মঞ্জুরি আদেশ অনুযায়ী কর্তন আরম্ভ হওয়ার মাস <V value={data.motorMonthsWords} /> সাল</Line>
            <Line>ঙ. কর্তন আরম্ভ হওয়ার প্রকৃত মাস <V value={data.motorRecoveredMonths} /> সাল <V value={data.motorRecoveredYear} /></Line>
            <Line>চ. সুদের হার <V value={data.motorInterest} /> ছ. দণ্ড সুদের হার <V value={data.motorPenal} /></Line>
            <Line>জ. আদায়কৃত মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.motorRecoveredInst} /> (কথায়) <V value={takaSentence(data.motorRecoveredAmt)} /></Line>
            <Line>ঝ. আদায়যোগ্য মোট কিস্তির সংখ্যা ও টাকার পরিমাণ <V value={data.motorDueInst} /> (কথায়) <V value={takaSentence(data.motorDueAmt)} /></Line>
            <Line>ঞ. অগ্রিমের উপর আরোপিত সুদ আদায়যোগ্য <V value={data.motorInterestDue} /></Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">৮।</div>
          <div>
            <Line>অবসর ভাতা/সাময়িক ভাতা বাবদ প্রদত্ত অগ্রিম টাকা <V value={data.welfareAmount} /> (কথায়) <V value={takaSentence(data.welfareAmount)} /></Line>
            <div>যাহা অবসর ভাতা বিলের মাধ্যমে সমন্বয়যোগ্য।</div>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">৯।</div>
          <div>
            <Line>অগ্রিম বেতন টাকা <V value={data.advancePay} /> (কথায়) <V value={takaSentence(data.advancePay)} /></Line>
            <Line>যাহা <V value={data.advanceSource} /> কিস্তিতে মাসিক বেতন বিল হইতে সমন্বয়যোগ্য।</Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">১০।</div>
          <div>
            <Line><V value={data.leaveUpto} /> তারিখ পর্যন্ত তাঁহার প্রাপ্য ছুটির বিবরণ :</Line>
            <Line>ক. পূর্ণ বেতনে <V value={data.fullYears} /> বৎসর <V value={data.fullMonths} /> মাস <V value={data.fullDays} /> দিন</Line>
            <Line>খ. অর্ধ বেতনে <V value={data.halfYears} /> বৎসর <V value={data.halfMonths} /> মাস <V value={data.halfDays} /> দিন</Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">১১।</div>
          <div>
            <div>অননুমোদিত ছুটির বিবরণ :</div>
            <Line><V value={data.extraFrom} /> তারিখ হইতে <V value={data.extraTo} /> পর্যন্ত।</Line>
          </div>
        </div>

        <div className="lpc-sec">
          <div className="lpc-no">১২।</div>
          <div>
            <div>চাকরির বিবরণী :</div>
            <Line>ক. চাকরিতে প্রথম যোগদান <V value={data.firstJoin} /> খ. বর্তমান পদে যোগদান <V value={data.currentJoin} /></Line>
            <Line>গ. জন্ম তারিখ <V value={data.birthDate} /></Line>
            <table className="lpc-table lpc-service">
              <thead>
                <tr>
                  <th>চাকরিস্থল</th>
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
                {data.service.slice(0, 1).map((row, i) => (
                  <tr key={i}>
                    <td>{bnNum(row.post)}</td>
                    <td>{bnNum(row.permanent)}</td>
                    <td>{bnNum(row.date)}</td>
                    <td>{bnNum(row.payScale)}</td>
                    <td>{bnNum(row.officiatingDate)}</td>
                    <td>{bnNum(row.pay)}</td>
                    <td>{bnNum(row.payScalePay)}</td>
                    <td>{bnNum(row.remarks)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="lpc-note">
          <div>নোট :</div>
          <div>ক. যদি উক্ত তথ্যাবলী অফিস রেকর্ড হইতে পাওয়া না যায় তবে সংশ্লিষ্ট কর্মকর্তা/কর্মচারীর অঙ্গীকার অনুযায়ী পূরণযোগ্য। সেক্ষেত্রে মন্তব্য কলামে তাহা সুস্পষ্টভাবে উল্লেখ থাকিতে হইবে।</div>
          <div>খ. স্থান সংকুলান না হইলে এই প্রত্যয়নপত্রের সহিত অতিরিক্ত কাগজ ব্যবহার করা যাইতে পারে।</div>
        </div>

        <div className="lpc-sign">
          <div>স্থান : <span className="lpc-fill">{bnNum(data.place) || '\u00a0'}</span></div>
          <div>স্বাক্ষর : <span className="lpc-fill">{bnNum(data.signature) || '\u00a0'}</span></div>
          <div>তারিখ : <span className="lpc-fill">{bnNum(data.signDate) || '\u00a0'}</span></div>
          <div>পদবী : <span className="lpc-fill">{bnNum(data.designation) || '\u00a0'}</span></div>
        </div>

        <footer className="lpc-foot">
          <div>বাংলাদেশ ফরম ও প্রকাশনা অফিস, মুদ্রণালয় নং ৮৩/১১-১২, তার ১৫/৫/২০১২ইং।</div>
          <div>বা. মু. নং-৯৫/২০১১-১১-১২, ৫,০০,০০০ কপি।</div>
        </footer>
      </section>
    </div>
  );
}
