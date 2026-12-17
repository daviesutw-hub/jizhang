import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Modal, Pressable, StyleSheet, View, type ViewStyle } from "react-native";

import { usePalette, useThemeExtras } from "@/components/finance-ui";

type BottomSheetProps = {
  visible: boolean;
  onClose: () => void;
  children: ReactNode;
  /** 固定高度：切換計算器／月曆／表單時，視窗大小不跳動。 */
  height?: string;
  /** 內容切換時傳入不同的值，短暫忽略背景點擊，避免 iPhone 的延遲點擊誤關視窗。 */
  contentKey?: string;
};

const DRAG_ZONE = 76;
const CLOSE_DISTANCE = 110;

/**
 * 底部彈出視窗：可點背景關閉，也可在上方區域往下滑關閉。
 */
export function BottomSheet({ visible, onClose, children, height, contentKey }: BottomSheetProps) {
  const palette = usePalette();
  const { backdrop } = useThemeExtras();
  const sheetRef = useRef<any>(null);
  const drag = useRef<{ startY: number; startTime: number; active: boolean } | null>(null);
  const [offset, setOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const guardUntil = useRef(0);
  const [shielded, setShielded] = useState(false);

  // 內容切換後短暫擋住所有點擊，避免手指剛放開的那一下又點到新畫面的按鈕或背景。
  useEffect(() => {
    if (!visible) return;
    guardUntil.current = Date.now() + 450;
    setShielded(true);
    const timer = setTimeout(() => setShielded(false), 380);
    return () => clearTimeout(timer);
  }, [contentKey, visible]);

  useEffect(() => {
    if (!visible) {
      setOffset(0);
      setDragging(false);
      drag.current = null;
    }
  }, [visible]);

  const styles = useMemo(() => StyleSheet.create({
    backdrop: { flex: 1, backgroundColor: backdrop, justifyContent: "flex-end" },
    sheet: {
      width: "100%",
      maxWidth: 520,
      alignSelf: "center",
      maxHeight: "94dvh" as unknown as number,
      backgroundColor: palette.paper,
      borderTopLeftRadius: 24,
      borderTopRightRadius: 24,
      paddingHorizontal: 20,
      paddingBottom: "calc(env(safe-area-inset-bottom, 0px) + 16px)" as unknown as number,
      overflow: "hidden",
    },
    handleZone: { alignItems: "center", paddingTop: 8, paddingBottom: 6 },
    handle: { width: 40, height: 5, borderRadius: 5, backgroundColor: palette.neutralBorder },
  }), [palette, backdrop]);

  const sheetTop = () => {
    const node = sheetRef.current as unknown as HTMLElement | null;
    return node?.getBoundingClientRect?.().top ?? 0;
  };

  const onTouchStart = (event: any) => {
    const touch = event.nativeEvent.touches?.[0] ?? event.nativeEvent;
    const y = touch.clientY ?? touch.pageY;
    if (y - sheetTop() > DRAG_ZONE) return;
    drag.current = { startY: y, startTime: Date.now(), active: false };
  };
  const onTouchMove = (event: any) => {
    if (!drag.current) return;
    const touch = event.nativeEvent.touches?.[0] ?? event.nativeEvent;
    const dy = (touch.clientY ?? touch.pageY) - drag.current.startY;
    if (!drag.current.active && dy > 6) {
      drag.current.active = true;
      setDragging(true);
    }
    if (drag.current.active) setOffset(Math.max(0, dy));
  };
  const onTouchEnd = () => {
    if (!drag.current) return;
    const { active, startTime } = drag.current;
    drag.current = null;
    setDragging(false);
    if (!active) return;
    const velocity = offset / Math.max(1, Date.now() - startTime);
    if (offset > CLOSE_DISTANCE || velocity > 0.6) {
      onClose();
    } else {
      setOffset(0);
    }
  };

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.backdrop}>
        <Pressable
          style={StyleSheet.absoluteFill}
          accessibilityLabel="關閉"
          onPress={() => {
            if (Date.now() < guardUntil.current) return;
            onClose();
          }}
        />
        <View
          ref={sheetRef}
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onTouchEnd={onTouchEnd}
          onTouchCancel={onTouchEnd}
          style={[
            styles.sheet,
            height ? ({ height } as unknown as ViewStyle) : null,
            { transform: [{ translateY: offset }], transitionProperty: dragging ? "none" : "transform", transitionDuration: "200ms" } as ViewStyle,
          ]}
        >
          <View style={styles.handleZone}><View style={styles.handle} /></View>
          {children}
          {shielded ? <View style={StyleSheet.absoluteFill} /> : null}
        </View>
      </View>
    </Modal>
  );
}
