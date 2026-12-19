import { useCallback, useEffect, useMemo, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Ionicons from "@/components/finance-icon";
import { FeedbackProvider } from "@/components/feedback";
import { usePalette, useThemeExtras } from "@/components/finance-ui";
import { QuickEntrySheet } from "@/components/quick-entry-sheet";
import HomeScreen from "@/app/(tabs)/index";
import LedgerScreen from "@/app/(tabs)/ledger";
import PlanScreen from "@/app/(tabs)/plan";
import ReportsScreen from "@/app/(tabs)/reports";
import OAuthCallback from "@/app/oauth/callback";
import { prefillFromParams, type EntryPrefill } from "@/lib/apple-pay";
import { EntrySheetContext } from "@/lib/entry-sheet";
import type { FinanceEntry } from "@/lib/finance-data";
import { useFinance } from "@/lib/finance-store";
import { useRouter, useRouterLocation } from "@/lib/web-router";

type TabRoute = { path: string; label: string; icon: string };
const leftTabs: TabRoute[] = [
  { path: "/", label: "總覽", icon: "home-outline" },
  { path: "/ledger", label: "帳目", icon: "receipt-outline" },
];
const rightTabs: TabRoute[] = [
  { path: "/plan", label: "固定", icon: "layers-outline" },
  { path: "/reports", label: "圖表", icon: "bar-chart-outline" },
];
const allPaths = [...leftTabs, ...rightTabs].map((tab) => tab.path);

export default function WebApp() {
  return (
    <FeedbackProvider>
      <AppShell />
    </FeedbackProvider>
  );
}

function AppShell() {
  const palette = usePalette();
  const { pathname } = useRouterLocation();
  const router = useRouter();
  const { storageWarning, addEntry, updateEntry } = useFinance();
  const extras = useThemeExtras();
  const styles = useMemo(() => createStyles(palette, extras.tabBar), [palette, extras.tabBar]);
  const [sheetVisible, setSheetVisible] = useState(false);
  const [editingEntry, setEditingEntry] = useState<FinanceEntry | null>(null);
  const [prefill, setPrefill] = useState<EntryPrefill | undefined>();

  // Apple Pay 捷徑：網址帶 ?add=1&amount=…&merchant=… 時直接打開「記一筆」並預填，再把參數從網址拿掉。
  useEffect(() => {
    const url = new URL(window.location.href);
    const next = prefillFromParams(url.searchParams);
    if (!next) return;
    ["add", "amount", "merchant", "title", "name", "category"].forEach((key) => url.searchParams.delete(key));
    window.history.replaceState({}, "", `${url.pathname}${url.search}${url.hash}`);
    setEditingEntry(null);
    setPrefill(next);
    setSheetVisible(true);
  }, []);

  const openEntry = useCallback((entry?: FinanceEntry) => {
    setEditingEntry(entry ?? null);
    setPrefill(undefined);
    setSheetVisible(true);
  }, []);
  const closeSheet = useCallback(() => {
    setSheetVisible(false);
    setEditingEntry(null);
    setPrefill(undefined);
  }, []);

  if (pathname === "/oauth/callback") return <OAuthCallback />;

  const activePath = allPaths.includes(pathname) ? pathname : "/";
  const page = activePath === "/ledger" ? <LedgerScreen />
    : activePath === "/plan" ? <PlanScreen />
      : activePath === "/reports" ? <ReportsScreen />
        : <HomeScreen />;

  const renderTab = (tab: TabRoute) => {
    const selected = tab.path === activePath;
    const color = selected ? palette.ink : palette.muted;
    return (
      <Pressable
        key={tab.path}
        accessibilityRole="tab"
        accessibilityState={{ selected }}
        onPress={() => router.push(tab.path)}
        style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
      >
        <Ionicons name={tab.icon} size={22} color={color} />
        <Text style={[styles.tabLabel, { color }, selected && styles.tabLabelSelected]}>{tab.label}</Text>
      </Pressable>
    );
  };

  return (
    <EntrySheetContext.Provider value={openEntry}>
      <View style={styles.app}>
        {storageWarning ? <View style={styles.storageBanner} accessibilityRole="alert"><Ionicons name="warning-outline" size={16} color={palette.warningText} /><Text style={styles.storageBannerText}>{storageWarning}</Text></View> : null}
        <View style={styles.page}>{page}</View>
        <View style={styles.tabBar}>
          {leftTabs.map(renderTab)}
          <View style={styles.centerSlot}>
            <Pressable
              onPress={() => openEntry()}
              accessibilityRole="button"
              accessibilityLabel="記一筆"
              style={({ pressed }) => [styles.addButton, pressed && styles.addPressed]}
            >
              <Ionicons name="add" size={28} color={palette.primaryText} />
            </Pressable>
          </View>
          {rightTabs.map(renderTab)}
        </View>
      </View>
      <QuickEntrySheet
        visible={sheetVisible}
        entry={editingEntry ?? undefined}
        prefill={prefill}
        onClose={closeSheet}
        onSave={(draft) => {
          if (editingEntry) updateEntry(editingEntry.id, draft);
          else addEntry(draft);
        }}
      />
    </EntrySheetContext.Provider>
  );
}

function createStyles(palette: ReturnType<typeof usePalette>, tabBarColor: string) {
  return StyleSheet.create({
    app: { flex: 1, minHeight: "100dvh" as unknown as number, backgroundColor: palette.paper },
    page: { flex: 1, minHeight: 0, paddingBottom: 84 },
    storageBanner: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 16, paddingVertical: 10, paddingTop: "calc(env(safe-area-inset-top, 0px) + 10px)" as unknown as number, backgroundColor: palette.warningSurface },
    storageBannerText: { flex: 1, color: palette.warningText, fontSize: 13, lineHeight: 19 },
    tabBar: {
      position: "fixed" as any,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 20,
      minHeight: 64,
      flexDirection: "row",
      alignItems: "center",
      paddingTop: 6,
      paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 6px)" as unknown as number,
      paddingHorizontal: 8,
      backgroundColor: tabBarColor,
      backdropFilter: "blur(12px)",
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.border,
    } as any,
    tab: { flex: 1, minHeight: 50, alignItems: "center", justifyContent: "center", gap: 3 },
    tabLabel: { fontSize: 11 },
    tabLabelSelected: { fontWeight: "600" },
    tabPressed: { opacity: 0.6 },
    centerSlot: { flex: 1, alignItems: "center", justifyContent: "center" },
    addButton: { width: 52, height: 52, borderRadius: 26, backgroundColor: palette.primary, alignItems: "center", justifyContent: "center", marginTop: -18, boxShadow: "0 6px 16px rgba(0,0,0,0.25)" } as any,
    addPressed: { transform: [{ scale: 0.94 }], opacity: 0.9 },
  });
}
