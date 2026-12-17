import Ionicons from "@/components/finance-icon";
import type { ReactNode } from "react";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View, type TextStyle, type ViewStyle } from "react-native";

import { formatMoney } from "@/lib/finance-data";
import { useColors } from "@/hooks/use-colors";
import type { ThemeColorPalette } from "@/constants/theme";
import { useThemeContext } from "@/lib/theme-provider";

export const usePalette = () => useColors(useThemeContext().colorScheme);

/** 色票以外、需依深淺色切換的顏色。 */
export function useThemeExtras() {
  const isDark = useThemeContext().colorScheme === "dark";
  return {
    isDark,
    backdrop: isDark ? "rgba(0,0,0,0.6)" : "rgba(44,36,30,0.32)",
    tabBar: isDark ? "rgba(38,33,28,0.94)" : "rgba(252,250,246,0.94)",
    chartExpense: isDark ? "#8C7862" : "#C2A88C",
    shadow: isDark ? "rgba(0,0,0,0.45)" : "rgba(60,40,20,0.10)",
  };
}
export type FinancePalette = ThemeColorPalette;

/** 標題與數字使用襯線字；內文使用系統字（iPhone 為蘋方）。 */
export const fonts = {
  serif: '"Noto Serif TC", "Songti TC", "Source Han Serif TC", Georgia, serif',
  sans: '-apple-system, BlinkMacSystemFont, "PingFang TC", "Noto Sans TC", sans-serif',
};

/** 數字欄位使用等寬數字，金額上下對齊。 */
export const tabularNums = { fontVariant: ["tabular-nums"] } as TextStyle;

function useFinanceStyles(palette: FinancePalette) {
  return useMemo(() => StyleSheet.create({
    pageTitle: { color: palette.ink, fontFamily: fonts.serif, fontSize: 28, fontWeight: "600", letterSpacing: 0.5 },
    sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginBottom: 10, minHeight: 32 },
    sectionTitle: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600", letterSpacing: 0.3 },
    sectionAction: { flexDirection: "row", alignItems: "center", gap: 2, minHeight: 32, paddingLeft: 12 },
    sectionActionText: { color: palette.inkSoft, fontSize: 14 },
    metricLabel: { fontSize: 13, color: palette.muted, marginBottom: 4 },
    metricValue: { fontSize: 20, fontFamily: fonts.serif, fontWeight: "600", color: palette.ink },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: palette.border },
    progressTrack: { height: 4, borderRadius: 99, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 99 },
    card: { backgroundColor: palette.card, borderRadius: 20, paddingHorizontal: 18, paddingVertical: 6 },
  }), [palette]);
}

export function PageTitle({ children, right }: { children: string; right?: ReactNode }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return (
    <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 44, marginBottom: 4 }}>
      <Text style={styles.pageTitle} accessibilityRole="header">{children}</Text>
      {right}
    </View>
  );
}

export function SectionTitle({ title, action, onAction }: { title: string; action?: string; onAction?: () => void }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return (
    <View style={styles.sectionHead}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} style={({ pressed }) => [styles.sectionAction, pressed && { opacity: 0.6 }]}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Ionicons name="chevron-forward" size={16} color={palette.inkSoft} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Metric({ label, value, color }: { label: string; value: number; color?: string }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return (
    <View style={{ flex: 1 }}>
      <Text style={styles.metricLabel}>{label}</Text>
      <Text numberOfLines={1} adjustsFontSizeToFit style={[styles.metricValue, tabularNums, { color: value < 0 ? palette.rose : color ?? palette.ink }]}>{formatMoney(value)}</Text>
    </View>
  );
}

export function Divider({ inset = 0 }: { inset?: number }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return <View style={[styles.divider, inset ? { marginLeft: inset } : null]} />;
}

export function ProgressLine({ value, color, trackColor }: { value: number; color?: string; trackColor?: string }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return (
    <View style={[styles.progressTrack, { backgroundColor: trackColor ?? palette.chartTrack }]}>
      <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color ?? palette.gold }]} />
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return <View style={[styles.card, style]}>{children}</View>;
}

/** 分段選擇器：收支類型、報表類別等。 */
export function Segmented<T extends string>({ options, value, onChange }: { options: { key: T; label: string }[]; value: T; onChange: (key: T) => void }) {
  const palette = usePalette();
  return (
    <View style={{ flexDirection: "row", backgroundColor: palette.neutralSurface, borderRadius: 12, padding: 3 }}>
      {options.map((option) => {
        const selected = option.key === value;
        return (
          <Pressable
            key={option.key}
            onPress={() => onChange(option.key)}
            accessibilityRole="tab"
            accessibilityState={{ selected }}
            style={{ flex: 1, minHeight: 36, borderRadius: 10, alignItems: "center", justifyContent: "center", backgroundColor: selected ? palette.card : "transparent", boxShadow: selected ? "0 1px 2px rgba(0,0,0,0.12)" : undefined } as ViewStyle}
          >
            <Text style={{ fontSize: 14, color: selected ? palette.ink : palette.muted, fontWeight: selected ? "600" : "400" }}>{option.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

/** 篩選膠囊。 */
export function Chip({ label, selected, onPress }: { label: string; selected: boolean; onPress: () => void }) {
  const palette = usePalette();
  return (
    <Pressable
      onPress={onPress}
      accessibilityState={{ selected }}
      style={({ pressed }) => ({ minHeight: 34, paddingHorizontal: 14, borderRadius: 99, alignItems: "center", justifyContent: "center", backgroundColor: selected ? palette.ink : palette.card, borderWidth: 1, borderColor: selected ? palette.ink : palette.border, opacity: pressed ? 0.7 : 1 })}
    >
      <Text style={{ fontSize: 14, color: selected ? palette.primaryText : palette.inkSoft }}>{label}</Text>
    </Pressable>
  );
}

export { formatMoney };
