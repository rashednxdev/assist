'use client';

import type { ArrearBillMoneyBlock, ArrearBillResult } from '@ibas/shared-types';
import { takaInWords } from '@/lib/amount-words';
import { toBanglaDigits } from '@/lib/bangla-format';

function bn(value: string | number): string {
  return toBanglaDigits(value);
}

function isoToSlash(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${match[3]}/${match[2]}/${match[1]}`;
}

function isoToShort(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  if (!match) return iso;
  return `${match[3]}-${match[2]}-${match[1]!.slice(2)}`;
}

function monthly(amount: number): string {
  return bn(Math.round(amount));
}

function arrear(amount: number): string {
  return bn(amount.toFixed(2));
}

function netFigure(amount: number): string {
  const rounded = Math.round(amount * 100) / 100;
  return Number.isInteger(rounded) ? bn(rounded) : bn(rounded.toFixed(2));
}

function MoneyCells({ block }: { block: ArrearBillMoneyBlock }) {
  return (
    <>
      <td className="arrear-num">{monthly(block.entitled)}</td>
      <td className="arrear-num">{monthly(block.drawn)}</td>
      <td className="arrear-num">{monthly(block.difference)}</td>
      <td className="arrear-num">{arrear(block.arrear)}</td>
    </>
  );
}

export function ArrearBillPrintSheet({ result }: { result: ArrearBillResult }) {
  const { employee, setup } = result;
  const words = takaInWords('bn', result.net_amount);
  return (
    <div className="arrear-bill-sheet arrear-bill-print-preview">
      <article className="arrear-bill-sheet-page">
        <div className="arrear-bill-head">
          <div className="arrear-bill-meta">
            <p>নাম: {employee.name || '—'}</p>
            <p>পদবী: {employee.designation || '—'}</p>
            <p>অফিস: {employee.office || '—'}</p>
            <p>
              সময়কাল: {bn(isoToSlash(setup.start_date))} খ্রি. হতে {bn(isoToSlash(setup.end_date))} খ্রি.
            </p>
            <p>বিষয়: {employee.subject || '—'}</p>
          </div>
          <p className="arrear-bill-nid">এনআইডি: {employee.nid ? bn(employee.nid) : '—'}</p>
        </div>

        <table>
          <colgroup>
            <col style={{ width: '14%' }} />
            <col style={{ width: '3.2%' }} />
            <col style={{ width: '3.2%' }} />
            {Array.from({ length: 12 }, (_, i) => (
              <col key={i} style={{ width: '6.1%' }} />
            ))}
            <col style={{ width: '6.4%' }} />
          </colgroup>
          <thead>
            <tr>
              <th rowSpan={2}>সময়কাল</th>
              <th rowSpan={2}>মাস</th>
              <th rowSpan={2}>দিন</th>
              <th colSpan={4}>মূল বেতন</th>
              <th colSpan={4}>বাড়িভাড়া</th>
              <th colSpan={4}>বিশেষ সুবিধা</th>
              <th rowSpan={2}>মন্তব্য</th>
            </tr>
            <tr>
              {['মূল বেতন', 'বাড়িভাড়া', 'বিশেষ সুবিধা'].flatMap((group) =>
                ['প্রাপ্য (মাসিক)', 'গৃহীত (মাসিক)', 'পার্থক্য (মাসিক)', 'বকেয়া প্রাপ্য'].map((label) => (
                  <th key={`${group}-${label}`}>{label}</th>
                )),
              )}
            </tr>
          </thead>
          <tbody>
            {result.rows.map((row) => (
              <tr key={row.id}>
                <td className="arrear-period">
                  {bn(isoToShort(row.from))} থেকে {bn(isoToShort(row.to))}
                </td>
                <td>{bn(row.months)}</td>
                <td>{bn(row.days)}</td>
                <MoneyCells block={row.basic} />
                <MoneyCells block={row.house_rent} />
                <MoneyCells block={row.special} />
                <td>{row.remarks}</td>
              </tr>
            ))}
            <tr className="arrear-total">
              <td colSpan={6}>মোট</td>
              <td className="arrear-num">{arrear(result.total_basic_arrear)}</td>
              <td colSpan={3} />
              <td className="arrear-num">{arrear(result.total_house_rent_arrear)}</td>
              <td colSpan={3} />
              <td className="arrear-num">{arrear(result.total_special_arrear)}</td>
              <td />
            </tr>
            <tr className="arrear-total">
              <td colSpan={14}>সর্বমোট</td>
              <td className="arrear-num">{netFigure(result.net_amount)}</td>
              <td />
            </tr>
            <tr className="arrear-words">
              <td colSpan={16}>কথায়: {words}</td>
            </tr>
          </tbody>
        </table>

        <div className="arrear-bill-sign">
          <div>
            <span className="arrear-bill-sign-line" />
            <p>স্বাক্ষর</p>
            <p>নাম: {employee.name || '—'}</p>
            <p>পদবী: {employee.designation || '—'}</p>
            <p>অফিস: {employee.office || '—'}</p>
          </div>
        </div>
      </article>
    </div>
  );
}
