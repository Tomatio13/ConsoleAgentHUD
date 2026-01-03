import blessed from "blessed";
import type { SessionState, ToolRun } from "../state/store.js";

export type UiLayout = {
  screen: blessed.Widgets.Screen;
  header: blessed.Widgets.BoxElement;
  tokensBox: blessed.Widgets.BoxElement;
  tokensBar: blessed.Widgets.BoxElement;
  toolsActive: blessed.Widgets.ListElement;
  toolsRecent: blessed.Widgets.ListElement;
  activity: blessed.Widgets.Log;
  session: blessed.Widgets.BoxElement;
  log: (msg: string) => void;
};

export const renderStateToUi = {
  createLayout(screen: blessed.Widgets.Screen): UiLayout {
    const header = blessed.box({
      parent: screen,
      top: 0,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white", bg: "blue" },
      content: " Codex HUD  (q:quit, r:reset transient) ",
    });

    const leftWidth = "55%";
    const rightLeft = "55%";

    const activity = blessed.log({
      parent: screen,
      top: 1,
      left: 0,
      width: leftWidth,
      height: "100%-1",
      border: "line",
      label: " Activity ",
      tags: false,
      scrollback: 200,
      keys: true,
      mouse: true,
      alwaysScroll: true,
      scrollbar: { ch: " " },
    });

    const tokensBox = blessed.box({
      parent: screen,
      top: 1,
      left: rightLeft,
      width: "45%",
      height: 5,
      border: "line",
      label: " Context / Tokens ",
      tags: true,
    });

    const tokensBar = blessed.box({
      parent: tokensBox,
      top: 1,
      left: 1,
      width: "100%-2",
      height: 1,
      tags: true,
      content: "",
    });

    const toolsActive = blessed.list({
      parent: screen,
      top: 6,
      left: rightLeft,
      width: "45%",
      height: "40%",
      border: "line",
      label: " Tools (Active) ",
      keys: true,
      mouse: true,
      items: [],
      style: { selected: { bg: "green", fg: "black" } },
    });

    const toolsRecent = blessed.list({
      parent: screen,
      top: "46%",
      left: rightLeft,
      width: "45%",
      height: "34%",
      border: "line",
      label: " Tools (Recent) ",
      keys: true,
      mouse: true,
      items: [],
      style: { selected: { bg: "green", fg: "black" } },
    });

    const session = blessed.box({
      parent: screen,
      top: "80%",
      left: rightLeft,
      width: "45%",
      height: "20%",
      border: "line",
      label: " Session ",
      tags: true,
      content: "",
    });

    return {
      screen,
      header,
      tokensBox,
      tokensBar,
      toolsActive,
      toolsRecent,
      activity,
      session,
      log: (msg) => activity.log(`[hud] ${msg}`),
    };
  },

  update(ui: UiLayout, state: SessionState, opts: { redact: boolean }) {
    const tokens = state.tokens;
    const modelWindow = tokens?.modelContextWindow ?? 0;
    // Notes:
    // - total_token_usage.total_tokens can exceed model_context_window (cumulative + cached), so prefer last_token_usage for "context-ish" display.
    const used =
      (modelWindow > 0 && tokens?.lastTotalTokens != null ? tokens.lastTotalTokens : tokens?.totalTokens) ?? 0;
    const left = modelWindow > 0 ? Math.max(0, modelWindow - used) : 0;
    const pct = modelWindow > 0 ? Math.min(1, Math.max(0, used / modelWindow)) : 0;

    const sessionTotal = tokens?.totalTokens;
    const sessionCached = tokens?.cachedInputTokens ?? 0;
    const sessionApprox = sessionTotal != null ? Math.max(0, sessionTotal - sessionCached) : undefined;

    ui.tokensBox.setContent(
      [
        `ctx_used: ${fmtInt(used)}  ctx_left: ${fmtInt(left)}`,
        modelWindow ? `window: ${fmtInt(modelWindow)}  ${Math.round(pct * 100)}%` : "window: (unknown)",
        sessionApprox != null ? `session_total(approx): ${fmtInt(sessionApprox)}` : "",
      ]
        .filter(Boolean)
        .join("\n")
    );
    ui.tokensBar.setContent(progressBar(pct, ui.tokensBar.width as number));

    // Active tools
    const active = Array.from(state.toolsById.values())
      .sort((a, b) => a.startTs - b.startTs)
      .map((t) => `${t.toolName}  (${fmtMs(Date.now() - t.startTs)})`);
    ui.toolsActive.setItems(active.length ? active : ["(none)"]);

    // Recent tools
    const recent = state.recentTools.map(renderRecentTool);
    ui.toolsRecent.setItems(recent.length ? recent : ["(none)"]);

    // Activity: append new lines since last tick
    // We use log widget; it keeps its own buffer.
    // Here we only show lastActivity in header-ish? For simplicity, rely on log() calls from store updates.
    // But to support reload after file switch, we can re-render latest items if widget is empty.
    if ((ui.activity as any).lines?.length === 0 && state.activity.length) {
      for (const a of state.activity) ui.activity.log(opts.redact ? redact(a) : a);
    }

    const meta = state.sessionMeta;
    const ctx = state.turnContext;
    const sessionLines: string[] = [];
    if (state.activeFile) sessionLines.push(`file: ${state.activeFile}`);
    if (meta?.cwd) sessionLines.push(`cwd: ${meta.cwd}`);
    if (meta?.cli_version) sessionLines.push(`cli: ${meta.cli_version}`);
    if (ctx?.model) sessionLines.push(`model: ${ctx.model}`);
    if (meta?.git?.branch || meta?.git?.commit_hash) sessionLines.push(`git: ${meta.git?.branch ?? ""} ${meta.git?.commit_hash ?? ""}`.trim());
    ui.session.setContent(sessionLines.join("\n") || "(no session meta yet)");
  },
};

function fmtInt(n: number): string {
  return new Intl.NumberFormat("en-US").format(n);
}

function fmtMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function renderRecentTool(t: ToolRun): string {
  const dur = t.durationMs != null ? fmtMs(t.durationMs) : "?";
  const status = t.status === "fail" ? "FAIL" : t.status === "success" ? "OK" : t.status.toUpperCase();
  return `${status.padEnd(7)} ${t.toolName}  (${dur})`;
}

function progressBar(pct: number, width: number): string {
  const w = Math.max(10, Math.min(60, width || 30));
  const filled = Math.round(pct * w);
  const bar = "█".repeat(filled) + "░".repeat(Math.max(0, w - filled));
  return `${bar} ${Math.round(pct * 100)}%`;
}

function redact(s: string): string {
  if (s.length <= 240) return s;
  return `${s.slice(0, 240)}…`;
}

