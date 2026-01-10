import fs from "node:fs";
import path from "node:path";
import type { ThemeInput, ThemeColors, ThemeSymbols, ThemeColor } from "./theme.js";

function pickStringMap<T extends Record<string, ThemeColor>>(
  value: unknown,
  allowedKeys: Array<keyof T>
): Partial<T> | undefined {
  if (!value || typeof value !== "object" || Array.isArray(value)) return undefined;
  const out: Partial<T> = {};
  for (const key of allowedKeys) {
    const raw = (value as Record<string, unknown>)[String(key)];
    const normalized = normalizeColor(raw);
    if (normalized != null) {
      out[key] = normalized as T[typeof key];
    }
  }
  return Object.keys(out).length > 0 ? out : undefined;
}

function normalizeColor(value: unknown): ThemeColor | undefined {
  if (typeof value === "number" && Number.isFinite(value)) {
    if (value < 0 || value > 255) return undefined;
    return Math.round(value);
  }
  if (typeof value !== "string") return undefined;
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  const hex = parseHex(trimmed);
  if (hex) return rgbToXterm256(hex.r, hex.g, hex.b);
  return trimmed;
}

function parseHex(input: string): { r: number; g: number; b: number } | null {
  if (!input.startsWith("#")) return null;
  const hex = input.slice(1);
  if (hex.length === 3) {
    const r = parseInt(hex[0] + hex[0], 16);
    const g = parseInt(hex[1] + hex[1], 16);
    const b = parseInt(hex[2] + hex[2], 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  if (hex.length === 6) {
    const r = parseInt(hex.slice(0, 2), 16);
    const g = parseInt(hex.slice(2, 4), 16);
    const b = parseInt(hex.slice(4, 6), 16);
    if (Number.isNaN(r) || Number.isNaN(g) || Number.isNaN(b)) return null;
    return { r, g, b };
  }
  return null;
}

function rgbToXterm256(r: number, g: number, b: number): number {
  const toCube = (v: number) => Math.round((v / 255) * 5);
  const cr = toCube(r);
  const cg = toCube(g);
  const cb = toCube(b);
  const cube = 16 + 36 * cr + 6 * cg + cb;

  const gray = Math.round(((r + g + b) / 3 - 8) / 10);
  const gIndex = Math.max(0, Math.min(23, gray));
  const grayColor = 232 + gIndex;

  const cubeRgb = [cr, cg, cb].map((c) => (c === 0 ? 0 : 55 + c * 40));
  const grayLevel = 8 + gIndex * 10;

  const cubeDist =
    (r - cubeRgb[0]) * (r - cubeRgb[0]) +
    (g - cubeRgb[1]) * (g - cubeRgb[1]) +
    (b - cubeRgb[2]) * (b - cubeRgb[2]);
  const grayDist =
    (r - grayLevel) * (r - grayLevel) +
    (g - grayLevel) * (g - grayLevel) +
    (b - grayLevel) * (b - grayLevel);

  return grayDist < cubeDist ? grayColor : cube;
}

function resolveThemePath(input: string): string {
  if (input.startsWith("~")) {
    const home = process.env.HOME;
    if (home) return path.join(home, input.slice(1));
  }
  return path.resolve(process.cwd(), input);
}

export function loadThemeFile(themeFile: string): ThemeInput {
  const fullPath = resolveThemePath(themeFile);
  const raw = fs.readFileSync(fullPath, "utf8");
  const parsed = JSON.parse(raw);
  if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) {
    throw new Error("theme JSON must be an object");
  }

  const colors = pickStringMap<ThemeColors>(parsed.colors, [
    "title",
    "meta",
    "accent",
    "text",
    "muted",
    "success",
    "warning",
    "error",
    "barFilled",
    "barEmpty",
  ]);

  const symbols = pickStringMap<ThemeSymbols>(parsed.symbols, [
    "running",
    "success",
    "fail",
    "pending",
    "mcp",
    "bolt",
    "folder",
    "arrow",
    "separator",
  ]);

  return { colors, symbols };
}
