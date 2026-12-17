import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { Alert, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { CommitmentEditorSheet } from "@/components/commitment-editor-sheet";
import { Card, Divider, IconDisc, ProgressLine, SectionTitle, formatMoney, usePalette, type FinancePalette } from "@/components/finance-ui";
import { ScreenContainer } from "@/components/screen-container";
import { useFinance } from "@/lib/finance-store";
import type { Installment, Subscription } from "@/lib/finance-data";
import { useThemeContext } from "@/lib/theme-provider";

type EditorState = { kind: "installment"; item?: Installment } | { kind: "subscription"; item?: Subscription } | null;
type InstallmentDraft = Omit<Installment, "id">;
type SubscriptionDraft = Omit<Subscription, "id">;

function confirmDelete(label: string, onConfirm: () => void) {
  const message = `確定刪除「${label}」？`;
  if (Platform.OS === "web") {
    if (typeof window !== "undefined" && window.confirm(message)) onConfirm();
    return;
  }
  Alert.alert("刪除固定項目", message, [
    { text: "取消", style: "cancel" },
    { text: "刪除", style: "destructive", onPress: onConfirm },
  ]);
}

export default function PlanScreen() {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const {
    installments, subscriptions, summary, automaticCloseMessage,
    addInstallment, updateInstallment, deleteInstallment,
    addSubscription, updateSubscription, deleteSubscription,
  } = useFinance();
  const [editor, setEditor] = useState<EditorState>(null);
  const fixedCost = summary.fixedCommitment;

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <View>
          <Text style={styles.kicker}>COMMITMENTS</Text>
          <Text style={styles.title}>固定負擔</Text>
          <Text style={styles.caption}>先看清楚承諾，再安排自由。</Text>
        </View>

        <View style={styles.fixedCard}>
          <View style={styles.fixedTop}><Text style={styles.fixedLabel}>本月固定承諾</Text><View style={styles.dotGroup}><View style={styles.dot} /><View style={[styles.dot, styles.dotFaint]} /></View></View>
          <Text style={styles.fixedAmount}>{formatMoney(fixedCost)}</Text>
          <View style={styles.fixedGrid}><View><Text style={styles.gridLabel}>分期付款</Text><Text style={styles.gridValue}>{formatMoney(summary.installmentCommitment)}</Text></View><View style={styles.gridRule} /><View><Text style={styles.gridLabel}>固定訂閱</Text><Text style={styles.gridValue}>{formatMoney(summary.subscriptionCommitment)}</Text></View></View>
        </View>

        <View>
          <View style={styles.sectionHead}><SectionTitle eyebrow="INSTALLMENTS" title="分期付款" /><Pressable onPress={() => setEditor({ kind: "installment" })} style={styles.addButton}><Ionicons name="add" size={16} color={isDark ? palette.primaryText : "#FFFFFF"} /><Text style={styles.addText}>新增分期</Text></Pressable></View>
          <View style={styles.stack}>
            {installments.length === 0 ? <Card><Text style={styles.empty}>尚未設定分期項目。</Text></Card> : null}
            {installments.map((item) => {
              const progress = item.totalTerms > 0 ? Math.min(100, (item.paid / item.totalTerms) * 100) : 0;
              const remaining = Math.max(0, item.totalTerms - item.paid);
              return <Card key={item.id}>
                <View style={styles.installHeader}><IconDisc icon="layers-outline" tone="gold" /><View style={styles.installInfo}><Text style={styles.installTitle}>{item.title}</Text><Text style={styles.installCaption}>{item.merchant} · 每月 {item.dueDay} 日</Text></View><Text style={styles.installAmount}>{formatMoney(item.monthlyAmount)}</Text></View>
                <View style={styles.progressLabels}><Text style={styles.progressLabel}>已完成 {item.paid} / {item.totalTerms} 期</Text><Text style={styles.progressLabel}>尚餘 {remaining} 期</Text></View>
                <ProgressLine value={progress} color={palette.gold} />
                <View style={styles.itemFooter}><Text style={styles.totalCaption}>原始總額 {formatMoney(item.total)}</Text><View style={styles.actions}><Pressable onPress={() => setEditor({ kind: "installment", item })} style={styles.actionButton}><Ionicons name="create-outline" size={14} color={palette.inkSoft} /><Text style={styles.actionText}>編輯</Text></Pressable><Pressable onPress={() => confirmDelete(item.title, () => deleteInstallment(item.id))} style={[styles.actionButton, styles.deleteAction]}><Ionicons name="trash-outline" size={14} color={isDark ? palette.errorText : "#874C4C"} /><Text style={styles.deleteText}>刪除</Text></Pressable></View></View>
              </Card>;
            })}
          </View>
        </View>

        <View>
          <View style={styles.sectionHead}><SectionTitle eyebrow="SUBSCRIPTIONS" title="固定訂閱" /><Pressable onPress={() => setEditor({ kind: "subscription" })} style={styles.addButton}><Ionicons name="add" size={16} color={isDark ? palette.primaryText : "#FFFFFF"} /><Text style={styles.addText}>新增訂閱</Text></Pressable></View>
          <Card style={styles.subscriptionCard}>
            {subscriptions.length === 0 ? <Text style={styles.empty}>尚未設定固定訂閱。</Text> : null}
            {subscriptions.map((item, index) => <View key={item.id}>
              <View style={styles.subscriptionRow}><View style={[styles.subIcon, !isDark && { backgroundColor: item.accent }]}><Text style={styles.subIconText}>{item.title.charAt(0)}</Text></View><View style={styles.subInfo}><Text style={styles.subTitle}>{item.title}</Text><Text style={styles.subCycle}>每月 {item.dueDay} 日扣款</Text></View><Text style={styles.subAmount}>{formatMoney(item.amount)}</Text></View>
              <View style={styles.subscriptionActions}><Pressable onPress={() => setEditor({ kind: "subscription", item })} style={styles.actionButton}><Ionicons name="create-outline" size={14} color={palette.inkSoft} /><Text style={styles.actionText}>編輯</Text></Pressable><Pressable onPress={() => confirmDelete(item.title, () => deleteSubscription(item.id))} style={[styles.actionButton, styles.deleteAction]}><Ionicons name="trash-outline" size={14} color={isDark ? palette.errorText : "#874C4C"} /><Text style={styles.deleteText}>刪除</Text></Pressable></View>
              {index < subscriptions.length - 1 ? <Divider /> : null}
            </View>)}
          </Card>
        </View>

        <View style={styles.autoCard}><View style={styles.autoIcon}><Ionicons name="sparkles" size={17} color={palette.gold} /></View><View style={{ flex: 1 }}><Text style={styles.autoTitle}>扣款日自動入帳</Text><Text style={styles.autoCopy}>扣款日當天或之後工具開啟時，會依設定金額建立支出並回填扣款日；本工具不會查詢銀行實際扣款，也不會在關閉期間背景執行。金額不同可到帳目修改或刪除。{automaticCloseMessage}</Text></View></View>

      </ScrollView>
      <CommitmentEditorSheet
        visible={editor !== null}
        kind={editor?.kind ?? "installment"}
        installment={editor?.kind === "installment" ? editor.item : undefined}
        subscription={editor?.kind === "subscription" ? editor.item : undefined}
        onClose={() => setEditor(null)}
        onSaveInstallment={(value: InstallmentDraft) => {
          if (editor?.kind === "installment" && editor.item) updateInstallment(editor.item.id, value);
          else addInstallment(value);
          setEditor(null);
        }}
        onSaveSubscription={(value: SubscriptionDraft) => {
          if (editor?.kind === "subscription" && editor.item) updateSubscription(editor.item.id, value);
          else addSubscription(value);
          setEditor(null);
        }}
      />
    </ScreenContainer>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
    content: { paddingHorizontal: 18, paddingTop: 13, paddingBottom: 30, gap: 25 },
    kicker: { color: palette.gold, fontSize: 10, fontWeight: "900", letterSpacing: 1.45, marginBottom: 5 },
    title: { color: palette.ink, fontSize: 28, fontWeight: "800", letterSpacing: -0.75 },
    caption: { color: palette.muted, fontSize: 12, marginTop: 8 },
    fixedCard: { backgroundColor: isDark ? palette.primary : palette.card, borderWidth: 1, borderColor: isDark ? palette.primary : palette.border, borderRadius: 28, padding: 20, shadowColor: "#17231F", shadowOpacity: isDark ? 0.08 : 0.04, shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 1 },
    fixedTop: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
    fixedLabel: { color: isDark ? palette.primaryMuted : palette.muted, fontSize: 11, fontWeight: "800", letterSpacing: 0.5 },
    dotGroup: { flexDirection: "row", gap: 5 },
    dot: { width: 7, height: 7, borderRadius: 10, backgroundColor: palette.gold },
    dotFaint: { opacity: 0.36 },
    fixedAmount: { color: isDark ? palette.primaryText : palette.ink, fontSize: 33, fontWeight: "800", letterSpacing: -1, marginTop: 8, marginBottom: 20 },
    fixedGrid: { flexDirection: "row", alignItems: "center" },
    gridLabel: { color: isDark ? palette.primaryMuted : palette.muted, fontSize: 10, fontWeight: "700", marginBottom: 5 },
    gridValue: { color: isDark ? palette.primaryText : palette.ink, fontSize: 15, fontWeight: "800" },
    gridRule: { height: 28, width: StyleSheet.hairlineWidth, backgroundColor: isDark ? palette.primaryMuted : palette.line, opacity: isDark ? 0.3 : 1, marginHorizontal: 28 },
    sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 2 },
    addButton: { minHeight: 34, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 3, paddingHorizontal: 10, borderRadius: 12, backgroundColor: isDark ? palette.primary : palette.teal, marginBottom: 8 },
    addText: { color: isDark ? palette.primaryText : "#FFFFFF", fontSize: 10, fontWeight: "800" },
    stack: { gap: 10 },
    installHeader: { flexDirection: "row", alignItems: "center", gap: 10, marginBottom: 16 },
    installInfo: { flex: 1 },
    installTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 4 },
    installCaption: { color: palette.muted, fontSize: 10 },
    installAmount: { color: palette.ink, fontSize: 15, fontWeight: "900" },
    progressLabels: { flexDirection: "row", justifyContent: "space-between", marginBottom: 7 },
    progressLabel: { color: palette.muted, fontSize: 10, fontWeight: "700" },
    itemFooter: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginTop: 10 },
    totalCaption: { color: palette.muted, fontSize: 10 },
    actions: { flexDirection: "row", gap: 7 },
    actionButton: { minHeight: 30, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 4, paddingHorizontal: 8, borderRadius: 10, backgroundColor: palette.neutralSurface },
    actionText: { color: palette.inkSoft, fontSize: 10, fontWeight: "800" },
    deleteAction: { backgroundColor: palette.errorSurface },
    deleteText: { color: palette.errorText, fontSize: 10, fontWeight: "800" },
    subscriptionCard: { paddingVertical: 8 },
    subscriptionRow: { minHeight: 58, flexDirection: "row", alignItems: "center", gap: 10 },
    subIcon: { width: 34, height: 34, borderRadius: 11, backgroundColor: isDark ? palette.goldSoft : undefined, alignItems: "center", justifyContent: "center" },
    subIconText: { color: isDark ? palette.goldText : "#FFFFFF", fontSize: 14, fontWeight: "900" },
    subInfo: { flex: 1 },
    subTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 4 },
    subCycle: { color: palette.muted, fontSize: 10 },
    subAmount: { color: palette.ink, fontSize: 13, fontWeight: "900" },
    subscriptionActions: { flexDirection: "row", justifyContent: "flex-end", gap: 7, paddingBottom: 9 },
    empty: { color: palette.muted, textAlign: "center", fontSize: 11, paddingVertical: 15 },
    autoCard: { flexDirection: "row", gap: 11, backgroundColor: palette.greenSoft, padding: 15, borderRadius: 19, borderWidth: 1, borderColor: isDark ? palette.teal : palette.border },
    autoIcon: { width: 31, height: 31, borderRadius: 10, backgroundColor: isDark ? palette.primary : palette.ink, alignItems: "center", justifyContent: "center" },
    autoTitle: { color: palette.ink, fontSize: 13, fontWeight: "800", marginBottom: 4 },
    autoCopy: { color: palette.inkSoft, fontSize: 10, lineHeight: 15 },
  });
}
