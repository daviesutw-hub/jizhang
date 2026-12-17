import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { usePalette, type FinancePalette } from "@/components/finance-ui";
import { appendDecimal, appendDigit, appendOperator, evaluateExpression, toggleLastSign } from "@/lib/money-calculator";
import { useThemeContext } from "@/lib/theme-provider";

type CustomCalculatorProps = {
  initialValue?: string;
  allowNegative: boolean;
  onCancel: () => void;
  onConfirm: (value: string) => void;
};

type CalculatorKey = {
  label: string;
  value: string;
  tone?: "utility" | "operator" | "equals";
  icon?: "backspace-outline";
};

const keyRows: CalculatorKey[][] = [
  [
    { label: "AC", value: "clear", tone: "utility" },
    { label: "+/−", value: "sign", tone: "utility" },
    { label: "÷", value: "/", tone: "operator" },
    { label: "刪除", value: "backspace", tone: "utility", icon: "backspace-outline" },
  ],
  [
    { label: "7", value: "7" },
    { label: "8", value: "8" },
    { label: "9", value: "9" },
    { label: "×", value: "*", tone: "operator" },
  ],
  [
    { label: "4", value: "4" },
    { label: "5", value: "5" },
    { label: "6", value: "6" },
    { label: "−", value: "-", tone: "operator" },
  ],
  [
    { label: "1", value: "1" },
    { label: "2", value: "2" },
    { label: "3", value: "3" },
    { label: "+", value: "+", tone: "operator" },
  ],
  [
    { label: "00", value: "00" },
    { label: "0", value: "0" },
    { label: ".", value: "." },
    { label: "=", value: "equals", tone: "equals" },
  ],
];

function formatResult(value: number) {
  return new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 2 }).format(value);
}

export function CustomCalculator({ initialValue = "", allowNegative, onCancel, onConfirm }: CustomCalculatorProps) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const [expression, setExpression] = useState(initialValue || "0");
  const result = useMemo(() => evaluateExpression(expression), [expression]);
  const canConfirm = result !== null && result !== 0 && (allowNegative || result > 0);

  const handleKey = (key: CalculatorKey) => {
    if (key.value === "clear") {
      setExpression("0");
      return;
    }
    if (key.value === "backspace") {
      setExpression((current) => current.length <= 1 ? "0" : current.slice(0, -1));
      return;
    }
    if (key.value === "sign") {
      if (allowNegative) setExpression((current) => toggleLastSign(current));
      return;
    }
    if (key.value === "equals") {
      if (result !== null) setExpression(String(result));
      return;
    }
    if (/^\d+$/.test(key.value)) {
      setExpression((current) => current.length >= 20 ? current : appendDigit(current, key.value));
      return;
    }
    if (key.value === ".") {
      setExpression((current) => appendDecimal(current));
      return;
    }
    setExpression((current) => appendOperator(current, key.value, allowNegative));
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onCancel} style={({ pressed }) => [styles.backButton, pressed && styles.pressed]} accessibilityRole="button" accessibilityLabel="返回記帳表單">
          <Ionicons name="arrow-back" size={19} color={palette.ink} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.kicker}>ZHANGXU CALCULATOR</Text>
          <Text style={styles.title}>金額計算器</Text>
        </View>
        <View style={styles.brandMark}><Text style={styles.brandMarkText}>序</Text></View>
      </View>

      <View style={styles.displayCard}>
        <Text style={styles.expressionLabel}>輸入算式</Text>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.expression}>
          {expression.replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−")}
        </Text>
        <View style={styles.resultRow}>
          <Text style={styles.resultCaption}>計算結果・新台幣</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={styles.resultValue}>
            {result === null ? "—" : `$${formatResult(result)}`}
          </Text>
        </View>
      </View>

      <View style={styles.keypad}>
        {keyRows.flatMap((row, rowIndex) => row.map((key) => (
          <Pressable
            key={`${rowIndex}-${key.value}`}
            onPress={() => handleKey(key)}
            style={({ pressed }) => [
              styles.key,
              key.tone === "utility" && styles.keyUtility,
              key.tone === "operator" && styles.keyOperator,
              key.tone === "equals" && styles.keyEquals,
              pressed && styles.keyPressed,
            ]}
            accessibilityRole="button"
            accessibilityLabel={key.icon ? "刪除一位" : key.label === "AC" ? "全部清除" : key.label}
          >
            {key.icon ? (
              <Ionicons name={key.icon} size={18} color={palette.inkSoft} />
            ) : (
              <Text style={[
                styles.keyText,
                key.tone === "utility" && styles.utilityText,
                key.tone === "operator" && styles.operatorText,
                key.tone === "equals" && styles.equalsText,
              ]}>{key.label}</Text>
            )}
          </Pressable>
        ))) }
      </View>

      <View style={styles.keypadHint}>
        <Ionicons name="lock-closed-outline" size={12} color={palette.muted} />
        <Text style={styles.hintText}>有序記帳內建計算器 · 不會叫出手機系統鍵盤</Text>
      </View>
      <Pressable
        disabled={!canConfirm}
        onPress={() => result !== null && onConfirm(String(result))}
        style={({ pressed }) => [styles.confirmButton, !canConfirm && styles.confirmDisabled, pressed && canConfirm && styles.confirmPressed]}
      >
        <Text style={[styles.confirmText, isDark && !canConfirm && styles.confirmDisabledText]}>{canConfirm ? `使用 $${formatResult(result as number)}` : "請輸入有效金額"}</Text>
        <Ionicons name="arrow-forward" size={18} color={isDark ? (canConfirm ? palette.primaryText : palette.muted) : palette.paper} />
      </Pressable>
      {allowNegative ? <Text style={styles.negativeHint}>股票損益可用 +/− 記錄獲利或虧損。</Text> : null}
    </View>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
    container: { gap: 12, paddingBottom: 10 },
    header: { flexDirection: "row", alignItems: "center", gap: 11 },
    backButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: palette.neutralSurface, alignItems: "center", justifyContent: "center" },
    headerCopy: { flex: 1 },
    kicker: { color: palette.gold, fontSize: 8, fontWeight: "900", letterSpacing: 1.2, marginBottom: 3 },
    title: { color: palette.ink, fontSize: 20, fontWeight: "900", letterSpacing: -0.4 },
    brandMark: { width: 36, height: 36, borderRadius: 12, backgroundColor: isDark ? palette.primary : palette.ink, alignItems: "center", justifyContent: "center" },
    brandMarkText: { color: palette.gold, fontSize: 16, fontFamily: "serif", fontWeight: "900" },
    displayCard: { minHeight: 134, paddingHorizontal: 16, paddingVertical: 14, borderRadius: 20, backgroundColor: isDark ? palette.primary : palette.card, borderWidth: 1, borderColor: isDark ? palette.primary : palette.border, justifyContent: "space-between" },
    expressionLabel: { color: isDark ? palette.primaryMuted : palette.muted, fontSize: 10, fontWeight: "700", letterSpacing: 0.4 },
    expression: { color: isDark ? palette.primaryText : palette.ink, fontSize: 29, fontWeight: "700", letterSpacing: -0.5, textAlign: "right", marginVertical: 3 },
    resultRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.line, paddingTop: 8, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between", gap: 12 },
    resultCaption: { color: isDark ? palette.primaryMuted : palette.muted, fontSize: 9, fontWeight: "700" },
    resultValue: { color: palette.goldText, fontSize: 21, fontWeight: "900", letterSpacing: -0.3 },
    keypad: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between" },
    key: { width: "23%", height: 48, borderRadius: 15, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" },
    keyUtility: { backgroundColor: palette.neutralSurface, borderColor: palette.neutralBorder },
    keyOperator: { backgroundColor: palette.goldSoft, borderColor: palette.goldBorder },
    keyEquals: { backgroundColor: palette.gold, borderColor: palette.gold },
    keyText: { color: palette.ink, fontSize: 19, fontWeight: "800" },
    utilityText: { color: palette.inkSoft, fontSize: 13, fontWeight: "900" },
    operatorText: { color: palette.goldText, fontSize: 20, fontWeight: "900" },
    equalsText: { color: isDark ? palette.primaryText : "#FFFFFF", fontSize: 21, fontWeight: "900" },
    keyPressed: { opacity: 0.72, transform: [{ scale: 0.96 }] },
    keypadHint: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 5, paddingTop: 1 },
    hintText: { color: palette.muted, fontSize: 9, fontWeight: "700" },
    confirmButton: { minHeight: 50, borderRadius: 16, backgroundColor: isDark ? palette.primary : palette.teal, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    confirmDisabled: { backgroundColor: isDark ? palette.neutralBorder : "#A8A197" },
    confirmPressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
    confirmText: { color: isDark ? palette.primaryText : "#FFFFFF", fontSize: 14, fontWeight: "900" },
    confirmDisabledText: { color: palette.muted },
    negativeHint: { color: palette.rose, fontSize: 9, textAlign: "center", fontWeight: "700", marginTop: -4 },
    pressed: { opacity: 0.75 },
  });
}
