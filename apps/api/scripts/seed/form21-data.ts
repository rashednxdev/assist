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

  /** Official TR Form 21 certification wording (matches printed sheet). */
  const clauses = [
    {
      key: 'public_interest',
      text_bn:
        'প্রত্যয়ন করা যাচ্ছে যে, জনস্বার্থে এই ব্যয় অপরিহার্য ছিল। আমি আরও প্রত্যয়ন করছি যে, আমার জানা ও বিশ্বাস মতে, এই বিলে উল্লেখিত প্রদত্ত অর্থ নিম্নবর্ণিত ক্ষেত্র ব্যতীত প্রকৃত প্রাপককে প্রদান করা হয়েছে, তবে স্থায়ী অগ্রিমের টাকা অপেক্ষা দায় বেশি হওয়ায়, অবশিষ্ট পাওনা এই বিলে দাবিকৃত টাকা প্রাপ্তির পর প্রদান করা হবে। আমি যথাসম্ভব সকল ভাউচার গ্রহণ করেছি এবং সেগুলো এমনভাবে বাতিল করা হয়েছে যেন পুনরায় ব্যবহার করা না যায়। ২৫ টাকার সকল ঊর্ধ্বের ভাউচারসমূহ এমনভাবে সংরক্ষণ করা হয়েছে, যেন প্রয়োজনমত ৩ বৎসরের মধ্যে এগুলো পেশ করা যায়। সকল পূর্ত কর্মের বিল এর সঙ্গে সংযুক্ত করা হলো।',
      sort_order: 1,
    },
    {
      key: 'stock_register',
      text_bn:
        'প্রত্যয়ন করা যাচ্ছে যে, যে সকল দ্রব্যের জন্য স্টোর অ্যাকাউন্টস সংরক্ষণ করা হয় সে সব দ্রব্যাদি স্টক রেজিস্টারে অন্তর্ভুক্ত করা হয়েছে।',
      sort_order: 2,
    },
    {
      key: 'quality_price',
      text_bn:
        'প্রত্যয়ন করা যাচ্ছে যে, যে সব দ্রব্যাদি ক্রয়ের বিল পেশ করা হয়েছে, সে সব দ্রব্যের পরিমাণ সঠিক গুণগতমান ভাল, যে দরে ক্রয় করা হয়েছে, তা বাজার দরের অধিক নয়, এবং কার্যাদেশ বা চালান (ইনভয়েস)-এর যথাস্থানে লিপিবদ্ধ করা হয়েছে, যাতে একই দ্রব্যের জন্য দ্বিতীয়বার (ডুপ্লিকেট) অর্থ প্রদান এড়ানো যায়।',
      sort_order: 3,
    },
    {
      key: 'transport_fair',
      text_bn:
        'প্রত্যয়ন করা যাচ্ছে যে— (ক) এই বিলে দাবিকৃত প্রকৃত পরিবহণ ভাড়া দেওয়া হয়েছে এবং এটি অপরিহার্য ছিল এবং ভাড়ার হার প্রচলিত যানবাহন ভাড়ার হারের মধ্যেই; এবং (খ) সংশ্লিষ্ট সরকারি কর্মচারী সাধারণ বিধিবলে এই ভ্রমণের জন্য ব্যয় প্রাপ্য হন না, এবং এর অতিরিক্ত কোন বিশেষ পারিশ্রমিক, এই দায়িত্ব পালনের জন্য প্রাপ্য হবেন না।',
      sort_order: 4,
    },
    {
      key: 'staff_on_duty',
      text_bn:
        'প্রত্যয়ন করা যাচ্ছে যে, যে সকল অধস্তন কর্মচারীর বেতন এই বিলে দাবি করা হয়েছে তারা ঐ সময়ে প্রকৃতই সরকারি কাজে নিয়োজিত ছিলেন (এস, আর, ১৭১)।',
      sort_order: 5,
    },
    {
      key: 'stationery_and_limits',
      text_bn:
        'প্রত্যয়ন করা যাচ্ছে যে— (ক) মনিহারি দ্রব্য বা স্ট্যাম্প বাবদ ২০ টাকার অধিক কোন ক্রয় স্থানীয়ভাবে হয়নি। (খ) ব্যক্তিগত কাজে ব্যবহৃত তাঁবু বহনের কোন ব্যয় এই বিলে অন্তর্ভুক্ত হয়নি। (গ) আবাসিক ভবনে ব্যবহৃত কোন বিদ্যুৎ বাবদ ব্যয় এই বিলে অন্তর্ভুক্ত হয়নি। (ঘ) এই বৎসরে প্রসেস প্রদত্ত পারিতোষিক টাকা (যা গত ৩ বৎসরের জরিমানা বাবদ প্রাপ্তি গড় টাকার সামান্য অধিক হবে না)।',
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
