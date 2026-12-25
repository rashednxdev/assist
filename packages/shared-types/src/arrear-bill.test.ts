import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  applyArrearBillJulyRemarks,
  applyDefaultHraArea,
  applyFirstRowSalary,
  applyRowHraArea,
  applyRowHousing,
  ARREAR_BILL_JULY_REMARK,
  arrearBillDuration,
  arrearBillSpecialAmount,
  arrearBillSpecialRate,
  calculateArrearBill,
  changeArrearBillRowDate,
  draftRowsFromPeriods,
  generateArrearBillPeriods,
  insertArrearBillRow,
  mergeArrearBillRow,
  nextNps2015Step,
  splitArrearBillRow,
  type ArrearBillEmployee,
  type ArrearBillSetup,
} from './arrear-bill.js';
import { calculateHouseRentAllowance, calculateSalary2026 } from './salary-2026.js';

const employee: ArrearBillEmployee = {
  name: 'Test Officer',
  designation: 'Assistant Professor',
  office: 'DGHS',
  subject: 'Higher grade arrear bill',
};

function setup(partial: Partial<ArrearBillSetup> = {}): ArrearBillSetup {
  return {
    start_date: '2023-10-30',
    end_date: '2026-10-31',
    entitled_grade: 8,
    drawn_grade: 9,
    entitled_basic: 41360,
    drawn_basic: 39570,
    housing_status: 'hra_eligible',
    hra_area: 'dhaka',
    ...partial,
  };
}

describe('arrear bill duration', () => {
  it('matches the Excel sample periods', () => {
    assert.deepEqual(arrearBillDuration('2023-10-30', '2024-06-30'), { months: 8, days: 2 });
    assert.deepEqual(arrearBillDuration('2024-07-01', '2025-06-30'), { months: 12, days: 0 });
    assert.deepEqual(arrearBillDuration('2025-07-01', '2025-12-10'), { months: 5, days: 10 });
    assert.deepEqual(arrearBillDuration('2026-07-01', '2026-10-31'), { months: 4, days: 0 });
  });

  it('counts leap-day February as one full month', () => {
    assert.deepEqual(arrearBillDuration('2024-02-01', '2024-02-29'), { months: 1, days: 0 });
    assert.deepEqual(arrearBillDuration('2024-02-28', '2024-03-01'), { months: 0, days: 3 });
    assert.deepEqual(arrearBillDuration('2023-02-28', '2023-03-01'), { months: 0, days: 2 });
  });

  it('handles a mid-month start and end', () => {
    assert.deepEqual(arrearBillDuration('2025-12-11', '2025-12-20'), { months: 0, days: 10 });
    assert.deepEqual(arrearBillDuration('2025-03-15', '2025-04-10'), { months: 0, days: 27 });
  });
});

describe('arrear bill fiscal rows', () => {
  it('splits from the start date to 30 June, then by fiscal year', () => {
    assert.deepEqual(generateArrearBillPeriods('2023-10-30', '2026-10-31'), [
      { from: '2023-10-30', to: '2024-06-30' },
      { from: '2024-07-01', to: '2025-06-30' },
      { from: '2025-07-01', to: '2026-06-30' },
      { from: '2026-07-01', to: '2026-10-31' },
    ]);
  });

  it('splits 30-06-2026 and 01-07-2026, then phase 2 on 01-01-2027', () => {
    assert.deepEqual(generateArrearBillPeriods('2026-06-15', '2027-03-10'), [
      { from: '2026-06-15', to: '2026-06-30' },
      { from: '2026-07-01', to: '2026-12-31' },
      { from: '2027-01-01', to: '2027-03-10' },
    ]);
  });
});

describe('arrear bill calculation', () => {
  it('auto-increments NPS 2015 basics each 1 July and uses Excel /30 proration', () => {
    const result = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }));
    assert.equal(result.rows.length, 2);
    assert.equal(result.rows[0]!.entitled_basic, 41360);
    assert.equal(result.rows[0]!.drawn_basic, 39570);
    assert.equal(result.rows[1]!.entitled_basic, nextNps2015Step(8, 41360));
    assert.equal(result.rows[1]!.drawn_basic, nextNps2015Step(9, 39570));
    assert.equal(result.rows[0]!.months, 8);
    assert.equal(result.rows[0]!.days, 2);
    const diff = 41360 - 39570;
    assert.equal(result.rows[0]!.basic.difference, diff);
    assert.equal(result.rows[0]!.basic.arrear, Math.round(diff * (8 + 2 / 30) * 100) / 100);
  });

  it('uses 2015 Dhaka house-rent rates on each basic', () => {
    const result = calculateArrearBill(employee, setup({ end_date: '2024-06-30' }));
    const row = result.rows[0]!;
    assert.equal(row.house_rent.entitled, calculateHouseRentAllowance(41360, 'dhaka').amount);
    assert.equal(row.house_rent.drawn, calculateHouseRentAllowance(39570, 'dhaka').amount);
    assert.equal(row.house_rent.entitled, 20680);
  });

  it('converts entitled basic to NPS 2026 phase 1 on 01-07-2026 from the 30-06-2026 basic', () => {
    const result = calculateArrearBill(employee, setup());
    const june = result.rows.find((row) => row.to === '2026-06-30');
    const july = result.rows.find((row) => row.from === '2026-07-01');
    assert.ok(june);
    assert.ok(july);
    const expected = calculateSalary2026({
      grade: 8,
      old_pay: june!.entitled_basic,
      phase: '2026-07-01',
    }).new_pay;
    assert.equal(july!.entitled_scale, '2026');
    assert.equal(july!.entitled_basic, expected);
    assert.equal(july!.drawn_scale, '2015');
    assert.equal(july!.drawn_basic, nextNps2015Step(9, june!.drawn_basic));
  });

  it('opens a new row for phase 2 on 01-01-2027', () => {
    const result = calculateArrearBill(employee, setup({ end_date: '2027-02-15' }));
    const phase2 = result.rows.find((row) => row.from === '2027-01-01');
    const june = result.rows.find((row) => row.to === '2026-06-30');
    assert.ok(phase2);
    assert.ok(june);
    assert.equal(phase2!.phase, '2027-01-01');
    assert.equal(
      phase2!.entitled_basic,
      calculateSalary2026({ grade: 8, old_pay: june!.entitled_basic, phase: '2027-01-01' }).new_pay,
    );
  });

  it('cascades later rows after a manual split and pay edit', () => {
    const base = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }));
    const drafts = base.rows.map((row) => ({
      id: row.id,
      from: row.from,
      to: row.to,
      source: row.source,
      hra_area: row.hra_area,
      housing_status: row.housing_status,
    }));
    const split = splitArrearBillRow(drafts, drafts[1]!.id, '2024-12-11', {
      entitled_basic: 45610,
      drawn_basic: 43630,
      pay_locked: true,
    });
    const result = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }), split);
    assert.equal(result.rows.length, 3);
    assert.equal(result.rows[2]!.from, '2024-12-11');
    assert.equal(result.rows[2]!.entitled_basic, 45610);
    assert.equal(result.rows[2]!.drawn_basic, 43630);
  });

  it('keeps basic unchanged across a house-rent sub-row and recalculates HRA', () => {
    const first = calculateArrearBill(employee, setup({ end_date: '2024-06-30' }));
    const drafts = first.rows.map((row) => ({
      id: row.id,
      from: row.from,
      to: row.to,
      source: row.source,
      hra_area: row.hra_area,
      housing_status: row.housing_status,
    }));
    const split = splitArrearBillRow(drafts, drafts[0]!.id, '2024-01-01', {
      source: 'hra',
      hra_area: 'other',
    });
    const result = calculateArrearBill(employee, setup({ end_date: '2024-06-30' }), split);
    assert.equal(result.rows.length, 2);
    assert.equal(result.rows[0]!.entitled_basic, result.rows[1]!.entitled_basic);
    assert.equal(result.rows[1]!.hra_area, 'other');
    assert.equal(result.rows[1]!.house_rent.entitled, calculateHouseRentAllowance(41360, 'other').amount);
    const merged = mergeArrearBillRow(split, result.rows[1]!.id);
    assert.equal(merged.length, 1);
    assert.equal(merged[0]!.to, '2024-06-30');
  });

  it('propagates the first-row house-rent area and keeps later overrides', () => {
    const drafts = draftRowsFromPeriods(generateArrearBillPeriods('2023-10-30', '2025-06-30'), setup({ end_date: '2025-06-30' }));
    const fromFirst = applyRowHraArea(drafts, drafts[0]!.id, 'other');
    assert.equal(fromFirst[0]!.hra_area, 'other');
    assert.equal(fromFirst[1]!.hra_area, 'other');
    const overridden = applyRowHraArea(fromFirst, fromFirst[1]!.id, 'dhaka');
    assert.equal(overridden[0]!.hra_area, 'other');
    assert.equal(overridden[1]!.hra_area, 'dhaka');
    assert.equal(overridden[1]!.hra_area_locked, true);
    const resetDefault = applyDefaultHraArea(overridden, 'major_city', 'hra_eligible');
    assert.equal(resetDefault[0]!.hra_area, 'major_city');
    assert.equal(resetDefault[1]!.hra_area, 'dhaka');
    const govt = applyRowHousing(drafts, drafts[0]!.id, 'govt_accommodation');
    assert.equal(govt[0]!.housing_status, 'govt_accommodation');
    assert.equal(govt[1]!.housing_status, 'govt_accommodation');
    const laterArea = applyRowHousing(govt, govt[1]!.id, 'hra_eligible', 'other');
    assert.equal(laterArea[0]!.housing_status, 'govt_accommodation');
    assert.equal(laterArea[1]!.housing_status, 'hra_eligible');
    assert.equal(laterArea[1]!.hra_area, 'other');
    const firstAgain = applyRowHousing(laterArea, laterArea[0]!.id, 'hra_eligible', 'dhaka');
    assert.equal(firstAgain[0]!.housing_status, 'hra_eligible');
    assert.equal(firstAgain[1]!.housing_status, 'hra_eligible');
    assert.equal(firstAgain[1]!.hra_area, 'other');
  });

  it('fills বার্ষিক ইনক্রিমেন্ট on rows that start on 01 July until the remark is changed', () => {
    const drafts = draftRowsFromPeriods(generateArrearBillPeriods('2023-10-30', '2025-06-30'), setup({ end_date: '2025-06-30' }));
    assert.equal(drafts[0]!.remarks ?? '', '');
    assert.equal(drafts[1]!.from, '2024-07-01');
    assert.equal(drafts[1]!.remarks, ARREAR_BILL_JULY_REMARK);
    const edited = applyArrearBillJulyRemarks(
      drafts.map((row, index) => (index === 1 ? { ...row, remarks: 'পদোন্নতি', remarks_locked: true } : row)),
    );
    assert.equal(edited[1]!.remarks, 'পদোন্নতি');
  });

  it('recalculates later rows after a split row is removed', () => {
    const base = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }));
    const drafts = base.rows.map((row) => ({
      id: row.id,
      from: row.from,
      to: row.to,
      source: row.source,
      hra_area: row.hra_area,
      housing_status: row.housing_status,
    }));
    const split = splitArrearBillRow(drafts, drafts[1]!.id, '2024-12-11', {
      entitled_basic: 45610,
      drawn_basic: 43630,
      pay_locked: true,
    });
    const afterSplit = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }), split);
    assert.equal(afterSplit.rows[2]!.entitled_basic, 45610);
    const merged = mergeArrearBillRow(split, afterSplit.rows[2]!.id);
    const restored = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }), merged);
    assert.equal(restored.rows.length, 2);
    assert.equal(restored.rows[1]!.entitled_basic, nextNps2015Step(8, 41360));
    assert.equal(restored.rows[1]!.drawn_basic, nextNps2015Step(9, 39570));
  });

  it('pays no special benefit before 01-07-2023, then 5% with a 1000 floor until 30-06-2025', () => {
    assert.equal(arrearBillSpecialRate('2023-06-30', 8), 0);
    assert.equal(arrearBillSpecialRate('2023-07-01', 20), 0.05);
    assert.equal(arrearBillSpecialRate('2025-06-30', 12), 0.05);
    assert.equal(arrearBillSpecialAmount(41360, 0.05), 2068);
    assert.equal(arrearBillSpecialAmount(8250, 0.05), 1000);

    const before = calculateArrearBill(
      employee,
      setup({ start_date: '2023-01-01', end_date: '2023-06-30', entitled_basic: 41360, drawn_basic: 39570 }),
    );
    assert.equal(before.rows[0]!.special.entitled, 0);
    assert.equal(before.rows[0]!.special.drawn, 0);

    const flat = calculateArrearBill(employee, setup({ end_date: '2025-06-30' }));
    assert.equal(flat.rows[0]!.special.entitled, 2068);
    assert.equal(flat.rows[0]!.special.drawn, 1979);
    assert.equal(flat.rows[1]!.special_rate_percent, 5);
  });

  it('uses 10% or 15% by grade from 01-07-2025, including after 30-06-2026', () => {
    assert.equal(arrearBillSpecialRate('2025-07-01', 8), 0.1);
    assert.equal(arrearBillSpecialRate('2025-07-01', 10), 0.15);
    assert.equal(arrearBillSpecialRate('2026-07-01', 9), 0.1);

    const mid = calculateArrearBill(employee, setup({ start_date: '2025-07-01', end_date: '2025-12-10' }));
    assert.equal(mid.rows[0]!.entitled_basic, 41360);
    assert.equal(mid.rows[0]!.special.entitled, 4136);
    assert.equal(mid.rows[0]!.special.drawn, 3957);

    const senior = calculateArrearBill(
      employee,
      setup({
        start_date: '2025-07-01',
        end_date: '2026-06-30',
        entitled_grade: 10,
        drawn_grade: 10,
        entitled_basic: 16000,
        drawn_basic: 16000,
      }),
    );
    assert.equal(senior.rows[0]!.special_rate_percent, 15);
    assert.equal(senior.rows[0]!.special.entitled, 2400);
  });

  it('splits a period that crosses 01-07-2023 or 01-07-2025', () => {
    assert.deepEqual(generateArrearBillPeriods('2023-06-15', '2023-07-20'), [
      { from: '2023-06-15', to: '2023-06-30' },
      { from: '2023-07-01', to: '2023-07-20' },
    ]);
    const drafts = draftRowsFromPeriods(generateArrearBillPeriods('2025-06-01', '2025-07-15'), setup({
      start_date: '2025-06-01',
      end_date: '2025-07-15',
    }));
    const result = calculateArrearBill(
      employee,
      setup({ start_date: '2025-06-01', end_date: '2025-07-15' }),
      drafts,
    );
    assert.equal(result.rows[0]!.special_rate_percent, 5);
    assert.equal(result.rows[1]!.special_rate_percent, 10);
  });

  it('moves neighbouring dates when a table date changes, and inserts a row below', () => {
    const drafts = draftRowsFromPeriods(generateArrearBillPeriods('2023-10-30', '2025-06-30'), setup({ end_date: '2025-06-30' }));
    const shifted = changeArrearBillRowDate(drafts, drafts[0]!.id, 'to', '2024-05-31');
    assert.equal(shifted[0]!.to, '2024-05-31');
    assert.equal(shifted[1]!.from, '2024-06-01');
    assert.equal(shifted[1]!.to, '2024-06-30');
    assert.equal(shifted[1]!.source, 'split');
    assert.equal(shifted[2]!.from, '2024-07-01');
    const inserted = insertArrearBillRow(shifted, shifted[2]!.id, 'split', '2024-12-11');
    assert.equal(inserted[3]!.from, '2024-12-11');
    const movedFrom = changeArrearBillRowDate(inserted, inserted[3]!.id, 'from', '2024-12-01');
    assert.equal(movedFrom[2]!.to, '2024-11-30');
    assert.equal(movedFrom[3]!.from, '2024-12-01');
    const hra = insertArrearBillRow(movedFrom, movedFrom[0]!.id, 'hra', '2024-01-01');
    assert.equal(hra[1]!.source, 'hra');
    assert.equal(hra[1]!.hra_area_locked, true);
  });

  it('recasts later rows from the first-row salary', () => {
    const drafts = draftRowsFromPeriods(generateArrearBillPeriods('2023-10-30', '2025-06-30'), setup({ end_date: '2025-06-30' }));
    const entitled = nextNps2015Step(8, 41360);
    const drawn = nextNps2015Step(9, 39570);
    const locked = drafts.map((row, index) =>
      index === 1 ? { ...row, entitled_basic: 41360, drawn_basic: 39570, pay_locked: true } : row,
    );
    const next = applyFirstRowSalary(locked, { entitled_grade: 8, entitled_basic: entitled, drawn_grade: 9, drawn_basic: drawn });
    assert.equal(next[0]!.entitled_basic, entitled);
    assert.equal(next[1]!.entitled_basic, null);
    assert.equal(next[1]!.pay_locked, false);
    const result = calculateArrearBill(employee, setup({ end_date: '2025-06-30', entitled_basic: entitled, drawn_basic: drawn }), next);
    assert.equal(result.rows[0]!.entitled_basic, entitled);
    assert.equal(result.rows[1]!.entitled_basic, nextNps2015Step(8, entitled));
    assert.equal(result.rows[1]!.drawn_basic, nextNps2015Step(9, drawn));
  });

  it('marks a negative net as recovery', () => {
    const result = calculateArrearBill(
      employee,
      setup({
        start_date: '2024-07-01',
        end_date: '2025-06-30',
        entitled_basic: 39570,
        drawn_basic: 41360,
        entitled_grade: 9,
        drawn_grade: 8,
      }),
    );
    assert.equal(result.settlement, 'recovery');
    assert.ok(result.net_amount < 0);
  });
});
