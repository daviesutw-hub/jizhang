import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, usePalette, type FinancePalette } from "@/components/finance-ui";
import { parseBackupWorkbook, type BackupImport } from "@/lib/backup-import";
import { useThemeContext } from "@/lib/theme-provider";
import type { EntryType } from "@/lib/finance-data";

const typeLabels: Record<EntryType, string> = {
  freelance: "收入",
  expense: "支出",
  "stock-profit": "投資損益",
  "stock-withdrawal": "投資提領",
};

type Props = {
  visible: boolean;
  onClose: () => void;
  onImport: (backup: BackupImport) => Promise<void>;
};

export function BackupImportSheet({ visible, onClose, onImport }: Props) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const [backup, setBackup] = useState<BackupImport | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState(false);

  const close = () => {
    setBackup(null);
    setError("");
    setSuccess(false);
    onClose();
  };

  const chooseFile = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setError("請在網頁版中選擇 Excel 備份檔。");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
    input.style.position = "fixed";
    input.style.left = "-9999px";
    document.body.appendChild(input);
    let cleaned = false;
    const cleanup = () => {
      if (cleaned) return;
      cleaned = true;
      input.remove();
      window.removeEventListener("focus", handleDialogClose);
    };
    const handleDialogClose = () => {
      window.setTimeout(() => { if (!input.files?.length) cleanup(); }, 0);
    };
    window.addEventListener("focus", handleDialogClose, { once: true });
    input.addEventListener("cancel", cleanup, { once: true });
    input.onchange = async () => {
      const file = input.files?.[0];
      cleanup();
      if (!file) return;
      setBusy(true);
      setError("");
      setBackup(null);
      setSuccess(false);
      try {
        if (file.size > 25 * 1024 * 1024) throw new Error("檔案超過 25 MB，請確認選的是備份檔。");
        const result = parseBackupWorkbook(await file.arrayBuffer(), file.name);
        setBackup(result);
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "無法讀取這份 Excel 備份。");
      } finally {
        setBusy(false);
      }
    };
    input.click();
  };

  const importBackup = async () => {
    if (!backup || busy) return;
    setBusy(true);
    setError("");
    try {
      await onImport(backup);
      setSuccess(true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "匯入失敗，原帳本未變更。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="關閉匯入視窗" />
        <View style={styles.sheet}>
          <View style={styles.handle} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={styles.kicker}>PRIVATE LOCAL IMPORT</Text>
              <Text style={styles.title}>匯入年度帳本</Text>
            </View>
            <Pressable onPress={close} style={styles.close} accessibilityLabel="關閉"><Ionicons name="close" size={19} color={palette.ink} /></Pressable>
          </View>

          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {success ? (
              <Card style={styles.successCard}>
                <View style={styles.successIcon}><Ionicons name="checkmark" size={19} color={isDark ? palette.primaryText : "#FFFFFF"} /></View>
                <Text style={styles.successTitle}>帳本已在此裝置更新</Text>
                <Text style={styles.description}>已匯入 {backup?.entries.length ?? 0} 筆帳目。請關閉視窗查看帳目；其他瀏覽器或裝置不會自動同步。</Text>
                <Pressable onPress={close} style={styles.primary}><Text style={styles.primaryText}>完成</Text></Pressable>
              </Card>
            ) : (
              <>
                <Text style={styles.description}>選擇「穩帳」匯出的 .xlsx 備份。檔案只在此瀏覽器本機解析並存入本機，不會上傳到網站伺服器。</Text>
                <Pressable onPress={chooseFile} disabled={busy} style={({ pressed }) => [styles.chooseButton, pressed && styles.pressed]}>
                  {busy ? <ActivityIndicator color={palette.ink} /> : <Ionicons name="document-attach-outline" size={18} color={palette.ink} />}
                  <Text style={styles.chooseText}>{backup ? "重新選擇備份檔" : "選擇 Excel 備份檔"}</Text>
                </Pressable>

                {error ? <View style={styles.errorBox}><Ionicons name="alert-circle-outline" size={16} color={isDark ? palette.errorText : "#874C4C"} /><Text style={styles.errorText}>{error}</Text></View> : null}

                {backup ? <>
                  <Card style={styles.previewCard}>
                    <Text style={styles.previewKicker}>匯入預覽</Text>
                    <Text style={styles.fileName}>{backup.fileName}</Text>
                    <Text style={styles.period}>{backup.period} · 共 {backup.entries.length} 筆</Text>
                    <View style={styles.countGrid}>
                      {(Object.keys(typeLabels) as EntryType[]).map((type) => <View key={type} style={styles.countCell}><Text style={styles.countLabel}>{typeLabels[type]}</Text><Text style={styles.countValue}>{backup.counts[type]}</Text></View>)}
                    </View>
                    <View style={styles.importRow}><Text style={styles.importLabel}>固定月支出</Text><Text style={styles.importValue}>{backup.subscriptions.length} 筆</Text></View>
                    <View style={styles.importRow}><Text style={styles.importLabel}>分期項目</Text><Text style={styles.importValue}>{backup.installments.length} 筆</Text></View>
                  </Card>
                  <View style={styles.warning}>
                    <Ionicons name="warning-outline" size={17} color={palette.warningText} />
                    <Text style={styles.warningText}>確認後會取代此瀏覽器的帳目、月結快照與固定負擔，匯入 {backup.subscriptions.length} 筆固定月支出。備份沒有分期清單，因此分期會清空；月結會按明細重算。原檔的投資本金、帳本個資和自訂分類不會匯入。</Text>
                  </View>
                  <Pressable onPress={importBackup} disabled={busy} style={({ pressed }) => [styles.primary, pressed && styles.pressed]}>
                    {busy ? <ActivityIndicator color={isDark ? palette.primaryText : palette.paper} /> : <Ionicons name="cloud-download-outline" size={18} color={isDark ? palette.primaryText : palette.paper} />}
                    <Text style={styles.primaryText}>確認取代並匯入</Text>
                  </Pressable>
                </> : null}
              </>
            )}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: isDark ? "rgba(0,0,0,0.55)" : "rgba(16,41,39,0.4)", justifyContent: "flex-end" },
    sheet: { maxHeight: "90%", backgroundColor: palette.paper, borderTopLeftRadius: 28, borderTopRightRadius: 28, paddingHorizontal: 20, paddingBottom: 24 },
    handle: { alignSelf: "center", width: 38, height: 4, borderRadius: 4, backgroundColor: palette.neutralBorder, marginTop: 10, marginBottom: 14 },
    header: { flexDirection: "row", alignItems: "center", marginBottom: 10 },
    kicker: { color: palette.gold, fontSize: 9, fontWeight: "900", letterSpacing: 1.25, marginBottom: 4 },
    title: { color: palette.ink, fontSize: 20, fontWeight: "900" },
    close: { width: 36, height: 36, borderRadius: 18, backgroundColor: palette.neutralSurface, alignItems: "center", justifyContent: "center" },
    content: { paddingBottom: 5, gap: 12 },
    description: { color: palette.inkSoft, fontSize: 12, lineHeight: 18 },
    chooseButton: { minHeight: 48, borderRadius: 14, borderWidth: 1, borderColor: palette.goldBorder, backgroundColor: isDark ? palette.goldSurface : palette.card, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    chooseText: { color: palette.ink, fontSize: 13, fontWeight: "900" },
    previewCard: { padding: 14 },
    previewKicker: { color: palette.gold, fontSize: 9, fontWeight: "900", letterSpacing: 1, marginBottom: 6 },
    fileName: { color: palette.ink, fontSize: 13, fontWeight: "900" },
    period: { color: palette.muted, fontSize: 10, marginTop: 4, marginBottom: 10 },
    countGrid: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    countCell: { width: "48%", minHeight: 45, borderRadius: 12, backgroundColor: palette.neutralSurface, paddingHorizontal: 10, paddingVertical: 7 },
    countLabel: { color: palette.muted, fontSize: 9, fontWeight: "700" },
    countValue: { color: palette.ink, fontSize: 15, fontWeight: "900", marginTop: 2 },
    importRow: { flexDirection: "row", justifyContent: "space-between", paddingTop: 8 },
    importLabel: { color: palette.inkSoft, fontSize: 11, fontWeight: "700" },
    importValue: { color: palette.ink, fontSize: 11, fontWeight: "900" },
    warning: { flexDirection: "row", alignItems: "flex-start", gap: 8, borderRadius: 13, backgroundColor: palette.warningSurface, padding: 11 },
    warningText: { flex: 1, color: palette.warningText, fontSize: 10, lineHeight: 15, fontWeight: "700" },
    primary: { minHeight: 49, borderRadius: 15, backgroundColor: isDark ? palette.primary : palette.teal, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
    primaryText: { color: isDark ? palette.primaryText : "#FFFFFF", fontSize: 13, fontWeight: "900" },
    errorBox: { flexDirection: "row", alignItems: "flex-start", gap: 7, backgroundColor: palette.errorSurface, padding: 11, borderRadius: 12 },
    errorText: { flex: 1, color: palette.errorText, fontSize: 11, lineHeight: 16 },
    successCard: { alignItems: "center", padding: 20, gap: 9 },
    successIcon: { width: 38, height: 38, borderRadius: 14, backgroundColor: palette.teal, alignItems: "center", justifyContent: "center" },
    successTitle: { color: palette.ink, fontSize: 16, fontWeight: "900" },
    pressed: { opacity: 0.78, transform: [{ scale: 0.99 }] },
  });
}
