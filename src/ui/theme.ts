export type ThemeColor = string | number;

export type ThemeColors = {
  title: ThemeColor;
  meta: ThemeColor;
  accent: ThemeColor;
  text: ThemeColor;
  muted: ThemeColor;
  success: ThemeColor;
  warning: ThemeColor;
  error: ThemeColor;
  barFilled: ThemeColor;
  barEmpty: ThemeColor;
};

export type ThemeSymbols = {
  running: string;
  success: string;
  fail: string;
  pending: string;
  mcp: string;
  bolt: string;
  folder: string;
  arrow: string;
  separator: string;
};

export type Theme = {
  colors: ThemeColors;
  symbols: ThemeSymbols;
};

export type ThemeInput = {
  colors?: Partial<ThemeColors>;
  symbols?: Partial<ThemeSymbols>;
};

export const defaultTheme: Theme = {
  colors: {
    title: "cyan",
    meta: "magenta",
    accent: "yellow",
    text: "white",
    muted: "gray",
    success: "green",
    warning: "yellow",
    error: "red",
    barFilled: "green",
    barEmpty: "gray",
  },
  symbols: {
    running: "●",
    success: "✓",
    fail: "✗",
    pending: "•",
    mcp: "🧰",
    bolt: "⚡",
    folder: "📁",
    arrow: "→",
    separator: "•",
  },
};

export function mergeTheme(base: Theme, override?: ThemeInput): Theme {
  if (!override) return base;
  return {
    colors: { ...base.colors, ...(override.colors ?? {}) },
    symbols: { ...base.symbols, ...(override.symbols ?? {}) },
  };
}
