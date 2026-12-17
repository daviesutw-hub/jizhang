import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { View } from "react-native";

import { SchemeColors } from "@/constants/theme";

export type AppColorScheme = "light" | "dark";
type ThemeContextValue = { colorScheme: AppColorScheme; setColorScheme: (scheme: AppColorScheme) => void; toggleColorScheme: () => void };
const ThemeContext = createContext<ThemeContextValue | null>(null);
const STORAGE_KEY = "jizhang.color-scheme.v1";

function readStoredScheme(): AppColorScheme {
  try {
    return window.localStorage.getItem(STORAGE_KEY) === "dark" ? "dark" : "light";
  } catch {
    return "light";
  }
}

export function ThemeProvider({ children }: { children: ReactNode }) {
  const [colorScheme, setScheme] = useState<AppColorScheme>(readStoredScheme);

  useEffect(() => {
    const colors = SchemeColors[colorScheme];
    const root = document.documentElement;
    root.dataset.theme = colorScheme;
    root.classList.toggle("dark", colorScheme === "dark");
    root.style.colorScheme = colorScheme;
    Object.entries(colors).forEach(([token, value]) => root.style.setProperty(`--color-${token}`, value));
    document.body.style.backgroundColor = colors.background;
    document.body.style.color = colors.foreground;
    root.style.backgroundColor = colors.background;
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", colors.background);
  }, [colorScheme]);

  const setColorScheme = useCallback((scheme: AppColorScheme) => {
    setScheme(scheme);
    try { window.localStorage.setItem(STORAGE_KEY, scheme); } catch { /* 無法保存時仍可切換 */ }
  }, []);
  const toggleColorScheme = useCallback(() => setColorScheme(colorScheme === "dark" ? "light" : "dark"), [colorScheme, setColorScheme]);

  const value = useMemo(() => ({ colorScheme, setColorScheme, toggleColorScheme }), [colorScheme, setColorScheme, toggleColorScheme]);
  return (
    <ThemeContext.Provider value={value}>
      <View style={{ flex: 1, backgroundColor: SchemeColors[colorScheme].background }}>{children}</View>
    </ThemeContext.Provider>
  );
}

export function useThemeContext(): ThemeContextValue {
  const context = useContext(ThemeContext);
  if (!context) throw new Error("useThemeContext must be used within ThemeProvider");
  return context;
}
