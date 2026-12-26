import { useEffect, useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { CsvImportSheet } from "@/components/csv-import-sheet";
import { EntryRow } from "@/components/entry-row";
import { useFeedback } from "@/components/feedback";
import Ionicons from "@/components/finance-icon";
import { Card, Chip, Divider, PageTitle, fonts, formatMoney, tabularNums, type FinancePalette, usePalette } from "@/components/finance-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useOpenEntrySheet } from "@/lib/entry-sheet";
import { monthKey, monthLabel, type EntryType, type FinanceEntry } from "@/lib/finance-data";
import { useFinance } from "@/lib/finance-store";
import { useLocalSearchParams, useRouter } from "@/lib/web-router";

type Filter = "all" | EntryType;

const filters: { id: Filter; label: string }[] = [
  { id: "all", label: "全部" },
  { id: "expense", label: "支出" },
  { id: "freelance", label: "收入" },
  { id: "stock-profit", label: "股票損益" },
  { id: "stock-withdrawal", label: "提領" },
];
const weekdays = ["日", "一", "二", "三", "四", "五", "六"];

function dayHeading(date: string) {
  const [year, month, day] = date.split("-").map(Number);
  const value = new Date(year, month - 1, day);
  return `${month} 月 ${day} 日　星期${weekdays[value.getDay()]}`;
}

function sumInvestment(list: FinanceEntry[]) {
  const totals = list.reduce((current, entry) => {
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
}

export default function LedgerScreen() {
  const palette = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const openEntry = useOpenEntrySheet();
  const { toast } = useFeedback();
  const [filter, setFilter] = useState<Filter>("all");
  const [csvImportVisible, setCsvImportVisible] = useState(false);
  const { entries, subscriptions, installments, activeMonth, appendEntries, undoAvailable, undoLastEntryChange, isLoaded } = useFinance();
  const router = useRouter();
  const params = useLocalSearchParams<{ month?: string }>();
  const requestedMonth = typeof params.month === "string" && /^\d{4}-\d{2}$/.test(params.month) ? params.month : activeMonth;
  const [viewMonth, setViewMonth] = useState(activeMonth);
  useEffect(() => setViewMonth(requestedMonth), [requestedMonth]);

  const monthEntries = useMemo(() => entries.filter((entry) => monthKey(entry.date) === viewMonth).sort((a, b) => b.date.localeCompare(a.date)), [entries, viewMonth]);
  const filtered = useMemo(() => (filter === "all" ? monthEntries : monthEntries.filter((entry) => entry.type === filter)), [filter, monthEntries]);
  const groups = useMemo(() => {
    const map = new Map<string, FinanceEntry[]>();
    filtered.forEach((entry) => map.set(entry.date, [...(map.get(entry.date) ?? []), entry]));
    return Array.from(map.entries());
  }, [filtered]);
  const monthTotals = useMemo(() => monthEntries.reduce((totals, entry) => {
    if (entry.type === "expense") totals.expense += Math.abs(entry.amount);
    else if (entry.type !== "stock-withdrawal") totals.income += entry.amount;
    return totals;
  }, { income: 0, expense: 0 }), [monthEntries]);

  const investmentTotals = useMemo(() => sumInvestment(entries), [entries]);
  const monthInvestment = useMemo(() => sumInvestment(monthEntries), [monthEntries]);

  // 還沒有本月以前的帳目，代表舊資料尚未搬過來，才顯示匯入入口。
  const hasHistory = useMemo(() => entries.some((entry) => monthKey(entry.date) < activeMonth), [entries, activeMonth]);

  const shiftMonth = (offset: number) => {
    const [year, month] = viewMonth.split("-").map(Number);
    router.setParams({ month: monthKey(new Date(year, month - 1 + offset, 1)) });
  };
  const undo = () => {
    undoLastEntryChange();
    toast("已復原上一步");
  };

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content} stickyHeaderIndices={[1]}>
        <View style={styles.headerBlock}>
          <PageTitle right={isLoaded ? (
            <View style={styles.headerActions}>
              {undoAvailable > 0 ? (
                <Pressable onPress={undo} accessibilityRole="button" accessibilityLabel={`復原上一步，還可復原 ${undoAvailable} 步`} style={({ pressed }) => [styles.undoButton, pressed && styles.pressed]}>
                  <Ionicons name="arrow-undo-outline" size={16} color={palette.inkSoft} />
                  <Text style={styles.undoText}>復原</Text>
                </Pressable>
              ) : null}
              <Pressable onPress={() => setCsvImportVisible(true)} accessibilityRole="button" accessibilityLabel="備份與匯入" style={({ pressed }) => [styles.undoButton, pressed && styles.pressed]}>
                <Ionicons name="download-outline" size={16} color={palette.inkSoft} />
                <Text style={styles.undoText}>備份・匯入</Text>
              </Pressable>
            </View>
          ) : undefined}>帳目</PageTitle>
        </View>

        <View style={styles.sticky}>
          <View style={styles.monthNav}>
            <Pressable onPress={() => shiftMonth(-1)} accessibilityRole="button" accessibilityLabel="前一個月" style={styles.monthArrow}><Ionicons name="chevron-back" size={22} color={palette.inkSoft} /></Pressable>
            <Text style={styles.monthText}>{monthLabel(viewMonth)}</Text>
            <Pressable onPress={() => shiftMonth(1)} accessibilityRole="button" accessibilityLabel="下一個月" style={styles.monthArrow}><Ionicons name="chevron-forward" size={22} color={palette.inkSoft} /></Pressable>
          </View>
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filterRow}>
            {filters.map((item) => <Chip key={item.id} label={item.label} selected={item.id === filter} onPress={() => setFilter(item.id)} />)}
          </ScrollView>
        </View>

        <View style={styles.totals}>
          <Text style={styles.totalText}>收入 <Text style={[styles.totalValue, { color: monthTotals.income < 0 ? palette.rose : palette.teal }]}>{formatMoney(monthTotals.income)}</Text></Text>
          <Text style={styles.totalText}>支出 <Text style={styles.totalValue}>{formatMoney(monthTotals.expense)}</Text></Text>
        </View>

        {isLoaded && (!hasHistory || (subscriptions.length === 0 && installments.length === 0)) ? (
          <Card style={styles.migrateCard}>
            <Text style={styles.migrateTitle}>從舊版搬資料過來</Text>
            <Text style={styles.migrateText}>備份檔或 CSV 都可以從這裡放進來。帳目和固定支出都有資料後，這個區塊就會消失。</Text>
            <Pressable onPress={() => setCsvImportVisible(true)} style={({ pressed }) => [styles.migrateButton, pressed && styles.pressed]}>
              <Text style={styles.migrateButtonText}>選擇檔案</Text>
            </Pressable>
          </Card>
        ) : null}

        {groups.length === 0 && entries.length > 0 ? <Text style={styles.empty}>這個月還沒有{filter === "all" ? "" : "這類"}帳目</Text> : null}
        {groups.map(([date, items]) => (
          <View key={date} style={styles.group}>
            <Text style={styles.dayHeading}>{dayHeading(date)}</Text>
            <Card>
              {items.map((entry, index) => (
                <View key={entry.id}>
                  {index > 0 ? <Divider inset={20} /> : null}
                  <EntryRow entry={entry} onPress={() => openEntry(entry)} />
                </View>
              ))}
            </Card>
          </View>
        ))}

        {entries.length > 0 ? (
          <Card style={styles.investCard}>
            <Text style={styles.investSection}>{Number(viewMonth.slice(5))} 月投資</Text>
            {[
              { label: "本月損益", value: monthInvestment.profit - monthInvestment.loss },
              { label: "本月提領", value: monthInvestment.withdrawn, plain: true },
            ].map((row) => (
              <View key={row.label} style={styles.investRow}>
                <Text style={styles.investLabel}>{row.label}</Text>
                <Text style={[styles.investValue, tabularNums, { color: row.plain || row.value === 0 ? palette.ink : row.value < 0 ? palette.rose : palette.teal }]}>{formatMoney(row.value)}</Text>
              </View>
            ))}
            <View style={styles.investBody}>
              <Text style={styles.investSection}>累計</Text>
              {[
                { label: "累計獲利", value: investmentTotals.profit, color: palette.teal },
                { label: "累計虧損", value: -investmentTotals.loss, color: palette.rose },
                { label: "累計已提領", value: investmentTotals.withdrawn, color: palette.ink },
                { label: "損益留存", value: investmentTotals.retained, color: investmentTotals.retained < 0 ? palette.rose : palette.ink },
              ].map((row) => (
                <View key={row.label} style={styles.investRow}>
                  <Text style={styles.investLabel}>{row.label}</Text>
                  <Text style={[styles.investValue, tabularNums, { color: row.color }]}>{formatMoney(row.value)}</Text>
                </View>
              ))}
              <Text style={styles.investNote}>留存＝獲利－虧損－已提領。自第一筆紀錄起累計，不含本金。</Text>
            </View>
          </Card>
        ) : null}
      </ScrollView>
      <CsvImportSheet visible={csvImportVisible} entries={entries} onClose={() => setCsvImportVisible(false)} onImport={appendEntries} />
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette) {
  return StyleSheet.create({
    content: { paddingBottom: 32, maxWidth: 560, width: "100%", alignSelf: "center" },
    headerBlock: { paddingHorizontal: 20, paddingTop: 16 },
    undoButton: { flexDirection: "row", alignItems: "center", gap: 6, minHeight: 36, paddingHorizontal: 14, borderRadius: 99, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
    undoText: { color: palette.inkSoft, fontSize: 14 },
    sticky: { backgroundColor: palette.paper, paddingBottom: 8 },
    monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", paddingHorizontal: 8, minHeight: 48 },
    monthArrow: { width: 48, height: 48, alignItems: "center", justifyContent: "center" },
    monthText: { color: palette.ink, fontFamily: fonts.serif, fontSize: 17, fontWeight: "600" },
    filterRow: { gap: 8, paddingHorizontal: 20 },
    totals: { flexDirection: "row", gap: 20, paddingHorizontal: 20, paddingTop: 6, paddingBottom: 4 },
    totalText: { color: palette.muted, fontSize: 14 },
    totalValue: { color: palette.ink, fontFamily: fonts.serif, fontSize: 15, fontWeight: "600" },
    group: { paddingHorizontal: 20, marginTop: 18 },
    dayHeading: { color: palette.muted, fontSize: 13, marginBottom: 8, marginLeft: 4 },
    empty: { color: palette.muted, fontSize: 15, textAlign: "center", paddingVertical: 48 },
    migrateCard: { marginHorizontal: 20, marginTop: 18, paddingVertical: 20 },
    migrateTitle: { color: palette.ink, fontFamily: fonts.serif, fontSize: 17, fontWeight: "600" },
    migrateText: { color: palette.inkSoft, fontSize: 14, lineHeight: 21, marginTop: 6 },
    migrateButton: { marginTop: 14, minHeight: 46, borderRadius: 12, backgroundColor: palette.primary, alignItems: "center", justifyContent: "center" },
    migrateButtonText: { color: palette.primaryText, fontSize: 15, fontWeight: "600" },
    investCard: { marginHorizontal: 20, marginTop: 28 },
    headerActions: { flexDirection: "row", gap: 8 },
    investSection: { color: palette.muted, fontSize: 13, paddingTop: 14, paddingBottom: 2 },
    investBody: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border, marginTop: 8, paddingBottom: 8 },
    investRow: { minHeight: 40, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    investLabel: { color: palette.inkSoft, fontSize: 15 },
    investValue: { fontFamily: fonts.serif, fontSize: 16, fontWeight: "600" },
    investNote: { color: palette.muted, fontSize: 12, lineHeight: 18, marginTop: 6, marginBottom: 6 },
    pressed: { opacity: 0.7 },
  });
}
