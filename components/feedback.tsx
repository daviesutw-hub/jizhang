import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, Text, View } from "react-native";

import { fonts, usePalette, useThemeExtras } from "@/components/finance-ui";

type ConfirmOptions = { title: string; message?: string; confirmLabel?: string; destructive?: boolean };
type FeedbackValue = {
  toast: (message: string) => void;
  confirm: (options: ConfirmOptions) => Promise<boolean>;
};

const FeedbackContext = createContext<FeedbackValue | null>(null);

/** 取代瀏覽器原生 confirm／alert：自訂確認視窗與底部「已儲存」提示。 */
export function FeedbackProvider({ children }: { children: ReactNode }) {
  const palette = usePalette();
  const { backdrop } = useThemeExtras();
  const [toastMessage, setToastMessage] = useState("");
  const [toastKey, setToastKey] = useState(0);
  const [pending, setPending] = useState<(ConfirmOptions & { resolve: (value: boolean) => void }) | null>(null);
  const [confirmKey, setConfirmKey] = useState(0);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const toast = useCallback((message: string) => {
    setToastMessage(message);
    setToastKey((key) => key + 1);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    if (timer.current) clearTimeout(timer.current);
    timer.current = setTimeout(() => setToastMessage(""), 1800);
    return () => { if (timer.current) clearTimeout(timer.current); };
  }, [toastKey, toastMessage]);

  // 每次開啟都重新掛載，確保確認視窗疊在其他彈出視窗上面。
  const confirm = useCallback((options: ConfirmOptions) => new Promise<boolean>((resolve) => {
    setConfirmKey((key) => key + 1);
    setPending({ ...options, resolve });
  }), []);
  const close = (value: boolean) => {
    pending?.resolve(value);
    setPending(null);
  };

  const value = useMemo(() => ({ toast, confirm }), [toast, confirm]);
  const styles = useMemo(() => StyleSheet.create({
    toastWrap: { position: "fixed" as any, left: 0, right: 0, bottom: "calc(env(safe-area-inset-bottom, 0px) + 96px)" as unknown as number, alignItems: "center", zIndex: 50, pointerEvents: "none" as any },
    toast: { backgroundColor: palette.ink, borderRadius: 99, paddingHorizontal: 18, paddingVertical: 10, boxShadow: "0 6px 20px rgba(0,0,0,0.2)" } as any,
    toastText: { color: palette.primaryText, fontSize: 14 },
    backdrop: { flex: 1, backgroundColor: backdrop, alignItems: "center", justifyContent: "center", padding: 32 },
    dialog: { width: "100%", maxWidth: 320, backgroundColor: palette.card, borderRadius: 20, paddingTop: 24, overflow: "hidden" },
    title: { color: palette.ink, fontFamily: fonts.serif, fontSize: 18, fontWeight: "600", textAlign: "center", paddingHorizontal: 20 },
    message: { color: palette.inkSoft, fontSize: 14, lineHeight: 21, textAlign: "center", marginTop: 8, paddingHorizontal: 20 },
    actions: { flexDirection: "row", borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: palette.border, marginTop: 22 },
    action: { flex: 1, minHeight: 52, alignItems: "center", justifyContent: "center" },
    actionDivider: { width: StyleSheet.hairlineWidth, backgroundColor: palette.border },
    cancelText: { color: palette.inkSoft, fontSize: 16 },
    confirmText: { fontSize: 16, fontWeight: "600" },
  }), [palette, backdrop]);

  return (
    <FeedbackContext.Provider value={value}>
      {children}
      {toastMessage ? (
        <View style={styles.toastWrap} accessibilityLiveRegion="polite">
          <View style={styles.toast}><Text style={styles.toastText}>{toastMessage}</Text></View>
        </View>
      ) : null}
      {pending ? <Modal key={confirmKey} visible transparent animationType="fade" onRequestClose={() => close(false)}>
        <View style={styles.backdrop}>
          <View style={styles.dialog} accessibilityRole="alert">
            <Text style={styles.title}>{pending?.title}</Text>
            {pending?.message ? <Text style={styles.message}>{pending.message}</Text> : null}
            <View style={styles.actions}>
              <Pressable onPress={() => close(false)} style={({ pressed }) => [styles.action, pressed && { backgroundColor: palette.neutralSurface }]}>
                <Text style={styles.cancelText}>取消</Text>
              </Pressable>
              <View style={styles.actionDivider} />
              <Pressable onPress={() => close(true)} style={({ pressed }) => [styles.action, pressed && { backgroundColor: palette.neutralSurface }]}>
                <Text style={[styles.confirmText, { color: pending?.destructive ? palette.rose : palette.ink }]}>{pending?.confirmLabel ?? "確定"}</Text>
              </Pressable>
            </View>
          </View>
        </View>
      </Modal> : null}
    </FeedbackContext.Provider>
  );
}

export function useFeedback() {
  const context = useContext(FeedbackContext);
  if (!context) throw new Error("useFeedback must be used within FeedbackProvider");
  return context;
}
