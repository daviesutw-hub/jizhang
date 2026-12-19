import Ionicons from "@/components/finance-icon";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from "react-native";

import { BottomSheet } from "@/components/bottom-sheet";

import { CalendarDatePicker } from "@/components/calendar-date-picker";
import { CustomCalculator } from "@/components/custom-calculator";
import { useFeedback } from "@/components/feedback";
import { fonts, formatMoney, Segmented, tabularNums, type FinancePalette, usePalette } from "@/components/finance-ui";
import { guessCategory, isStandalone, prefillFromText, type EntryPrefill } from "@/lib/apple-pay";
import { entryMeta, monthKey, type EntryType, type FinanceEntry } from "@/lib/finance-data";
import { useFinance, type EntryDraft } from "@/lib/finance-store";

type QuickEntrySheetProps = {
  visible: boolean;
  onClose: () => void;
  onSave: (entry: EntryDraft) => void;
  entry?: FinanceEntry;
  /** 新增時預先填入（Apple Pay 捷徑帶進來的金額、店名）。 */
  prefill?: EntryPrefill;
};

const weekdays = ["日", "一", "二", "三", "四", "五", "六"];
/** 支出最常用，排第一。 */
const typeOptions: { key: EntryType; label: string }[] = [
  { key: "expense", label: "支出" },
  { key: "freelance", label: "收入" },
  { key: "stock-profit", label: "股票損益" },
  { key: "stock-withdrawal", label: "提領" },
];
const categorySuggestions: Record<EntryType, string[]> = {
  freelance: ["接案收入", "薪資", "其他收入"],
  "stock-profit": ["已實現損益", "股票獲利", "股票虧損"],
  "stock-withdrawal": ["投資提領", "轉入生活帳戶"],
  expense: ["餐飲", "交通", "居住", "工作", "購物", "其他"],
};

function todayDateValue() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}

function dateLabel(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  const prefix = value === todayDateValue() ? "今天・" : "";
  return `${prefix}${month} 月 ${day} 日 星期${weekdays[date.getDay()]}`;
}

export function QuickEntrySheet({ visible, onClose, onSave, entry, prefill }: QuickEntrySheetProps) {
  const palette = usePalette();
  const { entries, deleteEntry } = useFinance();
  const { toast, confirm } = useFeedback();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const isEditing = Boolean(entry);
  const [type, setType] = useState<EntryType>("expense");
  const [category, setCategory] = useState(entryMeta.expense.defaultCategory);
  const [title, setTitle] = useState("");
  const [amount, setAmount] = useState("");
  const [date, setDate] = useState(todayDateValue());
  const [calculatorVisible, setCalculatorVisible] = useState(false);
  const [datePickerVisible, setDatePickerVisible] = useState(false);
  const [prefillSource, setPrefillSource] = useState<EntryPrefill["source"]>();
  const entriesRef = useRef(entries);
  entriesRef.current = entries;
  const existingMonthlyStockProfit = !isEditing && type === "stock-profit"
    ? entries.find((item) => item.type === "stock-profit" && monthKey(item.date) === monthKey(date))
    : undefined;

  useEffect(() => {
    if (!visible) return;
    if (entry) {
      setType(entry.type);
      setCategory(entry.category);
      setTitle(entry.title === entry.category ? "" : entry.title);
      setAmount(String(entry.amount));
      setDate(entry.date);
      setPrefillSource(undefined);
    } else {
      setType("expense");
      applyPrefill(prefill);
      setDate(todayDateValue());
    }
    setCalculatorVisible(false);
    setDatePickerVisible(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entry, visible, prefill]);

  function applyPrefill(next?: EntryPrefill) {
    const name = next?.title?.trim() ?? "";
    setTitle(name);
    setAmount(next?.amount ? String(next.amount) : "");
    setCategory(next?.category || guessCategory(name, entriesRef.current) || entryMeta.expense.defaultCategory);
    setPrefillSource(next?.source);
  }

  const pasteFromClipboard = async () => {
    let text = "";
    try {
      text = await navigator.clipboard.readText();
    } catch {
      toast("無法讀取剪貼簿");
      return;
    }
    const parsed = prefillFromText(text);
    if (!parsed) {
      toast("剪貼簿裡沒有金額");
      return;
    }
    setType("expense");
    applyPrefill(parsed);
  };

  const blurInputs = () => {
    if (typeof document !== "undefined" && document.activeElement instanceof HTMLElement) document.activeElement.blur();
  };
  const openCalculator = () => { blurInputs(); setCalculatorVisible(true); };
  const openDatePicker = () => { blurInputs(); setDatePickerVisible(true); };

  const isStockLoss = type === "stock-profit" && category.trim() === "股票虧損";
  const numericAmount = Number(amount);
  const canSave = Boolean(numericAmount) && Boolean(category.trim()) && /^\d{4}-\d{2}-\d{2}$/.test(date);

  const save = () => {
    if (!canSave) {
      if (!numericAmount) openCalculator();
      return;
    }
    const normalizedCategory = category.trim();
    const signedAmount = isStockLoss ? -Math.abs(numericAmount) : numericAmount;
    const draft: EntryDraft = {
      type,
      title: title.trim() || normalizedCategory,
      category: normalizedCategory,
      amount: signedAmount,
      date,
      ...(entry?.note !== undefined ? { note: entry.note } : {}),
    };
    onSave(draft);
    onClose();
    toast(isEditing ? "已更新" : "已儲存");
  };

  const remove = async () => {
    if (!entry) return;
    const ok = await confirm({ title: "刪除這筆帳目？", message: `${entry.title}・${formatMoney(entry.type === "expense" ? -Math.abs(entry.amount) : entry.amount)}\n刪除後可在帳目頁按「復原」找回。`, confirmLabel: "刪除", destructive: true });
    if (!ok) return;
    deleteEntry(entry.id);
    onClose();
    toast("已刪除");
  };

  const displayAmount = amount ? formatMoney(isStockLoss ? -Math.abs(numericAmount) : numericAmount) : "$0";

  return (
    <BottomSheet visible={visible} onClose={onClose} height="min(92dvh, 760px)" contentKey={calculatorVisible ? "calc" : datePickerVisible ? "date" : "form"}>
            {calculatorVisible ? (
              <ScrollView style={styles.formScroller} showsVerticalScrollIndicator={false}><CustomCalculator
                initialValue={amount}
                allowNegative={type === "stock-profit"}
                onCancel={() => setCalculatorVisible(false)}
                onConfirm={(value) => {
                  setAmount(value);
                  setCalculatorVisible(false);
                }}
              /></ScrollView>
            ) : datePickerVisible ? (
              <ScrollView style={styles.formScroller} showsVerticalScrollIndicator={false}><CalendarDatePicker
                value={date}
                onSelect={(value) => {
                  setDate(value);
                  setDatePickerVisible(false);
                }}
                onCancel={() => setDatePickerVisible(false)}
              /></ScrollView>
            ) : (
              <ScrollView style={styles.formScroller} contentContainerStyle={styles.formContent} keyboardShouldPersistTaps="handled" showsVerticalScrollIndicator={false}>
                <View style={styles.header}>
                  <Pressable onPress={onClose} hitSlop={8} style={styles.headerButton} accessibilityLabel="關閉">
                    <Text style={styles.headerButtonText}>取消</Text>
                  </Pressable>
                  <Text style={styles.title}>{isEditing ? "編輯帳目" : "記一筆"}</Text>
                  <View style={styles.headerButton} />
                </View>

                {!isEditing ? (
                  prefillSource ? (
                    <View style={styles.prefillNote}>
                      <Ionicons name="card-outline" size={16} color={palette.inkSoft} />
                      <Text style={styles.prefillText}>
                        {prefillSource === "link" && !isStandalone()
                          ? "這頁開在 Safari，資料跟主畫面的記帳 App 不互通。請改用剪貼簿方式，詳見設定說明。"
                          : "已帶入 Apple Pay 交易，確認後按儲存。"}
                      </Text>
                    </View>
                  ) : (
                    <Pressable onPress={pasteFromClipboard} accessibilityRole="button" style={({ pressed }) => [styles.pasteButton, pressed && styles.pressed]}>
                      <Ionicons name="clipboard-outline" size={16} color={palette.inkSoft} />
                      <Text style={styles.pasteText}>貼上 Apple Pay 交易</Text>
                    </Pressable>
                  )
                ) : null}

                <Segmented
                  options={typeOptions}
                  value={type}
                  onChange={(next) => {
                    setType(next);
                    setCategory(entryMeta[next].defaultCategory);
                  }}
                />

                <Pressable
                  onPress={openCalculator}
                  accessibilityRole="button"
                  accessibilityLabel={`輸入金額，目前 ${amount || "尚未輸入"}`}
                  style={({ pressed }) => [styles.amountBlock, pressed && styles.pressed]}
                >
                  <Text style={styles.amountCaption}>金額</Text>
                  <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.amountValue, tabularNums, !amount && styles.amountPlaceholder, (isStockLoss || numericAmount < 0) && { color: palette.rose }]}>{displayAmount}</Text>
                  <Text style={styles.amountHint}>點一下輸入</Text>
                </Pressable>

                <Text style={styles.fieldLabel}>分類</Text>
                <View style={styles.chips}>
                  {categorySuggestions[type].map((item) => {
                    const selected = category.trim() === item;
                    return (
                      <Pressable key={item} onPress={() => setCategory(item)} style={({ pressed }) => [styles.chip, selected && styles.chipSelected, pressed && styles.pressed]}>
                        <Text style={[styles.chipText, selected && styles.chipTextSelected]}>{item}</Text>
                      </Pressable>
                    );
                  })}
                </View>
                <TextInput
                  value={categorySuggestions[type].includes(category.trim()) ? "" : category}
                  onChangeText={(text) => setCategory(text)}
                  placeholder="或自己輸入分類"
                  placeholderTextColor={palette.muted}
                  style={styles.input}
                />

                <View style={styles.rowList}>
                  <Pressable onPress={openDatePicker} accessibilityRole="button" style={({ pressed }) => [styles.listRow, pressed && styles.pressed]}>
                    <Text style={styles.listLabel}>日期</Text>
                    <Text style={styles.listValue}>{dateLabel(date)}</Text>
                    <Ionicons name="chevron-forward" size={16} color={palette.muted} />
                  </Pressable>
                  <View style={styles.listDivider} />
                  <View style={styles.listRow}>
                    <Text style={styles.listLabel}>名稱</Text>
                    <TextInput
                      value={title}
                      onChangeText={setTitle}
                      placeholder="選填，例如：生日聚餐"
                      placeholderTextColor={palette.muted}
                      style={styles.inlineInput}
                    />
                  </View>
                </View>

                {type === "stock-profit" ? (
                  <Text style={styles.helper}>
                    {existingMonthlyStockProfit
                      ? "這個月已有股票損益，儲存會更新那一筆的金額。"
                      : "虧損請選「股票虧損」，會自動記為負數。每月只記一筆。"}
                  </Text>
                ) : null}

                <Pressable onPress={save} style={({ pressed }) => [styles.saveButton, !canSave && styles.saveDisabled, pressed && canSave && styles.pressed]}>
                  <Text style={[styles.saveText, !canSave && { color: palette.muted }]}>{isEditing ? "儲存變更" : existingMonthlyStockProfit ? "更新本月股票損益" : "儲存"}</Text>
                </Pressable>

                {isEditing ? (
                  <Pressable onPress={remove} style={({ pressed }) => [styles.deleteButton, pressed && styles.pressed]}>
                    <Text style={styles.deleteText}>刪除這筆帳目</Text>
                  </Pressable>
                ) : null}
              </ScrollView>
            )}
    </BottomSheet>
  );
}

function createStyles(palette: FinancePalette) {
  return StyleSheet.create({
    formScroller: { flex: 1 },
    formContent: { paddingBottom: 4 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, marginBottom: 10 },
    headerButton: { minWidth: 56, minHeight: 44, justifyContent: "center" },
    headerButtonText: { color: palette.inkSoft, fontSize: 16 },
    title: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600" },
    amountBlock: { alignItems: "center", paddingTop: 16, paddingBottom: 14 },
    amountCaption: { color: palette.muted, fontSize: 13, marginBottom: 4 },
    amountValue: { color: palette.ink, fontFamily: fonts.serif, fontSize: 40, fontWeight: "600", maxWidth: "100%" },
    amountPlaceholder: { color: palette.neutralBorder },
    amountHint: { color: palette.muted, fontSize: 12, marginTop: 4 },
    fieldLabel: { fontSize: 13, color: palette.muted, marginBottom: 8 },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginBottom: 10 },
    chip: { minHeight: 36, borderRadius: 99, borderWidth: 1, borderColor: palette.border, backgroundColor: palette.card, paddingHorizontal: 16, alignItems: "center", justifyContent: "center" },
    chipSelected: { backgroundColor: palette.ink, borderColor: palette.ink },
    chipText: { color: palette.inkSoft, fontSize: 15 },
    chipTextSelected: { color: palette.primaryText },
    input: { height: 44, borderRadius: 12, backgroundColor: palette.card, color: palette.ink, fontSize: 16, paddingHorizontal: 14, marginBottom: 16, borderWidth: 1, borderColor: palette.border },
    rowList: { backgroundColor: palette.card, borderRadius: 14, paddingHorizontal: 14, marginBottom: 12 },
    listRow: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 12 },
    listLabel: { color: palette.muted, fontSize: 15, width: 40 },
    listValue: { flex: 1, color: palette.ink, fontSize: 16 },
    listDivider: { height: StyleSheet.hairlineWidth, backgroundColor: palette.border, marginLeft: 52 },
    inlineInput: { flex: 1, height: 48, color: palette.ink, fontSize: 16, outlineStyle: "none" } as any,
    helper: { color: palette.inkSoft, fontSize: 13, lineHeight: 19, marginBottom: 12 },
    saveButton: { minHeight: 52, borderRadius: 14, backgroundColor: palette.primary, alignItems: "center", justifyContent: "center", marginTop: 4 },
    saveDisabled: { backgroundColor: palette.neutralBorder },
    saveText: { color: palette.primaryText, fontSize: 16, fontWeight: "600" },
    deleteButton: { minHeight: 48, alignItems: "center", justifyContent: "center", marginTop: 8 },
    deleteText: { color: palette.rose, fontSize: 15 },
    pressed: { opacity: 0.7 },
    pasteButton: { alignSelf: "center", flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: 99, borderWidth: 1, borderColor: palette.border, marginBottom: 12 },
    pasteText: { color: palette.inkSoft, fontSize: 14 },
    prefillNote: { flexDirection: "row", alignItems: "flex-start", gap: 8, backgroundColor: palette.card, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 10, marginBottom: 12 },
    prefillText: { flex: 1, color: palette.inkSoft, fontSize: 13, lineHeight: 19 },
  });
}
