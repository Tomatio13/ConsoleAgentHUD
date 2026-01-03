import { promises as fs } from "node:fs";

export type TailerOptions = {
  filePath: string;
  tailBytes: number;
  pollMs: number;
  onLine: (line: string) => void;
  onError?: (err: unknown) => void;
};

function splitLines(buf: string): string[] {
  const lines = buf.split(/\r?\n/);
  // keep empty last? caller handles
  return lines;
}

async function readRange(filePath: string, start: number, end: number): Promise<string> {
  if (end <= start) return "";
  const fh = await fs.open(filePath, "r");
  try {
    const len = end - start;
    const b = Buffer.allocUnsafe(len);
    const { bytesRead } = await fh.read(b, 0, len, start);
    return b.subarray(0, bytesRead).toString("utf8");
  } finally {
    await fh.close();
  }
}

/**
 * Tail a JSONL file by polling size and reading appended bytes.
 * - Handles truncation (size < offset) by resetting offset.
 * - On start, reads last `tailBytes` bytes (0 => full file).
 */
export function startTailer(opts: TailerOptions): () => void {
  let offset = 0;
  let closed = false;
  let carry = "";

  const report = (e: unknown) => opts.onError?.(e);

  const init = async () => {
    try {
      const st = await fs.stat(opts.filePath);
      const size = st.size;
      if (opts.tailBytes <= 0) {
        offset = 0;
      } else {
        offset = Math.max(0, size - opts.tailBytes);
      }

      // Avoid starting from the middle of a line.
      if (offset > 0) {
        const probeEnd = Math.min(size, offset + 4096);
        const probe = await readRange(opts.filePath, offset, probeEnd);
        const idx = probe.indexOf("\n");
        if (idx >= 0) {
          offset = offset + idx + 1;
        } else {
          // no newline found; fallback to start from original offset
        }
      }
    } catch (e) {
      report(e);
    }
  };

  const poll = async () => {
    if (closed) return;
    try {
      const st = await fs.stat(opts.filePath);
      const size = st.size;
      if (size < offset) {
        // truncated/rotated
        offset = 0;
        carry = "";
      }
      if (size === offset) return;
      const chunk = await readRange(opts.filePath, offset, size);
      offset = size;

      const text = carry + chunk;
      const lines = splitLines(text);
      carry = lines.pop() ?? "";

      for (const line of lines) {
        const trimmed = line.trim();
        if (!trimmed) continue;
        opts.onLine(trimmed);
      }
    } catch (e) {
      report(e);
    }
  };

  void init().then(() => void poll());
  const interval = setInterval(() => void poll(), opts.pollMs);

  return () => {
    closed = true;
    clearInterval(interval);
  };
}

