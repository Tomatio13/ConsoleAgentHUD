import { execSync } from "node:child_process";
import path from "node:path";

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

/**
 * Returns sessions day directory: <root>/YYYY/MM/DD
 * If dateOverride is provided (YYYY-MM-DD), it is used.
 * Otherwise we use `date` to avoid clock inconsistencies.
 */
export function buildTodaySessionsDir(root: string, dateOverride?: string): string {
  if (dateOverride) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateOverride);
    if (!m) throw new Error(`Invalid --date. Expected YYYY-MM-DD, got: ${dateOverride}`);
    return path.join(root, m[1], m[2], m[3]);
  }

  const out = execSync("date -u +%Y-%m-%d", { encoding: "utf8" }).trim();
  const [y, mo, d] = out.split("-");
  if (!y || !mo || !d) throw new Error(`Failed to parse date output: ${out}`);
  return path.join(root, y, mo, d);
}

export function formatIsoDayLocal(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

