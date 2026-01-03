import blessed from "blessed";
import type { SessionState, ToolRun } from "../state/store.js";

export type UiLayout = {
  screen: blessed.Widgets.Screen;
  header: blessed.Widgets.BoxElement;
  metaLine: blessed.Widgets.BoxElement;
  policyLine: blessed.Widgets.BoxElement;
  cwdLine: blessed.Widgets.BoxElement;
  rateLine: blessed.Widgets.BoxElement;
  contextLabel: blessed.Widgets.BoxElement;
  contextBar: blessed.Widgets.BoxElement;
  contextPercent: blessed.Widgets.BoxElement;
  contextNumbers: blessed.Widgets.BoxElement;
  toolsLabel: blessed.Widgets.BoxElement;
  toolsList: blessed.Widgets.ListElement;
  agentsLabel: blessed.Widgets.BoxElement;
  agentsBox: blessed.Widgets.BoxElement;
  changesLabel: blessed.Widgets.BoxElement;
  changesBox: blessed.Widgets.BoxElement;
  footer: blessed.Widgets.BoxElement;
};

export const renderStateToUi = {
  createLayout(screen: blessed.Widgets.Screen): UiLayout {
    // fixed, screenshot-like vertical stack for ~32 rows
    const header = blessed.box({
      parent: screen,
      top: 0,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const metaLine = blessed.box({
      parent: screen,
      top: 2,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const policyLine = blessed.box({
      parent: screen,
      top: 3,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "gray" },
      content: "",
    });

    const cwdLine = blessed.box({
      parent: screen,
      // Leave one blank line under policy line
      top: 5,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const rateLine = blessed.box({
      parent: screen,
      // Show rate limits under token breakdown (contextNumbers)
      top: 10,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "gray" },
      content: "",
    });

    const contextLabel = blessed.box({
      parent: screen,
      top: 7,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "{bold}Context{/bold}",
    });

    const contextBar = blessed.box({
      parent: screen,
      top: 8,
      left: 0,
      width: "70%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const contextPercent = blessed.box({
      parent: screen,
      top: 8,
      left: "70%",
      width: "30%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const contextNumbers = blessed.box({
      parent: screen,
      top: 9,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const toolsLabel = blessed.box({
      parent: screen,
      // Leave one blank line under rate limits
      top: 12,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const toolsList = blessed.list({
      parent: screen,
      top: 13,
      left: 0,
      width: "100%",
      height: 10,
      tags: true,
      // Keep selection background the same as terminal default (avoid bright green highlight)
      style: { fg: "white", selected: { bg: "default", fg: "white" } },
      keys: true,
      mouse: true,
      items: [],
    });

    const agentsLabel = blessed.box({
      parent: screen,
      top: 24,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const agentsBox = blessed.box({
      parent: screen,
      top: 25,
      left: 0,
      width: "100%",
      height: 4,
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const changesLabel = blessed.box({
      parent: screen,
      top: 30,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "white" },
      content: "{bold}Changes{/bold}",
    });

    const changesBox = blessed.box({
      parent: screen,
      top: 31,
      left: 0,
      width: "100%",
      height: "100%-31",
      tags: true,
      style: { fg: "white" },
      content: "",
    });

    const footer = blessed.box({
      parent: screen,
      bottom: 0,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: "gray" },
      content: "q:quit  r:reset transient",
    });

    return {
      screen,
      header,
      metaLine,
      policyLine,
      cwdLine,
      rateLine,
      contextLabel,
      contextBar,
      contextPercent,
      contextNumbers,
      toolsLabel,
      toolsList,
      agentsLabel,
      agentsBox,
      changesLabel,
      changesBox,
      footer,
    };
  },

  update(
    ui: UiLayout,
    state: SessionState,
    opts: { redact: boolean; title: string; modelLabel?: string; mcpCount?: number }
  ) {
    const uptimeSec = Math.floor((Date.now() - state.hudStartedAt) / 1000);
    ui.header.setContent(`{cyan-fg}${escapeTags(opts.title)}{/cyan-fg} (${uptimeSec}s) {green-fg}●{/green-fg}`);

    const model = opts.modelLabel ?? state.turnContext?.model ?? "codex";
    const mcp = Number.isFinite(opts.mcpCount) ? opts.mcpCount : 0;
    ui.metaLine.setContent(`{magenta-fg}${escapeTags(model)}{/magenta-fg}  {yellow-fg}⚡{/yellow-fg}  MCP:${mcp}`);

    const cwd = state.sessionMeta?.cwd ?? state.turnContext?.cwd ?? "(cwd unknown)";
    ui.cwdLine.setContent(`📁 ${escapeTags(cwd)}`);

    const approval = state.turnContext?.approval_policy ?? "unknown";
    const sandbox = state.turnContext?.sandboxType ?? "unknown";
    const net = state.turnContext?.networkAccess === true ? "on" : "off";
    ui.policyLine.setContent(`policy:${escapeTags(approval)}  sandbox:${escapeTags(sandbox)}  net:${net}`);

    const tokens = state.tokens;
    const modelWindow = tokens?.modelContextWindow ?? 0;
    const used =
      (modelWindow > 0 && tokens?.lastTotalTokens != null ? tokens.lastTotalTokens : tokens?.totalTokens) ?? 0;
    const left = modelWindow > 0 ? Math.max(0, modelWindow - used) : 0;
    const pct = modelWindow > 0 ? Math.min(1, Math.max(0, used / modelWindow)) : 0;

    ui.contextBar.setContent(progressBarGreen(pct, ui.contextBar.width as number));
    ui.contextPercent.setContent(`{green-fg}${Math.round(pct * 100)}%{/green-fg} usage`);
    const cached = tokens?.lastCachedInputTokens;
    const fresh = cached != null ? Math.max(0, used - cached) : undefined;
    ui.contextNumbers.setContent(
      [
        `${fmtShort(used)} used • ${fmtShort(left)} left`,
        cached != null ? `cached ${fmtShort(cached)} • new ${fmtShort(fresh ?? 0)}` : "",
      ]
        .filter(Boolean)
        .join("  ")
    );

    ui.rateLine.setContent(formatRateLimits(tokens));

    const activeTools = Array.from(state.toolsById.values()).sort((a, b) => a.startTs - b.startTs);
    const recentTools = state.recentTools.slice(0, 18);
    ui.toolsLabel.setContent(`{bold}Tools (${activeTools.length + recentTools.length}){/bold}`);

    const toolLines: string[] = [];
    for (const t of recentTools) toolLines.push(renderToolLine(t, false));
    for (const t of activeTools) toolLines.unshift(renderToolLine(t, true));
    // blessed.list does not clear leftover lines when item count shrinks, and short lines can leave tail garbage.
    // So we: (1) pad each line with spaces, (2) fill up to list height with empty padded lines.
    const hRaw = ui.toolsList.height as unknown;
    const h = typeof hRaw === "number" && Number.isFinite(hRaw) ? Math.max(1, hRaw) : 10;
    const padded = (toolLines.length ? toolLines : ["(none)"]).map((s) => s + " ".repeat(200));
    while (padded.length < h) padded.push(" ".repeat(200));
    ui.toolsList.setItems(padded);

    const agentsActive = activeTools.length;
    ui.agentsLabel.setContent(`{bold}Agents ({yellow-fg}${agentsActive} active{/yellow-fg}){/bold}`);
    const agentLines: string[] = [];
    if (agentsActive > 0) {
      for (const t of activeTools.slice(0, 2)) {
        agentLines.push(`{magenta-fg}${escapeTags(t.toolName)}{/magenta-fg} (${fmtMs(Date.now() - t.startTs)})`);
      }
    } else {
      agentLines.push("{gray-fg}(none){/gray-fg}");
    }
    if (state.lastActivity) {
      agentLines.push(
        `  {gray-fg}→ ${escapeTags(opts.redact ? redact(state.lastActivity) : state.lastActivity)}{/gray-fg}`
      );
    }
    ui.agentsBox.setContent(agentLines.join("\n"));

    const gitLines = state.gitStatusLines.slice(0, 12);
    const pending = state.gitStatusPending ? "{gray-fg} (updating){/gray-fg}" : "";
    ui.changesLabel.setContent(`{bold}Git status${pending}{/bold}`);
    if (state.gitStatusError) {
      ui.changesBox.setContent(`{gray-fg}${escapeTags(state.gitStatusError)}{/gray-fg}`);
    } else if (gitLines.length === 0) {
      ui.changesBox.setContent("{gray-fg}(clean){/gray-fg}");
    } else {
      // Display `git status -s` lines as-is (already short), with minimal padding.
      ui.changesBox.setContent(gitLines.map((l) => escapeTags(l)).join("\n"));
    }
  },
};

function fmtMs(ms: number): string {
  if (ms < 1000) return `${ms}ms`;
  return `${(ms / 1000).toFixed(1)}s`;
}

function renderToolLine(t: ToolRun, running: boolean): string {
  const isMcp = t.toolKind === "mcp" || isMcpTool(t.toolName);
  const baseLabel = t.toolLabel || t.toolName;
  const toolLabel = isMcp ? `🧰 ${baseLabel}` : baseLabel;
  if (running) return `{yellow-fg}●{/yellow-fg} ${escapeTags(toolLabel)} (${fmtMs(Date.now() - t.startTs)})`;
  const dur = t.durationMs != null ? fmtMs(t.durationMs) : "?";
  // MCP tools often don't expose a clear success/fail marker in logs; display without ✓/✗/•, just 🧰.
  if (isMcp) return `${escapeTags(toolLabel)} (${dur})`;
  const mark =
    t.status === "success"
      ? "{green-fg}✓{/green-fg}"
      : t.status === "fail"
        ? "{red-fg}✗{/red-fg}"
        : "{gray-fg}•{/gray-fg}";
  return `${mark} ${escapeTags(toolLabel)} (${dur})`;
}

function progressBarGreen(pct: number, width: number): string {
  const w = Math.max(10, Math.min(60, width || 30));
  const filled = Math.round(pct * w);
  return (
    "{green-fg}" +
    "█".repeat(filled) +
    "{/green-fg}" +
    "{gray-fg}" +
    "░".repeat(Math.max(0, w - filled)) +
    "{/gray-fg}"
  );
}

function redact(s: string): string {
  if (s.length <= 240) return s;
  return `${s.slice(0, 240)}…`;
}

function fmtShort(n: number): string {
  if (n >= 1_000_000) return `${Math.round(n / 1_000_000)}m`;
  if (n >= 1_000) return `${Math.round(n / 1_000)}k`;
  return String(n);
}

function escapeTags(s: string): string {
  return s.replaceAll("{", "\\{").replaceAll("}", "\\}");
}

function isMcpTool(name: string): boolean {
  return name.startsWith("mcp_") || name.startsWith("mcp__");
}

function formatRateLimits(tokens: SessionState["tokens"]): string {
  if (!tokens) return "";
  const now = Date.now();
  const p = fmtRate(tokens.primaryUsedPercent, tokens.primaryWindowMinutes, tokens.primaryResetsAt, now);
  const s = fmtRate(tokens.secondaryUsedPercent, tokens.secondaryWindowMinutes, tokens.secondaryResetsAt, now);
  if (!p && !s) return "";
  return `rate: ${p ?? "-"}  •  ${s ?? "-"}`;
}

function fmtRate(
  usedPercent?: number,
  windowMinutes?: number,
  resetsAtSec?: number,
  nowMs?: number
): string | undefined {
  if (usedPercent == null && resetsAtSec == null) return undefined;
  const pct = usedPercent != null ? `${Math.round(usedPercent)}%` : "?%";
  const win = windowMinutes != null ? `${Math.round(windowMinutes)}m` : "?m";
  let until = "";
  if (resetsAtSec != null && nowMs != null) {
    const deltaMs = resetsAtSec * 1000 - nowMs;
    until = ` in ${fmtDuration(deltaMs)}`;
  }
  return `${pct}/${win}${until}`;
}

function fmtDuration(ms: number): string {
  if (!Number.isFinite(ms)) return "?";
  if (ms <= 0) return "0m";
  const totalMin = Math.ceil(ms / 60000);
  const d = Math.floor(totalMin / (60 * 24));
  const h = Math.floor((totalMin - d * 24 * 60) / 60);
  const m = totalMin - d * 24 * 60 - h * 60;
  if (d > 0) return `${d}d${h}h`;
  if (h > 0) return `${h}h${m}m`;
  return `${m}m`;
}

