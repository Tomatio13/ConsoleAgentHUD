import blessed from "blessed";
import { createStore } from "../state/store.js";
import { startFollowLatest } from "../watch/followLatest.js";
import { startTailer } from "../tail/tailJsonl.js";
import { parseRecord } from "../parse/events.js";
import { renderStateToUi } from "./ui.js";
import { defaultTheme, mergeTheme } from "./theme.js";
import { loadThemeFile } from "./themeLoader.js";
import { findGitRoot, gitStatusShort } from "../git/gitStatus.js";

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
  themeFile?: string;
};

export function runHud(opts: RunHudOptions): void {
  const store = createStore();
  let gitTimer: NodeJS.Timeout | undefined;
  let gitBusy = false;
  let theme = defaultTheme;
  if (opts.themeFile) {
    try {
      const override = loadThemeFile(opts.themeFile);
      theme = mergeTheme(defaultTheme, override);
      store.addActivity(`theme: ${opts.themeFile}`);
    } catch (err) {
      const msg =
        err && typeof err === "object" && "message" in err ? String((err as any).message) : String(err);
      store.addActivity(`theme error: ${msg}`);
    }
  }

  const screen = blessed.screen({
    smartCSR: true,
    title: "Codex HUD",
    fullUnicode: true,
  });

  const ui = renderStateToUi.createLayout(screen, theme);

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

        // initial: when we first learn cwd, fetch git status once
        if (rec.kind === "session_meta" || rec.kind === "turn_context") {
          scheduleGitRefresh("context");
        }

        // after successful write/edit, refresh git status
        if (rec.kind === "tool_call" && rec.call.kind === "end") {
          const latest = store.getState().recentTools[0];
          if (latest && latest.callId === rec.call.callId) {
            if ((latest.toolKind === "write" || latest.toolKind === "edit") && latest.status !== "fail") {
              scheduleGitRefresh(latest.toolKind);
            }
          }
        }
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
    renderStateToUi.update(
      ui,
      store.getState(),
      {
        redact: opts.redact,
        title: opts.title,
        modelLabel: opts.modelLabel,
        mcpCount: opts.mcpCount,
      },
      theme
    );
    screen.render();
  };

  const interval = setInterval(tick, 200);
  tick();

  function cleanup(): void {
    if (gitTimer) clearTimeout(gitTimer);
    clearInterval(interval);
    if (stopFollow) stopFollow();
    if (stopTail) stopTail();
    try {
      screen.destroy();
    } catch {
      // ignore
    }
  }

  function scheduleGitRefresh(reason: string): void {
    if (gitTimer) return; // coalesce
    gitTimer = setTimeout(() => {
      gitTimer = undefined;
      void refreshGit(reason);
    }, 250);
  }

  async function refreshGit(reason: string): Promise<void> {
    if (gitBusy) return;
    gitBusy = true;
    store.setGitStatusPending(true);
    const st = store.getState();
    const cwd = st.turnContext?.cwd ?? st.sessionMeta?.cwd;
    const now = Date.now();
    try {
      if (!cwd) {
        store.setGitStatusError("git: cwd unknown", now);
        return;
      }
      const root = st.gitRepoRoot ?? (await findGitRoot(cwd));
      store.setGitRepoRoot(root);
      if (!root) {
        store.setGitStatus([], now);
        store.setGitStatusError("git: not a repository", now);
        return;
      }
      const lines = await gitStatusShort(root);
      store.setGitStatus(lines, now);
      if (lines.length === 0) {
        // keep empty but clear error
      }
      // optional debug in activity
      // store.addActivity(`git refresh (${reason})`);
    } catch (e) {
      store.setGitStatusError(`git error (${reason})`, now);
    } finally {
      store.setGitStatusPending(false);
      gitBusy = false;
    }
  }
}
