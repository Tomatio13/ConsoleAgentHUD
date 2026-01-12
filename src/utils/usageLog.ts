import { createReadStream, createWriteStream } from "node:fs";
import { access, mkdir, open, rename, writeFile } from "node:fs/promises";
import path from "node:path";
import { createInterface } from "node:readline";

export type UsageLogRecord = {
  timestamp: string;
  total_tokens: number;
};

export function usageRootFromSessionsRoot(sessionsRootDir: string): string {
  const base = path.basename(sessionsRootDir);
  if (base === "sessions") return path.join(path.dirname(sessionsRootDir), "usage");
  return path.join(path.dirname(sessionsRootDir), "usage");
}

export function usageDayDir(root: string, ts: number): string {
  const d = new Date(ts);
  const y = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return path.join(root, y, m, day);
}

export function usageLogPath(root: string, ts: number): string {
  const d = new Date(ts);
  const y = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return path.join(usageDayDir(root, ts), `usage-${y}-${m}-${day}.jsonl`);
}

export async function readUsageLogFile(
  filePath: string,
  onRecord: (rec: UsageLogRecord) => void
): Promise<void> {
  const rl = createInterface({
    input: createReadStream(filePath, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  for await (const line of rl) {
    if (!line.trim()) continue;
    try {
      const obj = JSON.parse(line) as UsageLogRecord;
      if (obj && typeof obj.timestamp === "string" && typeof obj.total_tokens === "number") {
        onRecord(obj);
      }
    } catch {
      // ignore malformed lines
    }
  }
}

export async function listUsageLogFiles(dayDir: string): Promise<string[]> {
  const parts = dayDir.split(path.sep).filter(Boolean);
  const tail = parts.slice(-3);
  if (tail.length !== 3) return [];
  const [y, m, d] = tail;
  const filePath = path.join(dayDir, `usage-${y}-${m}-${d}.jsonl`);
  try {
    await access(filePath);
    return [filePath];
  } catch {
    return [];
  }
}

export async function ensureUsageLogFile(root: string, ts: number): Promise<string> {
  const dayDir = usageDayDir(root, ts);
  await mkdir(dayDir, { recursive: true });
  const filePath = usageLogPath(root, ts);
  const fh = await open(filePath, "a");
  await fh.close();
  return filePath;
}

function hourKey(ts: number): string {
  const d = new Date(ts);
  const y = String(d.getFullYear());
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  return `${y}-${m}-${day}T${h}`;
}

function toLocalIso(ts: number): string {
  const d = new Date(ts);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  const h = String(d.getHours()).padStart(2, "0");
  const min = String(d.getMinutes()).padStart(2, "0");
  const s = String(d.getSeconds()).padStart(2, "0");
  const ms = String(d.getMilliseconds()).padStart(3, "0");
  const offsetMin = -d.getTimezoneOffset();
  const sign = offsetMin >= 0 ? "+" : "-";
  const oh = String(Math.floor(Math.abs(offsetMin) / 60)).padStart(2, "0");
  const om = String(Math.abs(offsetMin) % 60).padStart(2, "0");
  return `${y}-${m}-${day}T${h}:${min}:${s}.${ms}${sign}${oh}:${om}`;
}

export async function upsertHourlyUsage(
  root: string,
  ts: number,
  totalTokens: number
): Promise<void> {
  const dayDir = usageDayDir(root, ts);
  await mkdir(dayDir, { recursive: true });
  const filePath = usageLogPath(root, ts);
  const records: UsageLogRecord[] = [];
  await readUsageLogFile(filePath, (rec) => records.push(rec));

  const key = hourKey(ts);
  let replaced = false;
  for (let i = 0; i < records.length; i += 1) {
    const t = Date.parse(records[i].timestamp);
    if (!Number.isFinite(t)) continue;
    if (hourKey(t) === key) {
      records[i] = { timestamp: toLocalIso(ts), total_tokens: totalTokens };
      replaced = true;
      break;
    }
  }
  if (!replaced) {
    records.push({ timestamp: toLocalIso(ts), total_tokens: totalTokens });
  }
  records.sort((a, b) => Date.parse(a.timestamp) - Date.parse(b.timestamp));

  const tmp = `${filePath}.tmp`;
  const body = records.map((r) => `${JSON.stringify(r)}\n`).join("");
  await writeFile(tmp, body);
  await rename(tmp, filePath);
}

export class UsageLogWriter {
  private root: string;
  private currentDay?: string;
  private stream?: ReturnType<typeof createWriteStream>;

  constructor(root: string) {
    this.root = root;
  }

  async append(ts: number, totalTokens: number): Promise<void> {
    const dayDir = usageDayDir(this.root, ts);
    if (dayDir !== this.currentDay) {
      await this.rotate(dayDir, ts);
    }
    if (!this.stream) return;
    const rec: UsageLogRecord = {
      timestamp: new Date(ts).toISOString(),
      total_tokens: totalTokens,
    };
    this.stream.write(`${JSON.stringify(rec)}\n`);
  }

  async rotate(dayDir: string, ts: number): Promise<void> {
    if (this.stream) {
      this.stream.end();
      this.stream = undefined;
    }
    await mkdir(dayDir, { recursive: true });
    const filePath = usageLogPath(this.root, ts);
    this.currentDay = dayDir;
    this.stream = createWriteStream(filePath, { flags: "a" });
  }

  close(): void {
    if (this.stream) this.stream.end();
    this.stream = undefined;
  }
}
