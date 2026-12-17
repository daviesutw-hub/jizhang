import { Platform } from "react-native";

import themeConfig from "@/theme.config";

export type ColorScheme = "light" | "dark";

export const ThemeColors = themeConfig.themeColors;

type ThemeColorTokens = typeof ThemeColors;
type ThemeColorName = keyof ThemeColorTokens;
type SchemePalette = Record<ColorScheme, Record<ThemeColorName, string>>;
type SchemePaletteItem = SchemePalette[ColorScheme];

function buildSchemePalette(colors: ThemeColorTokens): SchemePalette {
  const palette: SchemePalette = {
    light: {} as SchemePalette["light"],
    dark: {} as SchemePalette["dark"],
  };

  (Object.keys(colors) as ThemeColorName[]).forEach((name) => {
    const swatch = colors[name];
    palette.light[name] = swatch.light;
    palette.dark[name] = swatch.dark;
  });

  return palette;
}

export const SchemeColors = buildSchemePalette(ThemeColors);

type RuntimePalette = SchemePaletteItem & {
  text: string;
  background: string;
  tint: string;
  icon: string;
  tabIconDefault: string;
  tabIconSelected: string;
  border: string;
  primaryText: string;
  primaryMuted: string;
  ink: string;
  inkSoft: string;
  paper: string;
  card: string;
  line: string;
  gold: string;
  goldSoft: string;
  goldSurface: string;
  goldBorder: string;
  goldText: string;
  teal: string;
  greenSoft: string;
  rose: string;
  roseSoft: string;
  warningSurface: string;
  warningText: string;
  errorSurface: string;
  errorText: string;
  input: string;
  inputBorder: string;
  surfaceAlt: string;
  neutralSurface: string;
  neutralBorder: string;
  chartTrack: string;
  resultSurface: string;
  resultBorder: string;
  resultRule: string;
  insetLight: string;
  insetDark: string;
};

function buildRuntimePalette(scheme: ColorScheme): RuntimePalette {
  const base = SchemeColors[scheme];
  const semantic = base as Record<string, string>;
  return {
    ...base,
    text: base.foreground,
    background: base.background,
    tint: base.primary,
    icon: base.muted,
    tabIconDefault: base.muted,
    tabIconSelected: base.primary,
    border: base.border,
    primaryText: semantic.primaryText,
    primaryMuted: semantic.primaryMuted,
    ink: semantic.ink,
    inkSoft: semantic.inkSoft,
    paper: semantic.paper,
    card: semantic.card,
    line: semantic.line,
    gold: semantic.gold,
    goldSoft: semantic.goldSoft,
    goldSurface: semantic.goldSurface,
    goldBorder: semantic.goldBorder,
    goldText: semantic.goldText,
    teal: semantic.teal,
    greenSoft: semantic.greenSoft,
    rose: semantic.rose,
    roseSoft: semantic.roseSoft,
    warningSurface: semantic.warningSurface,
    warningText: semantic.warningText,
    errorSurface: semantic.errorSurface,
    errorText: semantic.errorText,
    input: semantic.input,
    inputBorder: semantic.inputBorder,
    surfaceAlt: semantic.surfaceAlt,
    neutralSurface: semantic.neutralSurface,
    neutralBorder: semantic.neutralBorder,
    chartTrack: semantic.chartTrack,
    resultSurface: semantic.resultSurface,
    resultBorder: semantic.resultBorder,
    resultRule: semantic.resultRule,
    insetLight: semantic.insetLight,
    insetDark: semantic.insetDark,
  };
}

export const Colors = {
  light: buildRuntimePalette("light"),
  dark: buildRuntimePalette("dark"),
} satisfies Record<ColorScheme, RuntimePalette>;

export type ThemeColorPalette = (typeof Colors)[ColorScheme];

export const Fonts = Platform.select({
  ios: {
    /** iOS `UIFontDescriptorSystemDesignDefault` */
    sans: "system-ui",
    /** iOS `UIFontDescriptorSystemDesignSerif` */
    serif: "ui-serif",
    /** iOS `UIFontDescriptorSystemDesignRounded` */
    rounded: "ui-rounded",
    /** iOS `UIFontDescriptorSystemDesignMonospaced` */
    mono: "ui-monospace",
  },
  default: {
    sans: "normal",
    serif: "serif",
    rounded: "normal",
    mono: "monospace",
  },
  web: {
    sans: "system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif",
    serif: "Georgia, 'Times New Roman', serif",
    rounded: "'SF Pro Rounded', 'Hiragino Maru Gothic ProN', Meiryo, 'MS PGothic', sans-serif",
    mono: "SFMono-Regular, Menlo, Monaco, Consolas, 'Liberation Mono', 'Courier New', monospace",
  },
});
