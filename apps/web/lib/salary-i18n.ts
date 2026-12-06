import {
  SALARY_FREE_TR_NID,
  formatTaka,
  hraAreaLabel,
  type AllowanceLine,
  type EmployeeGrossResult,
  type HraArea,
  type Salary2026Result,
  type Salary2026StepRow,
  type SalaryArrearMonthRow,
} from '@ibas/shared-types';
import { toBanglaDigits } from '@/lib/bangla-format';

export type SalaryLocale = 'en' | 'bn';

/** Rich text as [text, bold] segments. */
export type Segments = Array<[string, boolean]>;

const salaryEn = {
  title: 'Salary On 2026',
  brandSub: 'Salary calculator',
  shareBtn: 'Share',
  linkCopied: 'Link copied — share it with anyone.',
  heroKicker: 'National Pay Scale',
  heroTitle: 'Your Arrears Bill & Basic on Proposed National Pay scale-2026',
  heroBadge: 'Download Prepared Arrear Bill with your Net Arrear',
  publishedNote: 'Based on the National Pay Scale 2026 conversion stages shown below.',
  rules: [
    [
      ['1. Stage-1 (01-07-2026): ', true],
      ['Step 5 = (Step 4 − old pay) × ', false],
      ['40%', true],
      [' (grades 1–9) / ', false],
      ['50%', true],
      [' (grades 10–20); Step 6 = next stage − Step 4; Step 7 = old pay + Step 5 + Step 6.', false],
    ],
    [
      ['2. Stage-2 (01-01-2027): ', true],
      ['Same steps; Step 5 rate ', false],
      ['70%', true],
      [' (grades 1–9) / ', false],
      ['75%', true],
      [' (grades 10–20).', false],
    ],
    [
      ['3. Stage-3: ', true],
      ['01-07-2026 basic = next stage after matched Step 4; 01-07-2027 basic = next stage after that.', false],
    ],
  ] as Segments[],
  currentPay: 'Your current pay (NPS 2015)',
  grade: 'Grade',
  basicJune: 'Basic on 30 June 2026',
  fixedPay: 'Fixed pay',
  nps2015: 'NPS 2015:',
  nps2026: 'NPS 2026:',
  postType: 'Post type (Grades 2–10)',
  regular: 'Regular (default)',
  currentCharge: 'Current charge — extra ৳ 1,500 / month',
  substantive: 'Substantive grade before promotion (special allowance)',
  substantiveHint:
    'Used for special allowance on months before any promotion / higher scale (15% for Grade 10–20, 10% for 1–9). Also tiffin ৳ 200 and conveyance ৳ 300 for Grade 11–20. After promotion, select a separate substantive grade in Exceptional issues.',
  housing: 'Housing',
  hraEligible: 'Eligible for House Rent Allowance (select posting area)',
  govtAccommodation: 'Provided accommodation / quarter (HRA not payable; house-rent deduction may apply)',
  hraArea: 'Posting / HRA area',
  education: 'Education assistance (children)',
  educationOptions: ['None — ৳ 0', '1 child — ৳ 500 / month', '2 children (max) — ৳ 1,000 / month'],
  washing: 'Washing allowance (uniformed 4th Class)',
  no: 'No',
  washingYes: 'Yes — ৳ 100 / month',
  gpf: 'GPF deduction (optional)',
  gpfPlaceholder: 'Type GPF amount, e.g. 5000',
  gpfHint: (amount: string | null) =>
    `Applied on each of the 3 stages only (Basic + Total Allowance − GPF → Net payable)${amount ? ` (GPF ${amount})` : ''}.`,
  grossNote:
    'Medical ৳ 1,500 is included for all. Tiffin ৳ 200 and Conveyance ৳ 300 apply for substantive Grade 11–20. Grades 2–10 may add Current charge ৳ 1,500. Festival (2× basic / year), Pahela Baishakh (20%), and Rest & Recreation (1× basic every 3 years) are shown separately after calculation.',
  calculate: 'Calculate Salary on 2026',
  calcError: 'Could not calculate',
  pdf: 'Download Calculated Salary',
  totalAllowance: 'Total Allowance (01 June to 31-12-2027)',
  grossSub: (grade: string, housing: string) => `Fixed on Basic 30 June 2026 · Grade ${grade} · Housing: ${housing}`,
  govtHousing: 'Provided accommodation',
  component: 'Component',
  note: 'Note',
  amount: 'Amount (৳)',
  basicShown: 'Basic pay (30 June 2026) — shown, not summed',
  basicRef: 'Reference basic for allowances',
  annualHead: 'Annual / periodic benefit',
  stageTitle: (n: number, date: string) => `Stage-${n} · ${date}`,
  step5Rate: (pct: string) => `${pct}% Step 5`,
  stepCol: 'Step',
  descCol: 'Description',
  calcCol: 'Calculation',
  oldBasic: 'Old basic (30-06-26)',
  matched: 'Matched 2026 stage',
  newBasic: (date: string) => `New basic (${date})`,
  basic2026: '01-07-2026 basic',
  basic2027: '01-07-2027 basic',
  basicBeforePayChange: (date: string) => `Basic before ${date}`,
  basicAfterPayChange: (date: string) => `Basic from ${date}`,
  revisedBasicAfterPayChange: 'Revised basic (after promotion / higher scale)',
  payChangeBasicsHint: (date: string) =>
    `Promotion / higher scale from ${date}: this phase shows basic before and after that date.`,
  payChangeRevisedHint: (date: string) =>
    `Promotion / higher scale from ${date}: this later phase shows only the revised basic.`,
  nextStage: (amount: string) => `+ ${amount} (next stage)`,
  lastStage: 'Last stage — no change',
  lastStageWarn: 'Matched stage is the last stage on the 2026 scale — Step 6 = 0 (no next stage).',
  withheldWarn: 'Joined on or after 02-01-2026 — no increment on 01-07-2026, so Step 6 = 0 and is not added to the basic.',
  initialBasic: 'Initial basic',
  joiningDate: 'Initial basic: joining date of service',
  joiningDateHint:
    'Before 02-01-2026: calculated as usual with the 01-07-2026 increment. On or after it: no increment. After 01-07-2026: the arrear bill starts from the joining date.',
  joiningBeforeNote: 'Joined before 02-01-2026 — calculated as usual, with the 01-07-2026 increment (Step 6).',
  joiningNoIncrementNote:
    'Joined on or after 02-01-2026 — no 01-07-2026 increment: Step 6 = 0, and the basic drawn stays the 30-06-2026 basic.',
  joiningAfterJulyNote:
    'Joined after 01-07-2026 — no increment, and the arrear bill starts from the joining date: the joining month is paid as the month’s net arrear ÷ days in the month × days served.',
  joiningDateRequired: 'Enter your joining date of service.',
  joiningFuture: 'The joining date is after the current month — there is no arrear month yet.',
  basisJoining: 'Joining date of service (arrears from)',
  lineProrated: (days: string, monthDays: string) => `Arrear for ${days} of ${monthDays} days (from joining date)`,
  arrDaysNote: (days: string, monthDays: string) => `${days} of ${monthDays} days`,
  basisIncrement: 'Increment (01-07-2026)',
  basisNoIncrement: 'Not given — joined on or after 02-01-2026',
  basisNoIncrementExempt: 'Not given — exceptional exemption',
  basisPayChange: 'Promotion / demotion (from)',
  basisPayChangeMatched: 'Promoted NPS 2026 step (equal/next higher)',
  basisPayChangeOriginFixed: 'Fixed NPS 2026 basic on 01-07-2026 (with increment)',
  basisPayChangeScaleDiff: 'Promotion scale difference',
  basisHraEntitlement: 'HRA entitlement (30-06-2026)',
  basisBillGrade: 'Grade for T.R. Form / bill',
  arrPayChangeSeg: 'After promotion / higher scale',
  arrPayChangeSegBefore: 'Before promotion / higher scale',
  basisArrearStart: 'Arrears start date',
  exLabel: 'Exceptional issues',
  exEdit: 'Edit exceptional issues',
  exDialogTitle: 'Exceptional issues',
  exDialogHint: 'Only if increment, promotion/higher scale, excess festival bonus, or a custom arrears start applies.',
  exDialogPhone: '01866738860',
  exIncrementTitle: 'Increment exemption (01-07-2026)',
  exIncrementHint: 'No 01-07-2026 increment for a special reason — Step 6 = 0.',
  exIncrementSummary: 'No increment on 01-07-2026 (exceptional exemption)',
  exPayTitle: 'Promotion / higher scale',
  exPayHint: 'Effective date, new upper grade (above the previous grade), and whether NPS 2015 was re-fixed.',
  exPayFixedTitle: 'Fixation on NPS 2015 on Promotion or Higher scale',
  exPayFixedYes: 'Yes',
  exPayFixedNo: 'No',
  exPayFixedHintYes: 'Pay was re-fixed under NPS 2015 of the new grade. Drawn basic must be equal or next higher than the previous basic.',
  exPayFixedHintNo:
    'Pay was not re-fixed under NPS 2015. Choose the new upper grade only — continuing benefits drawn and new entitlement are calculated automatically.',
  exPayGradeUpperOnly: 'Only upper grades of the previous grade are listed (e.g. Grade 10 → Grade 1–9).',
  exPayGradeUpperRequired: 'Choose an upper grade of the previous grade for promotion / higher scale.',
  exPayBasicUpperHint: 'Only stages equal or next higher than the previous basic on the new grade scale.',
  exPaySubstantive: 'Substantive grade after promotion',
  exPaySubstantiveHint:
    'Separate from the main-form substantive. Sets special allowance on months after promotion (15% for Grade 10–20, 10% for 1–9) and the T.R. Form.',
  exPaySubstantiveRequired: 'Select the substantive grade after promotion / higher scale.',
  exPaySubstantiveShort: 'Substantive',
  exPaySubstantiveAuto: (g: string) =>
    `Substantive grade after promotion is Grade ${g} (same as the new grade).`,
  exPayDate: 'Effective date',
  exPayBasic: 'Basic (NPS 2015)',
  exPayBasicOngoing: 'Ongoing benefits / drawn basic',
  exPayBasicHint: 'Choose the NPS 2015 basic drawn after the pay change.',
  exPayBasicHintOngoing: 'Usually the basic you keep receiving when 2015 was not re-fixed.',
  exPayContinuing: 'continuing benefits',
  exPaySummary: (date: string, grade: string, basic: string) =>
    `Pay change from ${date}: Grade ${grade}, basic ৳ ${basic}`,
  exPaySummaryFixed: (date: string, grade: string, basic: string, fixed: boolean) =>
    `Pay change from ${date}: Grade ${grade}, ${fixed ? 'NPS 2015 fixed' : 'benefits continue'}, drawn ৳ ${basic}`,
  exPaySummaryNo: (date: string, grade: string) =>
    `Pay change from ${date}: Grade ${grade}, benefits continue (drawn & entitlement calculated)`,
  exStartTitle: 'Custom arrears start date',
  exStartHint: 'If arrears are needed from a date after 01-07-2026 (joining month prorated).',
  exStartDate: 'Arrears start date',
  exStartSummary: (date: string) => `Arrears start from ${date}`,
  exNeedOne: 'Turn on at least one exceptional option, or clear the checkbox.',
  exPayDateRequired: 'Enter the pay-change effective date.',
  exPayDateMin: 'Pay change must be on or after 01-07-2026.',
  exStartRequired: 'Enter the custom arrears start date.',
  exStartMin: 'Custom arrears start must be after 01-07-2026.',
  exApply: 'Apply',
  exClear: 'Clear all',
  exemptWarn:
    'Exceptional increment exemption — no increment on 01-07-2026, so Step 6 = 0 and is not added to the basic.',
  basic: 'Basic',
  basicNote: 'This stage — not included in Total Allowance',
  fixedOnBasic: 'Fixed on Basic 30 June 2026',
  basicPlusAllowance: 'Basic + Total Allowance',
  gpfDeduction: 'GPF deduction',
  netPayable: 'Net payable',
  netFormula: 'Basic + Total Allowance − GPF',
  thanksKicker: 'With gratitude',
  thanksTitle: 'With Appreciation',
  thanksText: [
    ['From ', false],
    ['all employees', true],
    [
      ' — we acknowledge the proposed National Pay Scale 2026 and the continued efforts to improve employee welfare and dignity across the country.',
      false,
    ],
  ] as Segments,
  thanksSign: '— All Employees',
  footerTagline: 'Rules, exams, and compliance assistant',
  footerNote: 'Salary On 2026 · Free public tool · Share the link with anyone',

  arrMonths: 'Months to include',
  arrPast: 'Past months',
  arrAll: 'All',
  arrClear: 'Clear',
  arrDuration: 'Modify Bill Duration',
  arrDurationFrom: 'From Date',
  arrDurationTo: 'To Date',
  arrDurationApply: 'Apply',
  arrDurationClear: 'Clear duration',
  arrDurationHint: 'Use dd/mm/yyyy. Any date from 01/07/2026 through today. The bill counts only those days.',
  arrDurationActive: (from: string, to: string) => `Bill duration: ${from} – ${to}`,
  arrDurationInvalid: 'Enter From and To as dd/mm/yyyy, from 01/07/2026 through today.',
  arrSelectMonth: 'Select at least one month.',
  arrMonthCount: 'Number of arrear months',
  arrMonthCountOption: (n: string, one: boolean) => `${n} ${one ? 'month' : 'months'}`,
  arrMonthCountCustom: 'Custom selection',
  arrMonthCountPlaceholder: 'Select number of months',
  arrMonthCountRequired: 'Select the number of arrear months (3, 4 or 5) or set the bill date.',
  arrModifyBillDate: 'Modify Bill Date',
  arrMonthsChosen: 'Bill months',
  netArrearBill: 'Net Arrear Bill',
  calcStepPay: 'Pay information',
  calcStepPeriod: 'Arrear period',
  calcStepDetails: 'Service details',
  calcStepHousing: 'House rent',
  calcSubtitle: 'Complete the four steps below, then calculate your arrear bill.',
  paySummaryTitle: 'Payment summary',
  paySummaryIntro: 'Check the employee information and the charge, then continue to the secure payment page.',
  paySumEmployee: 'Employee name',
  paySumPost: 'Designation',
  paySumOffice: 'Office',
  paySumGrade: 'Grade / Basic (30-06-2026)',
  paySumMonths: 'Bill months',
  paySumNet: 'Net arrear bill',
  paySumDocument: 'Document',
  paySumCharge: 'Service charge',
  paySumTotal: 'Total payable now',
  payProceed: 'Proceed to Payment',
  payCancel: 'Cancel',
  paySecureNote:
    'Paid securely through SSLCommerz — bKash, Nagad, Rocket, card or internet banking. The PDF downloads automatically once the payment succeeds.',
  staffSlotsLeft: (n: string) => `Paid employee places left: ${n}`,
  staffBuyTitle: 'Buy employee places',
  staffBuyIntro:
    'No admin range approval is needed. Buy one employee place at a time, or buy several at once for the volume rate.',
  staffBuyNeeded: 'No employee places are left. Buy one place (or more) to add employees.',
  staffBuyOneTitle: 'Buy one by one',
  staffBuyOneHint: 'Pay for a single employee place now — you can repeat this any time without a bulk request.',
  staffBuyOneBtn: 'Buy 1 employee',
  staffBuyCount: 'Employees to add',
  staffBuyRanges: 'Volume rates (optional)',
  staffBuyRangeRow: (from: string, to: string) => `${from} – ${to} employees`,
  staffBuyRate: (rate: string) => `৳ ${rate} / employee`,
  staffBuyUnitRate: 'Rate for this purchase',
  staffBuyNoRange: 'No staff price is configured. Ask the admin to set range & value pricing.',
  staffBuyBtn: 'Buy employee places',
  staffPaySuccess: (n: string) => `Payment received. ${n} employee places were added — you can add employees now.`,
  payDownloadPdf: 'Download PDF',
  payPriceNote: (price: string) =>
    `Pay ৳ ${price}/- for the PDF securely via SSLCommerz (bKash, Nagad, Rocket, card or internet banking). The PDF downloads automatically after payment.`,
  payPaidNote: 'Paid. You can download this bill again without paying.',
  payRedirecting: 'Opening secure payment…',
  payVerifying: 'Confirming your payment…',
  paySuccess: 'Payment received. Your PDF is downloading.',
  payCancelled: 'Payment was cancelled. Nothing was charged.',
  payFailed: 'The payment did not go through. Please try again.',
  payPending: 'We could not confirm the payment yet. If money was taken, it will be confirmed shortly. Try downloading again in a minute.',
  paySandbox: 'Test mode (SSLCommerz sandbox): no real money is charged.',
  arrBandHigh: 'grades 10–20',
  arrBandLow: 'grades 1–9',
  arrHraNone: 'Provided accommodation — no house rent was paid',
  arrColMonth: 'Month',
  arrColNewBasic: 'Basic on Pay Fixation 2026',
  arrColDrawn: 'Basic Drawn on Pay Scale 2015',
  arrColDiff: 'Difference',
  arrColSpecial: 'Special allowance',
  arrColHra: 'Excess house rent',
  arrColHraProtection: 'House rent protection',
  arrColNet: 'Net arrears',
  arrTotalRow: (n: string, one: boolean) => `Total (${n} ${one ? 'month' : 'months'})`,
  arrMathTitle: 'Total arrears due',
  arrMathTotal: 'Total arrears',
  arrMathDeductions: 'Less: Total deductions',
  arrMathNet: 'Net arrears',
  inWords: (words: string) => `In words: ${words}`,
  arrNegative: 'A negative amount is to be recovered.',
  stageName: (n: number) => `Stage-${n}`,
  arrExtraTitle: 'Other deductions (tick only if this bill has the issue)',
  stampDeduct: 'Deduct stamp duty (৳ 10)',
  stampDeductHint: 'Checked by default. Uncheck to leave stamp duty out of this arrear bill.',
  arrExtraHead: 'Other deductions',
  arrExcessRr: 'Excess Rest & Recreation deduction',
  arrExcessPuja: 'Excess Puja bonus deduction',
  arrExcessRrShort: 'Excess Rest & Recreation',
  arrExcessPujaShort: 'Excess Puja bonus',
  arrIncrementCalc: (next: string, old: string, inc: string) =>
    `1 increment (2015 scale) = ${next} (01-07-2026) − ${old} (30-06-2026) = ${inc}`,
  arrExcessRrRule: (inc: string) => `1 increment = ${inc}`,
  arrExcessPujaRule: (inc: string, total: string) => `2 increments = ${inc} × 2 = ${total}`,
  arrNoIncrement: 'The 30-06-2026 basic is the last stage of the 2015 scale, so there is no increment to deduct.',
  arrOneTime: 'one-time',

  gradePlaceholder: 'Select grade',
  basicPlaceholder: 'Select your basic',
  gradeFirst: 'Select the grade first',
  stepOption: (step: string) => `step ${step}`,
  basicHint: 'Select your grade first, then your basic on 30 June 2026 as on your pay slip.',
  gradeFound: (grade: string, step: string) => `Grade ${grade} · step ${step} of NPS 2015`,
  basicRequired: 'Select your basic on 30 June 2026 first.',
  gradeRequired: 'Choose your grade first.',
  hraAreaPlaceholder: 'Select posting / HRA area',
  hraAreaRequired: 'Select your posting / HRA area.',
  substantivePlaceholder: 'Select substantive grade',
  substantiveRequired: 'Select the substantive grade of your working post.',
  moreOptions: 'More allowance options',
  moreOptionsHint: 'Post type, education, washing allowance, GPF',
  allowanceInputNote: 'Note: Allowances are calculated on your input.',
  calcFreeLeft: (left: string, total: string) => `Free arrears calculations left: ${left} of ${total}.`,
  calcNoFree: 'Your office has no free arrears calculations left. Request a bulk from the admin to calculate.',
  freeTrAvailable: (left: string) =>
    `Free single T.R. Form 13 / 15 downloads left: ${left}. They are used only when no approved bill is left, and print the NID as ${SALARY_FREE_TR_NID}.`,
  freeTrUsed: 'Your free single T.R. Form downloads have been used.',
  freeTrOfferTitle: (left: string) => `Free T.R. Form download available: ${left} left`,
  freeTrOfferHint: `Download T.R. Form 13 / 15 for this arrear bill without a bulk. The NID prints as ${SALARY_FREE_TR_NID}. When the free downloads are used up, request a bulk.`,
  freeTrBtn: 'Download free T.R. Form',
  accessStatusFree: 'Free T.R. Form',
  calcCounted: (n: string, per: string) =>
    `Every ${per} calculations without a T.R. Form download use 1 bill (${n} of ${per} counted).`,
  calcLimit: (free: string) =>
    `You have used your ${free} free arrears calculations. Request a bulk below to continue.`,
  calcChecking: 'Checking…',
  scaleDetails: 'Pay scales (NPS 2015 & NPS 2026)',
  summaryTitle: 'Your new basic',
  summarySub: (grade: string, basic: string) => `Grade ${grade} · Basic on 30 June 2026: ${basic}`,
  summaryAllowance: 'Total Allowance / month',
  calcArrears: 'Calculate arrears bill',
  billTitle: 'Arrears bill — 2026 pay fixation',
  billBasis: 'Basis of calculation',
  basisGrade: 'Grade',
  basisSubstantive: 'Substantive grade before promotion',
  basisSubstantiveAfter: 'Substantive grade after promotion',
  basisSpecialAfter: 'Special allowance after promotion',
  basisDrawn: 'Basic drawn (01-07-2026)',
  basisSpecial: 'Special benefit rate',
  basisHousing: 'House rent',
  basisHraProtection: 'House rent protection (June 2026 − July 2026, added to arrears)',
  basisMonths: 'Months',
  billMonthsHead: 'Month-by-month calculation',
  lineNewBasic: 'Basic (On Fixation 2026)',
  lineDrawn: 'Less: basic drawn (01-07-2026)',
  sameAs: (months: string, lead: string) => `${months}: same as ${lead}`,
  amountHead: 'Taka',
  printFooter: 'ProAssist | Developed by Office of the Controller General of Accounts (Accounts Section)',
  lineDiff: 'Difference (1 − 2)',
  lineSpecial: 'Less: special allowance',
  lineHra: 'Less: excess house rent',
  lineHraDrawn: 'Drawn house rent',
  lineHraProtection: 'Add: house rent protection (June 2026 − July 2026)',
  lineNet: 'Net arrears (3 − 4 − 5)',
  lineNetProtection: 'Net arrears (3 − 4 + 5)',
  billSummary: 'Summary',
  billPdf: 'Download arrears bill PDF',
  trForm: 'Print T.R. Form 13',
  trFormName: (n: string) => `T.R. Form ${n}`,
  trFormDownload: (n: string) => `Download T.R. Form ${n}`,
  trFormDetails: (n: string) => `Details for T.R. Form ${n}`,
  downloadNow: 'Download PDF',
  downloading: 'Preparing PDF…',
  downloadFailed: 'Could not create the PDF here, so the print window was opened instead. Choose "Save as PDF" there.',
  printHintNameRequired: 'The employee name is required. Office and designation are optional.',
  nameRequired: 'Enter the employee name to download.',
  arrDialogTitle: 'Arrears bill details',
  arrDialogHint: 'Check these details before the arrears bill is calculated.',
  substantiveSame: (g: string) => `Same as grade ${g}`,
  billFormLabel: 'Bill form',
  billFormRule:
    'T.R. Form 13 for grades 1–10, T.R. Form 15 for 11–20. With exceptional promotion / higher scale, the post-promotion substantive grade sets the form; otherwise the main substantive grade does.',
  accessTitle: 'Bill print Access',
  accessUseNote: (size: string) => `Bills are approved in bulks of ${size}. Each T.R. Form 13 / 15 download uses one bill.`,
  accessStatusApproved: 'Approved',
  accessStatusPending: 'Pending',
  accessStatusRejected: 'Not approved',
  accessStatusUsedUp: 'Used up',
  accessStatusNone: 'Approval needed',
  accessUnlimited: 'Admin account: no bill limit.',
  accessColSubmitted: 'Request submitted',
  accessColApproved: 'Approved',
  accessColUsed: 'Used',
  accessColRemaining: 'Remaining',
  accessSubmittedBills: (bills: string, bulks: string | null) =>
    bulks ? `${bulks} bulk(s) · ${bills} bills` : `${bills} bills`,
  accessWaiting: 'Waiting for approval',
  accessNoRequest: 'No pending request',
  accessBillsUnit: (n: string) => `${n} bills`,
  accessNone: 'No approved bills yet.',
  accessRejected: 'Last request was not approved.',
  accessUsedUp: (total: string) => `All ${total} approved bills used.`,
  accessPayHint: (price: string) => `Or pay ৳ ${price}/- online per download.`,
  accessLoadError: 'Could not check your bill approval. Try again.',
  requestBulks: 'Number of bulks needed',
  requestBulkInfo: (size: string, total: string) => `1 bulk = ${size} bills · Total: ${total} bills`,
  requestNote: 'Note for the admin (optional)',
  requestNotePlaceholder: 'Office, purpose, or anything the admin should know',
  requestBtn: 'Send request',
  newBulkBtn: 'New bulk request',
  requestUpdateBtn: 'Send request for more Arrear Bill Download',
  requestSending: 'Sending…',
  requestSent: 'Request sent.',
  contactAdminHint: 'Call or WhatsApp the admin using the numbers below to get bulk access.',
  contactAdminNoNumbers: 'Please contact the admin to get bulk access.',
  requestDialogTitle: 'No Bill Print Access left',
  requestDialogHint:
    'Request a bulk of bills for repeated downloads. For a single download you can also close this and press Download T.R. Form to pay the service charge online immediately.',
  requestDialogPending: 'Your request is waiting for approval. You can update the number of bulks below.',
  ok: 'OK',
  retry: 'Retry',
  contactsTitle: 'Contact the admin for approval',
  contactName: 'Contact',
  contactNumber: 'Mobile number',
  whatsapp: 'WhatsApp',
  contactOfficeHint: (office: string) => `Call the office admin of your bill-passing office (${office}) using the numbers below.`,
  contactOfficeNoNumbers: 'Please contact the office admin of your bill-passing office.',
  contactsOfficeTitle: (office: string) => `Contact your bill-passing office: ${office}`,
  officeAccounting: 'Bill-passing office (accounting office)',
  officeAccountingPlaceholder: 'Search CAFO, DCA, DAFO or UAO office…',
  officeAccountingHint:
    'The CAFO, DCA, DAFO or UAO office that passes your office’s bills. You will contact its office admin for arrear bill matters.',
  officeAccountingNeeded: 'Select the office that passes your office’s bills (CAFO, DCA, DAFO or UAO) to continue.',
  officeErrAccounting: 'Select your bill-passing office.',
  officeGateTitle: 'Select your office',
  officeGateIntro: 'First choose Accounts office or Others office, then continue.',
  officeGateIntroListed: 'Choose your circle and office to use the salary page.',
  officePathLabel: 'What kind of office are you in?',
  officePathAccounts: 'Accounts office',
  officePathOthers: 'Others office',
  officePathHintAccounts: 'Pick your circle, then your office from the accounts office list.',
  officePathHintOthers: 'Choose Revenue or Statutory, then type the office name in Bangla and English.',
  officeCircle: 'Circle',
  officeCirclePlaceholder: 'Select circle…',
  officeOptional: '(optional)',
  officeOffice: 'Office',
  officeOfficePlaceholder: 'Select your office…',
  officeCircleFirst: 'Select a circle first',
  officeOthers: 'My office is not in the list (Others)',
  officeOtherKindLabel: 'Is this office Revenue or Statutory?',
  officeOtherKindGob: 'Revenue / Regular',
  officeOtherKindAutonomous: 'Statutory (স্বায়ত্তশাসিত)',
  officeOtherKindHintGob: 'Type the office name in Bangla and English.',
  officeOtherKindHintAutonomous: 'Type the office name in Bangla and English.',
  officeErrOtherKind: 'Choose whether the office is Revenue or Statutory.',
  officeErrPath: 'Choose Accounts office or Others office.',
  officeOtherName: 'Full office name in English',
  officeOtherPlaceholder: 'e.g. Office of the Executive Engineer, PWD, Dhaka',
  officeOtherNameBn: 'Full office name in Bangla',
  officeOtherPlaceholderBn: 'যেমন: নির্বাহী প্রকৌশলীর কার্যালয়, গণপূর্ত বিভাগ, ঢাকা',
  officeOthersNotice:
    'Type the full office name in both Bangla and English. The Bangla name is printed on the bill forms (T.R. Form 13 / 15) and cannot be changed there.',
  officeLockNote: 'Once saved, you cannot change the office yourself. Contact the admin to change it.',
  officeExistingTitle: 'Is your office already added by someone? If it is in this list, select it and continue.',
  officeExistingUsers: (n: string) => `${n} user${n === '1' ? '' : 's'} joined`,
  officeExistingSelect: 'Select',
  officeExistingSelected: 'Selected',
  officeExistingPicked: 'Office selected. Press "Save and continue" to join this office.',
  officeAddBangla: 'Your office name is saved in English only. Add the full office name in Bangla to continue.',
  officeErrCircle: 'Select your circle.',
  officeErrOffice: 'Select your office, or choose Others.',
  officeErrOther: 'Type the full office name in English.',
  officeErrOtherBn: 'Type the full office name in Bangla (Bangla letters).',
  officeFixedOnBill: 'Set from your office; only the admin can change it.',
  officeLoadError: 'Could not load your office. Try again.',
  officeSave: 'Save and continue',
  officeSaving: 'Saving…',
  officeCancel: 'Cancel',
  myDownloadsBtn: 'My Download & Profile',
  myDownloadsTitle: 'My Download & Profile',
  profileContact: 'Contact',
  profileEmail: 'Email',
  myDownloadsIntro: 'How many arrear bill forms you downloaded on each date. A staff T.R. Form 15 counts once per employee.',
  backToSalary: 'Back to salary page',
  reportFrom: 'From',
  reportTo: 'To',
  reportShow: 'Show',
  reportDate: 'Date',
  reportTr13: 'T.R. Form 13',
  reportTr15: 'T.R. Form 15',
  reportStaff: 'Staff T.R. Form 15 (employees)',
  reportPdf: 'Arrears PDF',
  reportUsers: 'Users',
  reportTotal: 'Total',
  reportRangeTotal: 'Downloads in this period',
  reportAllTime: 'Downloads since the start',
  reportNone: 'No downloads in this period.',
  reportByUser: 'Prints by user',
  reportByUserHint:
    'Each row is one user. Today and yesterday use the Bangladesh date. Total is every print since the start. A staff T.R. Form 15 counts once per employee.',
  reportToday: 'Today',
  reportYesterday: 'Yesterday',
  reportUser: 'User',
  reportPrintsNone: 'No prints yet.',
  reportFree: 'Free',
  reportApproved: 'Approved',
  reportOther: 'Other',
  reportVsPrevious: 'vs the previous period',
  reportDayHint: 'Open a date to see who downloaded that day.',
  reportDayEmpty: 'No downloads on this date.',
  reportDownload: 'Download report',
  specialMin: (amount: string) => `minimum ৳ ${amount}`,
  reportLoadError: 'Could not load the report. Try again.',
  reportNotApproved: 'Your download report opens after the admin approves your bills.',
  officeYour: 'Office',
  userYour: 'Name',
  officeNotSet: 'Not set',
  officeChange: 'Change',
  printTitle: 'Details for the PDF (optional)',
  printHint: 'These appear only on the PDF. Leave any of them blank to skip.',
  officeName: 'Office name',
  officeOptionalHint: 'Optional. The first name you type is saved as your office, and you can change it next time.',
  employeeName: 'Employee name',
  designation: 'Designation',
  nid: 'NID number',
  nidPlaceholder: '10, 13 or 17 digits (optional)',
  nidInvalid: 'NID number must be 10, 13 or 17 digits.',
  operationCode: 'প্রাতিষ্ঠানিক/ অপারেশন কোড',
  operationCodePlaceholder: 'Up to 7 digits (optional)',
  operationCodeHint: 'Printed on T.R. Form 13 / 15. Others offices keep the code for the next bills.',
  printPrivacyNote: 'This form information is only used in the bill form. It will not be sent to the system.',
  printNow: 'Create PDF',
  cancel: 'Cancel',
  preparedOn: 'Prepared on',
  arrBandStaff: 'office staff',
  staffBtn: 'Office Staff Arrear Bill',
  staffTitle: 'Office Staff Arrear Bill',
  staffHint:
    'Add each employee once. Only the details are saved; the arrears are always recalculated. Special allowance is 15% for all staff.',
  staffAdd: 'Add employee',
  staffAddTitle: 'Add employee',
  staffEditTitle: 'Update employee',
  staffName: 'Name',
  staffPost: 'Post',
  staffSave: 'Save',
  staffUpdate: 'Update',
  staffSaving: 'Saving…',
  staffEdit: 'Edit',
  staffTrash: 'Trash',
  staffTrashConfirm: (name: string) =>
    `Move ${name} to trash? The approved bill used for this employee is not returned.`,
  staffNameTooDifferent:
    'That name change is too large. Trash this employee and add a new one with the correct name.',
  staffAddLimit: (left: string) =>
    `No approved bills left to add another employee (remaining: ${left}). Request more from the admin.`,
  staffAddUsesBill: (left: string) => `Adding an employee uses 1 approved bill. Bills left to add: ${left}.`,
  staffPrintFree: 'You can download the T.R. Form any time. Bills are used only when you add an employee.',
  staffSavedNote: 'These details are saved in your account so you can update the staff bill later.',
  staffSpecialNote: 'Special allowance: 15% for all staff (no substantive grade needed).',
  staffEmpty: 'No employees yet. Add your office staff to prepare one T.R. Form 15 for all of them.',
  staffLoadError: 'Could not load the staff list.',
  staffColEmployee: 'Employee',
  staffColBasic: 'Basic (30-06-2026)',
  staffColHousing: 'Housing',
  staffColTotal: 'Total arrears',
  staffColDeduction: 'Deductions',
  staffColNet: 'Net arrears',
  staffTotalRow: (n: string) => `Total (${n} employees)`,
  staffStamp: (n: string) => `Stamp duty (৳ 10 × ${n})`,
  staffPayable: 'Payable after stamp duty',
  staffPayableOpen: 'Payable',
  staffDownload: (n: string) => `Download T.R. Form 15 for ${n} staff`,
  staffBillsNeeded: (n: string, left: string) => `This download uses ${n} bills (one per employee). Bills left: ${left}.`,
  staffNeedMore: (n: string, left: string) =>
    `${n} employees need ${n} approved bills, but you have ${left}. Request more from the admin below.`,
  staffOfficeTitle: 'Office name for T.R. Form 15',
  staffOfficeTitleConsol: 'Office name on the T.R. Form 15',
  staffOfficeHintConsol: 'Printed on the single T.R. Form 15. Each office name is the group header on the summary sheet.',
  staffConsolBtn: 'Print Consolidated TR Form',
  staffConsolTitle: 'Print Consolidated T.R. Form 15',
  staffConsolHint:
    'Check the offices to include. One T.R. Form 15 covers all checked offices. One summary sheet groups employees office by office.',
  staffConsolSelectAll: 'Select all',
  staffConsolClear: 'Clear',
  staffConsolNeedOne: 'Check at least one office with employees.',
  staffOfficeSpellConfirm: (name: string) =>
    `Is the spelling of this office name correct?\n\n"${name}"\n\nOnce saved, the office name cannot be removed or changed (except by the admin).`,
  staffOfficeHint: 'Printed on the form and on every attachment.',
  staffNameRequired: 'Enter the employee name.',
  staffPostRequired: 'Enter the post.',
  staffPdfFailed: 'Could not create the PDF. Press download again.',
  staffOfficesLabel: 'Office for this staff bill',
  staffAddOffice: 'Add Office to Staff Arrear Bill',
  staffOwnOffice: 'My office',
  staffOwnOfficeTag: 'My office',
  staffOfficeCount: (n: string) => `${n} employee${n === '1' ? '' : 's'}`,
  staffOfficeRename: 'Rename office',
  staffOfficesHint:
    'Preparing staff bills for more offices? Add each office here. These offices are only for the staff arrear bill; your registered office does not change. With more than one office you can print a consolidated T.R. Form 15.',
  staffOfficeRenameTitle: 'Rename office',
  staffOfficeAddHint: 'Type the full office name as it should print on the T.R. Form 15 and attachments.',
  staffOfficeNameRequired: 'Enter the full office name.',
  staffOfficeAdminOnly: 'An office name cannot be removed or changed after it is added. To change it, contact the admin.',
  staffConfirmTitle: 'Is every employee’s information correct?',
  staffConfirmHint:
    'Check each name, post, NID, grade, basic pay, housing and joining date. If anything is wrong, edit it before printing.',
  staffConfirmEdit: 'No, edit details',
  staffConfirmOk: 'Yes, correct — continue to print',
  staffColJoining: 'Joining date',
  signAdd: 'Add signature & date (স্বাক্ষর ও তারিখ)',
  signAddHint: 'Printed at the foot of the attachment with the office name, name and designation above.',
  signStaffHint: 'Printed at the foot of the summary sheet and every attachment, with the office name and the name and post below.',
  signName: 'Signing officer name',
  signPost: 'Signing officer post',
  months: [
    'January', 'February', 'March', 'April', 'May', 'June',
    'July', 'August', 'September', 'October', 'November', 'December',
  ],
};

export type SalaryCopy = typeof salaryEn;

const salaryBn: SalaryCopy = {
  title: 'বেতন ২০২৬',
  brandSub: 'বেতন ক্যালকুলেটর',
  shareBtn: salaryEn.shareBtn,
  linkCopied: 'লিংক কপি হয়েছে — যে কাউকে শেয়ার করুন।',
  heroKicker: 'জাতীয় বেতনস্কেল',
  heroTitle: 'জাতীয় বেতনস্কেল-২০২৬-এ আপনার বকেয়া বিল ও মূল বেতন',
  heroBadge: 'নিট বকেয়াসহ প্রস্তুতকৃত বকেয়া বিল ডাউনলোড করুন',
  publishedNote: 'নিচে দেখানো জাতীয় বেতনস্কেল ২০২৬-এর রূপান্তর পর্যায়ের ভিত্তিতে।',
  rules: [
    [
      ['১. পর্যায়-১ (০১-০৭-২০২৬): ', true],
      ['স্টেপ ৫ = (স্টেপ ৪ − পুরাতন বেতন) × ', false],
      ['৪০%', true],
      [' (গ্রেড ১–৯) / ', false],
      ['৫০%', true],
      [' (গ্রেড ১০–২০); স্টেপ ৬ = পরবর্তী ধাপ − স্টেপ ৪; স্টেপ ৭ = পুরাতন বেতন + স্টেপ ৫ + স্টেপ ৬।', false],
    ],
    [
      ['২. পর্যায়-২ (০১-০১-২০২৭): ', true],
      ['একই স্টেপ; স্টেপ ৫-এর হার ', false],
      ['৭০%', true],
      [' (গ্রেড ১–৯) / ', false],
      ['৭৫%', true],
      [' (গ্রেড ১০–২০)।', false],
    ],
    [
      ['৩. পর্যায়-৩: ', true],
      ['০১-০৭-২০২৬-এর মূল বেতন = মিলে যাওয়া স্টেপ ৪-এর পরবর্তী ধাপ; ০১-০৭-২০২৭-এর মূল বেতন = তার পরবর্তী ধাপ।', false],
    ],
  ],
  currentPay: 'জাতীয় বেতনস্কেল ২০১৫ অনুসারে',
  grade: 'গ্রেড',
  basicJune: '৩০ জুন ২০২৬-এ মূল বেতন',
  fixedPay: 'নির্ধারিত বেতন',
  nps2015: 'বেতনস্কেল ২০১৫:',
  nps2026: 'বেতনস্কেল ২০২৬:',
  postType: 'পদের ধরন (গ্রেড ২–১০)',
  regular: 'নিয়মিত (ডিফল্ট)',
  currentCharge: 'চলতি দায়িত্ব — অতিরিক্ত ৳ ১,৫০০ / মাস',
  substantive: 'পদের মূল গ্রেড (Substantive Grade) (বিশেষ ভাতা)',
  substantiveHint:
    'পদোন্নতি/উচ্চতর স্কেলের আগের মাসগুলোর বিশেষ ভাতা নির্ধারণ করে (গ্রেড ১০–২০ হলে ১৫%, ১–৯ হলে ১০%)। মূল গ্রেড ১১–২০ হলে টিফিন ৳ ২০০ ও যাতায়াত ৳ ৩০০-ও প্রযোজ্য। পদোন্নতির পরের মূল গ্রেড ব্যতিক্রমী বিষয়ে আলাদাভাবে নির্বাচন করুন।',
  housing: 'আবাসন',
  hraEligible: 'বাড়ি ভাড়া ভাতা প্রাপ্য (কর্মস্থলের এলাকা নির্বাচন করুন)',
  govtAccommodation: 'বরাদ্দপ্রাপ্ত বাসস্থান (বাড়ি ভাড়া ভাতা প্রদেয় নয়; বাড়ি ভাড়া কর্তন প্রযোজ্য হতে পারে)',
  hraArea: 'কর্মস্থল / বাড়ি ভাড়া এলাকা',
  education: 'শিক্ষা সহায়ক ভাতা (সন্তান)',
  educationOptions: ['নেই — ৳ ০', '১ সন্তান — ৳ ৫০০ / মাস', '২ সন্তান (সর্বোচ্চ) — ৳ ১,০০০ / মাস'],
  washing: 'ধোলাই ভাতা (ইউনিফর্মধারী ৪র্থ শ্রেণি)',
  no: 'না',
  washingYes: 'হ্যাঁ — ৳ ১০০ / মাস',
  gpf: 'জিপিএফ কর্তন (ঐচ্ছিক)',
  gpfPlaceholder: 'জিপিএফ-এর পরিমাণ লিখুন, যেমন ৫০০০',
  gpfHint: (amount) =>
    `শুধু ৩টি পর্যায়ের প্রতিটিতে প্রযোজ্য (মূল বেতন + মোট ভাতা − জিপিএফ → নিট প্রদেয়)${amount ? ` (জিপিএফ ${amount})` : ''}।`,
  grossNote:
    'চিকিৎসা ভাতা ৳ ১,৫০০ সবার জন্য অন্তর্ভুক্ত। টিফিন ৳ ২০০ ও যাতায়াত ৳ ৩০০ মূল গ্রেড ১১–২০-এর জন্য প্রযোজ্য। গ্রেড ২–১০-এ চলতি দায়িত্ব ভাতা ৳ ১,৫০০ যোগ হতে পারে। উৎসব ভাতা (বছরে ২× মূল বেতন), পহেলা বৈশাখ (২০%) এবং শ্রান্তি ও বিনোদন ভাতা (প্রতি ৩ বছরে ১× মূল বেতন) হিসাবের পর আলাদাভাবে দেখানো হয়।',
  calculate: salaryEn.calculate,
  calcError: 'হিসাব করা যায়নি',
  pdf: salaryEn.pdf,
  totalAllowance: 'মোট ভাতা (০১ জুন থেকে ৩১-১২-২০২৭)',
  grossSub: (grade, housing) => `৩০ জুন ২০২৬-এর মূল বেতনের ভিত্তিতে নির্ধারিত · গ্রেড ${grade} · আবাসন: ${housing}`,
  govtHousing: 'বরাদ্দপ্রাপ্ত বাসা',
  component: 'উপাদান',
  note: 'মন্তব্য',
  amount: 'পরিমাণ (৳)',
  basicShown: 'মূল বেতন (৩০ জুন ২০২৬) — দেখানো হয়েছে, যোগ করা হয়নি',
  basicRef: 'ভাতা হিসাবের ভিত্তি মূল বেতন',
  annualHead: 'বার্ষিক / পর্যায়ক্রমিক সুবিধা',
  stageTitle: (n, date) => `পর্যায়-${toBanglaDigits(n)} · ${date}`,
  step5Rate: (pct) => `স্টেপ ৫: ${pct}%`,
  stepCol: 'স্টেপ',
  descCol: 'বিবরণ',
  calcCol: 'হিসাব',
  oldBasic: 'পুরাতন মূল বেতন (৩০-০৬-২৬)',
  matched: 'মিলে যাওয়া ২০২৬ ধাপ',
  newBasic: (date) => `নতুন মূল বেতন (${date})`,
  basic2026: '০১-০৭-২০২৬-এর মূল বেতন',
  basic2027: '০১-০৭-২০২৭-এর মূল বেতন',
  basicBeforePayChange: (date) => `${date}-এর আগের মূল বেতন`,
  basicAfterPayChange: (date) => `${date} থেকে মূল বেতন`,
  revisedBasicAfterPayChange: 'সংশোধিত মূল বেতন (পদোন্নতি / উচ্চতর স্কেলের পর)',
  payChangeBasicsHint: (date) =>
    `${date} থেকে পদোন্নতি / উচ্চতর স্কেল: এই পর্যায়ে সেই তারিখের আগে ও পরের মূল বেতন দেখানো হয়েছে।`,
  payChangeRevisedHint: (date) =>
    `${date} থেকে পদোন্নতি / উচ্চতর স্কেল: পরবর্তী এই পর্যায়ে শুধু সংশোধিত মূল বেতন দেখানো হয়েছে।`,
  nextStage: (amount) => `+ ${amount} (পরবর্তী ধাপ)`,
  lastStage: 'শেষ ধাপ — কোনো পরিবর্তন নেই',
  lastStageWarn: 'মিলে যাওয়া ধাপটি ২০২৬ স্কেলের শেষ ধাপ — স্টেপ ৬ = ০ (পরবর্তী ধাপ নেই)।',
  withheldWarn: '০২-০১-২০২৬ বা পরে যোগদান — ০১-০৭-২০২৬-এ ইনক্রিমেন্ট নেই, তাই স্টেপ ৬ = ০ এবং মূল বেতনে যোগ হয়নি।',
  initialBasic: 'প্রারম্ভিক মূল বেতন',
  joiningDate: 'প্রারম্ভিক মূল বেতন: চাকরিতে যোগদানের তারিখ',
  joiningDateHint:
    '০২-০১-২০২৬-এর আগে: ০১-০৭-২০২৬-এর ইনক্রিমেন্টসহ স্বাভাবিক হিসাব। ০২-০১-২০২৬ বা পরে: ইনক্রিমেন্ট নেই। ০১-০৭-২০২৬-এর পরে: যোগদানের তারিখ থেকে বকেয়া বিল।',
  joiningBeforeNote: '০২-০১-২০২৬-এর আগে যোগদান — স্বাভাবিকভাবে ০১-০৭-২০২৬-এর ইনক্রিমেন্টসহ (স্টেপ ৬) হিসাব হবে।',
  joiningNoIncrementNote:
    '০২-০১-২০২৬ বা পরে যোগদান — ০১-০৭-২০২৬-এর ইনক্রিমেন্ট নেই: স্টেপ ৬ = ০, এবং উত্তোলিত মূল বেতন ৩০-০৬-২০২৬-এর মূল বেতনই থাকবে।',
  joiningAfterJulyNote:
    '০১-০৭-২০২৬-এর পরে যোগদান — ইনক্রিমেন্ট নেই, এবং যোগদানের তারিখ থেকে বকেয়া বিল: যোগদানের মাসে মাসের নিট বকেয়া ÷ মাসের দিন × কর্মরত দিন।',
  joiningDateRequired: 'চাকরিতে যোগদানের তারিখ দিন।',
  joiningFuture: 'যোগদানের তারিখ চলতি মাসের পরে — এখনো কোনো বকেয়া মাস নেই।',
  basisJoining: 'চাকরিতে যোগদানের তারিখ (বকেয়া শুরু)',
  lineProrated: (days, monthDays) => `${monthDays} দিনের মধ্যে ${days} দিনের বকেয়া (যোগদানের তারিখ থেকে)`,
  arrDaysNote: (days, monthDays) => `${monthDays} দিনের ${days} দিন`,
  basisIncrement: 'ইনক্রিমেন্ট (০১-০৭-২০২৬)',
  basisNoIncrement: 'প্রাপ্য নয় — ০২-০১-২০২৬ বা পরে যোগদান',
  basisNoIncrementExempt: 'প্রাপ্য নয় — ব্যতিক্রমী অব্যাহতি',
  basisPayChange: 'পদোন্নতি / পদাবনতি (থেকে)',
  basisPayChangeMatched: 'পদোন্নতির এনপিএস ২০২৬ ধাপ (সমান/পরবর্তী উচ্চতর)',
  basisPayChangeOriginFixed: '০১-০৭-২০২৬-এ নির্ধারিত এনপিএস ২০২৬ মূল (ইনক্রিমেন্টসহ)',
  basisPayChangeScaleDiff: 'পদোন্নতির স্কেল পার্থক্য',
  basisHraEntitlement: 'বাড়ি ভাড়া প্রাপ্যতা (৩০-০৬-২০২৬)',
  basisBillGrade: 'টি.আর. ফরম / বিলের গ্রেড',
  arrPayChangeSeg: 'পদোন্নতি / উচ্চতর স্কেলের পর',
  arrPayChangeSegBefore: 'পদোন্নতি / উচ্চতর স্কেলের আগে',
  basisArrearStart: 'বকেয়া শুরুর তারিখ',
  exLabel: salaryEn.exLabel,
  exEdit: salaryEn.exEdit,
  exDialogTitle: 'ব্যতিক্রমী বিষয়',
  exDialogHint: 'শুধু ইনক্রিমেন্ট, পদোন্নতি/উচ্চতর স্কেল, অতিরিক্ত উৎসব বোনাস, বা কাস্টম বকেয়া শুরু প্রযোজ্য হলে।',
  exDialogPhone: '01866738860',
  exIncrementTitle: 'ইনক্রিমেন্ট অব্যাহতি (০১-০৭-২০২৬)',
  exIncrementHint: 'বিশেষ কারণে ০১-০৭-২০২৬-এ ইনক্রিমেন্ট নেই — স্টেপ ৬ = ০।',
  exIncrementSummary: '০১-০৭-২০২৬-এ ইনক্রিমেন্ট নেই (ব্যতিক্রমী অব্যাহতি)',
  exPayTitle: 'পদোন্নতি / উচ্চতর স্কেল',
  exPayHint: 'কার্যকর তারিখ, পূর্বের গ্রেডের উপরের নতুন গ্রেড, এবং এনপিএস ২০১৫-এ পুনর্নির্ধারণ হয়েছে কি না।',
  exPayFixedTitle: 'Fixation on NPS 2015 on Promotion or Higher scale',
  exPayFixedYes: 'Yes',
  exPayFixedNo: 'No',
  exPayFixedHintYes: 'নতুন গ্রেডের এনপিএস ২০১৫-এ পুনর্নির্ধারণ। উত্তোলিত মূল পূর্বের মূলের সমান বা পরবর্তী উচ্চতর ধাপ হতে হবে।',
  exPayFixedHintNo:
    'এনপিএস ২০১৫-এ পুনর্নির্ধারণ হয়নি। শুধু উপরের নতুন গ্রেড নির্বাচন করুন — চলমান উত্তোলিত সুবিধা ও নতুন প্রাপ্যতা স্বয়ংক্রিয় হিসাব হবে।',
  exPayGradeUpperOnly: 'শুধু পূর্বের গ্রেডের উপরের গ্রেড তালিকাভুক্ত (যেমন গ্রেড ১০ → গ্রেড ১–৯)।',
  exPayGradeUpperRequired: 'পদোন্নতি / উচ্চতর স্কেলের জন্য পূর্বের গ্রেডের উপরের একটি গ্রেড নির্বাচন করুন।',
  exPayBasicUpperHint: 'নতুন গ্রেডে শুধু পূর্বের মূলের সমান বা পরবর্তী উচ্চতর ধাপ।',
  exPaySubstantive: 'পদোন্নতির পরের মূল গ্রেড',
  exPaySubstantiveHint:
    'মূল ফর্মের মূল গ্রেড থেকে আলাদা। পদোন্নতির পরের মাসগুলোর বিশেষ ভাতা (গ্রেড ১০–২০ হলে ১৫%, ১–৯ হলে ১০%) এবং টি.আর. ফরম নির্ধারণ করে।',
  exPaySubstantiveRequired: 'পদোন্নতি / উচ্চতর স্কেলের পরের মূল গ্রেড নির্বাচন করুন।',
  exPaySubstantiveShort: 'মূল গ্রেড',
  exPaySubstantiveAuto: (g) => `পদোন্নতির পরের মূল গ্রেড গ্রেড ${g} (নতুন গ্রেডের অনুরূপ)।`,
  exPayDate: 'কার্যকর তারিখ',
  exPayBasic: 'মূল বেতন (এনপিএস ২০১৫)',
  exPayBasicOngoing: 'চলমান সুবিধা / উত্তোলিত মূল',
  exPayBasicHint: 'বেতন পরিবর্তনের পর উত্তোলিত এনপিএস ২০১৫ মূল বেতন নির্বাচন করুন।',
  exPayBasicHintOngoing: '২০১৫ পুনর্নির্ধারণ না হলে সাধারণত যে মূল বেতন এখনও পাচ্ছেন।',
  exPayContinuing: 'চলমান সুবিধা',
  exPaySummary: (date, grade, basic) =>
    `বেতন পরিবর্তন ${date} থেকে: গ্রেড ${grade}, মূল ৳ ${basic}`,
  exPaySummaryFixed: (date, grade, basic, fixed) =>
    `বেতন পরিবর্তন ${date} থেকে: গ্রেড ${grade}, ${fixed ? 'এনপিএস ২০১৫ পুনর্নির্ধারণ' : 'চলমান সুবিধা'}, উত্তোলিত ৳ ${basic}`,
  exPaySummaryNo: (date, grade) =>
    `বেতন পরিবর্তন ${date} থেকে: গ্রেড ${grade}, চলমান সুবিধা (উত্তোলিত ও প্রাপ্যতা স্বয়ংক্রিয়)`,
  exStartTitle: 'কাস্টম বকেয়া শুরুর তারিখ',
  exStartHint: '০১-০৭-২০২৬-এর পরের তারিখ হতে বকেয়া প্রয়োজন হলে (যোগদানের মাস আনুপাতিক)।',
  exStartDate: 'বকেয়া শুরুর তারিখ',
  exStartSummary: (date) => `বকেয়া শুরু ${date} থেকে`,
  exNeedOne: 'কমপক্ষে একটি ব্যতিক্রমী অপশন চালু করুন, অথবা টিক সরিয়ে দিন।',
  exPayDateRequired: 'বেতন পরিবর্তনের কার্যকর তারিখ লিখুন।',
  exPayDateMin: 'বেতন পরিবর্তন ০১-০৭-২০২৬ বা তার পরে হতে হবে।',
  exStartRequired: 'কাস্টম বকেয়া শুরুর তারিখ লিখুন।',
  exStartMin: 'কাস্টম বকেয়া শুরু ০১-০৭-২০২৬-এর পরে হতে হবে।',
  exApply: salaryEn.exApply,
  exClear: salaryEn.exClear,
  exemptWarn:
    'ব্যতিক্রমী ইনক্রিমেন্ট অব্যাহতি — ০১-০৭-২০২৬-এ ইনক্রিমেন্ট নেই, তাই স্টেপ ৬ = ০ এবং মূল বেতনে যোগ হয়নি।',
  basic: 'মূল বেতন',
  basicNote: 'এই পর্যায়ের — মোট ভাতায় অন্তর্ভুক্ত নয়',
  fixedOnBasic: '৩০ জুন ২০২৬-এর মূল বেতনের ভিত্তিতে নির্ধারিত',
  basicPlusAllowance: 'মূল বেতন + মোট ভাতা',
  gpfDeduction: 'জিপিএফ কর্তন',
  netPayable: 'নিট প্রদেয়',
  netFormula: 'মূল বেতন + মোট ভাতা − জিপিএফ',
  thanksKicker: 'কৃতজ্ঞতা',
  thanksTitle: 'কৃতজ্ঞতা ও শুভেচ্ছা',
  thanksText: [
    ['সকল কর্মচারীর', true],
    [
      ' পক্ষ থেকে — প্রস্তাবিত জাতীয় বেতনস্কেল ২০২৬ এবং সারা দেশের কর্মচারীদের জীবনমান ও মর্যাদা উন্নয়নে অব্যাহত প্রচেষ্টার জন্য আমরা কৃতজ্ঞতার সঙ্গে স্বীকৃতি জানাই।',
      false,
    ],
  ],
  thanksSign: '— সকল কর্মচারী',
  footerTagline: 'বিধি, পরীক্ষা ও কমপ্লায়েন্স সহকারী',
  footerNote: 'বেতন ২০২৬ · বিনামূল্যের উন্মুক্ত টুল · যে কাউকে লিংক শেয়ার করুন',

  arrMonths: 'অন্তর্ভুক্ত মাস',
  arrPast: salaryEn.arrPast,
  arrAll: salaryEn.arrAll,
  arrClear: salaryEn.arrClear,
  arrDuration: 'Modify Bill Duration',
  arrDurationFrom: 'শুরুর তারিখ',
  arrDurationTo: 'শেষ তারিখ',
  arrDurationApply: 'প্রয়োগ',
  arrDurationClear: 'মেয়াদ মুছুন',
  arrDurationHint: 'dd/mm/yyyy ফরম্যাটে লিখুন। ০১/০৭/২০২৬ থেকে আজ পর্যন্ত যেকোনো তারিখ। বিল শুধু এই দিনগুলো ধরবে।',
  arrDurationActive: (from, to) => `বিলের মেয়াদ: ${from} – ${to}`,
  arrDurationInvalid: 'শুরু ও শেষ তারিখ dd/mm/yyyy ফরম্যাটে দিন (০১/০৭/২০২৬ থেকে আজ)।',
  arrSelectMonth: 'অন্তত একটি মাস নির্বাচন করুন।',
  arrMonthCount: 'বকেয়া মাসের সংখ্যা',
  arrMonthCountOption: (n) => `${n} মাস`,
  arrMonthCountCustom: 'নিজস্ব নির্বাচন',
  arrMonthCountPlaceholder: 'মাসের সংখ্যা নির্বাচন করুন',
  arrMonthCountRequired: 'বকেয়া মাসের সংখ্যা (৩, ৪ বা ৫) নির্বাচন করুন অথবা বিলের তারিখ দিন।',
  arrModifyBillDate: 'Modify Bill Date',
  arrMonthsChosen: 'বিলের মাস',
  netArrearBill: 'নিট বকেয়া বিল',
  calcStepPay: 'বেতনের তথ্য',
  calcStepPeriod: 'বকেয়ার সময়কাল',
  calcStepDetails: 'চাকরির তথ্য',
  calcStepHousing: 'বাড়ি ভাড়া',
  calcSubtitle: 'নিচের ধাপগুলো পূরণ করুন। নীল চিহ্নিত ঘরগুলো আবশ্যক।',
  paySummaryTitle: 'পেমেন্ট সারসংক্ষেপ',
  paySummaryIntro: 'কর্মচারীর তথ্য ও চার্জ যাচাই করে নিরাপদ পেমেন্ট পেজে যান।',
  paySumEmployee: 'কর্মচারীর নাম',
  paySumPost: 'পদবি',
  paySumOffice: 'অফিস',
  paySumGrade: 'গ্রেড / মূল বেতন (৩০-০৬-২০২৬)',
  paySumMonths: 'বিলের মাস',
  paySumNet: 'নিট বকেয়া বিল',
  paySumDocument: 'ডকুমেন্ট',
  paySumCharge: 'সার্ভিস চার্জ',
  paySumTotal: 'এখন পরিশোধযোগ্য',
  payProceed: 'Proceed to Payment',
  payCancel: 'বাতিল',
  paySecureNote:
    'SSLCommerz-এর মাধ্যমে নিরাপদে পরিশোধ — বিকাশ, নগদ, রকেট, কার্ড বা ইন্টারনেট ব্যাংকিং। পেমেন্ট সফল হলে পিডিএফ স্বয়ংক্রিয়ভাবে ডাউনলোড হবে।',
  staffSlotsLeft: (n) => `পরিশোধিত কর্মচারী স্লট বাকি: ${n}`,
  staffBuyTitle: 'কর্মচারী স্লট কিনুন',
  staffBuyIntro:
    'অ্যাডমিনের রেঞ্জ অনুমোদন লাগবে না। একজন করে স্লট কিনতে পারেন, অথবা একসাথে কয়েকজন কিনলে ভলিউম রেট পাবেন।',
  staffBuyNeeded: 'কোনো কর্মচারী স্লট বাকি নেই। কর্মচারী যোগ করতে একজন করে (বা আরও) স্লট কিনুন।',
  staffBuyOneTitle: 'একজন করে কিনুন',
  staffBuyOneHint: 'এখনই একটি কর্মচারী স্লটের জন্য পরিশোধ করুন — বাল্ক আবেদন ছাড়াই যেকোনো সময় আবার কিনতে পারবেন।',
  staffBuyOneBtn: '১ জন কিনুন',
  staffBuyCount: 'যোগ করবেন এমন কর্মচারী',
  staffBuyRanges: 'ভলিউম রেট (ঐচ্ছিক)',
  staffBuyRangeRow: (from, to) => `${from} – ${to} জন`,
  staffBuyRate: (rate) => `৳ ${rate} / জন`,
  staffBuyUnitRate: 'এই ক্রয়ের রেট',
  staffBuyNoRange: 'স্টাফ মূল্য নির্ধারিত নেই। অ্যাডমিনকে রেঞ্জ ও ভ্যালু প্রাইসিং সেট করতে বলুন।',
  staffBuyBtn: 'কর্মচারী স্লট কিনুন',
  staffPaySuccess: (n) => `পেমেন্ট সম্পন্ন হয়েছে। ${n}টি কর্মচারী স্লট যোগ হয়েছে — এখন কর্মচারী যোগ করতে পারবেন।`,
  payDownloadPdf: 'পিডিএফ ডাউনলোড',
  payPriceNote: (price) =>
    `পিডিএফ পেতে ৳ ${price}/-  SSLCommerz-এর মাধ্যমে নিরাপদে পরিশোধ (বিকাশ, নগদ, রকেট, কার্ড বা ইন্টারনেট ব্যাংকিং)। পরিশোধের পর পিডিএফ স্বয়ংক্রিয়ভাবে ডাউনলোড হবে।`,
  payPaidNote: 'পরিশোধিত। এই বিলটি আবার বিনা খরচে ডাউনলোড করতে পারবেন।',
  payRedirecting: 'নিরাপদ পেমেন্ট পেজ খোলা হচ্ছে…',
  payVerifying: 'আপনার পেমেন্ট নিশ্চিত করা হচ্ছে…',
  paySuccess: 'পেমেন্ট সম্পন্ন হয়েছে। আপনার পিডিএফ ডাউনলোড হচ্ছে।',
  payCancelled: 'পেমেন্ট বাতিল করা হয়েছে। কোনো টাকা কাটা হয়নি।',
  payFailed: 'পেমেন্ট সম্পন্ন হয়নি। আবার চেষ্টা করুন।',
  payPending: 'পেমেন্ট এখনো নিশ্চিত করা যায়নি। টাকা কাটা হলে কিছুক্ষণের মধ্যে নিশ্চিত হবে। এক মিনিট পর আবার ডাউনলোড করুন।',
  paySandbox: 'টেস্ট মোড (SSLCommerz স্যান্ডবক্স): কোনো আসল টাকা কাটা হবে না।',
  arrBandHigh: 'গ্রেড ১০–২০',
  arrBandLow: 'গ্রেড ১–৯',
  arrHraNone: 'বরাদ্দপ্রাপ্ত বাসা — বাড়ি ভাড়া প্রদান করা হয়নি',
  arrColMonth: 'মাস',
  arrColNewBasic: 'প্রাপ্য মূল বেতন (বেতন স্কেল ২০২৬)',
  arrColDrawn: 'উত্তোলিত মূল বেতন (বেতন স্কেল ২০১৫ মোতাবেক)',
  arrColDiff: 'পার্থক্য',
  arrColSpecial: 'বিশেষ ভাতা',
  arrColHra: 'অতিরিক্ত বাড়ি ভাড়া',
  arrColHraProtection: 'বাড়ি ভাড়া সুরক্ষা',
  arrColNet: 'নিট বকেয়া',
  arrTotalRow: (n) => `মোট (${n} মাস)`,
  arrMathTitle: 'মোট প্রাপ্য বকেয়া',
  arrMathTotal: 'মোট বকেয়া',
  arrMathDeductions: 'বাদ: মোট কর্তন',
  arrMathNet: 'নিট বকেয়া',
  inWords: (words) => `কথায়: ${words}`,
  arrNegative: 'ঋণাত্মক হলে তা আদায়যোগ্য।',
  stageName: (n) => `পর্যায়-${toBanglaDigits(n)}`,
  arrExtraTitle: 'অন্যান্য কর্তন (বিলে প্রযোজ্য হলেই টিক দিন)',
  stampDeduct: 'স্ট্যাম্প ডিউটি কর্তন (৳ ১০)',
  stampDeductHint: 'ডিফল্টভাবে টিক দেওয়া। টিক সরালে এই বকেয়া বিলে স্ট্যাম্প ডিউটি কাটা হবে না।',
  arrExtraHead: 'অন্যান্য কর্তন',
  arrExcessRr: 'অতিরিক্ত উত্তোলিত শ্রান্তি ও বিনোদন ভাতা কর্তন',
  arrExcessPuja: 'অতিরিক্ত উত্তোলিত পূজা বোনাস কর্তন',
  arrExcessRrShort: 'অতিরিক্ত শ্রান্তি ও বিনোদন ভাতা',
  arrExcessPujaShort: 'অতিরিক্ত পূজা বোনাস',
  arrIncrementCalc: (next, old, inc) =>
    `১টি ইনক্রিমেন্ট (২০১৫ স্কেল) = ${next} (০১-০৭-২০২৬) − ${old} (৩০-০৬-২০২৬) = ${inc}`,
  arrExcessRrRule: (inc) => `১টি ইনক্রিমেন্ট = ${inc}`,
  arrExcessPujaRule: (inc, total) => `২টি ইনক্রিমেন্ট = ${inc} × ২ = ${total}`,
  arrNoIncrement: '৩০-০৬-২০২৬ তারিখের মূল বেতন ২০১৫ স্কেলের শেষ ধাপ, তাই কর্তনের মতো কোনো ইনক্রিমেন্ট নেই।',
  arrOneTime: 'এককালীন',

  gradePlaceholder: 'গ্রেড নির্বাচন করুন',
  basicPlaceholder: 'মূল বেতন নির্বাচন করুন',
  gradeFirst: 'আগে গ্রেড নির্বাচন করুন',
  stepOption: (step) => `ধাপ ${step}`,
  basicHint: 'প্রথমে গ্রেড, তারপর বেতন বিবরণী অনুযায়ী ৩০ জুন ২০২৬-এর মূল বেতন নির্বাচন করুন।',
  gradeFound: (grade, step) => `গ্রেড ${grade} · বেতনস্কেল ২০১৫-এর ${step} নম্বর ধাপ`,
  basicRequired: 'প্রথমে ৩০ জুন ২০২৬-এর মূল বেতন নির্বাচন করুন।',
  gradeRequired: 'প্রথমে আপনার গ্রেড নির্বাচন করুন।',
  hraAreaPlaceholder: 'কর্মস্থল / বাড়ি ভাড়া এলাকা নির্বাচন করুন',
  hraAreaRequired: 'কর্মস্থল / বাড়ি ভাড়া এলাকা নির্বাচন করুন।',
  substantivePlaceholder: 'মূল গ্রেড নির্বাচন করুন',
  substantiveRequired: 'কর্মরত পদের মূল গ্রেড নির্বাচন করুন।',
  moreOptions: salaryEn.moreOptions,
  moreOptionsHint: 'পদের ধরন, শিক্ষা, ধোলাই ভাতা, জিপিএফ',
  allowanceInputNote: 'নোট: ভাতাসমূহ আপনার দেওয়া তথ্যের ভিত্তিতে হিসাব করা হয়েছে।',
  calcFreeLeft: (left, total) => `বিনামূল্যে বকেয়া হিসাব বাকি: ${total}টির মধ্যে ${left}টি।`,
  calcNoFree: 'আপনার অফিসের জন্য বিনামূল্যের কোনো বকেয়া হিসাব বাকি নেই। হিসাব করতে অ্যাডমিনের কাছে বাল্কের আবেদন করুন।',
  freeTrAvailable: (left: string) =>
    `বিনামূল্যে একক টি.আর. ফরম-১৩ / ১৫ ডাউনলোড বাকি: ${left}টি। অনুমোদিত বিল না থাকলেই এটি ব্যবহৃত হবে এবং এনআইডি ${SALARY_FREE_TR_NID} ছাপা হবে।`,
  freeTrUsed: 'আপনার বিনামূল্যের একক টি.আর. ফরম ডাউনলোড ব্যবহৃত হয়েছে।',
  freeTrOfferTitle: (left: string) => `বিনামূল্যে টি.আর. ফরম ডাউনলোড: ${left}টি বাকি`,
  freeTrOfferHint: `বাল্ক ছাড়াই এই বকেয়া বিলের টি.আর. ফরম-১৩ / ১৫ ডাউনলোড করুন। এনআইডি ${SALARY_FREE_TR_NID} ছাপা হবে। বিনামূল্যের ডাউনলোড শেষ হলে বাল্কের আবেদন করুন।`,
  freeTrBtn: salaryEn.freeTrBtn,
  accessStatusFree: 'বিনামূল্যে টি.আর. ফরম',
  calcCounted: (n, per) => `টি.আর. ফরম ডাউনলোড ছাড়া প্রতি ${per}টি হিসাবে ১টি বিল ব্যবহৃত হবে (${per}টির মধ্যে ${n}টি গণনা হয়েছে)।`,
  calcLimit: (free) => `আপনার ${free}টি বিনামূল্যের বকেয়া হিসাব শেষ হয়েছে। চালিয়ে যেতে নিচ থেকে বাল্কের আবেদন করুন।`,
  calcChecking: salaryEn.calcChecking,
  scaleDetails: 'বেতনস্কেল (২০১৫ ও ২০২৬)',
  summaryTitle: 'আপনার নতুন মূল বেতন',
  summarySub: (grade, basic) => `গ্রেড ${grade} · ৩০ জুন ২০২৬-এ মূল বেতন: ${basic}`,
  summaryAllowance: 'মোট ভাতা / মাস',
  calcArrears: salaryEn.calcArrears,
  billTitle: 'বকেয়া বেতন ও ভাতাদি সমন্বয় — (বেতন স্কেল ২০২৬)',
  billBasis: 'হিসাবের ভিত্তি',
  basisGrade: 'গ্রেড',
  basisSubstantive: 'পদোন্নতির আগের মূল গ্রেড',
  basisSubstantiveAfter: 'পদোন্নতির পরের মূল গ্রেড',
  basisSpecialAfter: 'পদোন্নতির পরের বিশেষ ভাতা',
  basisDrawn: 'উত্তোলিত মূল বেতন (০১-০৭-২০২৬)',
  basisSpecial: 'বিশেষ সুবিধার হার',
  basisHousing: 'বাড়ি ভাড়া',
  basisHraProtection: 'বাড়ি ভাড়া সুরক্ষা (জুন ২০২৬ − জুলাই ২০২৬, বকেয়ার সাথে যোগ)',
  basisMonths: 'মাস সমূহ',
  billMonthsHead: 'মাসভিত্তিক হিসাব',
  lineNewBasic: 'মূল বেতন (বেতন স্কেল ২০২৬)',
  lineDrawn: 'বাদ: উত্তোলিত মূল বেতন (০১-০৭-২০২৬)',
  sameAs: (months, lead) => `${months} এর প্রাপ্য বকেয়া: ${lead}-এর অনুরূপ`,
  amountHead: 'টাকা',
  printFooter: 'প্রোঅ্যাসিস্ট | মহাহিসাবরক্ষক এর দপ্তর (হিসাব শাখা) কর্তৃক উন্নয়নকৃত',
  lineDiff: 'পার্থক্য (১ − ২)',
  lineSpecial: 'বাদ: বিশেষ ভাতা',
  lineHra: 'বাদ: অতিরিক্ত বাড়ি ভাড়া',
  lineHraDrawn: 'উত্তোলিত বাড়ি ভাড়া',
  lineHraProtection: 'যোগ: বাড়ি ভাড়া সুরক্ষা (জুন ২০২৬ − জুলাই ২০২৬)',
  lineNet: 'নিট বকেয়া (৩ − ৪ − ৫)',
  lineNetProtection: 'নিট বকেয়া (৩ − ৪ + ৫)',
  billSummary: 'সারসংক্ষেপ',
  billPdf: salaryEn.billPdf,
  trForm: salaryEn.trForm,
  trFormName: (n) => `টি.আর. ফরম ${n}`,
  trFormDownload: salaryEn.trFormDownload,
  trFormDetails: (n) => `টি.আর. ফরম ${n}-এর তথ্য`,
  downloadNow: salaryEn.downloadNow,
  downloading: salaryEn.downloading,
  downloadFailed: 'এখানে পিডিএফ তৈরি করা যায়নি, তাই প্রিন্ট উইন্ডো খোলা হয়েছে। সেখানে "পিডিএফ হিসাবে সংরক্ষণ" নির্বাচন করুন।',
  printHintNameRequired: 'কর্মচারীর নাম আবশ্যক। অফিস ও পদবি ঐচ্ছিক।',
  nameRequired: 'ডাউনলোডের জন্য কর্মচারীর নাম লিখুন।',
  arrDialogTitle: 'বকেয়া বিলের তথ্য',
  arrDialogHint: 'বকেয়া বিল হিসাবের আগে তথ্যগুলো যাচাই করুন।',
  substantiveSame: (g) => `গ্রেড ${g}-এর অনুরূপ`,
  billFormLabel: 'বিল ফরম',
  billFormRule:
    'গ্রেড ১–১০ এর জন্য টি.আর. ফরম ১৩, ১১–২০ এর জন্য টি.আর. ফরম ১৫। ব্যতিক্রমী পদোন্নতি/উচ্চতর স্কেল থাকলে পদোন্নতির পরের মূল গ্রেড দিয়ে ফরম নির্ধারিত হয়; না থাকলে মূল ফর্মের মূল গ্রেড দিয়ে।',
  accessTitle: 'বিল প্রিন্ট অনুমতি',
  accessUseNote: (size) => `বিল ${size}টি করে বাল্কে অনুমোদন দেওয়া হয়। প্রতিবার টি.আর. ফরম ১৩ / ১৫ ডাউনলোডে একটি বিল ব্যবহৃত হবে।`,
  accessStatusApproved: 'অনুমোদিত',
  accessStatusPending: 'অপেক্ষমাণ',
  accessStatusRejected: 'অনুমোদিত হয়নি',
  accessStatusUsedUp: 'শেষ হয়েছে',
  accessStatusNone: 'অনুমোদন প্রয়োজন',
  accessUnlimited: 'অ্যাডমিন অ্যাকাউন্ট: বিলের কোনো সীমা নেই।',
  accessColSubmitted: 'আবেদন জমা',
  accessColApproved: 'অনুমোদিত',
  accessColUsed: 'ব্যবহৃত',
  accessColRemaining: 'অবশিষ্ট',
  accessSubmittedBills: (bills, bulks) => (bulks ? `${bulks}টি বাল্ক · ${bills}টি বিল` : `${bills}টি বিল`),
  accessWaiting: 'অনুমোদনের অপেক্ষায়',
  accessNoRequest: 'কোনো অপেক্ষমাণ আবেদন নেই',
  accessBillsUnit: (n) => `${n}টি বিল`,
  accessNone: 'এখনো কোনো অনুমোদিত বিল নেই।',
  accessRejected: 'সর্বশেষ আবেদন অনুমোদিত হয়নি।',
  accessUsedUp: (total) => `অনুমোদিত ${total}টি বিল শেষ হয়েছে।`,
  accessPayHint: (price) => `অথবা প্রতি ডাউনলোডে অনলাইনে ৳ ${price}/- পরিশোধ করুন।`,
  accessLoadError: 'বিলের অনুমোদন যাচাই করা যায়নি। আবার চেষ্টা করুন।',
  requestBulks: 'প্রয়োজনীয় বাল্কের সংখ্যা',
  requestBulkInfo: (size, total) => `১ বাল্ক = ${size}টি বিল · মোট: ${total}টি বিল`,
  requestNote: 'অ্যাডমিনের জন্য মন্তব্য (ঐচ্ছিক)',
  requestNotePlaceholder: 'অফিস, উদ্দেশ্য বা অ্যাডমিনের জানা প্রয়োজন এমন কিছু',
  requestBtn: salaryEn.requestBtn,
  newBulkBtn: salaryEn.newBulkBtn,
  requestUpdateBtn: salaryEn.requestUpdateBtn,
  requestSending: salaryEn.requestSending,
  requestSent: 'আবেদন পাঠানো হয়েছে।',
  contactAdminHint: 'বাল্ক অনুমোদন পেতে নিচের নম্বরে অ্যাডমিনকে কল বা হোয়াটসঅ্যাপ করুন।',
  contactAdminNoNumbers: 'বাল্ক অনুমোদন পেতে অ্যাডমিনের সাথে যোগাযোগ করুন।',
  requestDialogTitle: 'বিল প্রিন্টের অনুমোদন অবশিষ্ট নেই',
  requestDialogHint:
    'বারবার ডাউনলোডের জন্য বাল্ক বিলের আবেদন পাঠান। একটি ডাউনলোডের জন্য এই উইন্ডো বন্ধ করে Download T.R. Form চাপলে অনলাইনে সার্ভিস চার্জ পরিশোধ করে এখনই নিতে পারবেন।',
  requestDialogPending: 'আপনার আবেদন অনুমোদনের অপেক্ষায় আছে। নিচে বাল্কের সংখ্যা পরিবর্তন করে আবার পাঠাতে পারেন।',
  ok: salaryEn.ok,
  retry: salaryEn.retry,
  contactsTitle: 'অনুমোদনের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন',
  contactName: 'যোগাযোগ',
  contactNumber: 'মোবাইল নম্বর',
  whatsapp: salaryEn.whatsapp,
  contactOfficeHint: (office) => `নিচের নম্বরে আপনার বিল পাসকারী অফিসের (${office}) অফিস অ্যাডমিনকে কল করুন।`,
  contactOfficeNoNumbers: 'আপনার বিল পাসকারী অফিসের অফিস অ্যাডমিনের সাথে যোগাযোগ করুন।',
  contactsOfficeTitle: (office) => `আপনার বিল পাসকারী অফিসের সাথে যোগাযোগ করুন: ${office}`,
  officeAccounting: 'বিল পাসকারী অফিস (হিসাবরক্ষণ অফিস)',
  officeAccountingPlaceholder: 'সিএএফও, ডিসিএ, ডিএএফও বা ইউএও অফিস খুঁজুন…',
  officeAccountingHint:
    'যে সিএএফও, ডিসিএ, ডিএএফও বা ইউএও অফিস আপনার অফিসের বিল পাস করে। বকেয়া বিল সংক্রান্ত বিষয়ে ওই অফিসের অফিস অ্যাডমিনের সাথে যোগাযোগ করবেন।',
  officeAccountingNeeded: 'চালিয়ে যেতে আপনার অফিসের বিল পাসকারী অফিস (সিএএফও, ডিসিএ, ডিএএফও বা ইউএও) নির্বাচন করুন।',
  officeErrAccounting: 'আপনার বিল পাসকারী অফিস নির্বাচন করুন।',
  officeGateTitle: 'আপনার অফিস নির্বাচন করুন',
  officeGateIntro: 'প্রথমে হিসাবরক্ষণ অফিস না অন্যান্য অফিস নির্বাচন করুন, তারপর এগিয়ে যান।',
  officeGateIntroListed: 'বেতন পাতা ব্যবহারের জন্য আপনার হিসাবরক্ষণ সার্কেল বা অডিট অধিদপ্তর সমূহ ও অফিস নির্বাচন করুন।',
  officePathLabel: 'আপনি কোন ধরনের অফিসে আছেন?',
  officePathAccounts: 'হিসাবরক্ষণ অফিস',
  officePathOthers: 'অন্যান্য অফিস',
  officePathHintAccounts: 'প্রথমে সার্কেল, তারপর হিসাবরক্ষণ অফিসের তালিকা থেকে অফিস বেছে নিন।',
  officePathHintOthers: 'Revenue বা Statutory বেছে নিন, তারপর অফিসের নাম বাংলা ও ইংরেজিতে লিখুন।',
  officeCircle: 'হিসাবরক্ষণ সার্কেল বা অডিট অধিদপ্তর সমূহ',
  officeCirclePlaceholder: 'হিসাবরক্ষণ সার্কেল বা অডিট অধিদপ্তর সমূহ নির্বাচন করুন…',
  officeOptional: '(ঐচ্ছিক)',
  officeOffice: 'অফিস',
  officeOfficePlaceholder: 'আপনার অফিস নির্বাচন করুন…',
  officeCircleFirst: 'আগে হিসাবরক্ষণ সার্কেল বা অডিট অধিদপ্তর সমূহ নির্বাচন করুন',
  officeOthers: 'আমার অফিস তালিকায় নেই (অন্যান্য)',
  officeOtherKindLabel: 'এই অফিসটি Revenue না Statutory?',
  officeOtherKindGob: 'রাজস্ব (Revenue)',
  officeOtherKindAutonomous: 'Statutory (স্বায়ত্তশাসিত)',
  officeOtherKindHintGob: 'অফিসের নাম বাংলা ও ইংরেজিতে লিখুন।',
  officeOtherKindHintAutonomous: 'অফিসের নাম বাংলা ও ইংরেজিতে লিখুন।',
  officeErrOtherKind: 'অফিসটি Revenue না Statutory তা নির্বাচন করুন।',
  officeErrPath: 'হিসাবরক্ষণ অফিস না অন্যান্য অফিস নির্বাচন করুন।',
  officeOtherName: 'অফিসের পূর্ণ নাম (ইংরেজিতে)',
  officeOtherPlaceholder: 'e.g. Office of the Executive Engineer, PWD, Dhaka',
  officeOtherNameBn: 'অফিসের পূর্ণ নাম (বাংলায়)',
  officeOtherPlaceholderBn: 'যেমন: নির্বাহী প্রকৌশলীর কার্যালয়, গণপূর্ত বিভাগ, ঢাকা',
  officeOthersNotice:
    'অফিসের পূর্ণ নাম বাংলা ও ইংরেজি দুই ভাষাতেই লিখুন। বাংলা নামটি বিল ফরমে (টি.আর. ফরম ১৩ / ১৫) ছাপা হবে এবং সেখানে পরিবর্তন করা যাবে না।',
  officeLockNote: 'একবার সংরক্ষণের পর আপনি নিজে অফিস পরিবর্তন করতে পারবেন না। পরিবর্তনের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।',
  officeExistingTitle: 'এই অফিসটি কি আগে কেউ যুক্ত করেছেন? তালিকায় থাকলে নির্বাচন করে এগিয়ে যান।',
  officeExistingUsers: (n) => `${toBanglaDigits(n)} জন যুক্ত আছেন`,
  officeExistingSelect: salaryEn.officeExistingSelect,
  officeExistingSelected: salaryEn.officeExistingSelected,
  officeExistingPicked: 'অফিস নির্বাচিত হয়েছে। এই অফিসে যুক্ত হতে "Save and continue" চাপুন।',
  officeAddBangla: 'আপনার অফিসের নাম শুধু ইংরেজিতে সংরক্ষিত আছে। চালিয়ে যেতে অফিসের পূর্ণ নাম বাংলায় লিখুন।',
  officeErrCircle: 'আপনার হিসাবরক্ষণ সার্কেল বা অডিট অধিদপ্তর সমূহ নির্বাচন করুন।',
  officeErrOffice: 'আপনার অফিস নির্বাচন করুন, অথবা "অন্যান্য" বেছে নিন।',
  officeErrOther: 'অফিসের পূর্ণ নাম ইংরেজিতে লিখুন।',
  officeErrOtherBn: 'অফিসের পূর্ণ নাম বাংলায় লিখুন (বাংলা অক্ষরে)।',
  officeFixedOnBill: 'আপনার অফিস থেকে নির্ধারিত; শুধু অ্যাডমিন পরিবর্তন করতে পারবেন।',
  officeLoadError: 'আপনার অফিসের তথ্য লোড করা যায়নি। আবার চেষ্টা করুন।',
  officeSave: salaryEn.officeSave,
  officeSaving: salaryEn.officeSaving,
  officeCancel: salaryEn.officeCancel,
  myDownloadsBtn: 'আমার ডাউনলোড ও প্রোফাইল',
  myDownloadsTitle: 'আমার ডাউনলোড ও প্রোফাইল',
  profileContact: 'যোগাযোগ',
  profileEmail: 'ইমেইল',
  myDownloadsIntro: 'কোন তারিখে আপনি কতটি বকেয়া বিল ফরম ডাউনলোড করেছেন। স্টাফ টি.আর. ফরম ১৫ প্রতি কর্মচারীর জন্য একটি করে গণনা হয়।',
  backToSalary: salaryEn.backToSalary,
  reportFrom: 'শুরুর তারিখ',
  reportTo: 'শেষ তারিখ',
  reportShow: salaryEn.reportShow,
  reportDate: 'তারিখ',
  reportTr13: 'টি.আর. ফরম ১৩',
  reportTr15: 'টি.আর. ফরম ১৫',
  reportStaff: 'স্টাফ টি.আর. ফরম ১৫ (কর্মচারী)',
  reportPdf: 'বকেয়া পিডিএফ',
  reportUsers: 'ব্যবহারকারী',
  reportTotal: 'মোট',
  reportRangeTotal: 'এই সময়ে ডাউনলোড',
  reportAllTime: 'শুরু থেকে মোট ডাউনলোড',
  reportNone: 'এই সময়ে কোনো ডাউনলোড নেই।',
  reportByUser: 'ব্যবহারকারী অনুযায়ী প্রিন্ট',
  reportByUserHint:
    'প্রতি সারি একজন ব্যবহারকারী। আজ ও গতকাল বাংলাদেশের তারিখ। মোট হলো শুরু থেকে সব প্রিন্ট। স্টাফ টি.আর. ফরম ১৫ প্রতি কর্মচারীতে একবার গণনা হয়।',
  reportToday: 'আজ',
  reportYesterday: 'গতকাল',
  reportUser: 'ব্যবহারকারী',
  reportPrintsNone: 'এখনো কোনো প্রিন্ট নেই।',
  reportFree: 'বিনামূল্যে',
  reportApproved: 'অনুমোদিত',
  reportOther: 'অন্যান্য',
  reportVsPrevious: 'আগের সময়ের তুলনায়',
  reportDayHint: 'সেই দিন কে ডাউনলোড করেছে দেখতে তারিখে ক্লিক করুন।',
  reportDayEmpty: 'এই তারিখে কোনো ডাউনলোড নেই।',
  reportDownload: 'রিপোর্ট ডাউনলোড',
  specialMin: (amount) => `সর্বনিম্ন ৳ ${amount}`,
  reportLoadError: 'রিপোর্ট লোড করা যায়নি। আবার চেষ্টা করুন।',
  reportNotApproved: 'অ্যাডমিন আপনার বিল অনুমোদন করলে ডাউনলোড রিপোর্ট দেখা যাবে।',
  officeYour: 'অফিস',
  userYour: 'নাম',
  officeNotSet: 'নির্ধারিত নয়',
  officeChange: salaryEn.officeChange,
  printTitle: 'পিডিএফের জন্য তথ্য (ঐচ্ছিক)',
  printHint: 'এগুলো শুধু পিডিএফে দেখাবে। না চাইলে যেকোনোটি ফাঁকা রাখুন।',
  officeName: 'অফিসের নাম',
  officeOptionalHint: 'ঐচ্ছিক। প্রথমবার লেখা নামটি আপনার অফিস হিসেবে সংরক্ষিত হবে এবং পরে পরিবর্তন করা যাবে।',
  employeeName: 'কর্মচারীর নাম',
  designation: 'পদবি',
  nid: 'এনআইডি নং',
  nidPlaceholder: '১০, ১৩ বা ১৭ অঙ্ক (ঐচ্ছিক)',
  nidInvalid: 'এনআইডি নম্বর ১০, ১৩ বা ১৭ অঙ্কের হতে হবে।',
  operationCode: 'প্রাতিষ্ঠানিক/ অপারেশন কোড',
  operationCodePlaceholder: 'সর্বোচ্চ ৭ অঙ্ক (ঐচ্ছিক)',
  operationCodeHint: 'টি.আর. ফরম ১৩ / ১৫-এ ছাপা হবে। Others অফিসের কোড পরবর্তী বিলগুলোর জন্য সংরক্ষিত থাকে।',
  printPrivacyNote: 'এই ফর্মের তথ্য শুধু বিল ফর্মে ব্যবহার হবে, সিস্টেমে পাঠানো হবে না।',
  printNow: salaryEn.printNow,
  cancel: salaryEn.cancel,
  preparedOn: 'প্রস্তুতের তারিখ',
  arrBandStaff: 'অফিস স্টাফ',
  staffBtn: salaryEn.staffBtn,
  staffTitle: 'অফিস স্টাফের বকেয়া বিল',
  staffHint:
    'প্রত্যেক কর্মচারীকে একবার যোগ করুন। শুধু তথ্য সংরক্ষিত থাকবে, বকেয়া প্রতিবার নতুন করে হিসাব হবে। সকল স্টাফের বিশেষ সুবিধা ১৫%।',
  staffAdd: salaryEn.staffAdd,
  staffAddTitle: 'কর্মচারী যোগ করুন',
  staffEditTitle: 'কর্মচারীর তথ্য হালনাগাদ',
  staffName: 'নাম',
  staffPost: 'পদবি',
  staffSave: salaryEn.staffSave,
  staffUpdate: salaryEn.staffUpdate,
  staffSaving: salaryEn.staffSaving,
  staffEdit: salaryEn.staffEdit,
  staffTrash: salaryEn.staffTrash,
  staffTrashConfirm: (name) =>
    `${name}-কে ট্র্যাশে পাঠাবেন? এই কর্মচারীর জন্য ব্যবহৃত অনুমোদিত বিল ফেরত পাওয়া যাবে না।`,
  staffNameTooDifferent:
    'নামের এই পরিবর্তন খুব বড়। এই কর্মচারীকে ট্র্যাশ করে সঠিক নামে নতুন করে যোগ করুন।',
  staffAddLimit: (left) =>
    `আরও কর্মচারী যোগ করার জন্য অনুমোদিত বিল নেই (বাকি: ${left})। অ্যাডমিনের কাছে আরও অনুরোধ করুন।`,
  staffAddUsesBill: (left) => `একজন কর্মচারী যোগ করলে ১টি অনুমোদিত বিল কাটে। যোগ করার জন্য বাকি বিল: ${left}।`,
  staffPrintFree: 'টি.আর. ফরম যেকোনো সময় ডাউনলোড করা যাবে। বিল শুধু কর্মচারী যোগ করার সময় কাটে।',
  staffSavedNote: 'পরে স্টাফ বিল হালনাগাদ করার জন্য এই তথ্য আপনার অ্যাকাউন্টে সংরক্ষিত থাকবে।',
  staffSpecialNote: 'বিশেষ সুবিধা: সকল স্টাফের জন্য ১৫% (স্থায়ী গ্রেড লাগবে না)।',
  staffEmpty: 'এখনো কোনো কর্মচারী নেই। সবার জন্য একটি টি.আর. ফরম ১৫ তৈরি করতে অফিস স্টাফ যোগ করুন।',
  staffLoadError: 'স্টাফ তালিকা লোড করা যায়নি।',
  staffColEmployee: 'কর্মচারী',
  staffColBasic: 'মূল বেতন (৩০-০৬-২০২৬)',
  staffColHousing: 'বাসস্থান',
  staffColTotal: 'মোট বকেয়া',
  staffColDeduction: 'কর্তন',
  staffColNet: 'নিট বকেয়া',
  staffTotalRow: (n) => `মোট (${n} জন)`,
  staffStamp: (n) => `স্ট্যাম্প ডিউটি (৳ ১০ × ${n})`,
  staffPayable: 'স্ট্যাম্প ডিউটি বাদে প্রদেয়',
  staffPayableOpen: 'প্রদেয়',
  staffDownload: salaryEn.staffDownload,
  staffBillsNeeded: (n, left) => `এই ডাউনলোডে ${n}টি বিল লাগবে (প্রতি কর্মচারী ১টি)। অবশিষ্ট বিল: ${left}।`,
  staffNeedMore: (n, left) => `${n} জন কর্মচারীর জন্য ${n}টি অনুমোদিত বিল প্রয়োজন, আপনার আছে ${left}টি। নিচে অ্যাডমিনের কাছে আরও অনুরোধ করুন।`,
  staffOfficeTitle: 'টি.আর. ফরম ১৫-এর জন্য অফিসের নাম',
  staffOfficeTitleConsol: 'টি.আর. ফরম ১৫-এর অফিসের নাম',
  staffOfficeHintConsol: 'একটি টি.আর. ফরম ১৫-এ ছাপা হবে। সারসংক্ষেপে প্রতিটি অফিসের নাম গ্রুপ শিরোনাম হিসেবে থাকবে।',
  staffConsolBtn: salaryEn.staffConsolBtn,
  staffConsolTitle: 'একত্রিত টি.আর. ফরম ১৫ প্রিন্ট',
  staffConsolHint:
    'যে অফিসগুলো অন্তর্ভুক্ত করবেন সেগুলো টিক দিন। সব টিক দেওয়া অফিসের জন্য একটি টি.আর. ফরম ১৫ হবে। একটি সারসংক্ষেপে কর্মচারীরা অফিস অনুযায়ী গ্রুপ করা থাকবে।',
  staffConsolSelectAll: salaryEn.staffConsolSelectAll,
  staffConsolClear: salaryEn.staffConsolClear,
  staffConsolNeedOne: 'কমপক্ষে একটি কর্মচারীসহ অফিস টিক দিন।',
  staffOfficeSpellConfirm: (name) =>
    `অফিসের নামের বানান কি সঠিক?\n\n"${name}"\n\nসংরক্ষণের পর অফিসের নাম সরানো বা পরিবর্তন করা যাবে না (শুধু অ্যাডমিন পারেন)।`,
  staffOfficeHint: 'ফর্মে ও প্রতিটি সংযুক্তিতে ছাপা হবে।',
  staffNameRequired: 'কর্মচারীর নাম লিখুন।',
  staffPostRequired: 'পদবি লিখুন।',
  staffPdfFailed: 'পিডিএফ তৈরি করা যায়নি। আবার ডাউনলোড চাপুন।',
  staffOfficesLabel: 'এই স্টাফ বিলের অফিস',
  staffAddOffice: salaryEn.staffAddOffice,
  staffOwnOffice: 'আমার অফিস',
  staffOwnOfficeTag: 'আমার অফিস',
  staffOfficeCount: (n) => `${n} জন কর্মচারী`,
  staffOfficeRename: salaryEn.staffOfficeRename,
  staffOfficesHint:
    'একাধিক অফিসের স্টাফ বিল প্রস্তুত করবেন? প্রতিটি অফিস এখানে যোগ করুন। এই অফিসগুলো শুধু স্টাফ বকেয়া বিলের জন্য; আপনার নিবন্ধিত অফিস পরিবর্তন হবে না। একাধিক অফিস থাকলে একত্রিত টি.আর. ফরম ১৫ প্রিন্ট করা যাবে।',
  staffOfficeRenameTitle: 'অফিসের নাম পরিবর্তন',
  staffOfficeAddHint: 'টি.আর. ফরম ১৫ ও সংযুক্তিতে যেভাবে ছাপা হবে সেভাবে অফিসের পূর্ণ নাম লিখুন।',
  staffOfficeNameRequired: 'অফিসের পূর্ণ নাম লিখুন।',
  staffOfficeAdminOnly: 'অফিস যোগ করার পর এর নাম সরানো বা পরিবর্তন করা যাবে না। পরিবর্তনের জন্য অ্যাডমিনের সাথে যোগাযোগ করুন।',
  staffConfirmTitle: 'সকল কর্মচারীর তথ্য সঠিক আছে কি?',
  staffConfirmHint:
    'প্রত্যেকের নাম, পদবি, এনআইডি, গ্রেড, মূল বেতন, বাসস্থান ও যোগদানের তারিখ মিলিয়ে নিন। কোনো ভুল থাকলে প্রিন্টের আগে সংশোধন করুন।',
  staffConfirmEdit: salaryEn.staffConfirmEdit,
  staffConfirmOk: salaryEn.staffConfirmOk,
  staffColJoining: 'যোগদানের তারিখ',
  signAdd: 'স্বাক্ষর ও তারিখ যুক্ত করুন',
  signAddHint: 'উপরের অফিসের নাম, নাম ও পদবিসহ সংযুক্তির নিচে ছাপা হবে।',
  signStaffHint: 'অফিসের নাম এবং নিচের নাম ও পদবিসহ সারসংক্ষেপ শিট ও প্রতিটি সংযুক্তির নিচে ছাপা হবে।',
  signName: 'স্বাক্ষরকারী কর্মকর্তার নাম',
  signPost: 'স্বাক্ষরকারী কর্মকর্তার পদবি',
  months: [
    'জানুয়ারি', 'ফেব্রুয়ারি', 'মার্চ', 'এপ্রিল', 'মে', 'জুন',
    'জুলাই', 'আগস্ট', 'সেপ্টেম্বর', 'অক্টোবর', 'নভেম্বর', 'ডিসেম্বর',
  ],
};

export function salaryCopy(locale: SalaryLocale): SalaryCopy {
  return locale === 'bn' ? salaryBn : salaryEn;
}

export function localNum(locale: SalaryLocale, value: string | number): string {
  return locale === 'bn' ? toBanglaDigits(value) : String(value);
}

export function localTaka(locale: SalaryLocale, amount: number): string {
  return `৳ ${localNum(locale, formatTaka(amount))}`;
}

/** "YYYY-MM" → "July 2026" / "জুলাই ২০২৬". */
export function monthText(locale: SalaryLocale, key: string): string {
  const [y, m] = key.split('-');
  const name = salaryCopy(locale).months[Number(m) - 1];
  return name ? `${name} ${localNum(locale, y ?? '')}` : key;
}

/** Localized month / promotion-segment label for arrear rows. */
export function monthRowLabel(
  locale: SalaryLocale,
  row: Pick<SalaryArrearMonthRow, 'month' | 'day_from' | 'day_to' | 'pay_change_segment'>,
): string {
  const t = salaryCopy(locale);
  const base = monthText(locale, row.month);
  if (row.day_from != null && row.day_to != null) {
    const tag = row.pay_change_segment ? t.arrPayChangeSeg : t.arrPayChangeSegBefore;
    return `${base} (${localNum(locale, row.day_from)}–${localNum(locale, row.day_to)}, ${tag})`;
  }
  if (row.pay_change_segment) return `${base} (${t.arrPayChangeSeg})`;
  return base;
}

const HRA_AREA_BN: Record<HraArea, string> = {
  dhaka: 'ঢাকা সিটি কর্পোরেশন এলাকা',
  major_city: 'চট্টগ্রাম, খুলনা, রাজশাহী, সিলেট, বরিশাল, রংপুর, নারায়ণগঞ্জ ও গাজীপুর সিটি কর্পোরেশন এবং সাভার পৌর এলাকা',
  other: 'অন্যান্য স্থান',
};

export const HRA_AREAS: HraArea[] = ['dhaka', 'major_city', 'other'];

export function hraAreaText(locale: SalaryLocale, area: HraArea): string {
  return locale === 'bn' ? HRA_AREA_BN[area] : hraAreaLabel(area);
}

export function housingText(locale: SalaryLocale, gross: EmployeeGrossResult): string {
  return gross.housing_status === 'govt_accommodation'
    ? salaryCopy(locale).govtHousing
    : hraAreaText(locale, gross.hra_area);
}

interface LineText {
  label: string;
  note?: string;
  calculation?: string;
}

function rateNoteBn(grade: number, pct: number): string {
  return `হার ${toBanglaDigits(pct)}% (গ্রেড ${grade >= 10 ? '১০–২০' : '১–৯'})`;
}

/** Bangla wording for a calculator step; English rows are returned unchanged. */
export function stepText(locale: SalaryLocale, result: Salary2026Result, row: Salary2026StepRow): LineText {
  if (locale !== 'bn') return row;
  const bn = (v: string | number) => toBanglaDigits(v);
  const date = bn(result.phase_label);
  const pct = bn(result.rate_percent);
  const calculation = row.calculation ? bn(row.calculation) : undefined;
  const stage3 = result.phase === '2027-07-01';

  if (result.fixed) {
    if (stage3) {
      if (row.step === 1) {
        return { label: 'নতুন নির্ধারিত মূল বেতন (বেতনস্কেল ২০২৬)', note: 'নির্ধারিত বেতন: এই গ্রেডের একক প্রকাশিত পরিমাণ', calculation };
      }
      if (row.step === 2) return { label: '০১-০৭-২০২৬ তারিখে মূল বেতন', calculation };
      return { label: '০১-০৭-২০২৭ তারিখে মূল বেতন', note: 'নির্ধারিত বেতন — ধাপ পরিবর্তন নেই', calculation };
    }
    if (row.step === 5) {
      return {
        label: `(নতুন নির্ধারিত বেতন − পুরাতন বেতন) × ${pct}%`,
        note: 'নির্ধারিত বেতন: স্টেপ ১–৪ ও ৬–৭ প্রযোজ্য নয়',
        calculation,
      };
    }
    return { label: `পুরাতন বেতন + স্টেপ ৫ (নতুন মূল বেতন) (${date})`, calculation };
  }

  if (row.label.startsWith('Basic before promotion')) {
    return {
      label: row.label
        .replace('Basic before promotion / higher scale (before ', 'পদোন্নতি / উচ্চতর স্কেলের আগের মূল বেতন (')
        .replace(/\)$/, ')-এর আগে)'),
      note: row.note?.startsWith('Applies until')
        ? `প্রযোজ্য ${bn(row.note.replace('Applies until the day before ', ''))}-এর আগের দিন পর্যন্ত`
        : row.note
          ? bn(row.note)
          : undefined,
      calculation,
    };
  }
  if (row.label.startsWith('Basic after promotion')) {
    return {
      label: row.label
        .replace('Basic after promotion / higher scale (from ', 'পদোন্নতি / উচ্চতর স্কেলের পরের মূল বেতন (')
        .replace(/\)$/, ') থেকে)'),
      note: row.note ? bn(row.note) : undefined,
      calculation,
    };
  }
  if (row.label.startsWith('Revised basic after promotion')) {
    return {
      label: 'সংশোধিত মূল বেতন (পদোন্নতি / উচ্চতর স্কেলের পর)',
      note: row.note ? bn(row.note) : undefined,
      calculation,
    };
  }

  switch (row.step) {
    case 1:
      return { label: 'পুরাতন বেতন − পুরাতন সর্বনিম্ন বেতন (৩০-০৬-২৬)', calculation };
    case 2:
      return { label: 'নতুন সর্বনিম্ন বেতন', note: 'এই গ্রেডের জন্য প্রকাশিত বেতনস্কেল ২০২৬-এর সর্বনিম্ন', calculation };
    case 3:
      return { label: 'নতুন সর্বনিম্ন + স্টেপ ১', calculation };
    case 4: {
      const step3 = result.steps.find((s) => s.step === 3)?.value;
      return {
        label: 'বেতনস্কেল ২০২৬-এ মিলে যাওয়া / পরবর্তী উচ্চতর ধাপ',
        note: step3 === row.value || step3 == null ? 'হুবহু ধাপ মিলেছে' : `${bn(formatTaka(step3))}-এর পরবর্তী উচ্চতর ধাপ`,
        calculation,
      };
    }
    case 5:
      if (stage3) {
        return {
          label: '০১-০৭-২০২৬ তারিখে মূল বেতন (স্টেপ ৪-এর পরবর্তী ধাপ)',
          note: result.increment_exempt
            ? 'ব্যতিক্রমী অব্যাহতি — ০১-০৭-২০২৬-এ ইনক্রিমেন্ট নেই (স্টেপ ৪-এ থাকে)'
            : result.increment_withheld
              ? '০২-০১-২০২৬ বা পরে যোগদান — ০১-০৭-২০২৬-এ ইনক্রিমেন্ট নেই (স্টেপ ৪-এ থাকে)'
              : result.used_next_stage_for_step5 === false
                ? 'শেষ ধাপ — পরবর্তী ধাপ নেই (স্টেপ ৪-এ থাকে)'
                : 'মিলে যাওয়া স্টেপ ৪-এর পরবর্তী ধাপ',
          calculation,
        };
      }
      return {
        label: `(স্টেপ ৪ − পুরাতন বেতন) × ${pct}%`,
        note: rateNoteBn(result.grade, result.rate_percent),
        calculation,
      };
    case 6:
      if (stage3) {
        return {
          label: '০১-০৭-২০২৭ তারিখে মূল বেতন (০১-০৭-২০২৬-এর পরবর্তী ধাপ)',
          note: result.increment_skipped ? 'শেষ ধাপ — আর ধাপ পরিবর্তন নেই' : '০১-০৭-২০২৬-এর মূল বেতনের পরবর্তী ধাপ',
          calculation,
        };
      }
      return {
        label: `পরবর্তী ধাপ − স্টেপ ৪ (ফ্যাক্ট ইনক্রিমেন্ট ${date})`,
        note: result.increment_exempt
          ? 'ব্যতিক্রমী অব্যাহতি — ইনক্রিমেন্ট নেই (স্টেপ ৬ = ০)'
          : result.increment_withheld
            ? '০২-০১-২০২৬ বা পরে যোগদান — ইনক্রিমেন্ট নেই (স্টেপ ৬ = ০)'
            : result.increment_skipped
              ? 'শেষ ধাপ — পরবর্তী ধাপ নেই (স্টেপ ৬ = ০)'
              : `পরবর্তী ধাপ ${bn(formatTaka((result.matched_new_stage ?? 0) + row.value))} − স্টেপ ৪`,
        calculation,
      };
    case 7:
      return { label: `পুরাতন বেতন + স্টেপ ৫ + স্টেপ ৬ (নতুন মূল বেতন) (${date})`, calculation };
    default:
      return { label: row.label, note: row.note, calculation };
  }
}

/** Bangla wording for an allowance / benefit line; English rows are returned unchanged. */
export function allowanceText(locale: SalaryLocale, row: AllowanceLine, gross: EmployeeGrossResult): LineText {
  if (locale !== 'bn') return row;
  const bn = (v: string | number) => toBanglaDigits(v);
  const eligibleGrade = row.note?.match(/Grade (\d+)/)?.[1];
  const gradeNote =
    row.amount > 0 && eligibleGrade
      ? `প্রাপ্য — মূল গ্রেড ${bn(eligibleGrade)} (১১–২০)`
      : 'প্রযোজ্য নয় (মূল গ্রেড ১১–২০ প্রয়োজন)';

  switch (row.code) {
    case 'hra':
      return gross.housing_status === 'govt_accommodation'
        ? {
            label: 'বাড়ি ভাড়া ভাতা',
            note: 'প্রাপ্য নয় — বরাদ্দপ্রাপ্ত বাসা। বিধি অনুযায়ী মূল বেতনের একটি অংশ কর্তন হতে পারে।',
          }
        : {
            label: `বাড়ি ভাড়া ভাতা (${HRA_AREA_BN[gross.hra_area]})`,
            note: `মূল বেতনের ${bn(gross.hra_rate_percent)}% (সর্বনিম্ন ৳ ${bn(formatTaka(gross.hra_minimum))})`,
          };
    case 'medical':
      return { label: 'চিকিৎসা ভাতা', note: 'সাধারণ কর্মকর্তা ও কর্মচারী' };
    case 'education':
      return {
        label: 'শিক্ষা সহায়ক ভাতা',
        note: row.amount >= 1000 ? '২ সন্তান (সর্বোচ্চ)' : row.amount > 0 ? '১ সন্তান' : 'কোনো সন্তান নির্বাচন করা হয়নি',
      };
    case 'current_charge':
      return { label: 'চলতি দায়িত্ব ভাতা', note: 'গ্রেড ২–১০ — অতিরিক্ত চলতি দায়িত্ব' };
    case 'tiffin':
      return { label: 'টিফিন ভাতা', note: gradeNote };
    case 'washing':
      return { label: 'ধোলাই ভাতা', note: row.amount > 0 ? 'ইউনিফর্মধারী ৪র্থ শ্রেণির কর্মচারী' : 'নির্বাচন করা হয়নি' };
    case 'conveyance':
      return { label: 'যাতায়াত ভাতা', note: gradeNote };
    case 'festival':
      return { label: 'উৎসব ভাতা (বছরে ২টি উৎসব)', note: 'মূল বেতনের ১০০% × ২' };
    case 'baishakh':
      return { label: 'বাংলা নববর্ষ ভাতা (পহেলা বৈশাখ)', note: 'মূল বেতনের ২০% (প্রতি বছর এপ্রিলে প্রদেয়)' };
    case 'rest_recreation':
      return { label: 'শ্রান্তি ও বিনোদন ভাতা (প্রতি ৩ বছরে)', note: '১ মাসের মূল বেতন + পূর্ণ গড় বেতনে ১৫ দিনের ছুটি' };
    default:
      return row;
  }
}
