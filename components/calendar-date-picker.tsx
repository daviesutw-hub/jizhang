import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { usePalette, type FinancePalette } from "@/components/finance-ui";
import { useThemeContext } from "@/lib/theme-provider";

type CalendarDatePickerProps = {
  value: string;
  onSelect: (value: string) => void;
  onCancel: () => void;
};

const weekdays = ["日", "一", "二", "三", "四", "五", "六"];

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return new Date(year || new Date().getFullYear(), (month || 1) - 1, day || 1);
}

function toDateValue(date: Date) {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatDate(value: string) {
  const date = parseDate(value);
  return `${date.getFullYear()} 年 ${date.getMonth() + 1} 月 ${date.getDate()} 日・星期${weekdays[date.getDay()]}`;
}

export function CalendarDatePicker({ value, onSelect, onCancel }: CalendarDatePickerProps) {
  const palette = usePalette();
  const { colorScheme } = useThemeContext();
  const isDark = colorScheme === "dark";
  const styles = useMemo(() => createStyles(palette, isDark), [palette, isDark]);
  const selectedDate = parseDate(value);
  const [visibleMonth, setVisibleMonth] = useState(() => new Date(selectedDate.getFullYear(), selectedDate.getMonth(), 1));
  const todayValue = toDateValue(new Date());
  const monthLabel = `${visibleMonth.getFullYear()} 年 ${visibleMonth.getMonth() + 1} 月`;
  const cells = useMemo(() => {
    const year = visibleMonth.getFullYear();
    const month = visibleMonth.getMonth();
    const firstWeekday = new Date(year, month, 1).getDay();
    const dayCount = new Date(year, month + 1, 0).getDate();
    return Array.from({ length: 42 }, (_, index) => {
      const day = index - firstWeekday + 1;
      return day > 0 && day <= dayCount ? day : null;
    });
  }, [visibleMonth]);

  const moveMonth = (offset: number) => {
    setVisibleMonth((current) => new Date(current.getFullYear(), current.getMonth() + offset, 1));
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <Pressable onPress={onCancel} accessibilityRole="button" accessibilityLabel="返回記帳表單" style={({ pressed }) => [styles.backButton, pressed && styles.pressed]}>
          <Ionicons name="arrow-back" size={19} color={palette.ink} />
        </Pressable>
        <View style={styles.headerCopy}>
          <Text style={styles.kicker}>DATE SELECTION</Text>
          <Text style={styles.title}>選擇記帳日期</Text>
        </View>
        <Pressable onPress={() => onSelect(todayValue)} accessibilityRole="button" style={({ pressed }) => [styles.todayButton, pressed && styles.pressed]}>
          <Text style={styles.todayText}>今天</Text>
        </Pressable>
      </View>

      <View style={styles.selectedCard}>
        <Text style={styles.selectedCaption}>目前選擇</Text>
        <Text style={styles.selectedValue}>{formatDate(value)}</Text>
      </View>

      <View style={styles.monthNavigation}>
        <Pressable onPress={() => moveMonth(-1)} accessibilityRole="button" accessibilityLabel="上一個月" style={({ pressed }) => [styles.monthArrow, pressed && styles.pressed]}>
          <Ionicons name="chevron-back" size={18} color={palette.ink} />
        </Pressable>
        <Text style={styles.monthTitle}>{monthLabel}</Text>
        <Pressable onPress={() => moveMonth(1)} accessibilityRole="button" accessibilityLabel="下一個月" style={({ pressed }) => [styles.monthArrow, pressed && styles.pressed]}>
          <Ionicons name="chevron-forward" size={18} color={palette.ink} />
        </Pressable>
      </View>

      <View style={styles.weekRow}>
        {weekdays.map((weekday) => <Text key={weekday} style={styles.weekday}>{weekday}</Text>)}
      </View>
      <View style={styles.calendarGrid}>
        {cells.map((day, index) => {
          if (day === null) return <View key={`blank-${index}`} style={styles.dayCell} />;
          const dateValue = toDateValue(new Date(visibleMonth.getFullYear(), visibleMonth.getMonth(), day));
          const isSelected = dateValue === value;
          const isToday = dateValue === todayValue;
          return (
            <View key={dateValue} style={styles.dayCell}>
              <Pressable
                onPress={() => onSelect(dateValue)}
                accessibilityRole="button"
                accessibilityLabel={`選擇 ${formatDate(dateValue)}`}
                accessibilityState={{ selected: isSelected }}
                style={({ pressed }) => [styles.dayButton, isToday && styles.todayDay, isSelected && styles.selectedDay, pressed && styles.pressed]}
              >
                <Text style={[styles.dayText, isToday && styles.todayDayText, isSelected && styles.selectedDayText]}>{day}</Text>
              </Pressable>
            </View>
          );
        })}
      </View>

      <View style={styles.footer}>
        <Ionicons name="calendar-outline" size={15} color={palette.teal} />
        <Text style={styles.footerText}>點選日期即可帶回記帳表單</Text>
      </View>
    </View>
  );
}

function createStyles(palette: FinancePalette, isDark: boolean) {
  return StyleSheet.create({
    container: { paddingBottom: 10 },
    header: { flexDirection: "row", alignItems: "center", gap: 11, marginBottom: 14 },
    backButton: { width: 38, height: 38, borderRadius: 13, backgroundColor: palette.neutralSurface, alignItems: "center", justifyContent: "center" },
    headerCopy: { flex: 1 },
    kicker: { color: palette.gold, fontSize: 8, fontWeight: "900", letterSpacing: 1.2, marginBottom: 3 },
    title: { color: palette.ink, fontSize: 20, fontWeight: "900", letterSpacing: -0.4 },
    todayButton: { minWidth: 54, height: 34, borderRadius: 12, backgroundColor: palette.goldSoft, borderWidth: 1, borderColor: palette.goldBorder, alignItems: "center", justifyContent: "center", paddingHorizontal: 10 },
    todayText: { color: palette.goldText, fontSize: 12, fontWeight: "900" },
    selectedCard: { borderRadius: 17, backgroundColor: "#E6D37A", borderWidth: 1, borderColor: "#D6BD65", paddingHorizontal: 15, paddingVertical: 12, marginBottom: 12 },
    selectedCaption: { color: "#675A2C", fontSize: 9, fontWeight: "700", marginBottom: 4 },
    selectedValue: { color: "#262313", fontSize: 15, fontWeight: "900" },
    monthNavigation: { height: 44, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    monthArrow: { width: 38, height: 38, borderRadius: 13, backgroundColor: palette.neutralSurface, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" },
    monthTitle: { color: palette.ink, fontSize: 15, fontWeight: "900" },
    weekRow: { flexDirection: "row", marginBottom: 3 },
    weekday: { width: "14.2857%", height: 29, textAlign: "center", textAlignVertical: "center", color: palette.muted, fontSize: 11, fontWeight: "800" },
    calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
    dayCell: { width: "14.2857%", height: 42, alignItems: "center", justifyContent: "center" },
    dayButton: { width: 36, height: 36, borderRadius: 13, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center" },
    todayDay: { borderColor: palette.gold, borderWidth: 1 },
    selectedDay: { backgroundColor: "#E6D37A", borderColor: "#D6BD65" },
    dayText: { color: palette.ink, fontSize: 13, fontWeight: "700" },
    todayDayText: { color: palette.goldText, fontWeight: "900" },
    selectedDayText: { color: "#262313", fontWeight: "900" },
    footer: { flexDirection: "row", alignItems: "center", justifyContent: "center", gap: 6, paddingTop: 11 },
    footerText: { color: palette.muted, fontSize: 10, fontWeight: "700" },
    pressed: { opacity: 0.75, transform: [{ scale: 0.97 }] },
  });
}
