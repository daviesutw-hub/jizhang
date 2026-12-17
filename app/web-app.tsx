import { useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import Ionicons from "@/components/finance-icon";
import { usePalette } from "@/components/finance-ui";
import HomeScreen from "@/app/(tabs)/index";
import LedgerScreen from "@/app/(tabs)/ledger";
import PlanScreen from "@/app/(tabs)/plan";
import ReportsScreen from "@/app/(tabs)/reports";
import OAuthCallback from "@/app/oauth/callback";
import { useFinance } from "@/lib/finance-store";
import { useRouter, useRouterLocation } from "@/lib/web-router";

type TabRoute = { path: string; label: string; icon: string; activeIcon: string };
const tabs: TabRoute[] = [
  { path: "/", label: "總覽", icon: "grid-outline", activeIcon: "grid" },
  { path: "/ledger", label: "帳目", icon: "receipt-outline", activeIcon: "receipt" },
  { path: "/plan", label: "規劃", icon: "layers-outline", activeIcon: "layers" },
  { path: "/reports", label: "圖表", icon: "bar-chart-outline", activeIcon: "bar-chart" },
];

export default function WebApp() {
  const palette = usePalette();
  const { pathname } = useRouterLocation();
  const router = useRouter();
  const { storageWarning } = useFinance();
  const styles = useMemo(() => createStyles(palette), [palette]);

  if (pathname === "/oauth/callback") return <OAuthCallback />;

  const activePath = tabs.some((tab) => tab.path === pathname) ? pathname : "/";
  const page = activePath === "/ledger" ? <LedgerScreen />
    : activePath === "/plan" ? <PlanScreen />
      : activePath === "/reports" ? <ReportsScreen />
        : <HomeScreen />;

  return (
    <View style={styles.app}>
      {storageWarning ? <View style={styles.storageBanner} accessibilityRole="alert"><Ionicons name="warning-outline" size={16} color={palette.warningText} /><Text style={styles.storageBannerText}>{storageWarning}</Text></View> : null}
      <View style={styles.page}>{page}</View>
      <View style={styles.tabBar}>
        {tabs.map((tab) => {
          const selected = tab.path === activePath;
          const color = selected ? palette.gold : palette.muted;
          return (
            <Pressable
              key={tab.path}
              accessibilityRole="tab"
              accessibilityState={{ selected }}
              onPress={() => router.push(tab.path)}
              style={({ pressed }) => [styles.tab, pressed && styles.tabPressed]}
            >
              <Ionicons name={selected ? tab.activeIcon : tab.icon} size={21} color={color} />
              <Text style={[styles.tabLabel, { color }]}>{tab.label}</Text>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(palette: ReturnType<typeof usePalette>) {
  return StyleSheet.create({
    app: { flex: 1, minHeight: "100dvh" as unknown as number, backgroundColor: palette.paper },
    page: { flex: 1, minHeight: 0, paddingBottom: 78 },
    storageBanner: { flexDirection: "row", alignItems: "flex-start", gap: 8, paddingHorizontal: 14, paddingVertical: 9, backgroundColor: palette.warningSurface, borderBottomWidth: 1, borderBottomColor: palette.goldBorder },
    storageBannerText: { flex: 1, color: palette.warningText, fontSize: 10, lineHeight: 15, fontWeight: "700" },
    tabBar: {
      position: "fixed" as any,
      left: 0,
      right: 0,
      bottom: 0,
      zIndex: 20,
      minHeight: 70,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      paddingTop: 7,
      paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 8px)" as unknown as number,
      paddingHorizontal: 12,
      backgroundColor: palette.card,
      borderTopWidth: StyleSheet.hairlineWidth,
      borderTopColor: palette.line,
    },
    tab: { flex: 1, minHeight: 48, alignItems: "center", justifyContent: "center", gap: 2 },
    tabLabel: { fontSize: 10, fontWeight: "800", marginTop: 1 },
    tabPressed: { opacity: 0.72 },
  });
}
