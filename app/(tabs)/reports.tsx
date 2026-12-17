import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, Divider, Metric, SectionTitle, formatMoney, usePalette, type FinancePalette } from "@/components/finance-ui";
import { ScreenContainer } from "@/components/screen-container";
import { monthKey, monthLabel, shortMonthLabel } from "@/lib/finance-data";
import { useThemeContext } from "@/lib/theme-provider";
import { useFinance } from "@/lib/finance-store";

type CategoryView = "income" | "expense" | "stock-withdrawal";
const categoryViews: { key: CategoryView; label: string }[] = [
  { key: "income", label: "收入" },
  { key: "expense", label: "支出" },
  { key: "stock-withdrawal", label: "投資提領" },
];

export default function ReportsScreen() {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const { activeMonthLabel, activeMonth, activeEntries, entries, monthlySeries, summary } = useFinance();
  const [categoryView, setCategoryView] = useState<CategoryView>("expense");
  const [breakdownMonth, setBreakdownMonth] = useState(activeMonth);
  const categoryColors: Record<CategoryView, string> = {
    income: palette.teal,
    expense: palette.rose,
    "stock-withdrawal": palette.gold,
  };
  const highest = Math.max(1, ...monthlySeries.flatMap((item) => [Math.abs(item.income), Math.abs(item.expense)]));
  const breakdownTotal = Math.max(0, summary.expenses, summary.fixedCommitment);
  const fixedShare = breakdownTotal > 0 ? Math.round((summary.fixedCommitment / breakdownTotal) * 100) : 0;
  const commitmentExcess = Math.max(0, summary.fixedCommitment - summary.expenses);
  const expenseParts = [
    { label: "一般生活與工作", value: Math.max(0, summary.expenses - summary.fixedCommitment), color: palette.inkSoft },
    { label: "分期付款", value: summary.installmentCommitment, color: palette.gold },
    { label: "固定訂閱", value: summary.subscriptionCommitment, color: palette.goldText },
  ];
  const selectedMonthEntries = entries.filter((entry) => monthKey(entry.date) === breakdownMonth);
  const includedEntries = selectedMonthEntries.filter((entry) => {
    if (categoryView === "expense") return entry.type === "expense";
    if (categoryView === "income") return entry.type === "freelance" || entry.type === "stock-profit";
    return entry.type === "stock-withdrawal";
  });
  const categoryRows = Object.entries(includedEntries.reduce<Record<string, number>>((totals, entry) => {
    const category = entry.category?.trim() || "未分類";
    totals[category] = (totals[category] ?? 0) + entry.amount;
    return totals;
  }, {})).map(([label, value]) => ({ label, value })).sort((a, b) => Math.abs(b.value) - Math.abs(a.value));
  const categoryMaximum = Math.max(1, ...categoryRows.map((row) => Math.abs(row.value)));
  const selectedView = categoryViews.find((view) => view.key === categoryView)!;
  const selectedViewColor = categoryColors[selectedView.key];

  const shiftBreakdownMonth = (delta: number) => {
    const [year, month] = breakdownMonth.split("-").map(Number);
    const next = new Date(year, month - 1 + delta, 1);
    const nextMonth = monthKey(next);
    if (nextMonth <= activeMonth) setBreakdownMonth(nextMonth);
  };

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View><Text style={styles.kicker}>MONTHLY ANALYSIS</Text><Text style={styles.title}>收支圖表</Text><Text style={styles.caption}>看見趨勢，才能安排下一筆自由。</Text></View>

        <View style={styles.resultCard}>
          <View style={styles.resultTop}><View><Text style={styles.resultLabel}>{activeMonthLabel}月結預估</Text><Text style={[styles.resultValue, summary.netResult < 0 && { color: palette.rose }]}>{formatMoney(summary.netResult)}</Text></View><View style={styles.resultBadge}><Ionicons name={summary.netResult < 0 ? "arrow-down" : "arrow-up"} size={14} color={summary.netResult < 0 ? palette.rose : palette.teal} /><Text style={[styles.resultBadgeText, summary.netResult < 0 && { color: palette.rose }]}>{summary.netResult < 0 ? "負向" : "正向"}</Text></View></View>
          <View style={styles.resultMetrics}><Metric label="整體收入" value={summary.totalIncome} tone="light" /><View style={styles.resultRule} /><Metric label="整體支出" value={summary.expenses} tone="rose" /></View>
        </View>

        <View>
          <SectionTitle eyebrow="6 MONTH VIEW" title="每月收入與支出" />
          <Card style={styles.chartCard}>
            <View style={styles.legend}><View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: palette.teal }]} /><Text style={styles.legendText}>收入</Text></View><View style={styles.legendItem}><View style={[styles.legendDot, { backgroundColor: palette.gold }]} /><Text style={styles.legendText}>支出</Text></View></View>
            <View style={styles.chart}>
              {monthlySeries.map((item, index) => <View key={item.month} style={styles.barGroup}><View style={styles.barPair}><View accessibilityLabel={`${shortMonthLabel(item.month)}收入 ${formatMoney(item.income, true)}`} style={[styles.bar, { height: Math.max(3, (Math.abs(item.income) / highest) * 122), backgroundColor: item.income < 0 ? palette.rose : palette.teal }]} /><View accessibilityLabel={`${shortMonthLabel(item.month)}支出 ${formatMoney(item.expense)}`} style={[styles.bar, { height: Math.max(3, (Math.abs(item.expense) / highest) * 122), backgroundColor: palette.gold }]} /></View><Text style={[styles.barLabel, index === monthlySeries.length - 1 && styles.barLabelCurrent]}>{shortMonthLabel(item.month)}</Text></View>)}
            </View>
            <View style={styles.chartFooter}><Text style={styles.chartFooterText}>本月與前月收入差額</Text><Text style={[styles.chartFooterValue, summary.totalIncome - monthlySeries[monthlySeries.length - 2].income < 0 && { color: palette.rose }]}>{formatMoney(summary.totalIncome - monthlySeries[monthlySeries.length - 2].income, true)}</Text></View>
          </Card>
        </View>

        <View>
          <SectionTitle eyebrow="CATEGORY BREAKDOWN" title="分類收入與開銷" />
          <Card style={styles.categoryCard}>
            <View style={styles.monthNavigator}>
              <Pressable onPress={() => shiftBreakdownMonth(-1)} style={styles.monthButton} accessibilityLabel="查看前一個月分類"><Ionicons name="chevron-back" size={17} color={palette.ink} /></Pressable>
              <Text style={styles.monthName}>{monthLabel(breakdownMonth)}</Text>
              <Pressable onPress={() => shiftBreakdownMonth(1)} disabled={breakdownMonth >= activeMonth} style={[styles.monthButton, breakdownMonth >= activeMonth && styles.monthButtonDisabled]} accessibilityLabel="查看下一個月分類"><Ionicons name="chevron-forward" size={17} color={palette.ink} /></Pressable>
            </View>
            <View style={styles.categoryTabs}>
              {categoryViews.map((view) => {
                const selected = view.key === categoryView;
                return <Pressable key={view.key} onPress={() => setCategoryView(view.key)} style={[styles.categoryTab, selected && { backgroundColor: categoryColors[view.key], borderColor: categoryColors[view.key] }]}><Text style={[styles.categoryTabText, selected && styles.categoryTabTextSelected]}>{view.label}</Text></Pressable>;
              })}
            </View>
            <Text style={styles.categoryHint}>同分類的帳目會合併；收入含工作收入與已實現股票損益，提領分開列示。</Text>
            {categoryRows.length ? <View style={styles.categoryRows}>{categoryRows.map((row) => <View key={row.label} style={styles.categoryRow}>
              <View style={styles.categoryRowTop}><Text numberOfLines={1} style={styles.categoryLabel}>{row.label}</Text><Text style={[styles.categoryValue, row.value < 0 && { color: palette.rose }]}>{categoryView === "expense" ? formatMoney(row.value) : formatMoney(row.value, true)}</Text></View>
              <View style={styles.barTrack}><View style={[styles.categoryBar, { width: `${Math.max(3, (Math.abs(row.value) / categoryMaximum) * 100)}%`, backgroundColor: row.value < 0 ? palette.rose : selectedViewColor }]} /></View>
            </View>)}</View> : <Text style={styles.emptyCategories}>這個月還沒有這類帳目。</Text>}
          </Card>
        </View>

        <View>
          <SectionTitle eyebrow="SPENDING MIX" title="本月支出拆分" />
          <Card>
            <View style={styles.mixTop}><View accessibilityLabel={`固定負擔占支出分配 ${fixedShare}%`} style={[styles.donut, { backgroundImage: `conic-gradient(${palette.gold} 0% ${fixedShare}%, ${palette.chartTrack} ${fixedShare}% 100%)` } as any]}><View style={styles.donutInner}><Text style={styles.donutValue}>{fixedShare}%</Text><Text style={styles.donutLabel}>固定負擔</Text></View></View><View style={styles.mixCopy}><Text style={styles.mixTitle}>固定負擔保持在健康範圍</Text><Text style={styles.mixText}>{commitmentExcess > 0 ? `固定承諾高於目前已記錄支出 ${formatMoney(commitmentExcess)}；圖表以承諾總額正規化。` : `分期與訂閱佔本月支出的 ${fixedShare}%，仍有足夠彈性。`}</Text></View></View>
            <View style={styles.parts}>{expenseParts.map((part, index) => <View key={part.label}>{index ? <Divider /> : null}<View style={styles.partRow}><View style={[styles.partDot, { backgroundColor: part.color }]} /><Text style={styles.partLabel}>{part.label}</Text><Text style={styles.partValue}>{formatMoney(part.value)}</Text><Text style={styles.partPercent}>{breakdownTotal > 0 ? Math.round((part.value / breakdownTotal) * 100) : 0}%</Text></View></View>)}</View>
          </Card>
        </View>

        <View style={styles.insight}><View style={styles.insightIcon}><Ionicons name="bulb-outline" size={17} color={palette.gold} /></View><View style={{ flex: 1 }}><Text style={styles.insightTitle}>本月洞察</Text><Text style={styles.insightText}>股票損益 <Text style={{ color: summary.stockProfit < 0 ? palette.rose : palette.teal, fontWeight: "800" }}>{formatMoney(summary.stockProfit, true)}</Text> 已納入本月績效，但只有 {formatMoney(summary.stockWithdrawal)} 已成為可動用現金。</Text></View></View>
      </ScrollView>
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
    content: { paddingHorizontal: 18, paddingTop: 13, paddingBottom: 30, gap: 25 },
    kicker: { color: palette.gold, fontSize: 10, fontWeight: "900", letterSpacing: 1.45, marginBottom: 5 },
    title: { color: palette.ink, fontSize: 28, fontWeight: "800", letterSpacing: -0.75 },
    caption: { color: palette.muted, fontSize: 12, marginTop: 8 },
    resultCard: { backgroundColor: palette.resultSurface, borderWidth: 1, borderColor: palette.resultBorder, borderRadius: 25, padding: 19 },
    resultTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
    resultLabel: { color: palette.teal, fontSize: 11, fontWeight: "800", marginBottom: 7 },
    resultValue: { color: palette.ink, fontSize: 30, fontWeight: "800", letterSpacing: -0.9 },
    resultBadge: { backgroundColor: palette.card, borderRadius: 99, paddingHorizontal: 9, height: 29, flexDirection: "row", gap: 4, alignItems: "center" },
    resultBadgeText: { color: palette.teal, fontSize: 10, fontWeight: "800" },
    resultMetrics: { flexDirection: "row", marginTop: 18, alignItems: "center", gap: 24 },
    resultRule: { height: 32, width: StyleSheet.hairlineWidth, backgroundColor: palette.resultRule },
    chartCard: { paddingBottom: 14 },
    legend: { flexDirection: "row", gap: 15, marginBottom: 18 },
    legendItem: { flexDirection: "row", alignItems: "center", gap: 5 },
    legendDot: { width: 7, height: 7, borderRadius: 9 },
    legendText: { color: palette.muted, fontSize: 10, fontWeight: "700" },
    chart: { flexDirection: "row", height: 151, alignItems: "flex-end", justifyContent: "space-between", borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: palette.line },
    barGroup: { alignItems: "center", flex: 1 },
    barPair: { height: 127, flexDirection: "row", alignItems: "flex-end", gap: 3 },
    bar: { width: 8, borderTopLeftRadius: 4, borderTopRightRadius: 4 },
    barLabel: { color: palette.muted, fontSize: 9, fontWeight: "700", marginTop: 8 },
    barLabelCurrent: { color: palette.ink, fontWeight: "900" },
    chartFooter: { paddingTop: 13, flexDirection: "row", justifyContent: "space-between" },
    chartFooterText: { color: palette.muted, fontSize: 10 },
    chartFooterValue: { color: palette.teal, fontSize: 11, fontWeight: "900" },
    categoryCard: { padding: 15 },
    monthNavigator: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 13 },
    monthButton: { width: 32, height: 32, borderRadius: 11, backgroundColor: palette.neutralSurface, alignItems: "center", justifyContent: "center" },
    monthButtonDisabled: { opacity: 0.35 },
    monthName: { color: palette.ink, fontSize: 13, fontWeight: "900" },
    categoryTabs: { flexDirection: "row", gap: 6, marginBottom: 10 },
    categoryTab: { flex: 1, height: 34, borderRadius: 11, alignItems: "center", justifyContent: "center", backgroundColor: palette.neutralSurface, borderWidth: 1, borderColor: palette.neutralBorder },
    categoryTabText: { color: palette.inkSoft, fontSize: 10, fontWeight: "800" },
    categoryTabTextSelected: { color: isDark ? palette.primaryText : "#FFFFFF" },
    categoryHint: { color: palette.muted, fontSize: 9, lineHeight: 14, marginBottom: 7 },
    categoryRows: { gap: 12, paddingTop: 4 },
    categoryRow: { gap: 6 },
    categoryRowTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", gap: 12 },
    categoryLabel: { flex: 1, color: palette.inkSoft, fontSize: 11, fontWeight: "700" },
    categoryValue: { color: palette.ink, fontSize: 11, fontWeight: "900" },
    barTrack: { height: 5, borderRadius: 99, backgroundColor: palette.chartTrack, overflow: "hidden" },
    categoryBar: { height: "100%", borderRadius: 99 },
    emptyCategories: { color: palette.muted, fontSize: 11, paddingVertical: 14, textAlign: "center" },
    mixTop: { flexDirection: "row", alignItems: "center", gap: 17 },
    donut: { width: 91, height: 91, borderRadius: 50, alignItems: "center", justifyContent: "center" },
    donutInner: { width: 69, height: 69, borderRadius: 40, backgroundColor: palette.card, alignItems: "center", justifyContent: "center" },
    donutValue: { color: palette.ink, fontSize: 17, fontWeight: "900" },
    donutLabel: { color: palette.muted, fontSize: 8, fontWeight: "700", marginTop: 2 },
    mixCopy: { flex: 1 },
    mixTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", lineHeight: 19, marginBottom: 5 },
    mixText: { color: palette.muted, fontSize: 10, lineHeight: 15 },
    parts: { marginTop: 18 },
    partRow: { minHeight: 40, flexDirection: "row", alignItems: "center", gap: 7 },
    partDot: { width: 8, height: 8, borderRadius: 9 },
    partLabel: { color: palette.inkSoft, fontSize: 11, fontWeight: "700", flex: 1 },
    partValue: { color: palette.ink, fontSize: 11, fontWeight: "900" },
    partPercent: { color: palette.muted, fontSize: 10, width: 28, textAlign: "right" },
    insight: { backgroundColor: isDark ? palette.warningSurface : palette.card, borderRadius: 19, padding: 15, flexDirection: "row", gap: 11, borderWidth: 1, borderColor: isDark ? palette.goldBorder : palette.border },
    insightIcon: { width: 31, height: 31, borderRadius: 10, backgroundColor: isDark ? palette.primary : palette.ink, alignItems: "center", justifyContent: "center" },
    insightTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 4 },
    insightText: { color: palette.inkSoft, fontSize: 10, lineHeight: 15 },
  });
}
