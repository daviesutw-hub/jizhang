import Ionicons from "@/components/finance-icon";
import { useLocalSearchParams, useRouter } from "@/lib/web-router";
import { useEffect, useMemo, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, Divider, IconDisc, SectionTitle, formatMoney, type FinancePalette, usePalette } from "@/components/finance-ui";
import { CsvImportSheet } from "@/components/csv-import-sheet";
import { QuickEntrySheet } from "@/components/quick-entry-sheet";
import { ScreenContainer } from "@/components/screen-container";
import { dateLabel, entryMeta, monthKey, monthLabel, type EntryType, type FinanceEntry } from "@/lib/finance-data";
import { serializeTransactionsCsv } from "@/lib/transactions-csv";
import { useThemeContext } from "@/lib/theme-provider";
import { useFinance } from "@/lib/finance-store";

type Filter = "all" | EntryType;

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "freelance", label: "接案" },
  { id: "stock-profit", label: "股票損益" },
  { id: "stock-withdrawal", label: "提領" },
  { id: "expense", label: "支出" },
];

function entryTone(type: EntryType, palette: FinancePalette) {
  if (type === "expense") return { soft: palette.roseSoft, accent: palette.rose };
  if (type === "stock-profit") return { soft: palette.goldSoft, accent: palette.goldText };
  if (type === "stock-withdrawal") return { soft: palette.goldSurface, accent: palette.goldText };
  return { soft: palette.greenSoft, accent: palette.teal };
}

export default function LedgerScreen() {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const [filter, setFilter] = useState<Filter>("all");
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FinanceEntry | null>(null);
  const [csvImportVisible, setCsvImportVisible] = useState(false);
  const { entries, activeMonth, activeMonthLabel, addEntry, appendEntries, updateEntry, deleteEntry, undoAvailable, undoLastEntryChange, isLoaded } = useFinance();
  const router = useRouter();
  const params = useLocalSearchParams<{ month?: string }>();
  const requestedMonth = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : activeMonth;
  const [viewMonth, setViewMonth] = useState(activeMonth);
  useEffect(() => setViewMonth(requestedMonth), [requestedMonth]);
  const monthEntries = useMemo(() => entries.filter((entry) => monthKey(entry.date) === viewMonth).sort((a, b) => b.date.localeCompare(a.date)), [entries, viewMonth]);
  const filtered = useMemo(() => (filter === "all" ? monthEntries : monthEntries.filter((entry) => entry.type === filter)), [filter, monthEntries]);
  const viewMonthLabel = viewMonth === activeMonth ? activeMonthLabel : monthLabel(viewMonth);
  const investmentTotals = useMemo(() => {
    const totals = entries.reduce((current, entry) => {
      const isInvestmentCategory = /(投資|股票|股市|證券|股利|股息|ETF)/i.test(entry.category);
      const isRecordedWithdrawal = entry.type === "stock-withdrawal"
        || (entry.type === "freelance" && isInvestmentCategory && /(提領|轉出)/i.test(entry.category));
      const isRecordedReturn = entry.type === "stock-profit"
        || (entry.type === "freelance" && isInvestmentCategory && !/(提領|轉出)/i.test(entry.category));
      if (isRecordedWithdrawal) {
        current.withdrawn += Math.abs(entry.amount);
      } else if (isRecordedReturn) {
        if (entry.amount > 0) current.profit += entry.amount;
        else current.loss += Math.abs(entry.amount);
      }
      return current;
    }, { profit: 0, loss: 0, withdrawn: 0 });
    return { ...totals, retained: totals.profit - totals.loss - totals.withdrawn };
  }, [entries]);
  const closeSheet = () => {
    setSheetVisible(false);
    setEditingEntry(null);
  };
  const openAddSheet = () => {
    setEditingEntry(null);
    setSheetVisible(true);
  };
  const openEditSheet = (entry: FinanceEntry) => {
    setEditingEntry(entry);
    setSheetVisible(true);
  };
  const saveEntry = (draft: Omit<FinanceEntry, "id">) => {
    if (editingEntry) updateEntry(editingEntry.id, draft);
    else addEntry(draft);
  };
  const requestDelete = (entry: FinanceEntry) => {
    const performDelete = () => deleteEntry(entry.id);
    if (Platform.OS === "web") {
      if (typeof window !== "undefined" && window.confirm(`確定刪除「${entry.title}」嗎？`)) performDelete();
      return;
    }
    Alert.alert("刪除帳目", `確定要刪除「${entry.title}」嗎？`, [
      { text: "取消", style: "cancel" },
      { text: "刪除", style: "destructive", onPress: performDelete },
    ]);
  };
  const shiftMonth = (offset: number) => {
    const [year, month] = viewMonth.split("-").map(Number);
    router.setParams({ month: monthKey(new Date(year, month - 1 + offset, 1)) });
  };
  const exportCsv = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      Alert.alert("匯出 CSV", "請在網頁版匯出帳目 CSV。");
      return;
    }
    const blob = new Blob([`\uFEFF${serializeTransactionsCsv(entries)}`], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `有序記帳_${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  return (
    <ScreenContainer style={{ backgroundColor: palette.paper }}>
      <View style={styles.topArea}>
          <View style={styles.topRow}>
            <View><Text style={styles.kicker}>YOUR LEDGER</Text><Text style={styles.title}>帳目明細</Text></View>
          <View style={styles.headerActions}>
            <Pressable disabled={!isLoaded || undoAvailable === 0} onPress={undoLastEntryChange} accessibilityRole="button" accessibilityLabel={`復原上一筆帳目變更，可復原 ${undoAvailable} 步`} style={({ pressed }) => [styles.undoButton, (!isLoaded || undoAvailable === 0) && styles.disabled, pressed && styles.pressed]}>
              <Ionicons name="arrow-undo-outline" size={15} color={palette.ink} /><Text style={styles.dataButtonText}>復原{undoAvailable > 0 ? ` ${undoAvailable}` : ""}</Text>
            </Pressable>
            <Pressable disabled={!isLoaded} onPress={exportCsv} accessibilityRole="button" accessibilityLabel="匯出全部帳目 CSV" style={({ pressed }) => [styles.dataButton, !isLoaded && styles.disabled, pressed && styles.pressed]}>
              <Ionicons name="download-outline" size={15} color={palette.ink} /><Text style={styles.dataButtonText}>匯出</Text>
            </Pressable>
            <Pressable disabled={!isLoaded} onPress={() => setCsvImportVisible(true)} accessibilityRole="button" accessibilityLabel="匯入 CSV 並新增帳目" style={({ pressed }) => [styles.dataButton, !isLoaded && styles.disabled, pressed && styles.pressed]}>
              <Ionicons name="document-attach-outline" size={15} color={palette.ink} /><Text style={styles.dataButtonText}>匯入 CSV</Text>
            </Pressable>
            <Pressable onPress={openAddSheet} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]} accessibilityLabel="新增帳目">
              <Ionicons name="add" size={20} color={palette.paper} />
            </Pressable>
          </View>
        </View>
        <Text style={styles.caption}>所有流入與流出，都有清楚去向。</Text>
      </View>

      <ScrollView horizontal style={styles.filterScroller} showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
        {filters.map((item) => {
          const selected = item.id === filter;
          return <Pressable key={item.id} onPress={() => setFilter(item.id)} style={({ pressed }) => [styles.filter, selected && styles.filterSelected, pressed && styles.pressed]}><Text style={[styles.filterText, selected && styles.filterTextSelected]}>{item.label}</Text></Pressable>;
        })}
      </ScrollView>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.listContent}>
        <Card style={styles.investmentSummaryCard}>
          <View style={styles.investmentSummaryHeader}>
            <View style={styles.investmentTitleWrap}>
              <View style={styles.investmentGlyph}><Ionicons name="trending-up-outline" size={15} color={palette.goldText} /></View>
              <View>
                <Text style={styles.investmentEyebrow}>INVESTMENT · ALL-TIME</Text>
                <Text style={styles.investmentTitle}>投資累計</Text>
              </View>
            </View>
            <Text style={styles.investmentRange}>自首筆記錄起</Text>
          </View>
          <View style={styles.investmentRow}>
            <View style={styles.investmentMetric}>
              <Text style={styles.investmentLabel}>累計獲利</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.investmentValue, { color: palette.teal }]}>{isLoaded ? formatMoney(investmentTotals.profit) : "—"}</Text>
            </View>
            <View style={styles.investmentMetric}>
              <Text style={styles.investmentLabel}>累計虧損</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.investmentValue, { color: palette.rose }]}>{isLoaded ? formatMoney(-investmentTotals.loss) : "—"}</Text>
            </View>
          </View>
          <View style={styles.investmentRow}>
            <View style={styles.investmentMetric}>
              <Text style={styles.investmentLabel}>累計已提領</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.investmentValue, { color: palette.goldText }]}>{isLoaded ? formatMoney(investmentTotals.withdrawn) : "—"}</Text>
            </View>
            <View style={[styles.investmentMetric, { backgroundColor: investmentTotals.retained < 0 ? palette.roseSoft : palette.greenSoft }]}>
              <Text style={styles.investmentLabel}>損益留存</Text>
              <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.investmentValue, { color: investmentTotals.retained < 0 ? palette.rose : palette.teal }]}>{isLoaded ? formatMoney(investmentTotals.retained) : "—"}</Text>
            </View>
          </View>
          <Text style={styles.investmentNote}>
            {isLoaded ? "留存＝累計獲利－累計虧損－已提領；依帳本紀錄估算，不含本金或未記錄的帳戶變動。" : "正在讀取此裝置的帳本紀錄…"}
          </Text>
        </Card>
        <View style={styles.monthLine}>
          <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel="查看前一個月" style={styles.monthArrow}><Ionicons name="chevron-back" size={16} color={palette.inkSoft} /></Pressable>
          <View style={styles.monthRule} />
          <Text style={styles.monthText}>{viewMonthLabel}</Text>
          <View style={styles.monthRule} />
          <Pressable onPress={() => shiftMonth(1)} accessibilityRole="button" accessibilityLabel="查看下一個月" style={styles.monthArrow}><Ionicons name="chevron-forward" size={16} color={palette.inkSoft} /></Pressable>
        </View>
        <Card style={styles.ledgerCard}>
          {filtered.length === 0 ? <Text style={styles.emptyMessage}>這個月份還沒有符合條件的帳目。</Text> : null}
          {filtered.map((entry, index) => {
            const meta = entryMeta[entry.type];
            const tone = isDark ? entryTone(entry.type, palette) : meta;
            const signedAmount = entry.type === "expense" ? -Math.abs(entry.amount) : entry.amount;
            const amountColor = signedAmount < 0 ? palette.rose : entry.type === "stock-profit" ? palette.goldText : palette.teal;
            const icon = entry.type === "freelance" ? "camera-outline" : entry.type === "expense" ? "receipt-outline" : entry.type === "stock-profit" ? "trending-up-outline" : "wallet-outline";
            return (
              <View key={entry.id}>
                <View style={styles.item}>
                  <IconDisc icon={icon} tone={entry.type === "expense" ? "rose" : entry.type === "stock-withdrawal" ? "green" : "gold"} />
                  <View style={styles.info}><Text style={styles.itemTitle}>{entry.title}</Text><Text style={styles.itemMeta}>{dateLabel(entry.date)} · {entry.category}</Text></View>
                  <View style={styles.amountWrap}><Text style={[styles.amount, { color: amountColor }]}>{formatMoney(signedAmount, true)}</Text><Text style={[styles.typeTag, { color: tone.accent }]}>{meta.shortLabel}</Text></View>
                  <View style={styles.actions}>
                    <Pressable
                      onPress={() => openEditSheet(entry)}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`編輯帳目：${entry.title}`}
                      style={({ pressed }) => [styles.itemAction, pressed && styles.pressed]}
                    >
                      <Ionicons name="create-outline" size={16} color={palette.inkSoft} />
                    </Pressable>
                    <Pressable
                      onPress={() => requestDelete(entry)}
                      hitSlop={6}
                      accessibilityRole="button"
                      accessibilityLabel={`刪除帳目：${entry.title}`}
                      style={({ pressed }) => [styles.itemAction, styles.deleteAction, pressed && styles.pressed]}
                    >
                      <Ionicons name="trash-outline" size={16} color={palette.rose} />
                    </Pressable>
                  </View>
                </View>
                {index < filtered.length - 1 ? <Divider /> : null}
              </View>
            );
          })}
        </Card>
        <View style={styles.footnote}><Ionicons name="shield-checkmark-outline" size={14} color={palette.teal} /><Text style={styles.footnoteText}>帳本保存在此瀏覽器，月結後仍可回溯查閱。</Text></View>
      </ScrollView>
      <QuickEntrySheet visible={sheetVisible} onClose={closeSheet} onSave={saveEntry} entry={editingEntry ?? undefined} />
      <CsvImportSheet visible={csvImportVisible} entries={entries} onClose={() => setCsvImportVisible(false)} onImport={appendEntries} />
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
  topArea: { paddingHorizontal: 18, paddingTop: 13, paddingBottom: 14 },
  topRow: { flexDirection: "row", flexWrap: "wrap", justifyContent: "space-between", alignItems: "center", rowGap: 10 },
  headerActions: { flexDirection: "row", alignItems: "center", gap: 8, marginLeft: "auto" },
  kicker: { color: palette.gold, fontSize: 10, fontWeight: "900", letterSpacing: 1.45, marginBottom: 5 },
  title: { color: palette.ink, fontSize: 28, fontWeight: "800", letterSpacing: -0.75 },
  caption: { color: palette.muted, fontSize: 12, marginTop: 8 },
  addButton: { width: 43, height: 43, borderRadius: 15, backgroundColor: isDark ? palette.ink : palette.teal, alignItems: "center", justifyContent: "center" },
  undoButton: { height: 38, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 8, borderRadius: 13, backgroundColor: palette.neutralSurface, borderWidth: 1, borderColor: palette.line },
  dataButton: { height: 38, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 8, borderRadius: 13, backgroundColor: palette.goldSoft, borderWidth: 1, borderColor: palette.goldBorder },
  dataButtonText: { color: palette.ink, fontSize: 9, fontWeight: "900" },
  disabled: { opacity: 0.45 },
  filterScroller: { height: 48, flexGrow: 0, flexShrink: 0 },
  filterRow: { height: 48, paddingLeft: 18, paddingRight: 12, gap: 8, alignItems: "center" },
  filter: { height: 34, borderRadius: 99, borderWidth: 1, borderColor: palette.border, paddingHorizontal: 13, alignItems: "center", justifyContent: "center", backgroundColor: palette.card },
  filterSelected: { backgroundColor: isDark ? palette.primary : palette.teal, borderColor: isDark ? palette.primary : palette.teal },
  filterText: { color: palette.inkSoft, fontSize: 12, fontWeight: "800" },
  filterTextSelected: { color: isDark ? palette.primaryText : "#FFFFFF" },
  listContent: { paddingHorizontal: 18, paddingBottom: 30 },
  investmentSummaryCard: { paddingHorizontal: 14, paddingVertical: 14, marginBottom: 15 },
  investmentSummaryHeader: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 3 },
  investmentTitleWrap: { flexDirection: "row", alignItems: "center", gap: 9 },
  investmentGlyph: { width: 31, height: 31, borderRadius: 11, backgroundColor: palette.goldSoft, alignItems: "center", justifyContent: "center" },
  investmentEyebrow: { color: palette.goldText, fontSize: 8, fontWeight: "900", letterSpacing: 1 },
  investmentTitle: { color: palette.ink, fontSize: 15, fontWeight: "900", marginTop: 2 },
  investmentRange: { color: palette.muted, fontSize: 9, fontWeight: "700" },
  investmentRow: { flexDirection: "row", gap: 8, marginTop: 8 },
  investmentMetric: { flex: 1, minWidth: 0, minHeight: 59, justifyContent: "center", borderRadius: 13, backgroundColor: palette.neutralSurface, paddingHorizontal: 11, paddingVertical: 9 },
  investmentLabel: { color: palette.muted, fontSize: 9, fontWeight: "700", marginBottom: 5 },
  investmentValue: { fontSize: 15, fontWeight: "900", letterSpacing: -0.25 },
  investmentNote: { color: palette.muted, fontSize: 9, lineHeight: 14, marginTop: 10 },
  monthLine: { flexDirection: "row", alignItems: "center", gap: 9, marginBottom: 13 },
  monthArrow: { width: 30, height: 30, borderRadius: 11, backgroundColor: palette.neutralSurface, alignItems: "center", justifyContent: "center" },
  monthRule: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  monthText: { color: palette.muted, fontSize: 10, fontWeight: "800", letterSpacing: 0.8 },
  ledgerCard: { paddingVertical: 3 },
  emptyMessage: { color: palette.muted, fontSize: 12, textAlign: "center", paddingVertical: 22 },
  item: { minHeight: 68, flexDirection: "row", alignItems: "center", gap: 10 },
  info: { flex: 1 },
  itemTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 4 },
  itemMeta: { color: palette.muted, fontSize: 10 },
  amountWrap: { alignItems: "flex-end" },
  amount: { fontSize: 13, fontWeight: "900", marginBottom: 4 },
  typeTag: { fontSize: 9, fontWeight: "800" },
  actions: { flexDirection: "row", alignItems: "center", gap: 3, marginLeft: 2 },
  itemAction: { width: 30, height: 30, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: palette.neutralSurface },
  deleteAction: { backgroundColor: palette.roseSoft },
  footnote: { paddingTop: 13, flexDirection: "row", alignItems: "center", gap: 6, justifyContent: "center" },
  footnoteText: { color: palette.muted, fontSize: 10 },
  pressed: { opacity: 0.75, transform: [{ scale: 0.985 }] },
  });
}
