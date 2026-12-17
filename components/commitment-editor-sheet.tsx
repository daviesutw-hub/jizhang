import Ionicons from "@/components/finance-icon";
import { useEffect, useMemo, useState } from "react";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { CustomCalculator } from "@/components/custom-calculator";
import { fonts, formatMoney, type FinancePalette, usePalette } from "@/components/finance-ui";
import type { Installment, Subscription } from "@/lib/finance-data";
import { useThemeContext } from "@/lib/theme-provider";

type Kind = "installment" | "subscription";
type InstallmentDraft = Omit<Installment, "id">;
type SubscriptionDraft = Omit<Subscription, "id">;
type Props = {
  visible: boolean;
  kind: Kind;
  installment?: Installment;
  subscription?: Subscription;
  onClose: () => void;
  onSaveInstallment: (value: InstallmentDraft) => void;
  onSaveSubscription: (value: SubscriptionDraft) => void;
  onDelete?: () => void;
};

type StepperProps = { label: string; value: number; min: number; max: number; onChange: (value: number) => void };

function Stepper({ label, value, min, max, onChange }: StepperProps) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  return (
    <View style={styles.stepperRow}>
      <Text style={styles.fieldLabel}>{label}</Text>
      <View style={styles.stepper}>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}減少`} onPress={() => onChange(Math.max(min, value - 1))} style={styles.stepButton}><Ionicons name="remove" size={17} color={palette.ink} /></Pressable>
        <Text style={styles.stepValue}>{value}</Text>
        <Pressable accessibilityRole="button" accessibilityLabel={`${label}增加`} onPress={() => onChange(Math.min(max, value + 1))} style={styles.stepButton}><Ionicons name="add" size={17} color={palette.ink} /></Pressable>
      </View>
    </View>
  );
}

export function CommitmentEditorSheet({ visible, kind, installment, subscription, onClose, onSaveInstallment, onSaveSubscription, onDelete }: Props) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const [title, setTitle] = useState("");
  const [merchant, setMerchant] = useState("");
  const [total, setTotal] = useState("");
  const [monthlyAmount, setMonthlyAmount] = useState("");
  const [subscriptionAmount, setSubscriptionAmount] = useState("");
  const [paid, setPaid] = useState(0);
  const [totalTerms, setTotalTerms] = useState(12);
  const [dueDay, setDueDay] = useState(1);
  const [calculatorField, setCalculatorField] = useState<"total" | "monthly" | "subscription" | null>(null);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!visible) return;
    setTitle(kind === "installment" ? installment?.title ?? "" : subscription?.title ?? "");
    setMerchant(installment?.merchant ?? "");
    setTotal(installment ? String(installment.total) : "");
    setMonthlyAmount(installment ? String(installment.monthlyAmount) : "");
    setSubscriptionAmount(subscription ? String(subscription.amount) : "");
    setPaid(installment?.paid ?? 0);
    setTotalTerms(installment?.totalTerms ?? 12);
    setDueDay(kind === "installment" ? installment?.dueDay ?? 1 : subscription?.dueDay ?? 1);
    setError("");
    setCalculatorField(null);
  }, [visible, kind, installment, subscription]);

  const calculatorValue = calculatorField === "total" ? total : calculatorField === "monthly" ? monthlyAmount : calculatorField === "subscription" ? subscriptionAmount : "";

  const save = () => {
    if (!title.trim()) { setError("請填寫項目名稱。"); return; }
    if (kind === "installment") {
      const totalValue = Number(total);
      const monthlyValue = Number(monthlyAmount);
      if (totalValue <= 0 || monthlyValue <= 0) { setError("請用計算器輸入總額與每期金額。"); return; }
      onSaveInstallment({ title: title.trim(), merchant: merchant.trim() || title.trim(), total: totalValue, monthlyAmount: monthlyValue, paid: Math.min(paid, totalTerms), totalTerms, dueDay });
    } else {
      const amount = Number(subscriptionAmount);
      if (amount <= 0) { setError("請用計算器輸入每月金額。"); return; }
      onSaveSubscription({ title: title.trim(), cycle: `每月 ${dueDay} 日`, amount, dueDay, accent: subscription?.accent ?? "#2F766D" });
    }
    onClose();
  };

  const openCalculator = (field: "total" | "monthly" | "subscription") => {
    setError("");
    setCalculatorField(field);
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={styles.keyboard}>
          <View style={styles.sheet}>
            <View style={styles.handle} />
            {calculatorField ? (
              <CustomCalculator
                initialValue={calculatorValue}
                allowNegative={false}
                onCancel={() => setCalculatorField(null)}
                onConfirm={(value) => {
                  if (calculatorField === "total") setTotal(value);
                  else if (calculatorField === "monthly") setMonthlyAmount(value);
                  else setSubscriptionAmount(value);
                  setCalculatorField(null);
                  setError("");
                }}
              />
            ) : (
              <>
                <View style={styles.header}>
                  <Pressable onPress={onClose} style={styles.close} accessibilityLabel="關閉"><Text style={styles.closeText}>取消</Text></Pressable>
                  <Text style={styles.title}>{(kind === "installment" ? installment : subscription) ? "編輯" : "新增"}{kind === "installment" ? "分期" : "訂閱"}</Text>
                  <View style={styles.close} />
                </View>
                <ScrollView keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false} contentContainerStyle={styles.form}>
                  <Text style={styles.fieldLabel}>項目名稱</Text>
                  <TextInput value={title} onChangeText={setTitle} placeholder={kind === "installment" ? "例如：相機鏡頭" : "例如：Adobe Creative Cloud"} placeholderTextColor={palette.muted} style={styles.input} />
                  {kind === "installment" ? <>
                    <Text style={styles.fieldLabel}>商家／用途</Text>
                    <TextInput value={merchant} onChangeText={setMerchant} placeholder="例如：攝影器材" placeholderTextColor={palette.muted} style={styles.input} />
                    <Text style={styles.fieldLabel}>分期總額</Text>
                    <Pressable onPress={() => openCalculator("total")} style={styles.amountField}><Text style={styles.amountValue}>{total ? formatMoney(Number(total)) : "點一下輸入"}</Text><Ionicons name="chevron-forward" size={16} color={palette.muted} /></Pressable>
                    <Text style={styles.fieldLabel}>每期金額</Text>
                    <Pressable onPress={() => openCalculator("monthly")} style={styles.amountField}><Text style={styles.amountValue}>{monthlyAmount ? formatMoney(Number(monthlyAmount)) : "點一下輸入"}</Text><Ionicons name="chevron-forward" size={16} color={palette.muted} /></Pressable>
                    <Stepper label="總期數" value={totalTerms} min={1} max={120} onChange={(value) => { setTotalTerms(value); setPaid((current) => Math.min(current, value)); }} />
                    <Stepper label="已繳期數" value={paid} min={0} max={totalTerms} onChange={setPaid} />
                  </> : <>
                    <Text style={styles.fieldLabel}>每月金額</Text>
                    <Pressable onPress={() => openCalculator("subscription")} style={styles.amountField}><Text style={styles.amountValue}>{subscriptionAmount ? formatMoney(Number(subscriptionAmount)) : "點一下輸入"}</Text><Ionicons name="chevron-forward" size={16} color={palette.muted} /></Pressable>
                  </>}
                  <Stepper label="每月扣款日" value={dueDay} min={1} max={31} onChange={setDueDay} />
                  {error ? <Text style={styles.error}>{error}</Text> : null}
                  <Pressable onPress={save} style={styles.saveButton}><Text style={styles.saveText}>儲存</Text></Pressable>
                  {onDelete && (kind === "installment" ? installment : subscription) ? <Pressable onPress={onDelete} style={styles.deleteButton}><Text style={styles.deleteText}>刪除這個{kind === "installment" ? "分期" : "訂閱"}</Text></Pressable> : null}
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function createStyles(palette: FinancePalette, _isDark: boolean) {
  return StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(44,36,30,0.32)", justifyContent: "flex-end" },
  keyboard: { width: "100%", maxWidth: 520, alignSelf: "center" },
  sheet: { maxHeight: "94dvh" as unknown as number, backgroundColor: palette.paper, borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" as unknown as number },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 4, backgroundColor: palette.neutralBorder, marginTop: 8, marginBottom: 6 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, marginBottom: 8 },
  title: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600" },
  close: { minWidth: 56, minHeight: 44, justifyContent: "center" },
  closeText: { color: palette.inkSoft, fontSize: 16 },
  form: { paddingBottom: 8 },
  fieldLabel: { color: palette.muted, fontSize: 14, marginTop: 12, marginBottom: 8 },
  input: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card, color: palette.ink, fontSize: 16, paddingHorizontal: 14 },
  amountField: { height: 48, borderRadius: 12, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 14 },
  amountValue: { color: palette.ink, fontSize: 17, fontFamily: fonts.serif, fontWeight: "600" },
  stepperRow: { minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.border },
  stepper: { flexDirection: "row", alignItems: "center", gap: 12 },
  stepButton: { width: 40, height: 40, borderRadius: 20, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" },
  stepValue: { width: 32, textAlign: "center", color: palette.ink, fontSize: 17, fontFamily: fonts.serif, fontWeight: "600" },
  helper: { color: palette.muted, fontSize: 13, lineHeight: 19, marginTop: 12 },
  error: { color: palette.errorText, fontSize: 14, marginTop: 10 },
  saveButton: { minHeight: 52, borderRadius: 14, backgroundColor: palette.primary, justifyContent: "center", alignItems: "center", marginTop: 20 },
  saveText: { color: palette.primaryText, fontSize: 16, fontWeight: "600" },
  deleteButton: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 8 },
  deleteText: { color: palette.rose, fontSize: 15 },
  });
}
