import { createContext, useContext, useEffect, useMemo, type ReactNode } from "react";
import { View } from "react-native";

import { SchemeColors } from "@/constants/theme";

type ThemeContextValue = { colorScheme: "dark" };
const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: ReactNode }) {
  const colorScheme = "dark" as const;

  useEffect(() => {
    const colors = SchemeColors.dark;
    const root = document.documentElement;
    root.dataset.theme = "dark";
    root.classList.add("dark");
    Object.entries(colors).forEach(([token, value]) => root.style.setProperty(`--color-${token}`, value));
    document.body.style.backgroundColor = colors.background;
    document.body.style.color = colors.foreground;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors.background);
  }, []);

  const value = useMemo(() => ({ colorScheme }), []);
  return (
    <ThemeContext.Provider value={value}>
      <View style={{ flex: 1, backgroundColor: SchemeColors.dark.background }}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useThemeContext must be used within ThemeProvider");
  return context;
}
