import Ionicons from "@/components/finance-icon";
import { useState } from "react";
import { ActivityIndicator, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { Card, usePalette } from "@/components/finance-ui";
import { monthKey } from "@/lib/finance-data";
import { parseTransactionsCsv, transactionKey, type CsvEntryDraft } from "@/lib/transactions-csv";
import type { FinanceEntry } from "@/lib/finance-data";

type Preview = { fileName: string; entries: CsvEntryDraft[]; monthlyUpdates: CsvEntryDraft[]; skipped: number; total: number };
type ImportResult = { added: number; updated: number; skipped: number };

type Props = {
  visible: boolean;
  entries: FinanceEntry[];
  onClose: () => void;
  onImport: (entries: CsvEntryDraft[]) => ImportResult;
};

export function CsvImportSheet({ visible, entries, onClose, onImport }: Props) {
  const palette = usePalette();
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const close = () => {
    setPreview(null);
    setError("");
    setSuccess("");
    onClose();
  };

  const chooseFile = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setError("請在網頁版選擇 CSV 檔案。");
      return;
    }
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".csv,text/csv";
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
      setSuccess("");
      setPreview(null);
      try {
        if (file.size > 10 * 1024 * 1024) throw new Error("CSV 檔案超過 10 MB。");
        const parsed = parseTransactionsCsv(await file.text());
        const known = new Set(entries.map(transactionKey));
        const existingStockMonths = new Set(entries
          .filter((entry) => entry.type === "stock-profit")
          .map((entry) => monthKey(entry.date)));
        const handledStockMonths = new Set<string>();
        const additions: CsvEntryDraft[] = [];
        const monthlyUpdates: CsvEntryDraft[] = [];
        let skipped = 0;
        parsed.forEach((entry) => {
          const key = transactionKey(entry);
          if (known.has(key)) {
            skipped += 1;
            return;
          }
          if (entry.type === "stock-profit") {
            const month = monthKey(entry.date);
            if (handledStockMonths.has(month)) {
              skipped += 1;
              return;
            }
            handledStockMonths.add(month);
            if (existingStockMonths.has(month)) monthlyUpdates.push(entry);
            else additions.push(entry);
          } else additions.push(entry);
          known.add(key);
        });
        setPreview({ fileName: file.name, entries: additions, monthlyUpdates, skipped, total: parsed.length });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "無法讀取這份 CSV 檔案。");
      } finally {
        setBusy(false);
      }
    };
    input.click();
  };

  const importCsv = () => {
    if (!preview || busy || (preview.entries.length === 0 && preview.monthlyUpdates.length === 0)) return;
    setBusy(true);
    setError("");
    try {
      const result = onImport([...preview.entries, ...preview.monthlyUpdates]);
      setSuccess(`已新增 ${result.added} 筆、更新本月投資損益 ${result.updated} 筆，略過 ${preview.skipped + result.skipped} 筆重複帳目。`);
      setPreview(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "匯入失敗；原有帳目未被取代。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={close}>
      <View style={styles.backdrop}>
        <Pressable style={StyleSheet.absoluteFill} onPress={close} accessibilityLabel="關閉 CSV 匯入視窗" />
        <View style={[styles.sheet, { backgroundColor: palette.paper }]}>
          <View style={[styles.handle, { backgroundColor: palette.neutralBorder }]} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.ink }]}>匯入 CSV</Text>
            </View>
            <Pressable onPress={close} style={[styles.close, { backgroundColor: palette.neutralSurface }]} accessibilityLabel="關閉">
              <Ionicons name="close" size={19} color={palette.ink} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            <Text style={[styles.description, { color: palette.inkSoft }]}>選擇舊版匯出的 CSV（日期、類型、分類、帳目名稱、金額、備註）。資料只在此裝置處理，匯入不會覆蓋帳本；完全相同的帳目會跳過。同月已有投資損益時，只更新原紀錄金額。</Text>
            <Pressable onPress={chooseFile} disabled={busy} style={[styles.chooseButton, { backgroundColor: palette.goldSurface, borderColor: palette.goldBorder }]}>
              {busy ? <ActivityIndicator color={palette.ink} /> : <Ionicons name="document-attach-outline" size={18} color={palette.ink} />}
              <Text style={[styles.chooseText, { color: palette.ink }]}>{preview ? "重新選擇 CSV" : "選擇 CSV 檔案"}</Text>
            </Pressable>
            {error ? <Text style={[styles.error, { color: palette.errorText }]}>{error}</Text> : null}
            {success ? <Card style={styles.notice}><Text style={[styles.noticeText, { color: palette.teal }]}>{success}</Text></Card> : null}
            {preview ? <>
              <Card style={styles.preview}>
                <Text style={[styles.fileName, { color: palette.ink }]}>{preview.fileName}</Text>
                <Text style={[styles.previewText, { color: palette.inkSoft }]}>共讀取 {preview.total} 筆 · 新增 {preview.entries.length} 筆 · 更新本月損益 {preview.monthlyUpdates.length} 筆 · 重複略過 {preview.skipped} 筆</Text>
              </Card>
              <Pressable onPress={importCsv} disabled={busy || (preview.entries.length === 0 && preview.monthlyUpdates.length === 0)} style={[styles.confirm, { backgroundColor: palette.primary }, (busy || (preview.entries.length === 0 && preview.monthlyUpdates.length === 0)) && styles.disabled]}>
                {busy ? <ActivityIndicator color={palette.primaryText} /> : <Ionicons name="add-circle-outline" size={18} color={palette.primaryText} />}
                <Text style={[styles.confirmText, { color: palette.primaryText }]}>{preview.entries.length || preview.monthlyUpdates.length ? `套用匯入（${preview.entries.length} 筆新增、${preview.monthlyUpdates.length} 筆更新）` : "沒有新的帳目可加入"}</Text>
              </Pressable>
            </> : null}
          </ScrollView>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: "rgba(44,36,30,0.32)", justifyContent: "flex-end" },
  sheet: { maxHeight: "88%", borderTopLeftRadius: 24, borderTopRightRadius: 24, paddingHorizontal: 20, paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 20px)" as unknown as number, width: "100%", maxWidth: 520, alignSelf: "center" },
  handle: { alignSelf: "center", width: 36, height: 4, borderRadius: 4, marginTop: 8, marginBottom: 12 },
  header: { flexDirection: "row", alignItems: "center", marginBottom: 10, minHeight: 44 },
  kicker: { display: "none" },
  title: { fontSize: 18, fontWeight: "600", fontFamily: '"Noto Serif TC", "Songti TC", serif' },
  close: { width: 44, height: 44, borderRadius: 22, alignItems: "center", justifyContent: "center" },
  content: { paddingBottom: 5, gap: 14 },
  description: { fontSize: 14, lineHeight: 21 },
  chooseButton: { minHeight: 50, borderRadius: 14, borderWidth: 1, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  chooseText: { fontSize: 15 },
  error: { fontSize: 14, lineHeight: 20 },
  preview: { padding: 16, gap: 6 },
  fileName: { fontSize: 15, fontWeight: "600" },
  previewText: { fontSize: 14, lineHeight: 21 },
  notice: { padding: 16 },
  noticeText: { fontSize: 15, textAlign: "center" },
  confirm: { minHeight: 52, borderRadius: 14, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 8 },
  confirmText: { fontSize: 15, fontWeight: "600" },
  disabled: { opacity: 0.45 },
});
