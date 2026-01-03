import blessed from "blessed";
import { createStore } from "../state/store.js";
import { startFollowLatest } from "../watch/followLatest.js";
import { startTailer } from "../tail/tailJsonl.js";
import { parseRecord } from "../parse/events.js";
import { renderStateToUi } from "./ui.js";

export type RunHudOptions = {
  sessionsRootDir: string;
  dayDir?: string;
  followLatest: boolean;
  file?: string;
  tailBytes: number;
  pollMs: number;
  redact: boolean;
  title: string;
  modelLabel?: string;
  mcpCount?: number;
};

export function runHud(opts: RunHudOptions): void {
  const store = createStore();

  const screen = blessed.screen({
    smartCSR: true,
    title: "Codex HUD",
    fullUnicode: true,
  });

  const ui = renderStateToUi.createLayout(screen);

  screen.key(["q", "C-c"], () => {
    cleanup();
    // eslint-disable-next-line no-process-exit
    process.exit(0);
  });

  screen.key(["r"], () => {
    store.resetTransient();
    store.addActivity("reloaded transient state");
  });

  let stopFollow: (() => void) | undefined;
  let stopTail: (() => void) | undefined;

  function attachFile(filePath: string): void {
    if (stopTail) stopTail();
    store.setActiveFile(filePath);
    store.addActivity(`follow: ${filePath}`);
    stopTail = startTailer({
      filePath,
      tailBytes: opts.tailBytes,
      pollMs: opts.pollMs,
      onLine: (line) => {
        const rec = parseRecord(line);
        if (!rec) return;
        store.ingest(rec);
      },
      onError: (err) => {
        const msg =
          err && typeof err === "object" && "message" in err
            ? String((err as any).message)
            : String(err);
        store.addActivity(`tail error: ${msg}`);
      },
    });
  }

  if (opts.file) {
    attachFile(opts.file);
  } else if (opts.followLatest && opts.dayDir) {
    stopFollow = startFollowLatest({
      dayDir: opts.dayDir,
      onActiveFile: attachFile,
      onInfo: (msg) => store.addActivity(`[watch] ${msg}`),
      onError: (err) => {
        const msg =
          err && typeof err === "object" && "message" in err
            ? String((err as any).message)
            : String(err);
        store.addActivity(`watch error: ${msg}`);
      },
    });
  } else {
    store.addActivity("No input selected. Use --file or --today --follow-latest");
  }

  const tick = () => {
    renderStateToUi.update(ui, store.getState(), {
      redact: opts.redact,
      title: opts.title,
      modelLabel: opts.modelLabel,
      mcpCount: opts.mcpCount,
    });
    screen.render();
  };

  const interval = setInterval(tick, 200);
  tick();

  function cleanup(): void {
    clearInterval(interval);
    if (stopFollow) stopFollow();
    if (stopTail) stopTail();
    try {
      screen.destroy();
    } catch {
      // ignore
    }
  }
}

