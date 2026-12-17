import { useMemo } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { EntryRow } from "@/components/entry-row";
import { Card, Divider, Metric, SectionTitle, fonts, formatMoney, tabularNums, type FinancePalette, usePalette } from "@/components/finance-ui";
import { ScreenContainer } from "@/components/screen-container";
import Ionicons from "@/components/finance-icon";
import { useOpenEntrySheet } from "@/lib/entry-sheet";
import { useThemeContext } from "@/lib/theme-provider";
import { dateLabel } from "@/lib/finance-data";
import { useFinance } from "@/lib/finance-store";
import { useRouter } from "@/lib/web-router";

const weekdays = ["日", "一", "二", "三", "四", "五", "六"];

export default function HomeScreen() {
  const palette = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const router = useRouter();
  const openEntry = useOpenEntrySheet();
  const { activeEntries, summary, isLoaded } = useFinance();
  const { colorScheme, toggleColorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const recentEntries = useMemo(() => activeEntries.slice(0, 5), [activeEntries]);
  const today = new Date();
  const todayLabel = `${today.getMonth() + 1} 月 ${today.getDate()} 日 星期${weekdays[today.getDay()]}`;
  const hasInvestment = summary.stockProfit !== 0 || summary.stockWithdrawal !== 0;

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View style={styles.topRow}>
          <Text style={styles.date}>{todayLabel}</Text>
          <Pressable
            onPress={toggleColorScheme}
            accessibilityRole="button"
            accessibilityLabel={isDark ? "切換成淺色" : "切換成深色"}
            hitSlop={8}
            style={({ pressed }) => [styles.themeButton, pressed && { opacity: 0.6 }]}
          >
            <Ionicons name={isDark ? "sun" : "moon"} size={18} color={palette.inkSoft} />
          </Pressable>
        </View>

        <View style={styles.hero}>
          <Text style={styles.heroLabel}>本月可動用</Text>
          <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.heroValue, tabularNums, summary.availableCash < 0 && { color: palette.rose }]}>
            {isLoaded ? formatMoney(summary.availableCash) : "—"}
          </Text>
          <Text style={styles.heroNote}>接案收入＋股票提領－支出</Text>
          <View style={styles.metrics}>
            <Metric label="收入" value={summary.totalIncome} color={palette.teal} />
            <View style={styles.metricRule} />
            <Metric label="支出" value={summary.expenses} />
          </View>
          {hasInvestment ? (
            <View style={styles.investLine}>
              <Text style={styles.investText}>股票損益 <Text style={[styles.investValue, { color: summary.stockProfit < 0 ? palette.rose : palette.teal }]}>{formatMoney(summary.stockProfit, true)}</Text></Text>
              <Text style={styles.investText}>已提領 <Text style={styles.investValue}>{formatMoney(summary.stockWithdrawal)}</Text></Text>
            </View>
          ) : null}
        </View>

        <View>
          <SectionTitle title="最近帳目" action="全部" onAction={() => router.push("/ledger")} />
          <Card>
            {recentEntries.length === 0 ? (
              <Pressable onPress={() => openEntry()} style={styles.empty}>
                <Text style={styles.emptyText}>這個月還沒有帳目</Text>
                <Text style={styles.emptyAction}>記第一筆</Text>
              </Pressable>
            ) : recentEntries.map((entry, index) => (
              <View key={entry.id}>
                {index > 0 ? <Divider inset={20} /> : null}
                <EntryRow entry={entry} meta={dateLabel(entry.date)} onPress={() => openEntry(entry)} />
              </View>
            ))}
          </Card>
        </View>
      </ScrollView>
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette) {
  return StyleSheet.create({
    content: { paddingHorizontal: 20, paddingTop: 20, paddingBottom: 32, gap: 28, maxWidth: 560, width: "100%", alignSelf: "center" },
    topRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    date: { color: palette.muted, fontSize: 14 },
    themeButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center", backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
    hero: { marginTop: -18 },
    heroLabel: { color: palette.inkSoft, fontSize: 15, marginTop: 14, marginBottom: 6 },
    heroValue: { color: palette.ink, fontFamily: fonts.serif, fontSize: 44, fontWeight: "600", letterSpacing: 0.3 },
    heroNote: { color: palette.muted, fontSize: 13, marginTop: 6 },
    metrics: { flexDirection: "row", alignItems: "center", marginTop: 22, paddingTop: 18, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border },
    metricRule: { width: StyleSheet.hairlineWidth, height: 36, backgroundColor: palette.border, marginHorizontal: 18 },
    investLine: { flexDirection: "row", gap: 20, marginTop: 14, flexWrap: "wrap" },
    investText: { color: palette.muted, fontSize: 13 },
    investValue: { color: palette.inkSoft, fontSize: 14, fontFamily: fonts.serif, fontWeight: "600" },
    empty: { minHeight: 96, alignItems: "center", justifyContent: "center", gap: 6 },
    emptyText: { color: palette.muted, fontSize: 15 },
    emptyAction: { color: palette.primary, fontSize: 15, fontWeight: "600" },
  });
}
