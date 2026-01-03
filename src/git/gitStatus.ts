import { execFile } from "node:child_process";
import { promisify } from "node:util";

const execFileAsync = promisify(execFile);

export async function findGitRoot(cwd: string): Promise<string | undefined> {
  try {
    const { stdout } = await execFileAsync("git", ["-C", cwd, "rev-parse", "--show-toplevel"], {
      timeout: 1500,
      maxBuffer: 1024 * 1024,
    });
    const root = String(stdout).trim();
    return root || undefined;
  } catch {
    return undefined;
  }
}

export async function gitStatusShort(cwdOrRepo: string): Promise<string[]> {
  const { stdout } = await execFileAsync("git", ["-C", cwdOrRepo, "status", "-s"], {
    timeout: 2000,
    maxBuffer: 1024 * 1024 * 2,
  });
  return String(stdout)
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/g, ""))
    .filter((l) => l.length > 0);
}

