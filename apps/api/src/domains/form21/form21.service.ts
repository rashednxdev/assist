import {
  calculateForm21Bill,
  form21BillInputSchema,
  form21BudgetMemorySchema,
  form21ClauseInputSchema,
  form21EconomicCodeInputSchema,
  form21OpCodeInputSchema,
  form21UserSetupSchema,
  FORM21_CONFIG_DEFAULTS,
  takaPaisaInWordsBn,
  type Form21DeductionRuleInput,
  type Form21ExpenseRowInput,
} from '@ibas/shared-types';
import { Types } from 'mongoose';
import { AppError } from '../../shared/errors/AppError.js';
import { Form21AuditLog } from './models/Form21AuditLog.model.js';
import { Form21Bill } from './models/Form21Bill.model.js';
import { Form21Clause } from './models/Form21Clause.model.js';
import { Form21EconomicCode } from './models/Form21EconomicCode.model.js';
import { Form21OperationalCode } from './models/Form21OperationalCode.model.js';
import { Form21UserEcoBudget } from './models/Form21UserEcoBudget.model.js';
import { Form21UserSetup } from './models/Form21UserSetup.model.js';

async function audit(
  entity: string,
  entityId: string,
  action: string,
  userId: string | undefined,
  before?: unknown,
  after?: unknown,
) {
  await Form21AuditLog.create({
    entity,
    entity_id: entityId,
    action,
    before,
    after,
    user_id: userId ? new Types.ObjectId(userId) : undefined,
  });
}

function opNameBn(doc: { name_bn?: string; office_name_bn?: string }) {
  return (doc.name_bn || doc.office_name_bn || '').trim();
}

function serializeOp(doc: InstanceType<typeof Form21OperationalCode>) {
  return {
    id: String(doc._id),
    code: doc.code,
    kind: doc.kind,
    name_bn: opNameBn(doc),
    details_bn: doc.details_bn || undefined,
    is_active: doc.is_active,
  };
}

function serializeUserSetup(doc: InstanceType<typeof Form21UserSetup> | null) {
  if (!doc) return null;
  return {
    operational_code: doc.operational_code || undefined,
    office_name_bn: doc.office_name_bn || undefined,
    office_address_bn: doc.office_address_bn || undefined,
    ministry_bn: doc.ministry_bn || undefined,
    project_name_bn: doc.project_name_bn || undefined,
    ddo_name_bn: doc.ddo_name_bn || undefined,
    ddo_designation_bn: doc.ddo_designation_bn || undefined,
    ddo_office_code: doc.ddo_office_code || undefined,
    cheque_payee_bn: doc.cheque_payee_bn || undefined,
    controlling_officer_designation_bn: doc.controlling_officer_designation_bn || undefined,
    receiving_officer_designation_bn: doc.receiving_officer_designation_bn || undefined,
    sanction_sender_bn: doc.sanction_sender_bn || undefined,
    sanction_sender_address_bn: doc.sanction_sender_address_bn || undefined,
    sanction_recipient_bn: doc.sanction_recipient_bn || undefined,
    sanction_recipient_address_bn: doc.sanction_recipient_address_bn || undefined,
    purpose_bn: doc.purpose_bn || undefined,
  };
}

function serializeEco(
  doc: InstanceType<typeof Form21EconomicCode>,
  userBudget?: { allocation_paisa: number; opening_spent_paisa: number } | null,
) {
  return {
    id: String(doc._id),
    code: doc.code,
    name_bn: doc.name_bn,
    head_type_bn: doc.head_type_bn,
    /** Per-user budget when available; else 0 (admin master no longer owns this) */
    allocation_paisa: userBudget?.allocation_paisa ?? 0,
    opening_spent_paisa: userBudget?.opening_spent_paisa ?? 0,
    has_user_budget: Boolean(userBudget),
    subheads: doc.subheads.map((s) => ({
      id: String(s._id),
      name_bn: s.name_bn,
      vat_tag: s.vat_tag,
      sort_order: s.sort_order,
      is_active: s.is_active,
    })),
    deduction_rules: doc.deduction_rules.map((r) => ({
      id: String(r._id),
      code: r.code,
      name_bn: r.name_bn,
      rate_num: r.rate_num,
      rate_den: r.rate_den,
      calc_basis: r.calc_basis,
      vat_mode: r.vat_mode,
      calc_order: r.calc_order,
      linked_subhead_ids: r.linked_subhead_ids.map(String),
      user_editable: Boolean(r.user_editable),
      unverified: r.unverified,
      effective_from: r.effective_from,
      effective_to: r.effective_to,
      source_ref: r.source_ref,
      is_active: r.is_active,
    })),
    is_active: doc.is_active,
  };
}

async function loadUserEcoBudgets(userId: string) {
  const rows = await Form21UserEcoBudget.find({ user_id: userId }).lean();
  const map = new Map<string, { allocation_paisa: number; opening_spent_paisa: number }>();
  for (const r of rows) {
    map.set(String(r.economic_code_id), {
      allocation_paisa: Number(r.allocation_paisa ?? 0),
      opening_spent_paisa: Number(r.opening_spent_paisa ?? 0),
    });
  }
  return map;
}

async function getUserEcoBudgetDoc(userId: string, economicCodeId: string) {
  return Form21UserEcoBudget.findOne({
    user_id: userId,
    economic_code_id: economicCodeId,
  });
}

function serializeBill(doc: InstanceType<typeof Form21Bill>) {
  const ticks =
    doc.clause_ticks instanceof Map
      ? Object.fromEntries(doc.clause_ticks.entries())
      : (doc.clause_ticks as Record<string, boolean>);
  return {
    id: String(doc._id),
    operational_code_id: String(doc.operational_code_id),
    economic_code_id: String(doc.economic_code_id),
    bill_no: doc.bill_no,
    bill_date: doc.bill_date,
    voucher_no: doc.voucher_no,
    token_no: doc.token_no,
    tin: doc.tin,
    bin: doc.bin,
    purpose_bn: doc.purpose_bn,
    office_name_bn: doc.office_name_bn,
    office_address_bn: doc.office_address_bn,
    ddo_name_bn: doc.ddo_name_bn,
    ddo_designation_bn: doc.ddo_designation_bn,
    cheque_payee_bn: doc.cheque_payee_bn,
    controlling_officer_designation_bn: doc.controlling_officer_designation_bn,
    receiving_officer_designation_bn: doc.receiving_officer_designation_bn,
    economic_code: doc.economic_code,
    economic_name_bn: doc.economic_name_bn,
    operational_code: doc.operational_code,
    rows: doc.rows.map((r) => ({
      subhead_id: r.subhead_id ? String(r.subhead_id) : '',
      subhead_name_bn: r.subhead_name_bn,
      vat_tag: r.vat_tag,
      description_bn: r.description_bn,
      row_date: r.row_date || undefined,
      quantity: r.quantity || undefined,
      amount_paisa: r.amount_paisa,
    })),
    clause_ticks: ticks,
    gross_paisa: doc.gross_paisa,
    exclusive_vat_paisa: doc.exclusive_vat_paisa,
    payable_paisa: doc.payable_paisa,
    total_deductions_paisa: doc.total_deductions_paisa,
    net_payable_paisa: doc.net_payable_paisa,
    deductions: doc.deductions,
    previous_cumulative_paisa: doc.previous_cumulative_paisa,
    new_cumulative_paisa: doc.new_cumulative_paisa,
    remaining_paisa: doc.remaining_paisa,
    allocation_paisa: doc.allocation_paisa,
    amount_words_bn: doc.amount_words_bn,
    status: doc.status,
    version: doc.version,
    amends_bill_id: doc.amends_bill_id ? String(doc.amends_bill_id) : undefined,
    finalized_at: doc.finalized_at,
    created_at: doc.created_at,
    updated_at: doc.updated_at,
  };
}

function assertOpCodeLength(code: string, kind: 'institution' | 'special') {
  const want =
    kind === 'special'
      ? FORM21_CONFIG_DEFAULTS.op_code_length_special
      : FORM21_CONFIG_DEFAULTS.op_code_length_institution;
  if (code.replace(/\D/g, '').length !== want) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      `অপারেশন কোডের দৈর্ঘ্য ${want} অঙ্ক হতে হবে (${kind === 'special' ? 'বিশেষ' : 'প্রাতিষ্ঠানিক'})`,
    );
  }
}

export async function listOperationalCodes(all = false) {
  const q = all ? {} : { is_active: true };
  const rows = await Form21OperationalCode.find(q).sort({ code: 1 }).lean();
  return rows.map((d) => serializeOp(d as never));
}

export async function createOperationalCode(body: unknown, userId: string) {
  const input = form21OpCodeInputSchema.parse(body);
  assertOpCodeLength(input.code, input.kind);
  const doc = await Form21OperationalCode.create({
    code: input.code,
    kind: input.kind,
    name_bn: input.name_bn,
    details_bn: input.details_bn,
    is_active: input.is_active,
    created_by: userId,
    updated_by: userId,
  });
  await audit('operational_code', String(doc._id), 'create', userId, undefined, serializeOp(doc));
  return serializeOp(doc);
}

export async function updateOperationalCode(id: string, body: unknown, userId: string) {
  const input = form21OpCodeInputSchema.partial().parse(body);
  const doc = await Form21OperationalCode.findById(id);
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'অপারেশন কোড পাওয়া যায়নি');
  const before = serializeOp(doc);
  if (input.code || input.kind) assertOpCodeLength(input.code ?? doc.code, input.kind ?? doc.kind);
  if (input.code != null) doc.code = input.code;
  if (input.kind != null) doc.kind = input.kind;
  if (input.name_bn != null) {
    doc.name_bn = input.name_bn;
    doc.office_name_bn = input.name_bn;
  }
  if (input.details_bn !== undefined) doc.details_bn = input.details_bn;
  if (input.is_active != null) doc.is_active = input.is_active;
  doc.updated_by = new Types.ObjectId(userId);
  await doc.save();
  await audit('operational_code', id, 'update', userId, before, serializeOp(doc));
  return serializeOp(doc);
}

export async function getUserSetup(userId: string) {
  const doc = await Form21UserSetup.findOne({ user_id: userId });
  return serializeUserSetup(doc);
}

export async function saveUserSetup(body: unknown, userId: string) {
  const input = form21UserSetupSchema.parse(body);
  const doc = await Form21UserSetup.findOneAndUpdate(
    { user_id: userId },
    {
      $set: {
        operational_code: input.operational_code ?? '',
        office_name_bn: input.office_name_bn ?? '',
        office_address_bn: input.office_address_bn ?? '',
        ministry_bn: input.ministry_bn ?? '',
        project_name_bn: input.project_name_bn ?? '',
        ddo_name_bn: input.ddo_name_bn ?? '',
        ddo_designation_bn: input.ddo_designation_bn ?? '',
        ddo_office_code: input.ddo_office_code ?? '',
        sanction_sender_bn: input.sanction_sender_bn ?? '',
        sanction_sender_address_bn: input.sanction_sender_address_bn ?? '',
        sanction_recipient_bn: input.sanction_recipient_bn ?? '',
        sanction_recipient_address_bn: input.sanction_recipient_address_bn ?? '',
        purpose_bn: input.purpose_bn ?? '',
      },
    },
    { upsert: true, new: true, setDefaultsOnInsert: true },
  );
  return serializeUserSetup(doc);
}

export async function listEconomicCodes(all = false, userId?: string) {
  const q = all ? {} : { is_active: true };
  const rows = await Form21EconomicCode.find(q).sort({ code: 1 });
  const budgets = userId ? await loadUserEcoBudgets(userId) : null;
  return rows.map((doc) => serializeEco(doc, budgets?.get(String(doc._id)) ?? null));
}

export async function createEconomicCode(body: unknown, userId: string) {
  const input = form21EconomicCodeInputSchema.parse(body);
  const subheads = input.subheads.map((s) => ({ ...s }));
  const doc = await Form21EconomicCode.create({
    code: input.code,
    name_bn: input.name_bn,
    head_type_bn: input.head_type_bn,
    allocation_paisa: 0,
    opening_spent_paisa: 0,
    subheads,
    deduction_rules: [],
    is_active: input.is_active,
    created_by: userId,
    updated_by: userId,
  });
  // Resolve linked_subhead_indexes → ids after subheads exist
  if (input.deduction_rules.length) {
    doc.deduction_rules = input.deduction_rules.map((r) => ({
      code: r.code,
      name_bn: r.name_bn,
      rate_num: r.rate_num,
      rate_den: r.rate_den,
      calc_basis: r.calc_basis,
      vat_mode: r.vat_mode,
      calc_order: r.calc_order,
      linked_subhead_ids: r.linked_subhead_indexes
        .map((i) => doc.subheads[i]?._id)
        .filter(Boolean) as Types.ObjectId[],
      user_editable: r.user_editable,
      unverified: r.unverified,
      effective_from: r.effective_from,
      effective_to: r.effective_to ?? null,
      source_ref: r.source_ref,
      is_active: r.is_active,
    })) as never;
    await doc.save();
  }
  await audit('economic_code', String(doc._id), 'create', userId, undefined, serializeEco(doc));
  return serializeEco(doc);
}

export async function updateEconomicCode(id: string, body: unknown, userId: string) {
  const input = form21EconomicCodeInputSchema.partial().parse(body);
  const doc = await Form21EconomicCode.findById(id);
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'অর্থনৈতিক কোড পাওয়া যায়নি');
  const before = serializeEco(doc);
  if (input.subheads) {
    doc.subheads = input.subheads.map((s) => ({
      _id: new Types.ObjectId(),
      name_bn: s.name_bn,
      vat_tag: s.vat_tag,
      sort_order: s.sort_order,
      is_active: s.is_active,
    })) as never;
  }
  if (input.deduction_rules) {
    doc.deduction_rules = input.deduction_rules.map((r) => ({
      _id: new Types.ObjectId(),
      code: r.code,
      name_bn: r.name_bn,
      rate_num: r.rate_num,
      rate_den: r.rate_den,
      calc_basis: r.calc_basis,
      vat_mode: r.vat_mode,
      calc_order: r.calc_order,
      linked_subhead_ids: r.linked_subhead_indexes
        .map((i) => doc.subheads[i]?._id)
        .filter(Boolean) as Types.ObjectId[],
      user_editable: r.user_editable,
      unverified: r.unverified,
      effective_from: r.effective_from,
      effective_to: r.effective_to ?? null,
      source_ref: r.source_ref,
      is_active: r.is_active,
    })) as never;
  }
  if (input.code != null) doc.code = input.code;
  if (input.name_bn != null) doc.name_bn = input.name_bn;
  if (input.head_type_bn !== undefined) doc.head_type_bn = input.head_type_bn;
  if (input.is_active != null) doc.is_active = input.is_active;
  doc.updated_by = new Types.ObjectId(userId);
  await doc.save();
  await audit('economic_code', id, 'update', userId, before, serializeEco(doc));
  return serializeEco(doc);
}

export async function listClauses(all = false) {
  const q = all ? {} : { is_active: true };
  const rows = await Form21Clause.find(q).sort({ sort_order: 1 }).lean();
  return rows.map((c) => ({
    id: String(c._id),
    key: c.key,
    text_bn: c.text_bn,
    limit_paisa: c.limit_paisa,
    sort_order: c.sort_order,
    is_active: c.is_active,
  }));
}

export async function upsertClause(body: unknown, userId: string) {
  const input = form21ClauseInputSchema.parse(body);
  const existing = await Form21Clause.findOne({ key: input.key });
  if (existing) {
    const before = { ...existing.toObject() };
    Object.assign(existing, input, { updated_by: userId });
    await existing.save();
    await audit('clause', String(existing._id), 'update', userId, before, existing.toObject());
    return existing;
  }
  const doc = await Form21Clause.create({ ...input, created_by: userId, updated_by: userId });
  await audit('clause', String(doc._id), 'create', userId, undefined, doc.toObject());
  return doc;
}

export async function previousCumulative(
  economicCodeId: string,
  userId: string,
  excludeBillId?: string,
) {
  const budget = await getUserEcoBudgetDoc(userId, economicCodeId);
  const opening = Number(budget?.opening_spent_paisa ?? 0);
  const match: Record<string, unknown> = {
    economic_code_id: new Types.ObjectId(economicCodeId),
    created_by: new Types.ObjectId(userId),
    status: 'final',
  };
  if (excludeBillId) match._id = { $ne: new Types.ObjectId(excludeBillId) };
  const agg = await Form21Bill.aggregate([
    { $match: match },
    { $group: { _id: null, total: { $sum: '$payable_paisa' } } },
  ]);
  return opening + Number(agg[0]?.total ?? 0);
}

/** User-owned budget for an economic code (not admin master). */
export async function updateBudgetMemory(id: string, body: unknown, userId: string) {
  const input = form21BudgetMemorySchema.parse(body);
  const eco = await Form21EconomicCode.findById(id);
  if (!eco) throw new AppError(404, 'NOT_FOUND', 'অর্থনৈতিক কোড পাওয়া যায়নি');
  let doc = await getUserEcoBudgetDoc(userId, id);
  if (!doc) {
    doc = await Form21UserEcoBudget.create({
      user_id: userId,
      economic_code_id: id,
      allocation_paisa: input.allocation_paisa ?? 0,
      opening_spent_paisa: input.opening_spent_paisa ?? 0,
    });
  } else {
    if (input.allocation_paisa != null) doc.allocation_paisa = input.allocation_paisa;
    if (input.opening_spent_paisa != null) doc.opening_spent_paisa = input.opening_spent_paisa;
    await doc.save();
  }
  await audit('user_eco_budget', String(doc._id), 'budget_memory', userId, undefined, {
    economic_code_id: id,
    allocation_paisa: doc.allocation_paisa,
    opening_spent_paisa: doc.opening_spent_paisa,
  });
  return serializeEco(eco, {
    allocation_paisa: doc.allocation_paisa,
    opening_spent_paisa: doc.opening_spent_paisa,
  });
}

export async function billsForOperationalCode(opId: string, limit = 10) {
  const rows = await Form21Bill.find({ operational_code_id: opId })
    .sort({ created_at: -1 })
    .limit(limit);
  return rows.map(serializeBill);
}

export async function previewBill(body: unknown, userId?: string) {
  const input = form21BillInputSchema.parse(body);
  const eco = await Form21EconomicCode.findById(input.economic_code_id);
  if (!input.operational_code.trim()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'অপারেশন কোড লিখুন');
  }
  if (!eco?.is_active) throw new AppError(400, 'VALIDATION_ERROR', 'সক্রিয় অর্থনৈতিক কোড নির্বাচন করুন');

  const subById = new Map(eco.subheads.map((s) => [String(s._id), s]));
  const voucherSum = input.rows.reduce((s, r) => s + r.amount_paisa, 0);
  if (input.declared_gross_paisa != null && input.declared_gross_paisa !== voucherSum) {
    throw new AppError(
      400,
      'VOUCHER_MISMATCH',
      `ঘোষিত মোট (${input.declared_gross_paisa}) ও সার্ভিস টেবিল যোগফল (${voucherSum}) মিলছে না`,
    );
  }

  const rows: Form21ExpenseRowInput[] = input.rows.map((r, idx) => {
    const sid = r.subhead_id?.trim();
    if (sid) {
      const sh = subById.get(sid);
      if (!sh || !sh.is_active) throw new AppError(400, 'VALIDATION_ERROR', 'উপখাত অবৈধ');
      return {
        subheadId: sid,
        amountPaisa: r.amount_paisa,
        vatApplicable: sh.vat_tag === 'applicable',
      };
    }
    // Service-table row — no subhead combo; VAT via eco rules on full total
    return {
      subheadId: `service-${idx}`,
      amountPaisa: r.amount_paisa,
      vatApplicable: true,
    };
  });

  const overrideByRule = new Map(input.rate_overrides.map((o) => [o.rule_id, o]));
  const rules: Form21DeductionRuleInput[] = eco.deduction_rules
    .filter((r) => r.is_active)
    .map((r) => {
      const id = String(r._id);
      const ov = overrideByRule.get(id);
      if (ov && !r.user_editable) {
        throw new AppError(400, 'VALIDATION_ERROR', `হার লক করা আছে: ${r.name_bn}`);
      }
      return {
        id,
        code: r.code,
        nameBn: r.name_bn,
        rateNum: ov && r.user_editable ? ov.rate_num : r.rate_num,
        rateDen: ov && r.user_editable ? ov.rate_den : r.rate_den,
        calcBasis: r.calc_basis,
        vatMode: r.vat_mode,
        calcOrder: r.calc_order,
        linkedSubheadIds: r.linked_subhead_ids.map(String),
        unverified: r.unverified,
        effectiveFrom: r.effective_from,
        effectiveTo: r.effective_to,
        sourceRef: r.source_ref,
      };
    });

  const userBudget = userId
    ? await getUserEcoBudgetDoc(userId, String(eco._id))
    : null;
  const rememberedPrevious = userId
    ? await previousCumulative(String(eco._id), userId)
    : Number(userBudget?.opening_spent_paisa ?? 0);
  const allocationPaisa =
    input.allocation_override_paisa ?? Number(userBudget?.allocation_paisa ?? 0);
  const previousCumulativePaisa =
    input.previous_cumulative_override_paisa ?? rememberedPrevious;
  const calc = calculateForm21Bill(
    rows,
    rules,
    { allocationPaisa, previousCumulativePaisa },
    toIsoDate(input.bill_date),
    { rounding: FORM21_CONFIG_DEFAULTS.rounding },
  );

  return {
    ...calc,
    amount_words_bn: takaPaisaInWordsBn(calc.netPayablePaisa),
    voucher_sum_paisa: voucherSum,
    declared_gross_paisa: input.declared_gross_paisa ?? null,
    remembered_previous_paisa: rememberedPrevious,
    economic: serializeEco(
      eco,
      userBudget
        ? {
            allocation_paisa: Number(userBudget.allocation_paisa ?? 0),
            opening_spent_paisa: Number(userBudget.opening_spent_paisa ?? 0),
          }
        : null,
    ),
    operational: {
      code: input.operational_code.trim(),
      name_bn: input.office_name_bn || input.operational_code.trim(),
    },
    rows: input.rows.map((r) => {
      const sid = r.subhead_id?.trim();
      const sh = sid ? subById.get(sid) : undefined;
      return {
        ...r,
        subhead_id: sid || '',
        subhead_name_bn: sh?.name_bn || r.description_bn || 'সার্ভিস',
        vat_tag: (sh?.vat_tag ?? 'applicable') as 'applicable' | 'not_applicable',
        row_date: r.row_date,
        quantity: r.quantity,
      };
    }),
  };
}

function toIsoDate(text: string): string {
  const ascii = text.replace(/[০-৯]/g, (d) => String('০১২৩৪৫৬৭৮৯'.indexOf(d)));
  const m = /^(\d{2})-(\d{2})-(\d{4})$/.exec(ascii) || /^(\d{4})-(\d{2})-(\d{2})$/.exec(ascii);
  if (!m) return ascii;
  if (m[0].includes('-') && m[1]!.length === 4) return `${m[1]}-${m[2]}-${m[3]}`;
  return `${m[3]}-${m[2]}-${m[1]}`;
}

export async function saveBill(body: unknown, userId: string, asFinal: boolean) {
  const input = form21BillInputSchema.parse(body);
  const preview = await previewBill(input, userId);
  if (asFinal && preview.budget.overflow) {
    throw new AppError(400, 'BUDGET_OVERFLOW', 'বাজেট ঘাটতি — সংরক্ষণ করা যাবে না');
  }
  if (asFinal) {
    const clauses = await Form21Clause.find({ is_active: true });
    for (const c of clauses) {
      if (!input.clause_ticks[c.key]) {
        throw new AppError(400, 'VALIDATION_ERROR', `সত্যায়ন ধারা টিক দিন: ${c.key}`);
      }
    }
  }

  const eco = await Form21EconomicCode.findById(input.economic_code_id);
  if (!eco) throw new AppError(404, 'NOT_FOUND', 'অর্থনৈতিক কোড পাওয়া যায়নি');

  const userBudget = await getUserEcoBudgetDoc(userId, String(eco._id));
  const openingOnly = Number(userBudget?.opening_spent_paisa ?? 0);
  const rememberedBefore = await previousCumulative(String(eco._id), userId);
  const finalizedOnly = rememberedBefore - openingOnly;

  const allocationPaisa =
    input.allocation_override_paisa ?? Number(userBudget?.allocation_paisa ?? 0);

  const doc = await Form21Bill.create({
    ...input,
    economic_code: eco.code,
    economic_name_bn: eco.name_bn,
    operational_code: input.operational_code.trim(),
    ministry_bn: input.ministry_bn,
    project_name_bn: input.project_name_bn,
    rows: preview.rows.map((r) => ({
      subhead_id: r.subhead_id ? new Types.ObjectId(r.subhead_id) : undefined,
      subhead_name_bn: r.subhead_name_bn || r.description_bn || 'সার্ভিস',
      vat_tag: r.vat_tag ?? 'applicable',
      description_bn: r.description_bn || '',
      row_date: r.row_date || '',
      quantity: r.quantity || '',
      amount_paisa: r.amount_paisa,
    })),
    gross_paisa: preview.grossTotalPaisa,
    exclusive_vat_paisa: preview.exclusiveVatPaisa,
    payable_paisa: preview.payableTotalPaisa,
    total_deductions_paisa: preview.totalDeductionsPaisa,
    net_payable_paisa: preview.netPayablePaisa,
    deductions: preview.deductions.map((d) => ({
      rule_id: new Types.ObjectId(d.ruleId),
      code: d.code,
      name_bn: d.nameBn,
      calc_basis: d.calcBasis,
      vat_mode: d.vatMode,
      rate_num: d.rateNum,
      rate_den: d.rateDen,
      base_paisa: d.basePaisa,
      amount_paisa: d.amountPaisa,
      unverified: d.unverified,
      source_ref: d.sourceRef,
    })),
    previous_cumulative_paisa: preview.budget.previousCumulativePaisa,
    new_cumulative_paisa: preview.budget.newCumulativePaisa,
    remaining_paisa: preview.budget.remainingPaisa,
    allocation_paisa: allocationPaisa,
    amount_words_bn: preview.amount_words_bn,
    status: asFinal ? 'final' : 'draft',
    finalized_at: asFinal ? new Date() : undefined,
    created_by: userId,
    updated_by: userId,
  });

  if (asFinal && input.remember_budget) {
    const nextOpening =
      input.previous_cumulative_override_paisa != null
        ? Math.max(0, input.previous_cumulative_override_paisa - finalizedOnly)
        : openingOnly;
    const nextAlloc =
      input.allocation_override_paisa != null ? input.allocation_override_paisa : allocationPaisa;
    await Form21UserEcoBudget.findOneAndUpdate(
      { user_id: userId, economic_code_id: eco._id },
      {
        $set: {
          allocation_paisa: nextAlloc,
          opening_spent_paisa: nextOpening,
        },
        $setOnInsert: {
          user_id: new Types.ObjectId(userId),
          economic_code_id: eco._id,
        },
      },
      { upsert: true, new: true },
    );
  }

  await audit('bill', String(doc._id), asFinal ? 'finalize' : 'draft', userId, undefined, serializeBill(doc));
  return serializeBill(doc);
}

export async function getBill(id: string) {
  const doc = await Form21Bill.findById(id);
  if (!doc) throw new AppError(404, 'NOT_FOUND', 'বিল পাওয়া যায়নি');
  return serializeBill(doc);
}

export async function listBills(limit = 50) {
  const rows = await Form21Bill.find().sort({ updated_at: -1 }).limit(limit);
  return rows.map(serializeBill);
}

export async function listAudit(entity?: string, limit = 100) {
  const q = entity ? { entity } : {};
  return Form21AuditLog.find(q).sort({ created_at: -1 }).limit(limit).lean();
}

export async function nextBillNo() {
  const year = new Date().getFullYear();
  const count = await Form21Bill.countDocuments({
    created_at: { $gte: new Date(`${year}-01-01T00:00:00.000Z`) },
  });
  return `F21-${year}-${String(count + 1).padStart(4, '0')}`;
}
