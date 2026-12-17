import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  acceptanceBillInputs,
  calculateForm21Bill,
  FORM21_ACCEPTANCE,
  inclusiveVat,
  percentOf,
  ruleActiveOnDate,
  takaPaisaInWordsBn,
  type Form21DeductionRuleInput,
} from './form-21-calc.js';

describe('form-21 calc', () => {
  it('inclusive VAT 15% on 38500.00 → 5021.74', () => {
    assert.equal(inclusiveVat(3_850_000, 15, 100, 'HALF_UP'), 502_174);
  });

  it('exclusive VAT 15% on 10000.00 → 1500.00', () => {
    assert.equal(percentOf(1_000_000, 15, 100, 'HALF_UP'), 150_000);
  });

  it('AFTER_VAT and SELECTED_SUBHEADS bases on acceptance bill', () => {
    const { rows, rules, budget, billDateIso } = acceptanceBillInputs();
    const result = calculateForm21Bill(rows, rules, budget, billDateIso);
    const vat = result.deductions.find((d) => d.code === 'VAT')!;
    const it = result.deductions.find((d) => d.code === 'IT')!;
    assert.equal(result.grossTotalPaisa, FORM21_ACCEPTANCE.grossPaisa);
    assert.equal(vat.amountPaisa, FORM21_ACCEPTANCE.vatPaisa);
    assert.equal(vat.basePaisa, 3_850_000);
    assert.equal(it.basePaisa, FORM21_ACCEPTANCE.grossPaisa - FORM21_ACCEPTANCE.vatPaisa);
    assert.equal(it.unverified, true);
    assert.equal(result.totalDeductionsPaisa, FORM21_ACCEPTANCE.totalDeductionsPaisa);
    assert.equal(result.netPayablePaisa, FORM21_ACCEPTANCE.netPayablePaisa);
    assert.equal(result.budget.newCumulativePaisa, FORM21_ACCEPTANCE.newCumulativePaisa);
    assert.equal(result.budget.remainingPaisa, FORM21_ACCEPTANCE.remainingPaisa);
    assert.equal(result.budget.overflow, false);
  });

  it('budget overflow flag when remaining negative', () => {
    const { rows, rules, billDateIso } = acceptanceBillInputs();
    const result = calculateForm21Bill(
      rows,
      rules,
      { allocationPaisa: 100_000, previousCumulativePaisa: 0 },
      billDateIso,
    );
    assert.equal(result.budget.overflow, true);
  });

  it('date-based rule selection', () => {
    const rule: Form21DeductionRuleInput = {
      id: 'r1',
      code: 'X',
      nameBn: 'পরীক্ষা',
      rateNum: 10,
      rateDen: 100,
      calcBasis: 'FULL_TOTAL',
      vatMode: 'NONE',
      calcOrder: 1,
      linkedSubheadIds: [],
      effectiveFrom: '2025-01-01',
      effectiveTo: '2025-06-30',
    };
    assert.equal(ruleActiveOnDate(rule, '2025-06-15'), true);
    assert.equal(ruleActiveOnDate(rule, '2024-12-31'), false);
    assert.equal(ruleActiveOnDate(rule, '2025-07-01'), false);
  });

  it('Bangla amount in words for net payable', () => {
    const words = takaPaisaInWordsBn(FORM21_ACCEPTANCE.netPayablePaisa);
    assert.match(words, /আশি হাজার/);
    assert.match(words, /পঞ্চান্ন টাকা/);
    assert.match(words, /চুরাশি পয়সা মাত্র/);
  });

  it('HALF_UP rounding at .5 paisa boundary', () => {
    // 1 * 1 / 2 = 0.5 → 1
    assert.equal(percentOf(1, 1, 2, 'HALF_UP'), 1);
    assert.equal(percentOf(1, 1, 2, 'FLOOR'), 0);
  });
});
