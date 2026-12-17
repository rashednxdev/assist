import { Form21Clause } from '../../src/domains/form21/models/Form21Clause.model.js';
import { Form21EconomicCode } from '../../src/domains/form21/models/Form21EconomicCode.model.js';
import { Form21OperationalCode } from '../../src/domains/form21/models/Form21OperationalCode.model.js';

/** Seed Form 21 masters matching the acceptance bill structure. */
export async function seedForm21Data() {
  const op = await Form21OperationalCode.findOneAndUpdate(
    { code: '123456' },
    {
      code: '123456',
      kind: 'institution',
      name_bn: 'উদাহরণ প্রাতিষ্ঠানিক অপারেশন কোড',
      details_bn:
        'শুধু রেফারেন্স — দপ্তর/ডিডিও/প্রেরক ইউজার নিজের সেটআপে পূরণ করবেন। উদাহরণ: প্রকল্প পরিচালকের কার্যালয়।',
      office_name_bn: 'উদাহরণ প্রাতিষ্ঠানিক অপারেশন কোড',
      is_active: true,
    },
    { upsert: true, new: true },
  );

  let eco = await Form21EconomicCode.findOne({ code: '3257101' });
  if (!eco) {
    eco = await Form21EconomicCode.create({
      code: '3257101',
      name_bn: 'প্রশিক্ষণ / সেমিনার / কর্মশালা',
      head_type_bn: 'অন্যান্য ব্যয়',
      allocation_paisa: 0,
      opening_spent_paisa: 0,
      subheads: [
        { name_bn: 'সম্মানী', vat_tag: 'applicable', sort_order: 1, is_active: true },
        { name_bn: 'আপ্যায়ন', vat_tag: 'applicable', sort_order: 2, is_active: true },
        { name_bn: 'স্টেশনারি', vat_tag: 'not_applicable', sort_order: 3, is_active: true },
      ],
      deduction_rules: [],
      is_active: true,
    });
  } else {
    eco.allocation_paisa = 0;
    eco.opening_spent_paisa = 0;
    eco.name_bn = 'প্রশিক্ষণ / সেমিনার / কর্মশালা';
    if (!eco.subheads?.length) {
      eco.subheads = [
        { name_bn: 'সম্মানী', vat_tag: 'applicable', sort_order: 1, is_active: true },
        { name_bn: 'আপ্যায়ন', vat_tag: 'applicable', sort_order: 2, is_active: true },
        { name_bn: 'স্টেশনারি', vat_tag: 'not_applicable', sort_order: 3, is_active: true },
      ] as never;
    }
    await eco.save();
  }

  const shIds = eco.subheads.map((s) => s._id);
  eco.deduction_rules = [
    {
      code: 'VAT',
      name_bn: 'দেশজ পণ্য ও সেবার ওপর ভ্যাট',
      rate_num: 15,
      rate_den: 100,
      calc_basis: 'SELECTED_SUBHEADS',
      vat_mode: 'INCLUSIVE',
      calc_order: 1,
      linked_subhead_ids: shIds.slice(0, 2),
      user_editable: false,
      unverified: false,
      source_ref: 'মূসক আইন',
      is_active: true,
    },
    {
      code: 'IT',
      name_bn: 'ব্যক্তি কর্তৃক দেয় আয়কর',
      rate_num: 702_242,
      rate_den: 8_747_826,
      calc_basis: 'AFTER_VAT',
      vat_mode: 'NONE',
      calc_order: 2,
      linked_subhead_ids: [],
      user_editable: true,
      unverified: true,
      source_ref: 'আয়কর অধ্যাদেশ (যাচাই করা হয়নি)',
      is_active: true,
    },
    {
      code: 'SECURITY',
      name_bn: 'ঠিকাদারের নিরাপত্তা জমা',
      rate_num: 0,
      rate_den: 100,
      calc_basis: 'FULL_TOTAL',
      vat_mode: 'NONE',
      calc_order: 3,
      linked_subhead_ids: [],
      user_editable: false,
      unverified: false,
      source_ref: 'অ্যাডমিন সেটআপ',
      is_active: true,
    },
  ] as never;
  await eco.save();

  const clauses = [
    {
      key: 'public_interest',
      text_bn: 'ব্যয় অপরিহার্য ছিল এবং জনস্বার্থে করা হয়েছে।',
      sort_order: 1,
    },
    {
      key: 'stock_register',
      text_bn: 'ক্রয়কৃত মালামাল মজুদ রেজিস্টারে যথাযথভাবে লিপিবদ্ধ করা হয়েছে।',
      sort_order: 2,
    },
    {
      key: 'quality_price',
      text_bn: 'মালামালের মান ও পরিমাণ সঠিক এবং মূল্য প্রতিযোগিতামূলক।',
      sort_order: 3,
    },
    {
      key: 'transport_fair',
      text_bn: 'পরিবহন ব্যয় যৌক্তিক এবং কর্তব্যের জন্য অতিরিক্ত সম্মানী প্রদান করা হয়নি।',
      sort_order: 4,
    },
    {
      key: 'staff_on_duty',
      text_bn: 'এই বিলে দাবিকৃত বেতন/ভাতা প্রাপকগণ সরকারি কর্তব্যে নিযুক্ত ছিলেন।',
      sort_order: 5,
    },
    {
      key: 'stationery_and_limits',
      text_bn:
        'স্থানীয়ভাবে ক্রয়কৃত স্টেশনারি ও স্ট্যাম্পস নির্ধারিত সীমার অধিক নয়; তাঁবু/বাতি ইত্যাদি ব্যক্তিগত ব্যয় অন্তর্ভুক্ত নেই; ভ্রমণ ও অন্যান্য সীমা বিধি মানা হয়েছে।',
      limit_paisa: 2_000_00,
      sort_order: 6,
    },
  ];

  for (const c of clauses) {
    await Form21Clause.findOneAndUpdate(
      { key: c.key },
      { ...c, is_active: true },
      { upsert: true, new: true },
    );
  }

  console.log('Form 21 seed: op', op.code, 'eco', eco.code, 'subheads', eco.subheads.length);
}
