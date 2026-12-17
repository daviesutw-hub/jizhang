import Ionicons from "@/components/finance-icon";
import { useRouter } from "@/lib/web-router";
import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, Divider, IconDisc, Metric, SectionTitle, formatMoney, type FinancePalette, usePalette } from "@/components/finance-ui";
import { QuickEntrySheet } from "@/components/quick-entry-sheet";
import { ScreenContainer } from "@/components/screen-container";
import { dateLabel, entryMeta, type EntryType } from "@/lib/finance-data";
import { useFinance } from "@/lib/finance-store";
import { useThemeContext } from "@/lib/theme-provider";

function entryTone(type: EntryType, palette: FinancePalette) {
  if (type === "expense") return { soft: palette.roseSoft, accent: palette.rose };
  if (type === "stock-profit") return { soft: palette.goldSoft, accent: palette.goldText };
  if (type === "stock-withdrawal") return { soft: palette.goldSurface, accent: palette.goldText };
  return { soft: palette.greenSoft, accent: palette.teal };
}

export default function HomeScreen() {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const [sheetVisible, setSheetVisible] = useState(false);
  const router = useRouter();
  const { activeEntries, activeMonthLabel, summary, addEntry } = useFinance();
  const recentEntries = useMemo(() => activeEntries.slice(0, 4), [activeEntries]);

  return (
    <ScreenContainer style={{ backgroundColor: palette.paper }}>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        <View style={styles.topBar}>
          <View>
            <Text style={styles.kicker}>{activeMonthLabel}・財務總覽</Text>
            <Text style={styles.greeting}>把每一筆努力，安放成序。</Text>
          </View>
          <View style={styles.monogram}><Text style={styles.monogramText}>序</Text></View>
        </View>

        <View style={styles.statementCard}>
          <View style={styles.statementHeader}>
            <View>
              <Text style={[styles.statementEyebrow, isDark && styles.statementEyebrowDark]}>本月可動用現金</Text>
              <Text style={[styles.availableValue, isDark && styles.availableValueDark, summary.availableCash < 0 && { color: palette.rose }]}>{formatMoney(summary.availableCash)}</Text>
              <Text style={[styles.statementFormula, isDark && styles.statementFormulaDark]}>接案實收 ＋ 股票提領 − 全部支出</Text>
            </View>
          </View>
          <View style={[styles.statementDivider, isDark && styles.statementDividerDark]} />
          <View style={styles.metricRow}>
          <Metric label="本月總收入" value={summary.totalIncome} note="含已實現股票損益" tone={isDark ? "dark" : "light"} />
              <View style={[styles.metricLine, isDark && styles.metricLineDark]} />
              <Metric label="本月支出" value={summary.expenses} note="含分期與訂閱" tone={isDark ? "dark" : "light"} />
          </View>
        </View>

        <Pressable onPress={() => setSheetVisible(true)} style={({ pressed }) => [styles.quickBar, pressed && styles.pressed]}>
          <View style={styles.quickIcon}><Ionicons name="add" size={21} color={palette.paper} /></View>
          <View style={styles.quickTextWrap}>
            <Text style={styles.quickTitle}>快速記帳</Text>
            <Text style={styles.quickSubtitle}>收入、支出、股票損益或提領</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={palette.inkSoft} />
        </Pressable>

        <View style={styles.section}>
          <SectionTitle eyebrow="MONEY FLOW" title="收入，不只一種" />
          <View style={styles.flowCard}>
            <View style={styles.flowRow}>
              <IconDisc icon="camera-outline" tone="gold" />
              <View style={styles.flowInfo}><Text style={styles.flowLabel}>接案實收</Text><Text style={styles.flowCaption}>可直接支配的工作收入</Text></View>
              <Text style={styles.flowAmount}>{formatMoney(summary.freelanceIncome)}</Text>
            </View>
            <Divider />
            <View style={styles.flowRow}>
              <IconDisc icon="trending-up-outline" tone="gold" />
              <View style={styles.flowInfo}><Text style={styles.flowLabel}>股票已實現損益</Text><Text style={styles.flowCaption}>計入績效，不等於現金</Text></View>
              <Text style={styles.flowAmount}>{formatMoney(summary.stockProfit, true)}</Text>
            </View>
            <Divider />
            <View style={styles.flowRow}>
              <IconDisc icon="wallet-outline" tone="green" />
              <View style={styles.flowInfo}><Text style={styles.flowLabel}>本月已提領</Text><Text style={styles.flowCaption}>真正轉入生活帳戶的金額</Text></View>
              <Text style={[styles.flowAmount, { color: palette.teal }]}>{formatMoney(summary.stockWithdrawal)}</Text>
            </View>
          </View>
        </View>

        <View style={styles.section}>
          <SectionTitle eyebrow="RECENT LEDGER" title="最近帳目" action="全部帳目" onAction={() => router.push("/ledger")} />
          <Card style={styles.ledgerCard}>
            {recentEntries.map((entry, index) => {
              const tone = isDark ? entryTone(entry.type, palette) : entryMeta[entry.type];
              const signedAmount = entry.type === "expense" ? -Math.abs(entry.amount) : entry.amount;
              const amountColor = signedAmount < 0 ? palette.rose : entry.type === "stock-profit" ? palette.goldText : palette.teal;
              return (
                <View key={entry.id}>
                  <View style={styles.ledgerRow}>
                    <View style={[styles.ledgerDot, { backgroundColor: tone.soft }]}><View style={[styles.ledgerDotCore, { backgroundColor: tone.accent }]} /></View>
                    <View style={styles.ledgerName}><Text style={styles.ledgerTitle}>{entry.title}</Text><Text style={styles.ledgerMeta}>{dateLabel(entry.date)} · {entry.category}</Text></View>
                    <Text style={[styles.ledgerAmount, { color: amountColor }]}>{formatMoney(signedAmount, true)}</Text>
                  </View>
                  {index < recentEntries.length - 1 ? <Divider /> : null}
                </View>
              );
            })}
          </Card>
        </View>
      </ScrollView>

      <QuickEntrySheet visible={sheetVisible} onClose={() => setSheetVisible(false)} onSave={addEntry} />
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
  scrollContent: { paddingHorizontal: 18, paddingTop: 13, paddingBottom: 32, gap: 24 },
  topBar: { flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between" },
  kicker: { color: palette.gold, fontSize: 10, fontWeight: "900", letterSpacing: 1.45, marginBottom: 6 },
  greeting: { color: palette.ink, fontSize: 24, lineHeight: 31, fontWeight: "800", letterSpacing: -0.5 },
  monogram: { width: 42, height: 42, alignItems: "center", justifyContent: "center", backgroundColor: palette.ink, borderRadius: 15 },
  monogramText: { color: palette.gold, fontSize: 19, fontFamily: "serif", fontWeight: "700" },
  statementCard: { backgroundColor: palette.paper, borderWidth: 1, borderColor: palette.border, borderRadius: 28, padding: 20, shadowColor: "#17231F", shadowOpacity: 0.05, shadowRadius: 16, shadowOffset: { width: 0, height: 6 }, elevation: 2 },
  statementCardDark: { backgroundColor: palette.paper, borderTopColor: palette.insetLight, borderLeftColor: palette.insetLight, borderRightColor: palette.insetDark, borderBottomColor: palette.insetDark, shadowColor: palette.insetDark, shadowOpacity: 0.1, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 2 },
  statementHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start" },
  statementEyebrow: { color: palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 0.45, marginBottom: 7 },
  statementEyebrowDark: { color: palette.primaryMuted },
  availableValue: { color: palette.ink, fontSize: 34, fontWeight: "800", letterSpacing: -1.15 },
  availableValueDark: { color: palette.primaryText },
  statementFormula: { color: palette.muted, fontSize: 10, marginTop: 5 },
  statementFormulaDark: { color: palette.primaryMuted },
  statementDivider: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line, marginVertical: 19 },
  statementDividerDark: { backgroundColor: palette.line },
  metricRow: { flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
  metricLine: { height: 34, width: StyleSheet.hairlineWidth, backgroundColor: palette.line },
  metricLineDark: { backgroundColor: palette.line },
  quickBar: { minHeight: 64, borderRadius: 20, padding: 10, paddingRight: 16, backgroundColor: palette.goldSoft, flexDirection: "row", alignItems: "center", gap: 11 },
  quickIcon: { width: 43, height: 43, alignItems: "center", justifyContent: "center", borderRadius: 14, backgroundColor: palette.ink },
  quickTextWrap: { flex: 1 },
  quickTitle: { color: palette.ink, fontSize: 14, fontWeight: "900", marginBottom: 3 },
  quickSubtitle: { color: palette.inkSoft, fontSize: 11 },
  section: { gap: 0 },
  flowCard: { backgroundColor: palette.card, borderRadius: 24, paddingHorizontal: 17, borderWidth: 1, borderColor: palette.border },
  flowRow: { flexDirection: "row", alignItems: "center", gap: 11, paddingVertical: 15 },
  flowInfo: { flex: 1 },
  flowLabel: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 3 },
  flowCaption: { color: palette.muted, fontSize: 10 },
  flowAmount: { color: palette.ink, fontSize: 14, fontWeight: "900" },
  ledgerCard: { paddingVertical: 4 },
  ledgerRow: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 10 },
  ledgerDot: { width: 31, height: 31, borderRadius: 11, justifyContent: "center", alignItems: "center" },
  ledgerDotCore: { width: 8, height: 8, borderRadius: 10 },
  ledgerName: { flex: 1 },
  ledgerTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 3 },
  ledgerMeta: { color: palette.muted, fontSize: 10 },
  ledgerAmount: { fontSize: 13, fontWeight: "900" },
  pressed: { opacity: 0.78, transform: [{ scale: 0.987 }] },
  });
}
