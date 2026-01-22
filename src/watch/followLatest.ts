import chokidar from "chokidar";
import path from "node:path";
import { selectLatestJsonl } from "./selectLatest.js";

export type FollowLatestOptions = {
  dir: string;
  glob?: string;
  recursive?: boolean;
  ignoreSubagents?: boolean;
  onActiveFile: (filePath: string) => void;
  onInfo?: (msg: string) => void;
  onError?: (err: unknown) => void;
};

export function startFollowLatest(opts: FollowLatestOptions): () => void {
  let active: string | undefined;
  let closed = false;

  const pattern = path.join(opts.dir, opts.glob ?? "*.jsonl");
  const watcher = chokidar.watch(pattern, {
    ignoreInitial: false,
    awaitWriteFinish: { stabilityThreshold: 200, pollInterval: 50 },
  });

  const update = async (reason: string) => {
    try {
      const latest = await selectLatestJsonl(opts.dir, {
        recursive: opts.recursive,
        ignoreSubagents: opts.ignoreSubagents,
      });
      if (closed) return;
      if (!latest) {
        opts.onInfo?.(`no jsonl files yet (${reason})`);
        return;
      }
      if (latest !== active) {
        active = latest;
        opts.onInfo?.(`active rollout switched (${reason})`);
        opts.onActiveFile(latest);
      }
    } catch (e) {
      opts.onError?.(e);
    }
  };

  watcher
    .on("add", () => void update("add"))
    .on("change", () => void update("change"))
    .on("unlink", () => void update("unlink"))
    .on("error", (e) => opts.onError?.(e))
    .on("ready", () => void update("ready"));

  return () => {
    closed = true;
    void watcher.close();
  };
}
