import type { Dirent } from "node:fs";
import { promises as fs } from "node:fs";
import path from "node:path";

export type SelectLatestOptions = {
  recursive?: boolean;
  ignoreSubagents?: boolean;
};

export async function selectLatestJsonl(
  rootDir: string,
  opts: SelectLatestOptions = {}
): Promise<string | undefined> {
  const { recursive = false, ignoreSubagents = true } = opts;
  if (!recursive) {
    return selectLatestInDir(rootDir, { ignoreSubagents });
  }

  let entries: Dirent[];
  try {
    entries = await fs.readdir(rootDir, { withFileTypes: true });
  } catch {
    return undefined;
  }

  let best: { file: string; mtimeMs: number } | undefined;
  for (const entry of entries) {
    if (!entry.isDirectory()) continue;
    if (ignoreSubagents && entry.name === "subagents") continue;
    const dir = path.join(rootDir, entry.name);
    const latest = await selectLatestInDir(dir, { ignoreSubagents });
    if (!latest) continue;
    try {
      const st = await fs.stat(latest);
      if (!best || st.mtimeMs > best.mtimeMs) best = { file: latest, mtimeMs: st.mtimeMs };
    } catch {
      // ignore
    }
  }

  return best?.file;
}

async function selectLatestInDir(
  dir: string,
  opts: { ignoreSubagents?: boolean }
): Promise<string | undefined> {
  let entries: Dirent[];
  try {
    entries = await fs.readdir(dir, { withFileTypes: true });
  } catch {
    return undefined;
  }

  const files = entries
    .filter((e) => e.isFile())
    .map((e) => e.name)
    .filter((n) => n.endsWith(".jsonl"));

  let best: { file: string; mtimeMs: number } | undefined;
  for (const name of files) {
    const full = path.join(dir, name);
    if (opts.ignoreSubagents && full.includes(`${path.sep}subagents${path.sep}`)) continue;
    try {
      const st = await fs.stat(full);
      if (!best || st.mtimeMs > best.mtimeMs) best = { file: full, mtimeMs: st.mtimeMs };
    } catch {
      // ignore
    }
  }
  return best?.file;
}
