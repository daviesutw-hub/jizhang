import { useMemo, useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { CommitmentEditorSheet } from "@/components/commitment-editor-sheet";
import { useFeedback } from "@/components/feedback";
import Ionicons from "@/components/finance-icon";
import { Card, Divider, Metric, PageTitle, ProgressLine, fonts, formatMoney, tabularNums, usePalette, type FinancePalette } from "@/components/finance-ui";
import { ScreenContainer } from "@/components/screen-container";
import type { Installment, Subscription } from "@/lib/finance-data";
import { useFinance } from "@/lib/finance-store";

type EditorState = { kind: "installment"; item?: Installment } | { kind: "subscription"; item?: Subscription } | null;

export default function PlanScreen() {
  const palette = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const { confirm, toast } = useFeedback();
  const {
    installments, subscriptions, summary, automaticCloseMessage,
    addInstallment, updateInstallment, deleteInstallment,
    addSubscription, updateSubscription, deleteSubscription,
  } = useFinance();
  const [editor, setEditor] = useState<EditorState>(null);

  const removeCurrent = async () => {
    if (!editor?.item) return;
    const ok = await confirm({ title: `刪除「${editor.item.title}」？`, message: "已經記入帳目的扣款不會被刪除。", confirmLabel: "刪除", destructive: true });
    if (!ok) return;
    if (editor.kind === "installment") deleteInstallment(editor.item.id);
    else deleteSubscription(editor.item.id);
    setEditor(null);
    toast("已刪除");
  };

  const sectionHeader = (title: string, onAdd: () => void) => (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      <Pressable onPress={onAdd} hitSlop={8} accessibilityRole="button" accessibilityLabel={`新增${title}`} style={({ pressed }) => [styles.addButton, pressed && styles.pressed]}>
        <Ionicons name="add" size={16} color={palette.inkSoft} />
        <Text style={styles.addText}>新增</Text>
      </Pressable>
    </View>
  );

  return (
    <ScreenContainer>
      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
        <PageTitle>固定支出</PageTitle>

        <View style={styles.summary}>
          <Text style={styles.summaryLabel}>每月固定支出</Text>
          <Text style={[styles.summaryValue, tabularNums]}>{formatMoney(summary.fixedCommitment)}</Text>
          <View style={styles.metrics}>
            <Metric label="分期" value={summary.installmentCommitment} />
            <View style={styles.metricRule} />
            <Metric label="訂閱" value={summary.subscriptionCommitment} />
          </View>
        </View>

        <View>
          {sectionHeader("分期付款", () => setEditor({ kind: "installment" }))}
          <Card>
            {installments.length === 0 ? <Text style={styles.empty}>還沒有分期項目</Text> : null}
            {installments.map((item, index) => {
              const progress = item.totalTerms > 0 ? Math.min(100, (item.paid / item.totalTerms) * 100) : 0;
              const remaining = Math.max(0, item.totalTerms - item.paid);
              return (
                <View key={item.id}>
                  {index > 0 ? <Divider /> : null}
                  <Pressable onPress={() => setEditor({ kind: "installment", item })} accessibilityRole="button" accessibilityLabel={`編輯分期 ${item.title}`} style={({ pressed }) => [styles.installRow, pressed && { backgroundColor: palette.neutralSurface }]}>
                    <View style={styles.rowTop}>
                      <View style={styles.rowInfo}>
                        <Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text>
                        <Text style={styles.rowMeta}>每月 {item.dueDay} 日・{remaining > 0 ? `還有 ${remaining} 期` : "已繳清"}</Text>
                      </View>
                      <Text style={[styles.rowAmount, tabularNums]}>{formatMoney(item.monthlyAmount)}</Text>
                    </View>
                    <ProgressLine value={progress} color={palette.primary} />
                    <Text style={styles.progressText}>{item.paid} / {item.totalTerms} 期・總額 {formatMoney(item.total)}</Text>
                  </Pressable>
                </View>
              );
            })}
          </Card>
        </View>

        <View>
          {sectionHeader("固定訂閱", () => setEditor({ kind: "subscription" }))}
          <Card>
            {subscriptions.length === 0 ? <Text style={styles.empty}>還沒有固定訂閱</Text> : null}
            {subscriptions.map((item, index) => (
              <View key={item.id}>
                {index > 0 ? <Divider /> : null}
                <Pressable onPress={() => setEditor({ kind: "subscription", item })} accessibilityRole="button" accessibilityLabel={`編輯訂閱 ${item.title}`} style={({ pressed }) => [styles.subRow, pressed && { backgroundColor: palette.neutralSurface }]}>
                  <View style={styles.rowInfo}>
                    <Text numberOfLines={1} style={styles.rowTitle}>{item.title}</Text>
                    <Text style={styles.rowMeta}>每月 {item.dueDay} 日</Text>
                  </View>
                  <Text style={[styles.rowAmount, tabularNums]}>{formatMoney(item.amount)}</Text>
                </Pressable>
              </View>
            ))}
          </Card>
        </View>

        <Text style={styles.footnote}>到了扣款日，打開這個工具時會自動記入帳目。實際金額不同的話，到帳目點那一筆修改即可。{automaticCloseMessage ? `\n${automaticCloseMessage}` : ""}</Text>
      </ScrollView>
      <CommitmentEditorSheet
        visible={editor !== null}
        kind={editor?.kind ?? "installment"}
        installment={editor?.kind === "installment" ? editor.item : undefined}
        subscription={editor?.kind === "subscription" ? editor.item : undefined}
        onClose={() => setEditor(null)}
        onDelete={removeCurrent}
        onSaveInstallment={(value) => {
          if (editor?.kind === "installment" && editor.item) updateInstallment(editor.item.id, value);
          else addInstallment(value);
          setEditor(null);
          toast("已儲存");
        }}
        onSaveSubscription={(value) => {
          if (editor?.kind === "subscription" && editor.item) updateSubscription(editor.item.id, value);
          else addSubscription(value);
          setEditor(null);
          toast("已儲存");
        }}
      />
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
    sectionHead: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", marginBottom: 10, minHeight: 36 },
    sectionTitle: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600" },
    addButton: { flexDirection: "row", alignItems: "center", gap: 4, minHeight: 36, paddingHorizontal: 14, borderRadius: 99, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border },
    addText: { color: palette.inkSoft, fontSize: 14 },
    empty: { color: palette.muted, fontSize: 15, textAlign: "center", paddingVertical: 24 },
    installRow: { paddingVertical: 14, gap: 10, marginHorizontal: -18, paddingHorizontal: 18 },
    rowTop: { flexDirection: "row", alignItems: "center", gap: 12 },
    subRow: { minHeight: 64, flexDirection: "row", alignItems: "center", gap: 12, marginHorizontal: -18, paddingHorizontal: 18 },
    rowInfo: { flex: 1, minWidth: 0 },
    rowTitle: { color: palette.ink, fontSize: 16 },
    rowMeta: { color: palette.muted, fontSize: 13, marginTop: 3 },
    rowAmount: { color: palette.ink, fontFamily: fonts.serif, fontSize: 17, fontWeight: "600" },
    progressText: { color: palette.muted, fontSize: 12 },
    footnote: { color: palette.muted, fontSize: 13, lineHeight: 20, textAlign: "center", paddingHorizontal: 8 },
    pressed: { opacity: 0.7 },
  });
}
