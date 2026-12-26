import { BottomSheet } from "@/components/bottom-sheet";
import Ionicons from "@/components/finance-icon";
import { useRef, useState } from "react";
import { ActivityIndicator, Platform, Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { useFeedback } from "@/components/feedback";
import { Card, usePalette } from "@/components/finance-ui";
import { looksLikeFullBackup, parseFullBackup, serializeFullBackup, type FullBackup } from "@/lib/full-backup";
import { monthKey } from "@/lib/finance-data";
import { parseCsvBundle, transactionKey, type CsvEntryDraft, type CsvSubscriptionDraft } from "@/lib/transactions-csv";
import { useFinance } from "@/lib/finance-store";
import type { FinanceEntry } from "@/lib/finance-data";

type Preview = { fileName: string; entries: CsvEntryDraft[]; monthlyUpdates: CsvEntryDraft[]; skipped: number; total: number; subscriptions: CsvSubscriptionDraft[] };
type ImportResult = { added: number; updated: number; skipped: number };

type Props = {
  visible: boolean;
  entries: FinanceEntry[];
  onClose: () => void;
  onImport: (entries: CsvEntryDraft[]) => ImportResult;
};

export function CsvImportSheet({ visible, entries, onClose, onImport }: Props) {
  const palette = usePalette();
  const { subscriptions: existingSubscriptions, installments, settlements, billingOccurrences, storageWarning, addSubscription, replaceWithBackup } = useFinance();
  const { confirm } = useFeedback();
  const [restore, setRestore] = useState<{ fileName: string; data: FullBackup } | null>(null);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  const close = () => {
    setPreview(null);
    setRestore(null);
    setError("");
    setSuccess("");
    onClose();
  };

  const isEmpty = entries.length === 0 && existingSubscriptions.length === 0 && installments.length === 0;
  const saveBackup = async () => {
    setError("");
    setSuccess("");
    // 帳本沒有完整讀出來時，備份會缺資料，所以不讓它看起來像成功。
    if (storageWarning) {
      setError("帳本目前有部分資料無法讀取或保存，現在備份會不完整。請先不要刪除這個 App。");
      return;
    }
    const now = new Date();
    const stamp = [now.getFullYear(), now.getMonth() + 1, now.getDate()].map((part) => String(part).padStart(2, "0")).join("-");
    const content = serializeFullBackup({ entries, installments, subscriptions: existingSubscriptions, settlements, billingOccurrences }, now);
    const file = new File([content], `記帳備份_${stamp}.txt`, { type: "text/plain" });
    const summary = `${entries.length} 筆帳目、${existingSubscriptions.length} 項訂閱、${installments.length} 項分期`;
    // 主畫面 App 沒有下載列，優先用 iPhone 的分享選單「儲存到檔案」。
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file] });
        setSuccess(`備份內容：${summary}。請到「檔案」確認備份檔已經存好。`);
        return;
      } catch (cause) {
        if (cause instanceof DOMException && cause.name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = file.name;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    setSuccess(`備份內容：${summary}。請確認備份檔已經存好。`);
  };

  const restoreBackup = async () => {
    if (!restore || busy) return;
    if (!isEmpty && !(await confirm({
      title: "用備份取代目前帳本？",
      message: `這裡現有的 ${entries.length} 筆帳目、${existingSubscriptions.length} 項訂閱和 ${installments.length} 項分期會被換掉，無法復原。`,
      confirmLabel: "取代",
      destructive: true,
    }))) return;
    setBusy(true);
    setError("");
    try {
      await replaceWithBackup(restore.data);
      setSuccess(`已還原 ${restore.data.entries.length} 筆帳目、${restore.data.subscriptions.length} 項訂閱、${restore.data.installments.length} 項分期。`);
      setRestore(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "還原失敗。");
    } finally {
      setBusy(false);
    }
  };

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const chooseFile = () => {
    if (Platform.OS !== "web" || typeof document === "undefined") {
      setError("請在網頁版選擇檔案。");
      return;
    }
    fileInputRef.current?.click();
  };

  // 用常駐的隱藏 input 選檔：iPhone 從檔案選擇器回來時不會因為焦點事件把選到的檔案丟掉。
  const handleFile = async (input: HTMLInputElement) => {
    {
      const file = input.files?.[0];
      input.value = "";
      if (!file) return;
      setBusy(true);
      setError("");
      setSuccess("");
      setPreview(null);
      setRestore(null);
      try {
        if (file.size > 10 * 1024 * 1024) throw new Error("檔案超過 10 MB。");
        const source = await file.text();
        if (looksLikeFullBackup(source)) {
          setRestore({ fileName: file.name, data: parseFullBackup(source) });
          return;
        }
        const bundle = parseCsvBundle(source);
        const parsed = bundle.entries;
        const knownTitles = new Set(existingSubscriptions.map((item) => item.title.trim().toLocaleLowerCase()));
        const newSubscriptions = bundle.subscriptions.filter((item) => !knownTitles.has(item.title.toLocaleLowerCase()));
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
          // 只略過帳本裡已有的帳目；同一份檔案裡金額相同的多筆（例如同一天兩筆一樣的消費）全部保留。
        });
        setPreview({ fileName: file.name, entries: additions, monthlyUpdates, skipped, total: parsed.length, subscriptions: newSubscriptions });
      } catch (cause) {
        setError(cause instanceof Error ? cause.message : "無法讀取這份檔案。");
      } finally {
        setBusy(false);
      }
    }
  };

  const nothingToImport = !preview || (preview.entries.length === 0 && preview.monthlyUpdates.length === 0 && preview.subscriptions.length === 0);
  const importCsv = () => {
    if (!preview || busy || nothingToImport) return;
    setBusy(true);
    setError("");
    try {
      const rows = [...preview.entries, ...preview.monthlyUpdates];
      const result = rows.length ? onImport(rows) : { added: 0, updated: 0, skipped: 0 };
      preview.subscriptions.forEach((item) => addSubscription({ title: item.title, cycle: `每月 ${item.dueDay} 日`, amount: item.amount, dueDay: item.dueDay, accent: "#2F766D" }));
      const parts = [];
      if (rows.length) parts.push(`已新增 ${result.added} 筆、更新投資損益 ${result.updated} 筆，略過 ${preview.skipped + result.skipped} 筆重複帳目`);
      if (preview.subscriptions.length) parts.push(`已加入 ${preview.subscriptions.length} 項固定支出`);
      setSuccess(parts.join("；") + "。");
      setPreview(null);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "匯入失敗；原有帳目未被取代。");
    } finally {
      setBusy(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={close}>
          <input ref={fileInputRef} type="file" accept=".txt,.json,.csv,text/plain,application/json,text/csv,text/comma-separated-values,application/vnd.ms-excel" style={{ display: "none" }} onChange={(event) => handleFile(event.currentTarget)} />
          <View style={styles.header}>
            <View style={{ flex: 1 }}>
              <Text style={[styles.title, { color: palette.ink }]}>備份與匯入</Text>
            </View>
            <Pressable onPress={close} style={[styles.close, { backgroundColor: palette.neutralSurface }]} accessibilityLabel="關閉">
              <Ionicons name="close" size={19} color={palette.ink} />
            </Pressable>
          </View>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.content}>
            {!isEmpty ? <>
              <Text style={[styles.description, { color: palette.inkSoft }]}>把全部帳目、固定支出和分期存成一個檔案。</Text>
              <Pressable onPress={saveBackup} disabled={busy} accessibilityRole="button" style={[styles.confirm, { backgroundColor: palette.primary }]}>
                <Text style={[styles.confirmText, { color: palette.primaryText }]}>備份帳本</Text>
              </Pressable>
            </> : null}
            <Text style={[styles.description, { color: palette.inkSoft }]}>選備份檔會還原整本帳；選 CSV 會加進目前帳本，相同的帳目會跳過。</Text>
            <Pressable onPress={chooseFile} disabled={busy} style={[styles.chooseButton, { backgroundColor: palette.goldSurface, borderColor: palette.goldBorder }]}>
              {busy ? <ActivityIndicator color={palette.ink} /> : <Ionicons name="document-attach-outline" size={18} color={palette.ink} />}
              <Text style={[styles.chooseText, { color: palette.ink }]}>{preview || restore ? "重新選擇檔案" : "選擇備份檔或 CSV"}</Text>
            </Pressable>
            {error ? <Text style={[styles.error, { color: palette.errorText }]}>{error}</Text> : null}
            {success ? <Card style={styles.notice}><Text style={[styles.noticeText, { color: palette.teal }]}>{success}</Text></Card> : null}
            {restore ? <>
              <Card style={styles.preview}>
                <Text style={[styles.fileName, { color: palette.ink }]}>{restore.fileName}</Text>
                <Text style={[styles.previewText, { color: palette.inkSoft }]}>{`${restore.data.entries.length} 筆帳目 · ${restore.data.subscriptions.length} 項訂閱 · ${restore.data.installments.length} 項分期`}</Text>
              </Card>
              <Pressable onPress={restoreBackup} disabled={busy} accessibilityRole="button" style={[styles.confirm, { backgroundColor: palette.primary }, busy && styles.disabled]}>
                <Text style={[styles.confirmText, { color: palette.primaryText }]}>還原這份備份</Text>
              </Pressable>
            </> : null}
            {preview ? <>
              <Card style={styles.preview}>
                <Text style={[styles.fileName, { color: palette.ink }]}>{preview.fileName}</Text>
                <Text style={[styles.previewText, { color: palette.inkSoft }]}>{preview.total ? `共讀取 ${preview.total} 筆 · 新增 ${preview.entries.length} 筆 · 更新損益 ${preview.monthlyUpdates.length} 筆 · 重複略過 ${preview.skipped} 筆` : ""}{preview.total && preview.subscriptions.length ? "\n" : ""}{preview.subscriptions.length ? `固定支出 ${preview.subscriptions.length} 項：${preview.subscriptions.map((item) => `${item.title} $${item.amount}（每月 ${item.dueDay} 日）`).join("、")}` : ""}</Text>
              </Card>
              <Pressable onPress={importCsv} disabled={busy || nothingToImport} style={[styles.confirm, { backgroundColor: palette.primary }, (busy || nothingToImport) && styles.disabled]}>
                {busy ? <ActivityIndicator color={palette.primaryText} /> : <Ionicons name="add-circle-outline" size={18} color={palette.primaryText} />}
                <Text style={[styles.confirmText, { color: palette.primaryText }]}>{nothingToImport ? "沒有新的資料可加入" : "套用匯入"}</Text>
              </Pressable>
            </> : null}
          </ScrollView>
    </BottomSheet>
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
