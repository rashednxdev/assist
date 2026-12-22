'use client';

import './form-21.css';
import { formatPaisaAscii, takaPaisaInWordsBn } from '@ibas/shared-types';
import { toBanglaDigits } from '@/lib/bangla-format';

export interface Form21DisplayExpenseRow {
  subhead_name_bn: string;
  description_bn?: string;
  row_date?: string;
  quantity?: string;
  vat_tag?: 'applicable' | 'not_applicable';
  amount_paisa: number;
}

export interface Form21DisplayDeduction {
  code: string;
  name_bn: string;
  amount_paisa: number;
  unverified?: boolean;
  applied?: boolean;
}

export interface Form21DisplayClause {
  key: string;
  text_bn: string;
  ticked?: boolean;
}

export interface Form21DisplayBill {
  bill_no: string;
  bill_date: string;
  voucher_no?: string;
  voucher_date?: string;
  token_no?: string;
  token_date?: string;
  tin?: string;
  bin?: string;
  purpose_bn?: string;
  operational_code: string;
  office_name_bn: string;
  office_address_bn?: string;
  ministry_bn?: string;
  project_name_bn?: string;
  ddo_name_bn?: string;
  ddo_designation_bn?: string;
  ddo_office_code?: string;
  cheque_payee_bn?: string;
  controlling_officer_designation_bn?: string;
  receiving_officer_designation_bn?: string;
  sanction_sender_bn?: string;
  sanction_sender_address_bn?: string;
  sanction_recipient_bn?: string;
  sanction_recipient_address_bn?: string;
  economic_code: string;
  economic_name_bn: string;
  head_type_bn?: string;
  sanction_memo_ref?: string;
  sanction_memo_date?: string;
  rows: Form21DisplayExpenseRow[];
  deductions: Form21DisplayDeduction[];
  clauses: Form21DisplayClause[];
  gross_paisa: number;
  exclusive_vat_paisa: number;
  payable_paisa: number;
  total_deductions_paisa: number;
  net_payable_paisa: number;
  amount_words_bn?: string;
  allocation_paisa: number;
  previous_cumulative_paisa: number;
  new_cumulative_paisa: number;
  remaining_paisa: number;
  fiscal_year_label?: string;
}

/** Map rule short-codes to TR economic codes shown on the printed bill. */
const DEDUCTION_CODE_BN: Record<string, string> = {
  IT: '1111101',
  '1111101': '1111101',
  VAT: '1141101',
  '1141101': '1141101',
  SECURITY: '8113301',
  '8113301': '8113301',
};

function bn(value: string | number | undefined | null): string {
  if (value === undefined || value === null || String(value).trim() === '') return '';
  return toBanglaDigits(String(value));
}

function moneyParts(paisa: number): { taka: string; paisa: string } {
  const neg = paisa < 0;
  const n = Math.abs(Math.round(paisa));
  const taka = Math.floor(n / 100);
  const p = n % 100;
  const grouped = new Intl.NumberFormat('en-IN').format(taka);
  return {
    taka: `${neg ? '−' : ''}${toBanglaDigits(grouped)}`,
    paisa: toBanglaDigits(String(p).padStart(2, '0')),
  };
}

function moneyBn(paisa: number): string {
  return toBanglaDigits(formatPaisaAscii(paisa));
}

function Fill({
  value,
  className = '',
  spot,
}: {
  value?: string;
  className?: string;
  spot?: string;
}) {
  return (
    <span className={`form21-fill ${className}`.trim()} data-lpc-spot={spot}>
      {value ? bn(value) : '\u00a0'}
    </span>
  );
}

function CodeBoxes({ code, spot }: { code: string; spot?: string }) {
  const digits = code.replace(/\D/g, '').slice(0, 13);
  const cells = Array.from({ length: 13 }, (_, i) => digits[i] ?? '');
  return (
    <span className="form21-code-boxes" data-lpc-spot={spot} aria-hidden>
      {cells.map((d, i) => (
        <span key={i}>{d ? toBanglaDigits(d) : ''}</span>
      ))}
    </span>
  );
}

function Check({ on }: { on?: boolean }) {
  return <span className={`form21-check${on ? ' on' : ''}`} aria-hidden />;
}

function dedCode(code: string): string {
  const key = code.trim().toUpperCase();
  return DEDUCTION_CODE_BN[key] ?? (code.replace(/\D/g, '') || code);
}

function officeLine(data: Form21DisplayBill): string {
  const parts = [data.office_name_bn, data.project_name_bn].filter((p) => p && p.trim());
  return parts.join(', ') || data.office_name_bn;
}

/** Official TR Form 21 certification (points ১–৬) — printed sheet always uses this wording. */
export const FORM21_OFFICIAL_CLAUSES: Array<{
  key: string;
  no: number;
  text_bn: string;
  /** Page 1 shows 1–3; page 2 shows 4–6 */
  page: 1 | 2;
}> = [
  {
    key: 'public_interest',
    no: 1,
    page: 1,
    text_bn:
      'প্রত্যয়ন করা যাচ্ছে যে, জনস্বার্থে এই ব্যয় অপরিহার্য ছিল। আমি আরও প্রত্যয়ন করছি যে, আমার জানা ও বিশ্বাস মতে, এই বিলে উল্লেখিত প্রদত্ত অর্থ নিম্নবর্ণিত ক্ষেত্র ব্যতীত প্রকৃত প্রাপককে প্রদান করা হয়েছে, তবে স্থায়ী অগ্রিমের টাকা অপেক্ষা দায় বেশি হওয়ায়, অবশিষ্ট পাওনা এই বিলে দাবিকৃত টাকা প্রাপ্তির পর প্রদান করা হবে। আমি যথাসম্ভব সকল ভাউচার গ্রহণ করেছি এবং সেগুলো এমনভাবে বাতিল করা হয়েছে যেন পুনরায় ব্যবহার করা না যায়। ২৫ টাকার সকল ঊর্ধ্বের ভাউচারসমূহ এমনভাবে সংরক্ষণ করা হয়েছে, যেন প্রয়োজনমত ৩ বৎসরের মধ্যে এগুলো পেশ করা যায়। সকল পূর্ত কর্মের বিল এর সঙ্গে সংযুক্ত করা হলো।',
  },
  {
    key: 'stock_register',
    no: 2,
    page: 1,
    text_bn:
      'প্রত্যয়ন করা যাচ্ছে যে, যে সকল দ্রব্যের জন্য স্টোর অ্যাকাউন্টস সংরক্ষণ করা হয় সে সব দ্রব্যাদি স্টক রেজিস্টারে অন্তর্ভুক্ত করা হয়েছে।',
  },
  {
    key: 'quality_price',
    no: 3,
    page: 1,
    text_bn:
      'প্রত্যয়ন করা যাচ্ছে যে, যে সব দ্রব্যাদি ক্রয়ের বিল পেশ করা হয়েছে, সে সব দ্রব্যের পরিমাণ সঠিক গুণগতমান ভাল, যে দরে ক্রয় করা হয়েছে, তা বাজার দরের অধিক নয়, এবং কার্যাদেশ বা চালান (ইনভয়েস)-এর যথাস্থানে লিপিবদ্ধ করা হয়েছে, যাতে একই দ্রব্যের জন্য দ্বিতীয়বার (ডুপ্লিকেট) অর্থ প্রদান এড়ানো যায়।',
  },
  {
    key: 'transport_fair',
    no: 4,
    page: 2,
    text_bn:
      'প্রত্যয়ন করা যাচ্ছে যে— (ক) এই বিলে দাবিকৃত প্রকৃত পরিবহণ ভাড়া দেওয়া হয়েছে এবং এটি অপরিহার্য ছিল এবং ভাড়ার হার প্রচলিত যানবাহন ভাড়ার হারের মধ্যেই; এবং (খ) সংশ্লিষ্ট সরকারি কর্মচারী সাধারণ বিধিবলে এই ভ্রমণের জন্য ব্যয় প্রাপ্য হন না, এবং এর অতিরিক্ত কোন বিশেষ পারিশ্রমিক, এই দায়িত্ব পালনের জন্য প্রাপ্য হবেন না।',
  },
  {
    key: 'staff_on_duty',
    no: 5,
    page: 2,
    text_bn:
      'প্রত্যয়ন করা যাচ্ছে যে, যে সকল অধস্তন কর্মচারীর বেতন এই বিলে দাবি করা হয়েছে তারা ঐ সময়ে প্রকৃতই সরকারি কাজে নিয়োজিত ছিলেন (এস, আর, ১৭১)।',
  },
  {
    key: 'stationery_and_limits',
    no: 6,
    page: 2,
    text_bn:
      'প্রত্যয়ন করা যাচ্ছে যে— (ক) মনিহারি দ্রব্য বা স্ট্যাম্প বাবদ ২০ টাকার অধিক কোন ক্রয় স্থানীয়ভাবে হয়নি। (খ) ব্যক্তিগত কাজে ব্যবহৃত তাঁবু বহনের কোন ব্যয় এই বিলে অন্তর্ভুক্ত হয়নি। (গ) আবাসিক ভবনে ব্যবহৃত কোন বিদ্যুৎ বাবদ ব্যয় এই বিলে অন্তর্ভুক্ত হয়নি। (ঘ) এই বৎসরে প্রসেস প্রদত্ত পারিতোষিক টাকা (যা গত ৩ বৎসরের জরিমানা বাবদ প্রাপ্তি গড় টাকার সামান্য অধিক হবে না)।',
  },
];

export function emptyForm21DisplayBill(): Form21DisplayBill {
  return {
    bill_no: '',
    bill_date: '',
    operational_code: '',
    office_name_bn: '',
    economic_code: '',
    economic_name_bn: '',
    rows: [],
    deductions: [],
    clauses: [],
    gross_paisa: 0,
    exclusive_vat_paisa: 0,
    payable_paisa: 0,
    total_deductions_paisa: 0,
    net_payable_paisa: 0,
    allocation_paisa: 0,
    previous_cumulative_paisa: 0,
    new_cumulative_paisa: 0,
    remaining_paisa: 0,
    fiscal_year_label: '২০২৪-২৫',
  };
}

/** TR Form 21 — purchase / supply / service bill (2 A4 pages). */
export function Form21Sheet({ data }: { data: Form21DisplayBill }) {
  const words = data.amount_words_bn || takaPaisaInWordsBn(data.net_payable_paisa);
  const gross = moneyParts(data.gross_paisa);
  const dedTotal = moneyParts(data.total_deductions_paisa);
  const net = moneyParts(data.net_payable_paisa);
  const page1Clauses = FORM21_OFFICIAL_CLAUSES.filter((c) => c.page === 1);
  const page2Clauses = FORM21_OFFICIAL_CLAUSES.filter((c) => c.page === 2);
  const billLineDesc =
    data.purpose_bn?.trim() ||
    (data.economic_name_bn ? `${data.economic_name_bn} — সামারী শীট অনুযায়ী` : 'সামারী শীট অনুযায়ী মোট ব্যয়');
  const grossParts = moneyParts(data.gross_paisa);

  return (
    <div className="salary-tr-form form21-sheet" lang="bn">
      <section className="tr-page form21-page form21-p1" data-lpc-anchor="bill-p1">
        <header className="form21-head">
          <div className="form21-kicker">
            <div>টি. আর. ফরম নং ২১</div>
            <div>(এস. আর ১৮৩ দ্রষ্টব্য)</div>
          </div>
          <div className="form21-kicker-right">
            ডিডিও নম্বর: <Fill value={data.ddo_office_code} className="w-md" spot="ddoCode" />
          </div>
          <h1 className="form21-title">ক্রয়, সরবরাহ ও সেবা বাবদ ব্যয়ের বিল</h1>
        </header>

        <div className="form21-office" data-lpc-anchor="office">
          <div className="form21-line">
            <span className="form21-label">দপ্তর:</span>
            <Fill value={officeLine(data)} spot="office" />
          </div>
          {data.office_address_bn ? (
            <div className="form21-line">
              <span className="form21-label">ঠিকানা:</span>
              <Fill value={data.office_address_bn} spot="address" />
            </div>
          ) : null}
        </div>

        <div className="form21-opcode-row" data-lpc-anchor="opcode">
          <span className="form21-label">প্রাতিষ্ঠানিক/অপারেশন কোড *</span>
          <CodeBoxes code={data.operational_code} spot="opcode" />
        </div>

        <div className="form21-track" data-lpc-anchor="bill-header">
          <div className="form21-track-col">
            <div className="form21-line">
              <span className="form21-label">ভাউচার নং:</span>
              <Fill className="w-md" spot="voucher" />
            </div>
            <div className="form21-line">
              <span className="form21-label">তারিখ:</span>
              <Fill className="w-md" spot="voucherDate" />
            </div>
          </div>
          <div className="form21-track-col">
            <div className="form21-line">
              <span className="form21-label">টোকেন নং:</span>
              <Fill className="w-md" spot="token" />
            </div>
            <div className="form21-line">
              <span className="form21-label">তারিখ:</span>
              <Fill className="w-md" spot="tokenDate" />
            </div>
          </div>
          <div className="form21-track-col">
            <div className="form21-line">
              <span className="form21-label">টিআইএন:</span>
              <Fill className="w-md" spot="tin" />
            </div>
            <div className="form21-line">
              <span className="form21-label">বিআইএন:</span>
              <Fill className="w-md" spot="bin" />
            </div>
          </div>
          <div className="form21-track-col form21-track-bill">
            <div className="form21-line">
              <span className="form21-label">বিল নং:</span>
              <Fill className="w-md" spot="billNo" />
            </div>
            <div className="form21-line">
              <span className="form21-label">তারিখ:</span>
              <Fill className="w-md" spot="billDate" />
            </div>
          </div>
        </div>

        <table className="form21-table form21-expense" data-lpc-anchor="expenses">
          <colgroup>
            <col style={{ width: '28mm' }} />
            <col />
            <col style={{ width: '32mm' }} />
            <col style={{ width: '14mm' }} />
          </colgroup>
          <thead>
            <tr>
              <th>অর্থনৈতিক কোড</th>
              <th>বিবরণ</th>
              <th>টাকার পরিমাণ</th>
              <th>পয়সা</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <td className="center form21-eco-cell" data-lpc-spot="eco">
                <strong>{bn(data.economic_code)}</strong>
                {data.economic_name_bn ? <div className="form21-eco-name">{data.economic_name_bn}</div> : null}
              </td>
              <td data-lpc-spot="row-0">
                {data.gross_paisa ? billLineDesc : '\u00a0'}
                {data.sanction_memo_ref ? (
                  <div className="form21-sanction-ref">
                    মঞ্জুরী নং: {bn(data.sanction_memo_ref)}
                    {data.sanction_memo_date ? ` তারিখ: ${bn(data.sanction_memo_date)}` : ''}
                  </div>
                ) : null}
              </td>
              <td className="num" data-lpc-spot="amt-0">
                {data.gross_paisa ? grossParts.taka : '\u00a0'}
              </td>
              <td className="num">{data.gross_paisa ? grossParts.paisa : '\u00a0'}</td>
            </tr>
            <tr className="form21-total-row">
              <td colSpan={2} className="form21-total-label">
                মোট টাকা (ক)
              </td>
              <td className="num">
                <strong>{gross.taka}</strong>
              </td>
              <td className="num">
                <strong>{gross.paisa}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="form21-section-bar" data-lpc-anchor="deductions">
          কর্তন ও পরিশোধ
        </div>
        <table className="form21-table form21-deduction">
          <colgroup>
            <col style={{ width: '8mm' }} />
            <col style={{ width: '28mm' }} />
            <col />
            <col style={{ width: '32mm' }} />
            <col style={{ width: '14mm' }} />
          </colgroup>
          <tbody>
            {(data.deductions.length
              ? data.deductions
              : [
                  { code: '1111101', name_bn: 'কর্তৃ কর্তৃক দেয় আয়কর', amount_paisa: 0 },
                  { code: '1141101', name_bn: 'ভ্যাট', amount_paisa: 0 },
                  { code: '8113301', name_bn: 'ঠিকাদারের নিরাপত্তা জমা', amount_paisa: 0 },
                ]
            ).map((d, i) => {
              const parts = moneyParts(d.amount_paisa);
              const on = d.applied !== false && d.amount_paisa > 0;
              return (
                <tr key={`${d.code}-${i}`}>
                  <td className="center">
                    <Check on={on} />
                  </td>
                  <td className="center form21-code">{bn(dedCode(d.code))}</td>
                  <td>
                    {d.name_bn}
                    {d.unverified ? <span className="form21-unverified"> (যাচাই করা হয়নি)</span> : null}
                  </td>
                  <td className="num">{d.amount_paisa ? parts.taka : '\u00a0'}</td>
                  <td className="num">{d.amount_paisa ? parts.paisa : '\u00a0'}</td>
                </tr>
              );
            })}
            <tr className="form21-total-row">
              <td colSpan={3} className="form21-total-label">
                কর্তন ও পরিশোধ বাবদ মোট আদায় (খ)
              </td>
              <td className="num">
                <strong>{dedTotal.taka}</strong>
              </td>
              <td className="num">
                <strong>{dedTotal.paisa}</strong>
              </td>
            </tr>
            <tr className="form21-total-row">
              <td colSpan={3} className="form21-total-label">
                প্রদেয় বিল (ক−খ)
              </td>
              <td className="num">
                <strong>{net.taka}</strong>
              </td>
              <td className="num">
                <strong>{net.paisa}</strong>
              </td>
            </tr>
            <tr>
              <td colSpan={5} className="form21-words-cell">
                টাকা (কথায়): <strong data-lpc-spot="words">{words}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="form21-cert" data-lpc-anchor="clauses">
          {page1Clauses.map((c) => (
            <div key={c.key} className="form21-cert-item" data-lpc-spot={`clause-${c.key}`}>
              <span className="form21-cert-no">{toBanglaDigits(c.no)}।</span>
              <span>{c.text_bn}</span>
            </div>
          ))}
        </div>

        <p className="form21-footnote">
          * প্রতিষ্ঠানের ক্ষেত্রে ০৮ ডিজিট এবং বিশেষ কার্যক্রম/প্রজেক্ট/স্কিম-এর ক্ষেত্রে ০৭ ডিজিটের কোড ব্যবহার করতে হবে।
        </p>
        <p className="form21-footnote form21-footnote-note">
          বি: দ্র:— ক্রয়, সরবরাহ ও সেবা বাবদ ব্যয়ের বিল দাখিলের ক্ষেত্রে একটি নির্দিষ্ট অর্থনৈতিক কোডে অর্থ দাবি করতে হবে।
        </p>
        <div className="form21-overleaf">[অপর পৃষ্ঠায় দ্রষ্টব্য]</div>
      </section>

      <section className="tr-page form21-page form21-p2" data-lpc-anchor="bill-p2">
        <div className="form21-cert form21-cert-cont">
          {page2Clauses.map((c) => (
            <div key={c.key} className="form21-cert-item" data-lpc-spot={`clause-${c.key}`}>
              <span className="form21-cert-no">{toBanglaDigits(c.no)}।</span>
              <span>{c.text_bn}</span>
            </div>
          ))}
          <div className="form21-cert-item form21-cheque-line" data-lpc-spot="chequePayee">
            <span className="form21-cert-no">৭।</span>
            <span>
              যার নামে চেক ইস্যু করা হবে (প্রযোজ্য ক্ষেত্রে): <Fill className="w-lg" spot="chequePayee" />
            </span>
          </div>
        </div>

        <div className="form21-sig-row" data-lpc-anchor="signatures">
          <div className="form21-sig-box">
            <div className="form21-sig-space" />
            <div className="form21-sig-title">নিয়ন্ত্রণকারী/প্রতিস্বাক্ষরকারী কর্মকর্তার স্বাক্ষর</div>
            <div>নাম: ………………</div>
            <div>
              পদবি: <Fill className="w-md" spot="controlling" />
            </div>
            <div>সিল: ………………</div>
            <div>স্থান ও তারিখ: ………………</div>
          </div>
          <div className="form21-sig-box">
            <div className="form21-sig-space" />
            <div className="form21-sig-title">আয়ন ও ব্যয়ন কর্মকর্তার স্বাক্ষর</div>
            <div>নাম: {data.ddo_name_bn || '………………'}</div>
            <div>
              পদবি: <Fill value={data.ddo_designation_bn} className="w-md" spot="receiving" />
            </div>
            <div>সিল: ………………</div>
            <div>স্থান ও তারিখ: ………………</div>
          </div>
        </div>

        <div className="form21-budget" data-lpc-anchor="budget">
          <div className="form21-budget-head">
            অর্থবছর {bn(data.fiscal_year_label || '২০২৪-২৫')} — বরাদ্দ {moneyBn(data.allocation_paisa)} টাকা
          </div>
          <div className="form21-budget-tables">
            <table className="form21-table form21-budget-table">
              <thead>
                <tr>
                  <th colSpan={2}>বরাদ্দ হিসাব</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>মোট বরাদ্দ</td>
                  <td className="num">{moneyBn(data.allocation_paisa)}</td>
                </tr>
                <tr>
                  <td>অতিরিক্ত বরাদ্দ</td>
                  <td className="num">{moneyBn(0)}</td>
                </tr>
                <tr>
                  <td>মোট</td>
                  <td className="num">{moneyBn(data.allocation_paisa)}</td>
                </tr>
              </tbody>
            </table>
            <table className="form21-table form21-budget-table">
              <thead>
                <tr>
                  <th colSpan={2}>ব্যয় হিসাব</th>
                </tr>
              </thead>
              <tbody>
                <tr>
                  <td>পূর্ববর্তী বিলসমূহের মোট</td>
                  <td className="num" data-lpc-spot="prevCum">
                    {moneyBn(data.previous_cumulative_paisa)}
                  </td>
                </tr>
                <tr>
                  <td>এই বিলের মোট</td>
                  <td className="num" data-lpc-spot="thisBill">
                    {moneyBn(data.payable_paisa)}
                  </td>
                </tr>
                <tr>
                  <td>একত্রিত মোট</td>
                  <td className="num" data-lpc-spot="newCum">
                    {moneyBn(data.new_cumulative_paisa)}
                  </td>
                </tr>
                <tr>
                  <td>অবশিষ্ট বরাদ্দ</td>
                  <td className="num" data-lpc-spot="remaining">
                    {moneyBn(data.remaining_paisa)}
                  </td>
                </tr>
              </tbody>
            </table>
          </div>
        </div>

        <div className="form21-accounts" data-lpc-anchor="accounts">
          <div className="form21-accounts-title">হিসাবরক্ষণ অফিসে ব্যবহারের জন্য</div>
          <div className="form21-line">
            প্রদানের জন্য পাস করা হল, টাকা <Fill className="w-md" /> কথায় <Fill />
          </div>
          <div className="form21-accounts-signs">
            <div className="form21-sig-box">
              <div className="form21-sig-space short" />
              <div className="form21-sig-title">অডিটর</div>
              <div>স্বাক্ষর / নাম / তারিখ / সিল</div>
            </div>
            <div className="form21-sig-box">
              <div className="form21-sig-space short" />
              <div className="form21-sig-title">সুপার</div>
              <div>স্বাক্ষর / নাম / তারিখ / সিল</div>
            </div>
            <div className="form21-sig-box">
              <div className="form21-sig-space short" />
              <div className="form21-sig-title">নিরীক্ষা ও হিসাবরক্ষণ অফিসার</div>
              <div>স্বাক্ষর / নাম / তারিখ / সিল</div>
            </div>
          </div>
          <div className="form21-cheque-meta">
            <span>
              চেক নং: <Fill className="w-md" />
            </span>
            <span>
              তারিখ: <Fill className="w-md" />
            </span>
            <span>
              চেক প্রদানকারীর স্বাক্ষর: <Fill className="w-md" />
            </span>
          </div>
          <p className="form21-accounts-note">
            আয়ন ও ব্যয়ন কর্মকর্তা বরাদ্দের অতিরিক্ত ব্যয়ের জন্য ব্যক্তিগতভাবে দায়ী থাকবেন।
          </p>
        </div>
      </section>
    </div>
  );
}

/** Office note accompanying Form 21. */
export function Form21NoteSheet({ data }: { data: Form21DisplayBill }) {
  const words = data.amount_words_bn || takaPaisaInWordsBn(data.net_payable_paisa);
  const subject =
    data.purpose_bn ||
    `${data.economic_name_bn || 'ব্যয়'} বাবদ সম্মানী, আপ্যায়ন ও অন্যান্য ব্যয়ের বিল অনুমোদনের প্রস্তাব`;

  return (
    <div className="salary-tr-form form21-sheet" lang="bn">
      <section className="tr-page form21-page form21-note-body" data-lpc-anchor="note">
        <div className="form21-note-subject" data-lpc-spot="purpose">
          <strong>বিষয়:</strong> {subject}
        </div>

        <ol className="form21-note-paras">
          <li data-lpc-spot="note-amt">
            {data.ministry_bn || data.office_name_bn || 'সংশ্লিষ্ট দপ্তর'} এর অধীন{' '}
            {data.project_name_bn || data.office_name_bn || '………………'} এর অনুকূলে মোট{' '}
            <strong>{moneyBn(data.gross_paisa)}/-</strong> ({words}) টাকার বিল (আয়কর ও ভ্যাটসহ) দাখিল করা হয়েছে।
          </li>
          <li data-lpc-spot="note-budget">
            {bn(data.fiscal_year_label || '২০২৪-২৫')} অর্থবছরে অর্থনৈতিক কোড{' '}
            <strong>{bn(data.economic_code)}</strong> ({data.economic_name_bn || '…'}) এর অধীনে বাজেট অবস্থা নিম্নরূপ:
          </li>
        </ol>

        <table className="form21-table form21-note-budget" data-lpc-anchor="note-budget">
          <thead>
            <tr>
              <th>বিবরণ</th>
              <th>টাকা</th>
              <th>পয়সা</th>
            </tr>
          </thead>
          <tbody>
            {(
              [
                ['মোট বরাদ্দ', data.allocation_paisa],
                ['এ যাবৎ ব্যয়', data.new_cumulative_paisa],
                ['অবশিষ্ট', data.remaining_paisa],
              ] as const
            ).map(([label, paisa]) => {
              const parts = moneyParts(paisa);
              return (
                <tr key={label}>
                  <td>{label}</td>
                  <td className="num">{parts.taka}</td>
                  <td className="num">{parts.paisa}</td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <ol className="form21-note-paras" start={3}>
          <li>
            ব্যয়ের বিস্তারিত তালিকা সংযুক্ত সামারী শীটে আছে। সামারী শীটের মোট{' '}
            <strong>{moneyBn(data.gross_paisa)}/-</strong> টাকার উপর ফরম ২১-এ কর্তন করা হয়েছে।
          </li>
          <li data-lpc-spot="note-request">
            উপরোক্ত বিবরণ অনুসারে বিল, জি.ও. ও সংশ্লিষ্ট কাগজপত্র স্বাক্ষরের জন্য অনুমোদন করা যেতে পারে।
          </li>
        </ol>
      </section>
    </div>
  );
}

/** Sanction order letter accompanying Form 21. */
export function Form21SanctionSheet({ data }: { data: Form21DisplayBill }) {
  const words = data.amount_words_bn || takaPaisaInWordsBn(data.net_payable_paisa);
  const sender = data.sanction_sender_bn || data.ddo_designation_bn || 'প্রকল্প পরিচালক';
  const senderAddr = data.sanction_sender_address_bn || '';
  const recipient = data.sanction_recipient_bn || 'চিফ অ্যাকাউন্টস এন্ড ফিন্যান্স অফিসার';
  const recipientAddr = data.sanction_recipient_address_bn || data.office_address_bn || '';

  return (
    <div className="salary-tr-form form21-sheet" lang="bn">
      <section className="tr-page form21-page form21-sanction-body" data-lpc-anchor="sanction">
        <header className="form21-gov-head">
          <div className="form21-gov-title">গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</div>
          <div data-lpc-spot="ministry">{data.ministry_bn || '[মন্ত্রণালয়/অধিদপ্তরের নাম]'}</div>
          <div data-lpc-spot="project">
            {data.project_name_bn || data.office_name_bn || '[দপ্তর/অফিস বা প্রকল্পের নাম]'}
          </div>
          <div data-lpc-spot="address">{data.office_address_bn || '[অফিসের ঠিকানা]'}</div>
        </header>

        <div className="form21-memo-line" data-lpc-anchor="memo">
          <span>
            নম্বর: <Fill value={data.sanction_memo_ref} spot="memoNo" />
          </span>
          <span>
            তারিখ: <Fill value={data.sanction_memo_date || data.bill_date} className="w-md" spot="memoDate" />
          </span>
        </div>

        <div className="form21-party">
          <div>
            <strong>প্রেরক:</strong> <span data-lpc-spot="sender">{sender}</span>
          </div>
          {senderAddr ? (
            <div className="form21-party-addr" data-lpc-spot="senderAddr">
              {senderAddr}
            </div>
          ) : null}
          <div>
            <strong>প্রাপক:</strong> <span data-lpc-spot="recipient">{recipient}</span>
          </div>
          {recipientAddr ? <div className="form21-party-addr">{recipientAddr}</div> : null}
        </div>

        <p className="form21-sanction-subject">
          বিষয়: {data.purpose_bn || data.economic_name_bn || 'ব্যয়'} বাবদ{' '}
          <strong>{moneyBn(data.gross_paisa)}/-</strong> ({words}) টাকা মঞ্জুরী।
        </p>

        <ol className="form21-sanction-paras">
          <li>
            উপর্যুক্ত বিষয়ে জানানো যাচ্ছে যে, সরকার {data.project_name_bn || data.office_name_bn || 'সংশ্লিষ্ট দপ্তর'}{' '}
            এর অনুকূলে উল্লিখিত ব্যয় বাবদ <strong>{moneyBn(data.gross_paisa)}/-</strong> টাকা মঞ্জুর করিল।
          </li>
          <li>
            এতদ্‌সংশ্লিষ্ট ব্যয় {bn(data.fiscal_year_label || '২০২৪-২৫')} অর্থবছরের উন্নয়ন বাজেটের অর্থনৈতিক কোড{' '}
            <strong>{bn(data.economic_code)}</strong> ({data.economic_name_bn || '…'}) এর অধীনে নির্ধারিত বরাদ্দ হইতে
            নির্বাহযোগ্য।
          </li>
          <li>
            এ আদেশ অর্থ বিভাগের প্রযোজ্য স্মারক ও বিধি অনুসারে জারি করা হইল।
          </li>
        </ol>

        <div className="form21-sanction-sig">
          <div className="form21-sig-space" />
          <div>{sender}</div>
          <div>ফোন: ………………</div>
          <div>ইমেইল: ………………</div>
        </div>

        <div className="form21-cc">
          <div className="form21-memo-line">
            <span>
              নম্বর: <Fill value={data.sanction_memo_ref} />
            </span>
            <span>
              তারিখ: <Fill value={data.sanction_memo_date || data.bill_date} className="w-md" />
            </span>
          </div>
          <div>
            <strong>অনুলিপি:</strong>
          </div>
          <ol className="form21-cc-list">
            <li>বিল কপি</li>
            <li>অফিস কপি</li>
          </ol>
        </div>
      </section>
    </div>
  );
}

function summarySerial(n: number): string {
  return toBanglaDigits(String(n).padStart(2, '0'));
}

function summaryLineMoney(paisa: number): string {
  if (!paisa) return '';
  const n = Math.abs(Math.round(paisa));
  const taka = Math.floor(n / 100);
  const p = n % 100;
  if (p === 0) return toBanglaDigits(String(taka));
  return `${toBanglaDigits(String(taka))}.${toBanglaDigits(String(p).padStart(2, '0'))}`;
}

function summaryTotalMoney(paisa: number): string {
  const n = Math.abs(Math.round(paisa));
  const taka = Math.floor(n / 100);
  const p = n % 100;
  const grouped = new Intl.NumberFormat('en-IN').format(taka);
  if (p === 0) return toBanglaDigits(grouped);
  return `${toBanglaDigits(grouped)}.${toBanglaDigits(String(p).padStart(2, '0'))}`;
}

/** Summary sheet built from the Form 21 service table. */
export function Form21SummarySheet({ data }: { data: Form21DisplayBill }) {
  const rows = data.rows.filter(
    (r) => (r.description_bn || r.subhead_name_bn || r.row_date || r.quantity || r.amount_paisa),
  );
  const titleCode = data.economic_code ? bn(data.economic_code) : '………………';
  const titleName = data.economic_name_bn || '…';
  const signName = data.ddo_name_bn?.trim();
  const signLines = [
    data.ddo_designation_bn,
    data.office_name_bn,
    data.ministry_bn,
  ].filter((v) => v && v.trim());

  return (
    <div className="salary-tr-form form21-sheet" lang="bn">
      <section className="tr-page form21-page form21-summary-body" data-lpc-anchor="summary">
        <header className="form21-gov-head form21-summary-head">
          <div className="form21-gov-title">গণপ্রজাতন্ত্রী বাংলাদেশ সরকার</div>
          <div data-lpc-spot="office">{data.office_name_bn || '[দপ্তর / কার্যালয়]'}</div>
          {data.ministry_bn ? <div data-lpc-spot="ministry">{data.ministry_bn}</div> : null}
          {data.project_name_bn && data.project_name_bn !== data.office_name_bn ? (
            <div data-lpc-spot="project">{data.project_name_bn}</div>
          ) : null}
          {data.office_address_bn ? <div data-lpc-spot="address">{data.office_address_bn}</div> : null}
        </header>

        <h2 className="form21-summary-title" data-lpc-spot="eco">
          {titleCode} ({titleName}) বিলের সামারী শীট
        </h2>

        <table className="form21-table form21-summary-table">
          <colgroup>
            <col style={{ width: '14mm' }} />
            <col />
            <col style={{ width: '22mm' }} />
            <col style={{ width: '28mm' }} />
            <col style={{ width: '28mm' }} />
          </colgroup>
          <thead>
            <tr>
              <th>ক্রম</th>
              <th>বিবরণ</th>
              <th>পরিমাণ</th>
              <th>তারিখ</th>
              <th>টাকা</th>
            </tr>
          </thead>
          <tbody>
            {(rows.length > 0 ? rows : [{ subhead_name_bn: '', amount_paisa: 0 }]).map((row, i) => (
              <tr key={i}>
                <td className="center">{rows.length > 0 ? summarySerial(i + 1) : '\u00a0'}</td>
                <td>{row.description_bn || row.subhead_name_bn || '\u00a0'}</td>
                <td className="center">{row.quantity?.trim() ? bn(row.quantity) : rows.length > 0 ? '-' : '\u00a0'}</td>
                <td className="center">{row.row_date ? bn(row.row_date) : '\u00a0'}</td>
                <td className="num">{row.amount_paisa ? summaryLineMoney(row.amount_paisa) : '\u00a0'}</td>
              </tr>
            ))}
            <tr className="form21-total-row">
              <td colSpan={4} className="form21-summary-total-label">
                মোট
              </td>
              <td className="num">
                <strong>{data.gross_paisa ? summaryTotalMoney(data.gross_paisa) : '\u00a0'}</strong>
              </td>
            </tr>
          </tbody>
        </table>

        <div className="form21-summary-sig">
          <div className="form21-sig-space" />
          <div>{signName ? `( ${signName} )` : '( ……………… )'}</div>
          {signLines.length > 0
            ? signLines.map((line) => <div key={line}>{line}</div>)
            : (
              <>
                <div>………………</div>
                <div>………………</div>
              </>
            )}
        </div>
      </section>
    </div>
  );
}
