import { promises as fs } from "node:fs";
import path from "node:path";

export async function selectLatestRollout(dayDir: string): Promise<string | undefined> {
  let entries: string[];
  try {
    entries = await fs.readdir(dayDir);
  } catch {
    return undefined;
  }

  const candidates = entries.filter((n) => n.startsWith("rollout-") && n.endsWith(".jsonl"));
  let best: { file: string; mtimeMs: number } | undefined;

  for (const name of candidates) {
    const full = path.join(dayDir, name);
    try {
      const st = await fs.stat(full);
      if (!best || st.mtimeMs > best.mtimeMs) best = { file: full, mtimeMs: st.mtimeMs };
    } catch {
      // ignore
    }
  }
  return best?.file;
}

