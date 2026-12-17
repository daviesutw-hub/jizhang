import Ionicons from "@/components/finance-icon";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "@/lib/web-router";
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { CalendarDatePicker } from "@/components/calendar-date-picker";
import { CustomCalculator } from "@/components/custom-calculator";
import { formatMoney, type FinancePalette, usePalette } from "@/components/finance-ui";
import { entryMeta, monthKey, type EntryType, type FinanceEntry } from "@/lib/finance-data";
import { useThemeContext } from "@/lib/theme-provider";
import { entryTypeOrder, useFinance, type EntryDraft } from "@/lib/finance-store";

type QuickEntrySheetProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (entry: EntryDraft) => void;
  entry?: FinanceEntry;
};

const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
const categorySuggestions: Record<EntryType, string[]> = {
  freelance: ["接案收入", "薪資", "其他收入"],
  "stock-profit": ["已實現損益", "股票獲利", "股票虧損"],
  "stock-withdrawal": ["投資提領", "轉入生活帳戶"],
  expense: ["餐飲", "交通", "居住", "工作", "購物", "其他"],
};

function todayDateValue() {
  const today = new Date();
  const year = today.getFullYear();
  const month = String(today.getMonth() + 1).padStart(2, "0");
  const day = String(today.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function dateLabel(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return `${month} 月 ${day} 日・星期${weekdays[date.getDay()]}`;
}

export function QuickEntrySheet({ visible, onClose, onSave, entry }: QuickEntrySheetProps) {
  const palette = usePalette();
  const { entries } = useFinance();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const router = useRouter();
  const isEditing = Boolean(entry);
  const [type, setType] = useState<EntryType>("expense");
  const [category, setCategory] = useState(entryMeta.expense.defaultCategory);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayDateValue());
  const [calculatorVisible, setCalculatorVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const existingMonthlyStockProfit = !isEditing && type === "stock-profit"
    ? entries.find((item) => item.type === "stock-profit" && monthKey(item.date) === monthKey(date))
    : undefined;

  useEffect(() => {
    if (!visible) return;
    if (entry) {
      setType(entry.type);
      setCategory(entry.category);
      setTitle(entry.title);
      setAmount(String(entry.amount));
      setDate(entry.date);
    } else {
      setType("expense");
      setCategory(entryMeta.expense.defaultCategory);
      setTitle("");
      setAmount("");
      setDate(todayDateValue());
    }
    setCalculatorVisible(false);
    setDatePickerVisible(false);
  }, [entry, visible]);

  const save = () => {
    const numericAmount = Number(amount);
    const [year, month, day] = date.split("-").map(Number);
    const dateValue = new Date(year, month - 1, day);
    const validDate = /^\d{4}-\d{2}-\d{2}$/.test(date)
      && dateValue.getFullYear() === year
      && dateValue.getMonth() === month - 1
      && dateValue.getDate() === day;
    if (!numericAmount || !validDate || !category.trim()) return;
    const normalizedCategory = category.trim();
    const draft: EntryDraft = {
      type,
      title: title.trim() || normalizedCategory,
      category: normalizedCategory,
      amount: type === "stock-profit" && normalizedCategory === "股票虧損" ? -Math.abs(numericAmount) : numericAmount,
      date,
      ...(entry?.note !== undefined ? { note: entry.note } : {}),
    };
    onSave(draft);
    onClose();
    router.replace({ pathname: "/ledger", params: { month: date.slice(0, 7) } });
  };

  const isStockLoss = type === "stock-profit" && category.trim() === "股票虧損";
  const amountLabel = amount
    ? formatMoney(isStockLoss ? -Math.abs(Number(amount)) : Number(amount))
    : "點擊開啟計算器";

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={onClose} accessibilityLabel="關閉記帳視窗" />
        <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : "height"} style={styles.keyboard}>
          <View style={[styles.sheet, calculatorVisible && styles.calculatorSheet, datePickerVisible && styles.calendarSheet]}>
            {calculatorVisible ? (
              <>
                <View style={styles.handle} />
                <CustomCalculator
                  initialValue={amount}
                  allowNegative={type === "stock-profit"}
                  onCancel={() => setCalculatorVisible(false)}
                  onConfirm={(value) => {
                    setAmount(value);
                    setCalculatorVisible(false);
                  }}
                />
              </>
            ) : datePickerVisible ? (
              <>
                <View style={styles.handle} />
                <CalendarDatePicker
                  value={date}
                  onSelect={(value) => {
                    setDate(value);
                    setDatePickerVisible(false);
                  }}
                  onCancel={() => setDatePickerVisible(false)}
                />
              </>
            ) : (
              <>
                <View style={styles.handle} />
                <ScrollView style={styles.formScroller} contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                  <View>
                    <Text style={styles.kicker}>{isEditing ? "編輯帳目" : "快速記帳"}</Text>
                    <Text style={styles.title}>{isEditing ? "編輯帳目" : "這筆錢，屬於哪一種？"}</Text>
                  </View>
                  <Pressable onPress={onClose} hitSlop={8} style={styles.closeButton} accessibilityLabel="關閉">
                    <Ionicons name="close" size={20} color={palette.ink} />
                  </Pressable>
                </View>

                <View style={styles.typeGrid}>
                  {entryTypeOrder.map((item) => {
                    const meta = entryMeta[item];
                    const tone = !isDark ? meta : item === "freelance"
                      ? { accent: palette.teal, soft: palette.greenSoft }
                      : item === "stock-profit"
                        ? { accent: palette.goldText, soft: palette.goldSoft }
                        : item === "stock-withdrawal"
                          ? { accent: palette.warningText, soft: palette.warningSurface }
                          : { accent: palette.rose, soft: palette.roseSoft };
                    const selected = item === type;
                    return (
                      <Pressable
                        key={item}
                        onPress={() => {
                          setType(item);
                          setCategory(entryMeta[item].defaultCategory);
                        }}
                        style={({ pressed }) => [
                          styles.typeOption,
                          selected && { backgroundColor: tone.soft, borderColor: tone.accent },
                          pressed && styles.pressed,
                        ]}
                      >
                        <View style={[styles.typeDot, { backgroundColor: tone.accent }]} />
                        <Text style={[styles.typeLabel, selected && { color: tone.accent }]}>{meta.shortLabel}</Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Text style={styles.fieldLabel}>分類</Text>
                <TextInput
                  value={category}
                  onChangeText={setCategory}
                  placeholder={type === "freelance" ? "例如：接案收入、薪資、其他收入" : "輸入或選擇一個分類"}
                  placeholderTextColor={palette.muted}
                  style={styles.input}
                />
                <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.categorySuggestions}>
                  {categorySuggestions[type].map((item) => {
                    const selected = category.trim() === item;
                    return <Pressable key={item} onPress={() => setCategory(item)} style={[styles.categoryChip, selected && styles.categoryChipSelected]}><Text style={[styles.categoryChipText, selected && styles.categoryChipTextSelected]}>{item}</Text></Pressable>;
                  })}
                </ScrollView>

                <View style={styles.fieldPair}>
                  <View style={styles.half}>
                    <Text style={styles.fieldLabel}>日期</Text>
                    <Pressable
                      onPress={() => setDatePickerVisible(true)}
                      accessibilityRole="button"
                      accessibilityLabel={`選擇記帳日期，目前為 ${dateLabel(date)}`}
                      style={({ pressed }) => [styles.dateField, pressed && styles.pressed]}
                    >
                      <Text numberOfLines={1} style={styles.dateText}>{dateLabel(date)}</Text>
                      <Ionicons name="calendar-outline" size={16} color={palette.gold} />
                    </Pressable>
                  </View>
                  <View style={styles.half}>
                    <Text style={styles.fieldLabel}>金額</Text>
                    <Pressable
                      onPress={() => setCalculatorVisible(true)}
                      accessibilityRole="button"
                      accessibilityLabel={`開啟金額計算器，目前金額 ${amount || "尚未輸入"}`}
                      style={({ pressed }) => [styles.amountField, pressed && styles.pressed]}
                    >
                      <Text style={styles.currency}>NT$</Text>
                      <Text numberOfLines={1} style={[styles.amountText, !amount && styles.amountPlaceholder]}>
                        {amountLabel}
                      </Text>
                      <Ionicons name="calculator-outline" size={17} color={palette.gold} />
                    </Pressable>
                  </View>
                </View>
                {type === "stock-profit" ? <Text style={styles.helper}>{existingMonthlyStockProfit
                  ? "本月已有投資損益；儲存只更新原紀錄的金額，日期、分類與名稱保持不變。"
                  : isStockLoss ? "股票虧損已自動以負數預覽；儲存後會扣減本月總收入。每月只保留一筆投資損益。"
                    : "如為股票虧損，請選擇「股票虧損」；系統會自動記為負數。每月只保留一筆投資損益。"}</Text> : null}

                <Text style={styles.fieldLabel}>帳目名稱（選填）</Text>
                <TextInput
                  value={title}
                  onChangeText={setTitle}
                  placeholder={type === "expense" ? "例如：生日聚餐" : type === "freelance" ? "例如：本業薪資、婚禮紀錄案" : type === "stock-profit" ? "例如：賣出台積電部位" : "例如：提領至生活帳戶"}
                  placeholderTextColor={palette.muted}
                  style={[styles.input, styles.noteInput]}
                />

                <Pressable
                  onPress={save}
                  style={({ pressed }) => [
                    styles.saveButton,
                    (!amount || !category.trim() || !/^\d{4}-\d{2}-\d{2}$/.test(date)) && styles.saveDisabled,
                    pressed && amount && category.trim() && styles.pressed,
                  ]}
                >
                  <Text style={styles.saveText}>{isEditing ? "儲存變更" : existingMonthlyStockProfit ? "更新本月投資損益" : "儲存這筆帳目"}</Text>
                  <Ionicons name="arrow-forward" size={18} color={palette.paper} />
                </Pressable>
                </ScrollView>
              </>
            )}
          </View>
        </KeyboardAvoidingView>
      </View>
    </Modal>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: isDark ? "rgba(0,0,0,0.55)" : "rgba(16, 41, 39, 0.38)", justifyContent: "flex-end" },
  keyboard: { width: "100%" },
  sheet: { maxHeight: "92%", flexShrink: 1, backgroundColor: palette.paper, borderTopLeftRadius: 30, borderTopRightRadius: 30, paddingHorizontal: 20, paddingBottom: 25 },
  formScroller: { flexShrink: 1 },
  formContent: { paddingBottom: 4 },
  calculatorSheet: { paddingBottom: 21 },
  calendarSheet: { paddingBottom: 17 },
  handle: { alignSelf: "center", width: 38, height: 4, borderRadius: 4, backgroundColor: palette.neutralBorder, marginTop: 10, marginBottom: 14 },
  header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 16 },
  kicker: { color: palette.gold, fontSize: 10, fontWeight: "800", letterSpacing: 1.4, marginBottom: 5 },
  title: { color: palette.ink, fontSize: 20, fontWeight: "800", letterSpacing: -0.5 },
  closeButton: { width: 36, height: 36, borderRadius: 18, alignItems: "center", justifyContent: "center", backgroundColor: palette.neutralSurface },
  typeGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginBottom: 14 },
  typeOption: { width: "48%", minHeight: 42, borderRadius: 13, borderWidth: 1, borderColor: palette.inputBorder, backgroundColor: palette.card, flexDirection: "row", alignItems: "center", paddingHorizontal: 11, gap: 8 },
  typeDot: { width: 8, height: 8, borderRadius: 8 },
  typeLabel: { fontSize: 12, fontWeight: "800", color: palette.inkSoft },
  fieldLabel: { fontSize: 10, color: palette.muted, fontWeight: "800", letterSpacing: 0.35, marginBottom: 6, marginTop: 2 },
  input: { height: 44, borderRadius: 13, borderWidth: 1, borderColor: palette.inputBorder, backgroundColor: isDark ? palette.input : palette.card, color: palette.ink, fontSize: 16, paddingHorizontal: 12, marginBottom: 11 },
  categorySuggestions: { gap: 7, paddingBottom: 11 },
  categoryChip: { height: 27, borderRadius: 99, borderWidth: 1, borderColor: palette.inputBorder, backgroundColor: isDark ? palette.input : palette.card, paddingHorizontal: 10, alignItems: "center", justifyContent: "center" },
  categoryChipSelected: { backgroundColor: isDark ? palette.greenSoft : "#E3F0EB", borderColor: palette.teal },
  categoryChipText: { color: palette.inkSoft, fontSize: 10, fontWeight: "700" },
  categoryChipTextSelected: { color: palette.teal },
  fieldPair: { flexDirection: "row", gap: 9 },
  half: { flex: 1 },
  dateField: { height: 44, borderRadius: 13, borderWidth: 1, borderColor: palette.inputBorder, backgroundColor: isDark ? palette.input : palette.card, flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 10, marginBottom: 11, gap: 5 },
  dateText: { flex: 1, color: palette.ink, fontSize: 11, fontWeight: "800" },
  amountField: { height: 44, borderRadius: 13, borderWidth: 1, borderColor: palette.goldBorder, backgroundColor: isDark ? palette.goldSurface : palette.card, flexDirection: "row", alignItems: "center", paddingHorizontal: 11, marginBottom: 11, gap: 5 },
  currency: { fontSize: 11, color: palette.gold, fontWeight: "900" },
  amountText: { flex: 1, color: palette.ink, fontSize: 14, fontWeight: "800" },
  amountPlaceholder: { color: palette.muted, fontSize: 11, fontWeight: "600" },
  helper: { color: palette.gold, fontSize: 9, fontWeight: "700", marginTop: -6, marginBottom: 8 },
  noteInput: { minHeight: 44, height: 44, paddingTop: 12, textAlignVertical: "top" },
  saveButton: { minHeight: 52, borderRadius: 16, backgroundColor: palette.ink, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  saveDisabled: { backgroundColor: isDark ? palette.neutralSurface : "#9B9B91" },
  saveText: { color: palette.paper, fontSize: 15, fontWeight: "800" },
  pressed: { opacity: 0.76, transform: [{ scale: 0.988 }] },
  });
}
