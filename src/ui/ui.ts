import blessed from "blessed";
import type { SessionState, ToolRun } from "../state/store.js";
import type { Theme } from "./theme.js";

export type UiLayout = {
  screen: blessed.Widgets.Screen;
  header: blessed.Widgets.BoxElement;
  metaLine: blessed.Widgets.BoxElement;
  policyLine: blessed.Widgets.BoxElement;
  cwdLine: blessed.Widgets.BoxElement;
  rateLine: blessed.Widgets.BoxElement;
  usageHeatmapLabel: blessed.Widgets.BoxElement;
  usageHeatmap: blessed.Widgets.BoxElement;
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
  createLayout(screen: blessed.Widgets.Screen, theme: Theme): UiLayout {
    // fixed, screenshot-like vertical stack for ~32 rows
    const header = blessed.box({
      parent: screen,
      top: 0,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const metaLine = blessed.box({
      parent: screen,
      top: 2,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const policyLine = blessed.box({
      parent: screen,
      top: 3,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.muted) },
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
      style: { fg: toStyleColor(theme.colors.text) },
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
      style: { fg: toStyleColor(theme.colors.muted) },
      content: "",
    });

    const usageHeatmapLabel = blessed.box({
      parent: screen,
      top: 11,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.muted) },
      content: "",
    });

    const usageHeatmap = blessed.box({
      parent: screen,
      // 1-day usage heatmap (3h blocks)
      top: 12,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.muted) },
      content: "",
    });

    const contextLabel = blessed.box({
      parent: screen,
      top: 7,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "{bold}Context{/bold}",
    });

    const contextBar = blessed.box({
      parent: screen,
      top: 8,
      left: 0,
      width: "60%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const contextPercent = blessed.box({
      parent: screen,
      top: 8,
      left: "62%",
      width: 12,
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const contextNumbers = blessed.box({
      parent: screen,
      top: 9,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const toolsLabel = blessed.box({
      parent: screen,
      // Tools list starts under the heatmap
      top: 13,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const toolsList = blessed.list({
      parent: screen,
      top: 14,
      left: 0,
      width: "100%",
      height: 10,
      tags: true,
      // Keep selection background the same as terminal default (avoid bright green highlight)
      style: {
        fg: toStyleColor(theme.colors.text),
        selected: { bg: "default", fg: toStyleColor(theme.colors.text) },
      },
      keys: true,
      mouse: true,
      items: [],
    });

    const agentsLabel = blessed.box({
      parent: screen,
      top: 25,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const agentsBox = blessed.box({
      parent: screen,
      top: 26,
      left: 0,
      width: "100%",
      height: 4,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const changesLabel = blessed.box({
      parent: screen,
      top: 31,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "{bold}Changes{/bold}",
    });

    const changesBox = blessed.box({
      parent: screen,
      top: 32,
      left: 0,
      width: "100%",
      height: "100%-32",
      tags: true,
      style: { fg: toStyleColor(theme.colors.text) },
      content: "",
    });

    const footer = blessed.box({
      parent: screen,
      bottom: 0,
      left: 0,
      width: "100%",
      height: 1,
      tags: true,
      style: { fg: toStyleColor(theme.colors.muted) },
      content: "q:quit  r:reset transient",
    });

    return {
      screen,
      header,
      metaLine,
      policyLine,
      cwdLine,
      rateLine,
      usageHeatmapLabel,
      usageHeatmap,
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
    opts: { redact: boolean; title: string; modelLabel?: string; mcpCount?: number },
    theme: Theme
  ) {
    const screenWidthRaw = ui.screen.width as unknown;
    if (typeof screenWidthRaw === "number" && Number.isFinite(screenWidthRaw)) {
      const screenWidth = Math.max(40, Math.floor(screenWidthRaw));
      const barWidth = Math.max(24, Math.min(60, screenWidth - 18));
      ui.contextBar.width = barWidth;
      ui.contextPercent.left = barWidth + 1;
      ui.contextPercent.width = 12;
    }

    ui.header.setContent(
      `${wrapColor(escapeTags(opts.title), theme.colors.title)} (${formatTime(new Date())}) ${wrapColor(
        theme.symbols.running,
        theme.colors.success
      )}`
    );

    const model = opts.modelLabel ?? state.turnContext?.model ?? "claude";
    const mcp = Number.isFinite(opts.mcpCount) ? opts.mcpCount : 0;
    ui.metaLine.setContent(
      `${wrapColor(escapeTags(model), theme.colors.meta)}  ${wrapColor(
        theme.symbols.bolt,
        theme.colors.accent
      )}  MCP:${mcp}`
    );

    const cwd = state.sessionMeta?.cwd ?? state.turnContext?.cwd ?? "(cwd unknown)";
    ui.cwdLine.setContent(`${theme.symbols.folder} ${escapeTags(cwd)}`);

    const approval = state.turnContext?.approval_policy ?? "unknown";
    const sandbox = state.turnContext?.sandboxType ?? "unknown";
    const net = state.turnContext?.networkAccess === true ? "on" : "off";
    ui.policyLine.setContent(`policy:${escapeTags(approval)}  sandbox:${escapeTags(sandbox)}  net:${net}`);

    const tokens = state.tokens;
    const modelWindow = tokens?.modelContextWindow ?? 0;
    const hasWindow = modelWindow > 0;
    const used =
      (hasWindow && tokens?.lastTotalTokens != null ? tokens.lastTotalTokens : tokens?.totalTokens) ?? 0;
    const left = hasWindow ? Math.max(0, modelWindow - used) : 0;
    const pct = hasWindow ? Math.min(1, Math.max(0, used / modelWindow)) : 0;

    ui.contextBar.setContent(progressBar(pct, ui.contextBar.width as number, theme));
    ui.contextPercent.setContent(
      hasWindow
        ? `${wrapColor(`${Math.round(pct * 100)}%`, theme.colors.success)} usage`
        : `${wrapColor("n/a", theme.colors.muted)} usage`
    );
    const cached = tokens?.lastCachedInputTokens;
    const fresh = cached != null ? Math.max(0, used - cached) : undefined;
    const baseLine = hasWindow ? `${fmtShort(used)} used • ${fmtShort(left)} left` : `${fmtShort(used)} used`;
    ui.contextNumbers.setContent(
      [baseLine, cached != null ? `cached ${fmtShort(cached)} • new ${fmtShort(fresh ?? 0)}` : ""]
        .filter(Boolean)
        .join("  ")
    );

    ui.rateLine.setContent(formatRateLimits(tokens, theme));
    ui.usageHeatmapLabel.setContent(
      formatUsageHeatmapLabel(state.usageSamples, ui.usageHeatmapLabel.width as number, Date.now())
    );
    ui.usageHeatmap.setContent(
      formatUsageHeatmap(state.usageSamples, ui.usageHeatmap.width as number, Date.now(), theme)
    );

    const activeTools = Array.from(state.toolsById.values()).sort((a, b) => a.startTs - b.startTs);
    const recentTools = state.recentTools.slice(0, 18);
    ui.toolsLabel.setContent(`{bold}Tools (${activeTools.length + recentTools.length}){/bold}`);

    const toolLines: string[] = [];
    for (const t of recentTools) toolLines.push(renderToolLine(t, false, theme));
    for (const t of activeTools) toolLines.unshift(renderToolLine(t, true, theme));
    // blessed.list does not clear leftover lines when item count shrinks, and short lines can leave tail garbage.
    // So we: (1) pad each line with spaces, (2) fill up to list height with empty padded lines.
    const hRaw = ui.toolsList.height as unknown;
    const h = typeof hRaw === "number" && Number.isFinite(hRaw) ? Math.max(1, hRaw) : 10;
    const padded = (toolLines.length ? toolLines : ["(none)"]).map((s) => s + " ".repeat(200));
    while (padded.length < h) padded.push(" ".repeat(200));
    ui.toolsList.setItems(padded);

    const agentsActive = activeTools.length;
    ui.agentsLabel.setContent(
      `{bold}Agents (${wrapColor(`${agentsActive} active`, theme.colors.warning)}){/bold}`
    );
    const agentLines: string[] = [];
    if (agentsActive > 0) {
      for (const t of activeTools.slice(0, 2)) {
        agentLines.push(
          `${wrapColor(escapeTags(t.toolName), theme.colors.meta)} (${fmtMs(Date.now() - t.startTs)})`
        );
      }
    } else {
      agentLines.push(wrapColor("(none)", theme.colors.muted));
    }
    if (state.lastActivity) {
      agentLines.push(
        `  ${wrapColor(
          `${theme.symbols.arrow} ${escapeTags(opts.redact ? redact(state.lastActivity) : state.lastActivity)}`,
          theme.colors.muted
        )}`
      );
    }
    ui.agentsBox.setContent(agentLines.join("\n"));

    const gitLines = state.gitStatusLines.slice(0, 12);
    const pending = state.gitStatusPending ? wrapColor(" (updating)", theme.colors.muted) : "";
    ui.changesLabel.setContent(`{bold}Git status${pending}{/bold}`);
    if (state.gitStatusError) {
      ui.changesBox.setContent(wrapColor(escapeTags(state.gitStatusError), theme.colors.muted));
    } else if (gitLines.length === 0) {
      ui.changesBox.setContent(wrapColor("(clean)", theme.colors.muted));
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

function formatTime(now: Date): string {
  const yyyy = String(now.getFullYear()).padStart(4, "0");
  const mo = String(now.getMonth() + 1).padStart(2, "0");
  const dd = String(now.getDate()).padStart(2, "0");
  const hh = String(now.getHours()).padStart(2, "0");
  const mm = String(now.getMinutes()).padStart(2, "0");
  const ss = String(now.getSeconds()).padStart(2, "0");
  return `${yyyy}-${mo}-${dd} ${hh}:${mm}:${ss}`;
}

function renderToolLine(t: ToolRun, running: boolean, theme: Theme): string {
  const isMcp = t.toolKind === "mcp" || isMcpTool(t.toolName);
  const baseLabel = t.toolLabel || t.toolName;
  const toolLabel = isMcp ? `${theme.symbols.mcp} ${baseLabel}` : baseLabel;
  if (running) {
    return `${wrapColor(theme.symbols.running, theme.colors.warning)} ${escapeTags(toolLabel)} (${fmtMs(
      Date.now() - t.startTs
    )})`;
  }
  const dur = t.durationMs != null ? fmtMs(t.durationMs) : "?";
  // MCP tools often don't expose a clear success/fail marker in logs; display without ✓/✗/•, just 🧰.
  if (isMcp) return `${escapeTags(toolLabel)} (${dur})`;
  const mark =
    t.status === "success"
      ? wrapColor(theme.symbols.success, theme.colors.success)
      : t.status === "fail"
        ? wrapColor(theme.symbols.fail, theme.colors.error)
        : wrapColor(theme.symbols.pending, theme.colors.muted);
  return `${mark} ${escapeTags(toolLabel)} (${dur})`;
}

function progressBar(pct: number, width: number, theme: Theme): string {
  const w = Math.max(10, Math.min(60, width || 30));
  const filled = Math.round(pct * w);
  return (
    `{${theme.colors.barFilled}-fg}` +
    "█".repeat(filled) +
    `{/${theme.colors.barFilled}-fg}` +
    `{${theme.colors.barEmpty}-fg}` +
    "░".repeat(Math.max(0, w - filled)) +
    `{/${theme.colors.barEmpty}-fg}`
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

function wrapColor(text: string, color: string | number): string {
  return `{${String(color)}-fg}${text}{/${String(color)}-fg}`;
}

function toStyleColor(color: string | number): string {
  return typeof color === "number" ? String(color) : color;
}

function isMcpTool(name: string): boolean {
  return name.startsWith("mcp_") || name.startsWith("mcp__");
}

function formatRateLimits(tokens: SessionState["tokens"], theme: Theme): string {
  if (!tokens) return "";
  const now = Date.now();
  const p = fmtRate(tokens.primaryUsedPercent, tokens.primaryWindowMinutes, tokens.primaryResetsAt, now);
  const s = fmtRate(tokens.secondaryUsedPercent, tokens.secondaryWindowMinutes, tokens.secondaryResetsAt, now);
  if (!p && !s) return "";
  return `rate: ${p ?? "-"}  ${theme.symbols.separator}  ${s ?? "-"}`;
}

function formatUsageHeatmap(
  samples: SessionState["usageSamples"],
  width: number,
  nowMs: number,
  theme: Theme
): string {
  if (!samples || samples.length < 2) return "";
  const w = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (w <= 0) return "";
  const prefix = "ctx mem(1d/3h): ";
  const cols = 8;
  const available = w - prefix.length;
  const blockWidth = 2;
  const needed = cols * blockWidth + (cols - 1);
  if (available < needed) return "";
  const startMs = startOfLocalDay(nowMs);
  const buckets = buildUsageBuckets(samples, cols, startMs, 24 * 60 * 60 * 1000, theme);
  return `${prefix}${buckets.join(" ")}`;
}

function formatUsageHeatmapLabel(
  samples: SessionState["usageSamples"],
  width: number,
  nowMs: number
): string {
  const w = Number.isFinite(width) ? Math.max(0, Math.floor(width)) : 0;
  if (w <= 0) return "";
  const heatPrefix = "ctx mem(1d/3h): ";
  const prefix = "time (3h):".padEnd(heatPrefix.length, " ");
  const cols = 8;
  const available = w - prefix.length;
  const blockWidth = 2;
  const sep = "|";
  const needed = cols * blockWidth + (cols - 1);
  if (available < needed) return "";
  const windowMs = 24 * 60 * 60 * 1000;
  const bucketMs = windowMs / cols;
  const start = startOfLocalDay(nowMs);
  const labels: string[] = [];
  for (let i = 0; i < cols; i += 1) {
    const d = new Date(start + i * bucketMs);
    labels.push(String(d.getHours()).padStart(2, "0"));
  }
  const suffix = samples && samples.length >= 2 ? "" : " (no history)";
  return `${prefix}${labels.join(sep)}${suffix}`;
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

function buildUsageBuckets(
  samples: SessionState["usageSamples"],
  bucketCount: number,
  startMs: number,
  windowMs: number,
  theme: Theme
): string[] {
  const totals = new Array<number>(bucketCount).fill(0);
  const hits = new Array<number>(bucketCount).fill(0);
  const bucketMs = windowMs / bucketCount;
  for (let i = 1; i < samples.length; i += 1) {
    const prev = samples[i - 1];
    const cur = samples[i];
    const delta = cur.totalTokens - prev.totalTokens;
    if (!Number.isFinite(delta) || delta <= 0) continue;
    const idx = Math.floor((cur.ts - startMs) / bucketMs);
    if (idx < 0 || idx >= bucketCount) continue;
    totals[idx] += delta;
    hits[idx] += 1;
  }
  const max = totals.reduce((m, v) => (v > m ? v : m), 0);
  const palette = [
    theme.colors.heatmapEmpty,
    theme.colors.heatmap1,
    theme.colors.heatmap2,
    theme.colors.heatmap3,
    theme.colors.heatmap4,
    theme.colors.heatmap5,
  ];
  return totals.map((v, i) => {
    if (hits[i] === 0 || max <= 0) return wrapBg(palette[0], "  ");
    const ratio = v / max;
    const levelIndex = Math.max(1, Math.min(palette.length - 1, Math.round(ratio * (palette.length - 1))));
    return wrapBg(palette[levelIndex], "  ");
  });
}

function wrapBg(color: string | number, text: string): string {
  return `{${String(color)}-bg}${text}{/${String(color)}-bg}`;
}

function startOfLocalDay(nowMs: number): number {
  const d = new Date(nowMs);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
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
