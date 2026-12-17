import Ionicons from "@/components/finance-icon";
import { useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, usePalette, type FinancePalette } from "@/components/finance-ui";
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
          <Ionicons name="chevron-back" size={24} color={palette.ink} />
        </Pressable>
        <Text style={styles.title}>選擇日期</Text>
        <Pressable onPress={() => onSelect(todayValue)} accessibilityRole="button" style={({ pressed }) => [styles.todayButton, pressed && styles.pressed]}>
          <Text style={styles.todayText}>今天</Text>
        </Pressable>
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

    </View>
  );
}

function createStyles(palette: FinancePalette, _isDark: boolean) {
  return StyleSheet.create({
    container: { paddingBottom: 8 },
    header: { flexDirection: "row", alignItems: "center", justifyContent: "space-between", minHeight: 48, marginBottom: 8 },
    backButton: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    title: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600" },
    todayButton: { minWidth: 56, minHeight: 36, borderRadius: 99, backgroundColor: palette.card, borderWidth: 1, borderColor: palette.border, alignItems: "center", justifyContent: "center", paddingHorizontal: 12 },
    todayText: { color: palette.ink, fontSize: 14 },
    monthNavigation: { height: 48, flexDirection: "row", alignItems: "center", justifyContent: "space-between" },
    monthArrow: { width: 44, height: 44, alignItems: "center", justifyContent: "center" },
    monthTitle: { color: palette.ink, fontFamily: fonts.serif, fontSize: 17, fontWeight: "600" },
    weekRow: { flexDirection: "row", marginBottom: 2 },
    weekday: { width: "14.2857%", height: 30, lineHeight: 30, textAlign: "center", color: palette.muted, fontSize: 13 },
    calendarGrid: { flexDirection: "row", flexWrap: "wrap" },
    dayCell: { width: "14.2857%", height: 46, alignItems: "center", justifyContent: "center" },
    dayButton: { width: 40, height: 40, borderRadius: 20, alignItems: "center", justifyContent: "center" },
    todayDay: { borderWidth: 1, borderColor: palette.primary },
    selectedDay: { backgroundColor: palette.primary, borderColor: palette.primary },
    dayText: { color: palette.ink, fontSize: 16 },
    todayDayText: { color: palette.primary, fontWeight: "600" },
    selectedDayText: { color: palette.primaryText, fontWeight: "600" },
    pressed: { opacity: 0.6 },
  });
}
