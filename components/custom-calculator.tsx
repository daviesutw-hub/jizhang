import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, tabularNums, usePalette, type FinancePalette } from "@/components/finance-ui";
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
  return new Intl.NumberFormat("zh-TW", { maximumFractionDigits: 2 }).format(Math.abs(value));
}
function money(value: number) {
  return `${value < 0 ? "−" : ""}$${formatResult(value)}`;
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
          <Ionicons name="chevron-back" size={24} color={palette.ink} />
        </Pressable>
        <Text style={styles.title}>輸入金額</Text>
        <View style={styles.backButton} />
      </View>

      <View style={styles.displayCard}>
        <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.5} style={styles.expression}>
          {expression.replace(/\*/g, "×").replace(/\//g, "÷").replace(/-/g, "−")}
        </Text>
        <View style={styles.resultRow}>
          <Text style={styles.resultCaption}>結果</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit minimumFontScale={0.65} style={styles.resultValue}>
            {result === null ? "—" : money(result)}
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

      <Pressable
        disabled={!canConfirm}
        onPress={() => result !== null && onConfirm(String(result))}
        style={({ pressed }) => [styles.confirmButton, !canConfirm && styles.confirmDisabled, pressed && canConfirm && styles.confirmPressed]}
      >
        <Text style={[styles.confirmText, isDark && !canConfirm && styles.confirmDisabledText]}>{canConfirm ? `確定 ${money(result as number)}` : "請輸入金額"}</Text>
      </Pressable>
      {allowNegative ? <Text style={styles.negativeHint}>虧損可按 +/− 輸入負數。</Text> : null}
    </View>
  );
}

function createStyles(palette: FinancePalette, _isDark: boolean) {
  return StyleSheet.create({
    container: { gap: 12, paddingBottom: 4 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48 },
    backButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    title: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600" },
    displayCard: { paddingHorizontal: 18, paddingVertical: 16, borderRadius: 18, backgroundColor: palette.card, gap: 8 },
    expression: { color: palette.ink, fontFamily: fonts.serif, fontSize: 34, fontWeight: "600", textAlign: "right", ...tabularNums },
    resultRow: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border, paddingTop: 8, flexDirection: "row", alignItems: "center", justifyContent: "space-between", gap: 12 },
    resultCaption: { color: palette.muted, fontSize: 13 },
    resultValue: { color: palette.inkSoft, fontSize: 18, ...tabularNums },
    keypad: { flexDirection: "row", flexWrap: "wrap", gap: 8, justifyContent: "space-between" },
    key: { width: "23.2%", height: 54, borderRadius: 14, backgroundColor: palette.card, alignItems: "center", justifyContent: "center" },
    keyUtility: { backgroundColor: palette.neutralSurface },
    keyOperator: { backgroundColor: palette.goldSoft },
    keyEquals: { backgroundColor: palette.goldSoft },
    keyText: { color: palette.ink, fontSize: 22, ...tabularNums },
    utilityText: { color: palette.inkSoft, fontSize: 16 },
    operatorText: { color: palette.primary, fontSize: 22 },
    equalsText: { color: palette.primary, fontSize: 22 },
    keyPressed: { opacity: 0.6 },
    confirmButton: { minHeight: 52, borderRadius: 14, backgroundColor: palette.primary, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    confirmDisabled: { backgroundColor: palette.neutralBorder },
    confirmPressed: { opacity: 0.8 },
    confirmText: { color: palette.primaryText, fontSize: 16, fontWeight: "600" },
    confirmDisabledText: { color: palette.primaryText },
    negativeHint: { color: palette.muted, fontSize: 12, textAlign: "center" },
    pressed: { opacity: 0.6 },
  });
}
