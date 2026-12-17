import { View, type ViewProps } from "react-native";
import type { ViewStyle } from "react-native";

import { usePalette } from "@/components/finance-ui";

export type SafeAreaEdge = "top" | "right" | "bottom" | "left";

export interface ScreenContainerProps extends ViewProps {
  edges?: SafeAreaEdge[];
}

export function ScreenContainer({
  children,
  edges = ["top", "left", "right"],
  style,
  ...props
}: ScreenContainerProps) {
  const palette = usePalette();
  const safeArea: ViewStyle = {
    paddingTop: edges.includes("top") ? ("env(safe-area-inset-top, 0px)" as unknown as number) : 0,
    paddingRight: edges.includes("right") ? ("env(safe-area-inset-right, 0px)" as unknown as number) : 0,
    paddingBottom: edges.includes("bottom") ? ("env(safe-area-inset-bottom, 0px)" as unknown as number) : 0,
    paddingLeft: edges.includes("left") ? ("env(safe-area-inset-left, 0px)" as unknown as number) : 0,
  };

  return (
    <View
      {...props}
      style={[
        { flex: 1, backgroundColor: palette.background },
        safeArea,
        style,
      ]}
    >
      {children}
    </View>
  );
}
