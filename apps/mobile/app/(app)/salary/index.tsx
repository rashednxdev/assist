import { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Stack } from 'expo-router';
import { LinearGradient } from 'expo-linear-gradient';
import { Ionicons } from '@expo/vector-icons';
import {
  NO_EXCEPTIONAL_ISSUES,
  NPS_2015,
  NPS_2026,
  PAY_GRADES,
  asksJoiningDate,
  asksSubstantiveGrade,
  calculateSalary2026AllPhases,
  formatTaka,
  isFixedPayGrade,
  isIsoDate,
  salaryConversionRate,
  substantiveGradeOptions,
  type SalaryExceptionalIssues,
  type HousingStatus,
  type SalaryArrearResult,
  type HraArea,
  type PayGrade,
  type Salary2026Result,
  type SubstantiveGrade,
  type PaymentsConfig,
  type SalaryBillAccessRecord,
  type SalaryBillPaymentDto,
} from '@ibas/shared-types';
import { BookEmpty } from '@/components/books/BookStates';
import { SslcommerzModal, type SslcommerzResult } from '@/components/payments/SslcommerzModal';
import { fetchPaymentsConfig, startSslcommerz, waitForPayment } from '@/lib/billing-api';
import { LocaleToggle } from '@/components/calc/LocaleToggle';
import { SalaryArrearsCard } from '@/components/salary/SalaryArrearsCard';
import { PickerSheet, SelectField } from '@/components/ui/PickerSheet';
import { TextField } from '@/components/ui/TextField';
import { apiFetch } from '@/lib/api';
import { useAuth } from '@/lib/auth-context';
import type { CalcLocale } from '@/lib/calc-i18n';
import { canReadAnyModule } from '@/lib/module-access';
import { webUrl } from '@/lib/web-href';
import { STAGE_COLOR, stage3Basics, trackSalaryCalculate } from '@/lib/salary-api';
import { shareSalaryTrForm } from '@/lib/salary-tr-pdf';
import {
  HRA_AREAS,
  hraAreaText,
  localNum,
  localTaka,
  salaryCopy,
  stepText,
  type SalaryCopy,
  type Segments,
} from '@/lib/salary-i18n';
import { colors, spacing } from '@/theme';

const GREEN = '#047857';
const TEAL = '#0f766e';
const MONO = Platform.OS === 'ios' ? 'Menlo' : 'monospace';

const STAGE_NO: Record<Salary2026Result['phase'], number> = { '2026-07-01': 1, '2027-01-01': 2, '2027-07-01': 3 };

type PickerKind = 'grade' | 'oldPay' | 'substantive' | 'hra';

interface Ctx {
  t: SalaryCopy;
  locale: CalcLocale;
}

function RichText({ segments, style }: { segments: Segments; style: object }) {
  return (
    <Text style={style}>
      {segments.map(([text, bold], i) => (
        <Text key={i} style={bold ? styles.bold : undefined}>
          {text}
        </Text>
      ))}
    </Text>
  );
}

function Radio({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.radio, pressed && styles.pressed]}>
      <Ionicons
        name={selected ? 'radio-button-on' : 'radio-button-off'}
        size={20}
        color={selected ? TEAL : colors.textMuted}
      />
      <Text style={[styles.radioText, selected && styles.radioTextOn]}>{label}</Text>
    </Pressable>
  );
}

function Pill({ label, tone = 'plain' }: { label: string; tone?: 'plain' | 'amber' }) {
  return (
    <View style={[styles.pill, tone === 'amber' && styles.pillAmber]}>
      <Text style={[styles.pillText, tone === 'amber' && styles.pillTextAmber]}>{label}</Text>
    </View>
  );
}

function Stat({ label, value, emphasize }: { label: string; value: string; emphasize?: boolean }) {
  return (
    <View style={[styles.stat, emphasize && styles.statEm]}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, emphasize && styles.statValueEm]}>{value}</Text>
    </View>
  );
}

function StageCard({ ctx, result }: { ctx: Ctx; result: Salary2026Result }) {
  const { t, locale } = ctx;
  const tk = (n: number) => localTaka(locale, n);
  const color = STAGE_COLOR[result.phase];
  const stage3 = result.phase === '2027-07-01';
  const { from, to } = stage3Basics(result);
  const moved = to !== from;
  const date = localNum(locale, result.phase_label);

  return (
    <View style={styles.card}>
      <View style={[styles.cardBar, { backgroundColor: color }]}>
        <Text style={styles.cardBarTitle}>{t.stageTitle(STAGE_NO[result.phase], date)}</Text>
        {!stage3 ? <Text style={styles.cardBarSub}>{t.step5Rate(localNum(locale, result.rate_percent))}</Text> : null}
      </View>
      <View style={styles.cardBody}>
        {stage3 ? (
          <View style={styles.stage3Row}>
            <View style={[styles.stat, styles.flex]}>
              <Text style={styles.statLabel}>{t.basic2026}</Text>
              <Text style={styles.statValue}>{tk(from)}</Text>
            </View>
            <Ionicons name="arrow-forward" size={18} color={color} />
            <View style={[styles.stat, styles.flex, moved ? styles.statViolet : styles.statAmber]}>
              <Text style={styles.statLabel}>{t.basic2027}</Text>
              <Text style={styles.statValue}>{tk(to)}</Text>
              <Text style={styles.tiny}>{moved ? t.nextStage(tk(to - from)) : t.lastStage}</Text>
            </View>
          </View>
        ) : (
          <>
            <View style={styles.statGrid}>
              <Stat label={t.oldBasic} value={tk(result.old_pay)} />
              <Stat label={t.matched} value={result.matched_new_stage != null ? tk(result.matched_new_stage) : '—'} />
            </View>
            <Stat label={t.newBasic(date)} value={tk(result.new_pay)} emphasize />
          </>
        )}

        {result.steps.length > 0 ? (
          <View style={styles.steps}>
            {result.steps.map((row) => {
              const text = stepText(locale, result, row);
              return (
                <View key={`${result.phase}-${row.step}`} style={styles.stepRow}>
                  <View style={[styles.stepNo, { backgroundColor: `${color}1f` }]}>
                    <Text style={[styles.stepNoText, { color }]}>{localNum(locale, row.step)}</Text>
                  </View>
                  <View style={styles.flex}>
                    <Text style={styles.stepLabel}>{text.label}</Text>
                    {text.note ? <Text style={styles.tiny}>{text.note}</Text> : null}
                    {text.calculation?.trim() ? <Text style={styles.stepCalc}>{text.calculation}</Text> : null}
                  </View>
                  <Text style={styles.stepAmount}>{localNum(locale, formatTaka(row.value))}</Text>
                </View>
              );
            })}
          </View>
        ) : null}

        {result.pay_change_effective_date && result.new_pay_before_pay_change != null ? (
          <View style={styles.statGrid}>
            <Stat
              label={t.basicBefore(localNum(locale, result.pay_change_effective_date.split('-').reverse().join('-')))}
              value={tk(result.new_pay_before_pay_change)}
            />
            <Stat
              label={t.basicAfter(localNum(locale, result.pay_change_effective_date.split('-').reverse().join('-')))}
              value={tk(stage3 ? to : result.new_pay)}
              emphasize
            />
          </View>
        ) : null}

        {result.increment_skipped && !result.fixed ? (
          <Text style={styles.warnText}>{result.increment_withheld ? t.withheldWarn : t.lastStageWarn}</Text>
        ) : null}
      </View>
    </View>
  );
}

export default function SalaryOn2026Screen() {
  const { user } = useAuth();
  const scrollRef = useRef<ScrollView>(null);
  const inputsY = useRef(0);
  const consumedPendingPdf = useRef<string | null>(null);
  const [locale, setLocale] = useState<CalcLocale>('bn');
  const [grade, setGrade] = useState<PayGrade>(5);
  const [oldPay, setOldPay] = useState<number>(NPS_2015[5][5]!);
  const [housingStatus, setHousingStatus] = useState<HousingStatus>('hra_eligible');
  const [hraArea, setHraArea] = useState<HraArea>('dhaka');
  const [substantiveGrade, setSubstantiveGrade] = useState<SubstantiveGrade | null>(null);
  const [joiningDate, setJoiningDate] = useState('');
  const [issues, setIssues] = useState<SalaryExceptionalIssues>(NO_EXCEPTIONAL_ISSUES);
  const [results, setResults] = useState<Salary2026Result[] | null>(null);
  const [showArrears, setShowArrears] = useState(false);
  const [error, setError] = useState('');
  const [downloading, setDownloading] = useState(false);
  const [trDraft, setTrDraft] = useState<{ result: SalaryArrearResult; stamp: number; formNo: 13 | 15 } | null>(null);
  const [trName, setTrName] = useState('');
  const [trPost, setTrPost] = useState('');
  const [trOffice, setTrOffice] = useState('');
  const [trNid, setTrNid] = useState('');
  const [trOpCode, setTrOpCode] = useState('');
  const [picker, setPicker] = useState<PickerKind | null>(null);
  const [gatewayUrl, setGatewayUrl] = useState<string | null>(null);
  const [pendingTranId, setPendingTranId] = useState<string | null>(null);
  const [paidBill, setPaidBill] = useState<{ tran_id: string; key: string } | null>(null);
  const [payConfig, setPayConfig] = useState<PaymentsConfig | null>(null);

  useEffect(() => {
    fetchPaymentsConfig()
      .then(setPayConfig)
      .catch(() => setPayConfig(null));
  }, []);

  const allowed = canReadAnyModule(user, ['SALARY']);
  const t = salaryCopy(locale);
  const ctx: Ctx = { t, locale };
  const num = (v: string | number) => localNum(locale, v);
  const tk = (n: number) => localTaka(locale, n);

  const oldStages = NPS_2015[grade];
  const newStages = NPS_2026[grade];
  const fixed = isFixedPayGrade(grade);
  const rate2026 = Math.round(salaryConversionRate(grade, '2026-07-01') * 100);
  const rate2027 = Math.round(salaryConversionRate(grade, '2027-01-01') * 100);
  const oldIdx = oldStages.indexOf(oldPay);

  function stageSuffix(i: number): string {
    if (i === 0) return t.minimum;
    if (i === oldStages.length - 1 && oldStages.length > 1) return t.last;
    return '';
  }

  const gradeLabel = (g: PayGrade) => `${t.grade} ${num(g)}${isFixedPayGrade(g) ? t.fixedSuffix : ''}`;

  function clearResults() {
    setResults(null);
    setError('');
  }

  function update<T>(setter: (v: T) => void) {
    return (v: T) => {
      setter(v);
      clearResults();
    };
  }

  function onGradeChange(next: PayGrade) {
    setGrade(next);
    setOldPay(NPS_2015[next][0]!);
    setSubstantiveGrade(null);
    clearResults();
  }

  function calculate() {
    setError('');
    try {
      setResults(
        calculateSalary2026AllPhases({
          grade,
          old_pay: oldPay,
          joining_date: isIsoDate(joiningDate) ? joiningDate : null,
          increment_exempt: Boolean(issues.increment_exempt),
          pay_change: issues.pay_change,
          substantive_grade: substantiveGrade,
        }),
      );
      trackSalaryCalculate(grade, oldPay);
      requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: true }));
    } catch (e) {
      setError(e instanceof Error ? e.message : t.calcError);
    }
  }

  function editInputs() {
    scrollRef.current?.scrollTo({ y: Math.max(0, inputsY.current - spacing.sm), animated: true });
  }

  function trBill(draft: NonNullable<typeof trDraft>): SalaryBillPaymentDto {
    return {
      kind: draft.formNo === 15 ? 'tr_form_15' : 'tr_form_13',
      grade,
      old_pay: oldPay,
      months: [...new Set(draft.result.rows.map((row) => row.month))],
      net_total: draft.result.total_net_arrear,
      stamp_duty: draft.stamp,
    };
  }

  function billKey(bill: SalaryBillPaymentDto): string {
    return `${bill.kind}|${bill.grade}|${bill.old_pay}|${[...bill.months].sort().join(',')}`;
  }

  async function confirmTr() {
    if (!trDraft) return;
    if (!trName.trim()) {
      Alert.alert(t.nameRequired);
      return;
    }
    const bill = trBill(trDraft);
    const paid = paidBill?.key === billKey(bill) ? paidBill.tran_id : undefined;
    if (!paid) setPaidBill(null);
    setDownloading(true);
    if (!paid) {
      try {
        const access = await apiFetch<{ data: SalaryBillAccessRecord }>('/salary/access')
          .then((r) => r.data)
          .catch(() => null);
        const covered =
          access && (access.unlimited || access.remaining > 0 || access.free_tr_form === 'available');
        if (!covered) {
          const price = access?.pdf_price ?? 20;
          const confirmOn = Boolean(access?.pay_confirm?.enabled);
          const confirmText =
            confirmOn && access
              ? (locale === 'bn' ? access.pay_confirm.text_bn : access.pay_confirm.text_en).trim()
              : '';
          if (confirmOn && confirmText) {
            const agreed = await new Promise<boolean>((resolve) => {
              Alert.alert(
                'Confirmation',
                confirmText,
                [
                  { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
                  { text: 'I agree', onPress: () => resolve(true) },
                ],
                { cancelable: true, onDismiss: () => resolve(false) },
              );
            });
            if (!agreed) {
              setDownloading(false);
              return;
            }
          }
          const proceed = await new Promise<boolean>((resolve) => {
            Alert.alert(
              'Payment summary',
              `Employee: ${trName.trim()}\nDocument: T.R. Form ${trDraft.formNo}\nNet arrear: ৳ ${formatTaka(
                trDraft.result.total_net_arrear - trDraft.stamp,
              )}\n\nCharge: ৳ ${price}`,
              [
                { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
                { text: `Proceed to Payment · ৳ ${price}`, onPress: () => resolve(true) },
              ],
              { cancelable: true, onDismiss: () => resolve(false) },
            );
          });
          if (!proceed) {
            setDownloading(false);
            return;
          }
          setPaidBill(null);
          const session = await startSslcommerz({
            purpose: 'salary_bill',
            bill: {
              ...bill,
              housing_status: housingStatus,
              hra_area: hraArea,
              substantive_grade: substantiveGrade,
              ...(joiningDate ? { joining_date: joiningDate } : {}),
              employee: trName.trim(),
              designation: trPost.trim(),
              office: trOffice.trim(),
              nid: trNid.trim(),
              operation_code: trOpCode.replace(/\D/g, '').slice(0, 7),
            },
          });
          setPayConfig((prev) => prev ?? { enabled: true, sandbox: session.sandbox });
          setPendingTranId(session.tran_id);
          setGatewayUrl(session.gateway_url);
          return;
        }
      } catch (err) {
        setDownloading(false);
        Alert.alert(err instanceof Error ? err.message : t.calcError);
        return;
      }
    }
    await finishTr(bill, paid);
  }

  async function onGatewayResult(result: SslcommerzResult) {
    setGatewayUrl(null);
    const tranId = result.tranId ?? pendingTranId;
    setPendingTranId(null);
    if (!trDraft || result.status !== 'success' || !tranId) {
      setDownloading(false);
      if (result.status !== 'success') {
        Alert.alert(
          result.status === 'cancelled'
            ? 'Payment was cancelled. No money was taken.'
            : 'The payment did not go through. Please try again.',
        );
      }
      return;
    }
    const tran = await waitForPayment(tranId);
    if (tran?.status !== 'VALID') {
      setDownloading(false);
      Alert.alert(
        tran?.failure_reason ??
          (tran ? 'The payment did not go through. Please try again.' : 'We could not confirm the payment yet. Try downloading again in a minute.'),
      );
      return;
    }
    const bill = trBill(trDraft);
    setPaidBill({ tran_id: tranId, key: billKey(bill) });
    await finishTr(bill, tranId);
  }

  async function finishTr(bill: SalaryBillPaymentDto, paymentTranId?: string) {
    if (!trDraft) return;
    try {
      if (consumedPendingPdf.current !== billKey(bill)) {
        try {
          await apiFetch('/salary/bills', {
            method: 'POST',
            body: JSON.stringify({ ...bill, ...(paymentTranId ? { payment_tran_id: paymentTranId } : {}) }),
          });
        } catch (err) {
          if (!(paymentTranId && err instanceof Error && /not found/i.test(err.message))) throw err;
          setPaidBill(null);
          await apiFetch('/salary/bills', {
            method: 'POST',
            body: JSON.stringify(bill),
          });
        }
        consumedPendingPdf.current = billKey(bill);
      }
      await shareSalaryTrForm({
        formNo: trDraft.formNo,
        result: trDraft.result,
        hraArea,
        stamp: trDraft.stamp,
        tranId: paymentTranId,
        info: {
          employee: trName.trim(),
          designation: trPost.trim(),
          office: trOffice.trim(),
          nid: trNid.trim(),
          operationCode: trOpCode.replace(/\D/g, '').slice(0, 7),
        },
      });
      consumedPendingPdf.current = null;
      if (paymentTranId) setPaidBill(null);
      if (trOpCode.replace(/\D/g, '')) {
        try {
          await apiFetch('/salary/office/operation-code', {
            method: 'PUT',
            body: JSON.stringify({ operation_code: trOpCode.replace(/\D/g, '').slice(0, 7) }),
          });
        } catch {
          // Listed offices cannot save the code; the PDF still uses the typed value.
        }
      }
      setTrDraft(null);
    } catch (err) {
      Alert.alert(err instanceof Error ? err.message : t.calcError);
    } finally {
      setDownloading(false);
    }
  }

  function shareLink() {
    void Share.share({
      title: `${t.title} — ProAssist`,
      message: `${t.heroTitle}\n${webUrl('/salary')}`,
    }).catch(() => {});
  }

  const pickerConfig = (() => {
    switch (picker) {
      case 'grade':
        return {
          title: t.grade,
          value: String(grade),
          options: PAY_GRADES.map((g) => ({ value: String(g), label: gradeLabel(g) })),
          onSelect: (v: string) => onGradeChange(Number(v) as PayGrade),
        };
      case 'oldPay':
        return {
          title: t.basicJune,
          value: String(oldPay),
          options: oldStages.map((amt, i) => ({ value: String(amt), label: `${tk(amt)}${stageSuffix(i)}` })),
          onSelect: (v: string) => update(setOldPay)(Number(v)),
        };
      case 'substantive':
        return {
          title: t.substantive,
          value: substantiveGrade != null ? String(substantiveGrade) : '',
          options: [
            { value: '', label: t.substantiveNA },
            ...substantiveGradeOptions(grade).map((g) => ({ value: String(g), label: `${t.grade} ${num(g)}` })),
          ],
          onSelect: (v: string) => update(setSubstantiveGrade)(v === '' ? null : (Number(v) as SubstantiveGrade)),
        };
      case 'hra':
        return {
          title: t.hraArea,
          value: hraArea,
          options: HRA_AREAS.map((a) => ({ value: a, label: hraAreaText(locale, a) })),
          onSelect: (v: string) => update(setHraArea)(v as HraArea),
        };
      default:
        return null;
    }
  })();

  if (!allowed) {
    return (
      <BookEmpty
        title="Salary On 2026"
        subtitle="This opens when you have access to Salary On 2026 & Calculations."
      />
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <Stack.Screen
        options={{
          title: t.title,
          headerRight: () => (
            <View style={styles.headerRight}>
              <LocaleToggle value={locale} onChange={setLocale} />
              <Pressable onPress={shareLink} hitSlop={10}>
                <Ionicons name="share-social-outline" size={20} color={colors.white} />
              </Pressable>
            </View>
          ),
        }}
      />
      <ScrollView
        ref={scrollRef}
        style={styles.root}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {showArrears || results ? (
          <View style={styles.results}>
            {showArrears ? (
              <SalaryArrearsCard
                locale={locale}
                grade={grade}
                oldPay={oldPay}
                substantiveGrade={substantiveGrade}
                housingStatus={housingStatus}
                hraArea={hraArea}
                joiningDate={joiningDate}
                onJoiningDate={setJoiningDate}
                issues={issues}
                onIssues={setIssues}
                downloading={downloading}
                onDownloadTr={(payload) => {
                  setTrName('');
                  setTrDraft(payload);
                  void apiFetch<{ data: { operation_code?: string } | null }>('/salary/office')
                    .then((res) => {
                      const code = res.data?.operation_code?.trim() ?? '';
                      if (code) setTrOpCode(code);
                    })
                    .catch(() => undefined);
                }}
              />
            ) : null}

            {results ? (
              <>
                <View style={styles.resultHead}>
                  <View style={styles.flex}>
                    <Text style={styles.resultKicker}>{t.summaryTitle}</Text>
                    <Text style={styles.resultSummary}>{t.summarySub(num(grade), tk(oldPay))}</Text>
                  </View>
                  <Pressable onPress={editInputs} style={({ pressed }) => [styles.editBtn, pressed && styles.pressed]}>
                    <Ionicons name="create-outline" size={15} color={GREEN} />
                    <Text style={styles.editBtnText}>{t.editInputs}</Text>
                  </Pressable>
                </View>
                <View style={styles.statGrid}>
                  {results.map((result) => (
                    <Stat
                      key={result.phase}
                      label={t.stageTitle(STAGE_NO[result.phase], num(result.phase_label))}
                      value={tk(result.phase === '2027-07-01' ? result.basic_on_2027_07 ?? result.new_pay : result.new_pay)}
                      emphasize={result.phase === '2026-07-01'}
                    />
                  ))}
                </View>
                <View style={styles.scale}>
                  <Text style={styles.scaleText}>
                    <Text style={styles.bold}>{t.scaleDetails} · {t.nps2015}</Text>
                    {num(oldStages.join('–'))}
                  </Text>
                  <Text style={styles.scaleText}>
                    <Text style={styles.bold}>{t.nps2026}</Text>
                    {num(newStages.join('–'))}
                  </Text>
                </View>
                {results.map((result) => (
                  <StageCard key={result.phase} ctx={ctx} result={result} />
                ))}
                <View style={styles.draft}>
                  <Ionicons name="alert-circle-outline" size={18} color="#92400e" />
                  <Text style={styles.draftText}>{t.draft}</Text>
                </View>
              </>
            ) : null}
          </View>
        ) : null}

        <LinearGradient colors={[GREEN, '#059669', TEAL]} start={{ x: 0, y: 0 }} end={{ x: 1, y: 1 }} style={styles.hero}>
          <Text style={styles.heroKicker}>{t.heroKicker}</Text>
          <Text style={styles.heroTitle}>{t.heroTitle}</Text>
          <View style={styles.heroBadge}>
            <Text style={styles.heroBadgeText}>{t.heroBadge}</Text>
          </View>
          <Text style={styles.heroText}>{t.heroText}</Text>
        </LinearGradient>

        <View style={styles.rules}>
          {t.rules.map((rule, i) => (
            <RichText key={i} segments={rule} style={styles.rule} />
          ))}
        </View>

        <View
          style={styles.inputCard}
          onLayout={(e) => {
            inputsY.current = e.nativeEvent.layout.y;
          }}
        >
          <Text style={styles.kicker}>{t.startHere}</Text>
          <Text style={styles.cardTitle}>{t.currentPay}</Text>

          <SelectField label={t.grade} display={gradeLabel(grade)} onPress={() => setPicker('grade')} />
          {asksJoiningDate(grade, oldPay) ? (
            <TextField
              label={t.joiningDate}
              hint={t.joiningHint}
              value={joiningDate}
              onChangeText={(v) => {
                setJoiningDate(v);
                clearResults();
              }}
              placeholder="2026-03-01"
              autoCapitalize="none"
            />
          ) : null}

          <SelectField
            label={t.basicJune}
            display={`${tk(oldPay)}${oldIdx >= 0 ? stageSuffix(oldIdx) : ''}`}
            onPress={() => setPicker('oldPay')}
          />

          <View style={styles.pills}>
            <Pill label={`${t.grade} ${num(grade)}`} />
            <Pill label={`${num('01-07-26')} · ${num(rate2026)}%`} />
            <Pill label={`${num('01-01-27')} · ${num(rate2027)}%`} />
            {fixed ? <Pill label={t.fixedPay} tone="amber" /> : null}
          </View>

          <View style={styles.scale}>
            <Text style={styles.scaleText}>
              <Text style={styles.bold}>{t.nps2015}</Text>
              {num(oldStages.join('–'))}
            </Text>
            <Text style={styles.scaleText}>
              <Text style={styles.bold}>{t.nps2026}</Text>
              {num(newStages.join('–'))}
            </Text>
          </View>

          <View style={styles.grossBox}>
            {asksSubstantiveGrade(grade) ? (
              <SelectField
                label={t.substantive}
                display={substantiveGrade != null ? `${t.grade} ${num(substantiveGrade)}` : t.substantiveNA}
                hint={t.substantiveHint}
                onPress={() => setPicker('substantive')}
              />
            ) : null}

            <View style={styles.group}>
              <Text style={styles.groupLabel}>{t.housing}</Text>
              <Radio
                label={t.hraEligible}
                selected={housingStatus === 'hra_eligible'}
                onPress={() => update(setHousingStatus)('hra_eligible')}
              />
              <Radio
                label={t.govtAccommodation}
                selected={housingStatus === 'govt_accommodation'}
                onPress={() => update(setHousingStatus)('govt_accommodation')}
              />
            </View>

            {housingStatus === 'hra_eligible' ? (
              <SelectField label={t.hraArea} display={hraAreaText(locale, hraArea)} onPress={() => setPicker('hra')} />
            ) : null}
          </View>

          {error ? <Text style={styles.errorText}>{error}</Text> : null}

          <Pressable
            onPress={() => {
              setShowArrears(true);
              requestAnimationFrame(() => scrollRef.current?.scrollTo({ y: 0, animated: true }));
            }}
            style={({ pressed }) => [styles.primaryBtn, { backgroundColor: '#4338ca' }, pressed && styles.pressed]}
          >
            <Ionicons name="receipt-outline" size={18} color={colors.white} />
            <Text style={styles.primaryBtnText}>{t.calcArrears}</Text>
          </Pressable>
          <Pressable onPress={calculate} style={({ pressed }) => [styles.primaryBtn, pressed && styles.pressed]}>
            <Ionicons name="calculator-outline" size={18} color={colors.white} />
            <Text style={styles.primaryBtnText}>{t.calculate}</Text>
          </Pressable>
        </View>

        {showArrears || results ? (
          <>
            <View style={styles.thanks}>
              <View style={styles.thanksIcon}>
                <Ionicons name="heart-outline" size={24} color="#be123c" />
              </View>
              <Text style={styles.thanksKicker}>{t.thanksKicker}</Text>
              <Text style={styles.thanksTitle}>{t.thanksTitle}</Text>
              <RichText segments={t.thanksText} style={styles.thanksText} />
              <Text style={styles.thanksSign}>{t.thanksSign}</Text>
            </View>

            <Pressable onPress={shareLink} style={({ pressed }) => [styles.shareBtn, pressed && styles.pressed]}>
              <Ionicons name="share-social-outline" size={18} color={GREEN} />
              <Text style={styles.shareBtnText}>{t.share}</Text>
            </Pressable>
          </>
        ) : null}
      </ScrollView>

      <SslcommerzModal url={gatewayUrl} sandbox={payConfig?.sandbox ?? false} onResult={(r) => void onGatewayResult(r)} />
      <Modal
        visible={trDraft != null && gatewayUrl == null}
        transparent
        animationType="fade"
        onRequestClose={() => setTrDraft(null)}
      >
        <Pressable style={styles.backdrop} onPress={() => setTrDraft(null)}>
          <Pressable style={styles.dialog} onPress={() => undefined}>
            <ScrollView
              keyboardShouldPersistTaps="handled"
              bounces={false}
              style={styles.dialogScroll}
              contentContainerStyle={styles.dialogScrollContent}
            >
              <Text style={styles.cardTitle}>{trDraft ? t.trFormDetails(num(trDraft.formNo)) : ''}</Text>
              <Text style={styles.tiny}>{t.printHint}</Text>
              <TextInput value={trName} onChangeText={setTrName} placeholder={t.employeeName} placeholderTextColor={colors.textMuted} style={styles.dialogInput} />
              <TextInput value={trPost} onChangeText={setTrPost} placeholder={t.designation} placeholderTextColor={colors.textMuted} style={styles.dialogInput} />
              <TextInput value={trOffice} onChangeText={setTrOffice} placeholder={t.officeName} placeholderTextColor={colors.textMuted} style={styles.dialogInput} />
              <TextInput
                value={trNid}
                onChangeText={setTrNid}
                placeholder={t.nid}
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                style={styles.dialogInput}
              />
              <TextInput
                value={trOpCode}
                onChangeText={(value) => setTrOpCode(value.replace(/\D/g, '').slice(0, 7))}
                placeholder={t.operationCodePlaceholder}
                placeholderTextColor={colors.textMuted}
                keyboardType="number-pad"
                style={styles.dialogInput}
              />
              <Text style={styles.tiny}>{t.operationCode}</Text>
              <View style={styles.dialogActions}>
                <Pressable style={styles.editBtn} onPress={() => setTrDraft(null)}>
                  <Text style={styles.editBtnText}>Cancel</Text>
                </Pressable>
                <Pressable style={[styles.primaryBtn, styles.dialogSave]} disabled={downloading} onPress={() => void confirmTr()}>
                  {downloading ? <ActivityIndicator color={colors.white} /> : <Text style={styles.primaryBtnText}>{t.downloadNow}</Text>}
                </Pressable>
              </View>
            </ScrollView>
          </Pressable>
        </Pressable>
      </Modal>
      {pickerConfig ? (
        <PickerSheet
          visible
          title={pickerConfig.title}
          options={pickerConfig.options}
          value={pickerConfig.value}
          onSelect={(opt) => {
            pickerConfig.onSelect(opt.value);
            setPicker(null);
          }}
          onClose={() => setPicker(null)}
        />
      ) : null}
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1 },
  root: { flex: 1, backgroundColor: '#f4f7f5' },
  content: { padding: spacing.md, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  pressed: { opacity: 0.75 },
  bold: { fontWeight: '800' },
  headerRight: { flexDirection: 'row', alignItems: 'center', gap: 12 },

  results: { gap: spacing.md },
  resultHead: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    padding: spacing.md,
  },
  resultKicker: { fontSize: 11, fontWeight: '800', letterSpacing: 1, color: GREEN },
  resultSummary: { fontSize: 14, fontWeight: '600', color: colors.text, marginTop: 2 },
  editBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderWidth: 1,
    borderColor: '#6ee7b7',
    borderRadius: 999,
    paddingHorizontal: 10,
    paddingVertical: 6,
  },
  editBtnText: { color: GREEN, fontWeight: '700', fontSize: 12 },

  hero: { borderRadius: 18, padding: spacing.lg, alignItems: 'center', gap: spacing.sm },
  heroKicker: { color: '#d1fae5', fontSize: 11, fontWeight: '700', letterSpacing: 2 },
  heroTitle: { color: colors.white, fontSize: 21, fontWeight: '800', textAlign: 'center', lineHeight: 30 },
  heroBadge: { backgroundColor: '#a7f3d0', borderRadius: 999, paddingHorizontal: 14, paddingVertical: 5 },
  heroBadgeText: { color: '#022c22', fontWeight: '800', fontSize: 13 },
  heroText: { color: '#ecfdf5', fontSize: 13, textAlign: 'center', lineHeight: 20 },

  rules: {
    backgroundColor: colors.surface,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: '#a7f3d0',
    padding: spacing.md,
    gap: 6,
  },
  rule: { fontSize: 13, lineHeight: 20, color: '#064e3b' },

  inputCard: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    padding: spacing.md,
    gap: spacing.md,
  },
  kicker: { fontSize: 11, fontWeight: '700', letterSpacing: 1, color: colors.textMuted },
  cardTitle: { fontSize: 16, fontWeight: '700', color: colors.text, marginTop: -8 },
  pills: { flexDirection: 'row', flexWrap: 'wrap', gap: 6 },
  pill: { borderWidth: 1, borderColor: colors.border, borderRadius: 999, paddingHorizontal: 10, paddingVertical: 4 },
  pillAmber: { backgroundColor: '#fef3c7', borderColor: '#fcd34d' },
  pillText: { fontSize: 12, fontWeight: '600', color: colors.text },
  pillTextAmber: { color: '#78350f' },
  scale: {
    borderWidth: 1,
    borderStyle: 'dashed',
    borderColor: colors.border,
    borderRadius: 10,
    padding: spacing.sm,
    gap: 4,
    backgroundColor: '#f8fafc',
  },
  scaleText: { fontSize: 12, color: colors.textMuted, lineHeight: 18 },

  grossBox: {
    borderWidth: 1,
    borderColor: '#99f6e4',
    backgroundColor: '#f0fdfa',
    borderRadius: 14,
    padding: spacing.md,
    gap: spacing.md,
  },
  group: { gap: 4 },
  groupLabel: { fontSize: 14, fontWeight: '600', color: colors.text, marginBottom: 2 },
  radio: { flexDirection: 'row', alignItems: 'flex-start', gap: 8, paddingVertical: 5 },
  radioText: { flex: 1, fontSize: 14, color: colors.text, lineHeight: 20 },
  radioTextOn: { fontWeight: '600', color: '#134e4a' },
  grossNote: { fontSize: 12, lineHeight: 19, color: '#134e4a' },
  errorText: { color: colors.error, fontSize: 13 },

  primaryBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    backgroundColor: GREEN,
    borderRadius: 12,
    paddingVertical: 14,
  },
  primaryBtnText: { color: colors.white, fontWeight: '700', fontSize: 15 },
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.45)', justifyContent: 'center', padding: spacing.lg },
  dialog: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    maxHeight: '90%',
    overflow: 'hidden',
  },
  dialogScroll: { maxHeight: '100%' },
  dialogScrollContent: { padding: spacing.md, gap: 8, paddingBottom: spacing.lg },
  dialogInput: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 10,
    paddingHorizontal: 12,
    paddingVertical: 10,
    fontSize: 15,
    color: colors.text,
  },
  dialogActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 8 },
  dialogSave: { paddingHorizontal: 16, paddingVertical: 10 },

  card: {
    backgroundColor: colors.surface,
    borderRadius: 16,
    borderWidth: 1,
    borderColor: colors.border,
    overflow: 'hidden',
  },
  cardBar: {
    paddingHorizontal: spacing.md,
    paddingVertical: 10,
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 8,
  },
  cardBarColumn: { flexDirection: 'column', alignItems: 'flex-start', gap: 2 },
  cardBarTitle: { color: colors.white, fontWeight: '800', fontSize: 14 },
  cardBarSub: { color: 'rgba(255,255,255,0.88)', fontSize: 12 },
  cardBody: { padding: spacing.md, gap: spacing.sm },

  statGrid: { flexDirection: 'row', gap: spacing.sm },
  stat: {
    flex: 1,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: '#f8fafc',
    borderRadius: 12,
    padding: spacing.sm,
    gap: 2,
  },
  statEm: { borderColor: '#6ee7b7', backgroundColor: '#ecfdf5' },
  statViolet: { borderColor: '#ddd6fe', backgroundColor: '#f5f3ff' },
  statAmber: { borderColor: '#fde68a', backgroundColor: '#fffbeb' },
  statLabel: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, textTransform: 'uppercase' },
  statValue: { fontSize: 16, fontWeight: '700', color: colors.text },
  statValueEm: { fontSize: 22, color: '#064e3b' },
  stage3Row: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },

  steps: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  stepRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  stepNo: { width: 24, height: 24, borderRadius: 12, alignItems: 'center', justifyContent: 'center' },
  stepNoText: { fontSize: 12, fontWeight: '800' },
  stepLabel: { fontSize: 13, color: colors.text, lineHeight: 19 },
  stepCalc: { fontSize: 11, color: '#475569', fontFamily: MONO, marginTop: 2 },
  stepAmount: { fontSize: 13, fontWeight: '700', color: colors.text, fontFamily: MONO },
  tiny: { fontSize: 11, color: colors.textMuted, lineHeight: 16 },
  warnText: { fontSize: 12, color: '#92400e' },

  summary: {
    borderWidth: 1,
    borderColor: '#99f6e4',
    backgroundColor: '#f0fdfa',
    borderRadius: 12,
    padding: spacing.sm,
    gap: spacing.sm,
  },
  summaryRow: { flexDirection: 'row', gap: spacing.sm },
  summaryBox: {
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.surface,
    borderRadius: 10,
    padding: spacing.sm,
    gap: 2,
  },
  summaryTeal: { borderColor: '#5eead4', backgroundColor: '#ccfbf1' },
  summaryGreen: { borderColor: '#6ee7b7', backgroundColor: '#d1fae5' },
  summaryRose: { borderColor: '#fecdd3', backgroundColor: '#fff1f2' },
  summarySlate: { borderColor: '#cbd5e1', backgroundColor: '#f1f5f9' },
  summaryValue: { fontSize: 16, fontWeight: '800', color: colors.text, fontFamily: MONO },

  table: { borderWidth: 1, borderColor: colors.border, borderRadius: 12, overflow: 'hidden' },
  tableHead: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: spacing.sm, paddingVertical: 8 },
  tableHeadText: { fontSize: 10, fontWeight: '700', letterSpacing: 0.5, color: colors.textMuted, textTransform: 'uppercase' },
  tableRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: spacing.sm,
    padding: spacing.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: colors.border,
  },
  tableRowMuted: { backgroundColor: '#f8fafc' },
  totalRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.sm,
    backgroundColor: '#ccfbf1',
    borderWidth: 1,
    borderColor: '#5eead4',
    borderRadius: 12,
    padding: spacing.sm,
  },
  totalLabel: { flex: 1, fontSize: 13, fontWeight: '800', color: '#042f2e' },
  totalValue: { fontSize: 18, fontWeight: '800', color: '#134e4a', fontFamily: MONO },

  draft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    backgroundColor: '#fffbeb',
    borderWidth: 1,
    borderColor: '#fcd34d',
    borderRadius: 12,
    padding: spacing.md,
  },
  draftText: { flex: 1, fontSize: 14, fontWeight: '700', color: '#78350f', lineHeight: 21 },

  thanks: {
    backgroundColor: '#fff1f2',
    borderWidth: 1,
    borderColor: '#fecdd3',
    borderRadius: 18,
    padding: spacing.lg,
    alignItems: 'center',
    gap: spacing.sm,
  },
  thanksIcon: {
    width: 48,
    height: 48,
    borderRadius: 24,
    backgroundColor: '#ffe4e6',
    alignItems: 'center',
    justifyContent: 'center',
  },
  thanksKicker: { fontSize: 11, fontWeight: '800', letterSpacing: 2, color: '#be123c' },
  thanksTitle: { fontSize: 19, fontWeight: '800', color: colors.text, textAlign: 'center' },
  thanksText: { fontSize: 14, lineHeight: 22, color: '#334155', textAlign: 'center' },
  thanksSign: { fontSize: 13, fontWeight: '600', fontStyle: 'italic', color: '#9f1239' },

  shareBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1,
    borderColor: '#6ee7b7',
    backgroundColor: colors.surface,
    borderRadius: 12,
    paddingVertical: 12,
  },
  shareBtnText: { color: GREEN, fontWeight: '700', fontSize: 14 },
});
