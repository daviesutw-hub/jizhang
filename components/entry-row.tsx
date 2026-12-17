import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, formatMoney, tabularNums, usePalette, type FinancePalette } from "@/components/finance-ui";
import { entryMeta, type EntryType, type FinanceEntry } from "@/lib/finance-data";

export function entryColor(type: EntryType, palette: FinancePalette) {
  if (type === "expense") return palette.inkSoft;
  if (type === "freelance") return palette.teal;
  return palette.primary;
}

export function signedEntryAmount(entry: FinanceEntry) {
  return entry.type === "expense" ? -Math.abs(entry.amount) : entry.amount;
}

/** 一筆帳目：點一下整列即可編輯。 */
export function EntryRow({ entry, meta, onPress }: { entry: FinanceEntry; meta?: string; onPress: () => void }) {
  const palette = usePalette();
  const styles = useMemo(() => createStyles(palette), [palette]);
  const signed = signedEntryAmount(entry);
  const isExpense = entry.type === "expense";
  const amountColor = signed < 0 && !isExpense ? palette.rose : isExpense ? palette.ink : palette.teal;
  const label = entry.title !== entry.category ? entry.category : entry.type === "stock-profit" || entry.type === "stock-withdrawal" ? entryMeta[entry.type].shortLabel : null;
  const subtitle = [label, meta].filter(Boolean).join("・");
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`編輯 ${entry.title} ${formatMoney(signed)}`}
      style={({ pressed }) => [styles.row, pressed && { backgroundColor: palette.neutralSurface }]}
    >
      <View style={[styles.dot, { backgroundColor: entryColor(entry.type, palette) }]} />
      <View style={styles.info}>
        <Text numberOfLines={1} style={styles.title}>{entry.title}</Text>
        {subtitle ? <Text numberOfLines={1} style={styles.meta}>{subtitle}</Text> : null}
      </View>
      <Text style={[styles.amount, tabularNums, { color: amountColor }]}>{isExpense ? formatMoney(signed) : formatMoney(signed, true)}</Text>
    </Pressable>
  );
}

function createStyles(palette: FinancePalette) {
  return StyleSheet.create({
    row: { minHeight: 60, flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 10, marginHorizontal: -18, paddingHorizontal: 18 },
    dot: { width: 8, height: 8, borderRadius: 4 },
    info: { flex: 1, minWidth: 0 },
    title: { color: palette.ink, fontSize: 16 },
    meta: { color: palette.muted, fontSize: 13, marginTop: 3 },
    amount: { fontFamily: fonts.serif, fontSize: 17, fontWeight: "600" },
  });
}
