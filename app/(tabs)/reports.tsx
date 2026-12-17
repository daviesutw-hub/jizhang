import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import Ionicons from "@/components/finance-icon";
import { Card, Metric, PageTitle, SectionTitle, Segmented, fonts, formatMoney, tabularNums, usePalette, useThemeExtras, type FinancePalette } from "@/components/finance-ui";
import { ScreenContainer } from "@/components/screen-container";
import { monthKey, monthLabel, shortMonthLabel } from "@/lib/finance-data";
import { useFinance } from "@/lib/finance-store";

type CategoryView = "expense" | "income" | "stock-withdrawal";
const categoryViews: { key: CategoryView; label: string }[] = [
  { key: "expense", label: "支出" },
  { key: "income", label: "收入" },
  { key: "stock-withdrawal", label: "提領" },
];
const CHART_HEIGHT = 140;

export default function ReportsScreen() {
  const palette = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { activeMonth, entries, monthlySeries, summary } = useFinance();
  const [categoryView, setCategoryView] = useState<CategoryView>("expense");
  const [breakdownMonth, setBreakdownMonth] = useState(activeMonth);
  const incomeColor = palette.teal;
  const expenseColor = useThemeExtras().chartExpense;
  const highest = Math.max(1, ...monthlySeries.flatMap((item) => [Math.abs(item.income), Math.abs(item.expense)]));

  const categoryRows = useMemo(() => {
    const included = entries.filter((entry) => {
      if (monthKey(entry.date) !== breakdownMonth) return false;
      if (categoryView === "expense") return entry.type === "expense";
      if (categoryView === "income") return entry.type === "freelance" || entry.type === "stock-profit";
      return entry.type === "stock-withdrawal";
    });
    const totals = included.reduce<Record<string, number>>((current, entry) => {
      const category = entry.category?.trim() || "未分類";
      current[category] = (current[category] ?? 0) + entry.amount;
      return current;
    }, {});
    return Object.entries(totals).map(([label, value]) => ({ label, value })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  }, [entries, breakdownMonth, categoryView]);
  const categoryTotal = categoryRows.reduce((sum, row) => sum + Math.abs(row.value), 0);
  const categoryMaximum = Math.max(1, ...categoryRows.map((row) => Math.abs(row.value)));
  const barColor = categoryView === "expense" ? palette.primary : categoryView === "income" ? palette.teal : palette.inkSoft;

  const shiftBreakdownMonth = (delta: number) => {
    const [year, month] = breakdownMonth.split("-").map(Number);
    const nextMonth = monthKey(new Date(year, month - 1 + delta, 1));
    if (nextMonth <= activeMonth) setBreakdownMonth(nextMonth);
  };
  const atLatest = breakdownMonth >= activeMonth;

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <PageTitle>圖表</PageTitle>

        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>本月結餘</Text>
          <Text style={[styles.summaryValue, tabularNums, summary.netResult < 0 && { color: palette.rose }]}>{formatMoney(summary.netResult)}</Text>
          <View style={styles.metrics}>
            <Metric label="收入" value={summary.totalIncome} color={palette.teal} />
            <View style={styles.metricRule} />
            <Metric label="支出" value={summary.expenses} />
          </View>
        </View>

        <View>
          <SectionTitle title="近六個月" />
          <Card style={styles.chartCard}>
            <View style={styles.legend}>
              <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: incomeColor }]} /><Text style={styles.legendText}>收入</Text></View>
              <View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: expenseColor }]} /><Text style={styles.legendText}>支出</Text></View>
            </View>
            <View style={styles.chart}>
              {monthlySeries.map((item, index) => {
                const current = index === monthlySeries.length - 1;
                return (
                  <View key={item.month} style={styles.barGroup}>
                    <View style={styles.barPair}>
                      <View accessibilityLabel={`${shortMonthLabel(item.month)}收入 ${formatMoney(item.income)}`} style={[styles.bar, { height: Math.max(2, (Math.abs(item.income) / highest) * CHART_HEIGHT), backgroundColor: item.income < 0 ? palette.rose : incomeColor }]} />
                      <View accessibilityLabel={`${shortMonthLabel(item.month)}支出 ${formatMoney(item.expense)}`} style={[styles.bar, { height: Math.max(2, (Math.abs(item.expense) / highest) * CHART_HEIGHT), backgroundColor: expenseColor }]} />
                    </View>
                    <Text style={[styles.barLabel, current && styles.barLabelCurrent]}>{shortMonthLabel(item.month)}</Text>
                  </View>
                );
              })}
            </View>
          </Card>
        </View>

        <View>
          <SectionTitle title="分類" />
          <Card style={styles.categoryCard}>
            <View style={styles.monthNav}>
              <Pressable onPress={() => shiftBreakdownMonth(-1)} style={styles.monthArrow} accessibilityLabel="前一個月"><Ionicons name="chevron-back" size={22} color={palette.inkSoft} /></Pressable>
              <Text style={styles.monthName}>{monthLabel(breakdownMonth)}</Text>
              <Pressable onPress={() => shiftBreakdownMonth(1)} disabled={atLatest} style={[styles.monthArrow, atLatest && { opacity: 0.25 }]} accessibilityLabel="下一個月"><Ionicons name="chevron-forward" size={22} color={palette.inkSoft} /></Pressable>
            </View>
            <Segmented options={categoryViews} value={categoryView} onChange={setCategoryView} />
            {categoryRows.length ? (
              <View style={styles.categoryRows}>
                {categoryRows.map((row) => {
                  const share = categoryTotal !== 0 ? Math.round((Math.abs(row.value) / categoryTotal) * 100) : 0;
                  return (
                    <View key={row.label} style={styles.categoryRow}>
                      <View style={styles.categoryRowTop}>
                        <Text numberOfLines={1} style={styles.categoryLabel}>{row.label}</Text>
                        <Text style={styles.categoryShare}>{share}%</Text>
                        <Text style={[styles.categoryValue, tabularNums, row.value < 0 && { color: palette.rose }]}>{formatMoney(row.value)}</Text>
                      </View>
                      <View style={styles.barTrack}><View style={[styles.categoryBar, { width: `${Math.max(2, (Math.abs(row.value) / categoryMaximum) * 100)}%`, backgroundColor: row.value < 0 ? palette.rose : barColor }]} /></View>
                    </View>
                  );
                })}
              </View>
            ) : <Text style={styles.empty}>這個月沒有這類帳目</Text>}
          </Card>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette) {
  return StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 16, paddingBottom: 32, gap: 28, maxWidth: 560, width: "100%", alignSelf: "center" },
    summary: { marginTop: -8 },
    summaryLabel: { color: palette.inkSoft, fontSize: 15, marginBottom: 6 },
    summaryValue: { color: palette.ink, fontFamily: fonts.serif, fontSize: 38, fontWeight: "600" },
    metrics: { flexDirection: "row", alignItems: "center", marginTop: 18, paddingTop: 16, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
    metricRule: { width: StyleSheet.hairlineWidth, height: 36, backgroundColor: palette.border, marginHorizontal: 18 },
    chartCard: { paddingVertical: 18 },
    legend: { flexDirection: "row", gap: 16, marginBottom: 16 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 6 },
    legendDot: { width: 8, height: 8, borderRadius: 4 },
    legendText: { color: palette.inkSoft, fontSize: 13 },
    chart: { height: CHART_HEIGHT + 28, flexDirection: "row", alignItems: "flex-end", justifyContent: "space-between" },
    barGroup: { flex: 1, alignItems: "center", gap: 8 },
    barPair: { height: CHART_HEIGHT, flexDirection: "row", alignItems: "flex-end", gap: 4 },
    bar: { width: 10, borderTopLeftRadius: 5, borderTopRightRadius: 5 },
    barLabel: { color: palette.muted, fontSize: 12 },
    barLabelCurrent: { color: palette.ink, fontWeight: "600" },
    categoryCard: { paddingVertical: 12 },
    monthNav: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 12, marginHorizontal: -10 },
    monthArrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    monthName: { color: palette.ink, fontFamily: fonts.serif, fontSize: 16, fontWeight: "600" },
    categoryRows: { gap: 16, marginTop: 18, marginBottom: 8 },
    categoryRow: { gap: 8 },
    categoryRowTop: { flexDirection: "row", alignItems: "baseline", gap: 10 },
    categoryLabel: { flex: 1, color: palette.ink, fontSize: 15 },
    categoryShare: { color: palette.muted, fontSize: 13 },
    categoryValue: { color: palette.ink, fontFamily: fonts.serif, fontSize: 16, fontWeight: "600", minWidth: 84, textAlign: "right" },
    barTrack: { height: 4, borderRadius: 99, overflow: "hidden", backgroundColor: palette.chartTrack },
    categoryBar: { height: "100%", borderRadius: 99 },
    empty: { color: palette.muted, fontSize: 15, textAlign: "center", paddingVertical: 28 },
  });
}
