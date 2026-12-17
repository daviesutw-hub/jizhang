import Ionicons from "@/components/finance-icon";
import type { ComponentProps, ReactNode } from "react";
import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View, type ViewStyle } from "react-native";

import { formatMoney } from "@/lib/finance-data";
import { useColors } from "@/hooks/use-colors";
import type { ThemeColorPalette } from "@/constants/theme";
import { useThemeContext } from "@/lib/theme-provider";

export const usePalette = () => useColors("dark");
export type FinancePalette = ThemeColorPalette;

type IconName = ComponentProps<typeof Ionicons>["name"];

function useFinanceStyles(palette: FinancePalette) {
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  return useMemo(() => StyleSheet.create({
    iconDisc: { alignItems: "center", justifyContent: "center" },
    sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-end", marginBottom: 13 },
    eyebrow: { color: palette.gold, fontSize: 10, fontWeight: "800", letterSpacing: 1.4, marginBottom: 4 },
    sectionTitle: { color: palette.ink, fontSize: 21, fontWeight: "700", letterSpacing: -0.4 },
    sectionAction: { flexDirection: "row", alignItems: "center", gap: 5, paddingBottom: 2 },
    sectionActionText: { color: palette.inkSoft, fontSize: 12, fontWeight: "700" },
    metricLabel: { fontSize: 11, fontWeight: "700", letterSpacing: 0.25, marginBottom: 6 },
    metricValue: { fontSize: 22, fontWeight: "800", letterSpacing: -0.7 },
    metricNote: { fontSize: 10, marginTop: 4, fontWeight: "600" },
    divider: { height: StyleSheet.hairlineWidth, backgroundColor: palette.line },
    progressTrack: { height: 6, borderRadius: 99, overflow: "hidden" },
    progressFill: { height: "100%", borderRadius: 99 },
    softButton: { alignSelf: "flex-start", backgroundColor: palette.goldSoft, borderRadius: 99, minHeight: 37, paddingHorizontal: 13, flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6 },
    softButtonText: { color: palette.inkSoft, fontSize: 12, fontWeight: "800" },
    card: { backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, borderRadius: 24, padding: 18, shadowColor: isDark ? palette.insetDark : "#1E2723", shadowOffset: isDark ? { width: 0, height: 5 } : { width: 0, height: 5 }, shadowOpacity: isDark ? 0.08 : 0.025, shadowRadius: 14, elevation: 1 },
    pressed: { opacity: 0.72, transform: [{ scale: 0.985 }] },
  }), [palette, isDark]);
}

export function IconDisc({ icon, tone = "paper", size = 38 }: { icon: IconName; tone?: "paper" | "gold" | "green" | "rose"; size?: number }) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useFinanceStyles(palette);
  const tones = {
    paper: { backgroundColor: isDark ? palette.surfaceAlt : palette.neutralSurface, color: palette.inkSoft },
    gold: { backgroundColor: palette.goldSoft, color: isDark ? palette.goldText : "#8E692E" },
    green: { backgroundColor: palette.greenSoft, color: palette.teal },
    rose: { backgroundColor: palette.roseSoft, color: palette.rose },
  };
  const selected = tones[tone];
  return (
    <View style={[styles.iconDisc, { width: size, height: size, borderRadius: size / 2, backgroundColor: selected.backgroundColor }]}>
      <Ionicons name={icon} size={Math.round(size * 0.46)} color={selected.color} />
    </View>
  );
}

export function SectionTitle({ eyebrow, title, action, onAction }: { eyebrow?: string; title: string; action?: string; onAction?: () => void }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return (
    <View style={styles.sectionHead}>
      <View>
        {eyebrow ? <Text style={styles.eyebrow}>{eyebrow}</Text> : null}
        <Text style={styles.sectionTitle}>{title}</Text>
      </View>
      {action ? (
        <Pressable onPress={onAction} hitSlop={10} style={({ pressed }) => [styles.sectionAction, pressed && styles.pressed]}>
          <Text style={styles.sectionActionText}>{action}</Text>
          <Ionicons name="arrow-forward" size={15} color={palette.inkSoft} />
        </Pressable>
      ) : null}
    </View>
  );
}

export function Metric({ label, value, note, tone = "dark" }: { label: string; value: number; note?: string; tone?: "dark" | "light" | "green" | "rose" }) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useFinanceStyles(palette);
  const colors = {
    dark: isDark
      ? { label: palette.primaryMuted, value: palette.primaryText, note: palette.primaryMuted }
      : { label: palette.muted, value: palette.ink, note: palette.muted },
    light: { label: palette.muted, value: palette.ink, note: palette.muted },
    green: { label: palette.teal, value: palette.teal, note: palette.teal },
    rose: { label: palette.rose, value: palette.rose, note: palette.rose },
  }[tone];
  const valueColor = value < 0 ? palette.rose : colors.value;
  return (
    <View>
      <Text style={[styles.metricLabel, { color: colors.label }]}>{label}</Text>
      <Text style={[styles.metricValue, { color: valueColor }]}>{formatMoney(value)}</Text>
      {note ? <Text style={[styles.metricNote, { color: colors.note }]}>{note}</Text> : null}
    </View>
  );
}

export function Divider() {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return <View style={styles.divider} />;
}

export function ProgressLine({ value, color, trackColor }: { value: number; color?: string; trackColor?: string }) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useFinanceStyles(palette);
  return (
      <View style={[styles.progressTrack, { backgroundColor: trackColor ?? palette.chartTrack }]}>
      <View style={[styles.progressFill, { width: `${Math.min(100, Math.max(0, value))}%`, backgroundColor: color ?? palette.gold }]} />
    </View>
  );
}

export function SoftButton({ label, icon, onPress, style }: { label: string; icon?: IconName; onPress?: () => void; style?: ViewStyle }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.softButton, style, pressed && styles.pressed]}>
      <Text style={styles.softButtonText}>{label}</Text>
      {icon ? <Ionicons name={icon} size={15} color={palette.inkSoft} /> : null}
    </Pressable>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const palette = usePalette();
  const styles = useFinanceStyles(palette);
  return <View style={[styles.card, style]}>{children}</View>;
}

export { formatMoney };
