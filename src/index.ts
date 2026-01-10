#!/usr/bin/env node
import { Command } from "commander";
import { buildTodaySessionsDir } from "./utils/sessionsDir.js";
import { countMcpServersFromConfigToml } from "./utils/mcpCount.js";
import { runHud } from "./ui/runHud.js";

const program = new Command();

program
  .name("codex-hud")
  .description("Codex rollout jsonl HUD (TUI)")
  .option("--sessions-dir <dir>", "sessions root dir", process.env.HOME ? `${process.env.HOME}/.codex/sessions` : undefined)
  .option("--today", "use today's sessions directory (YYYY/MM/DD)", true)
  .option("--date <YYYY-MM-DD>", "override date used with --today")
  .option("--follow-latest", "follow latest rollout file in day directory", true)
  .option("--file <path>", "follow a specific rollout jsonl file (disables --follow-latest)")
  .option("--tail-kb <kb>", "read only last N KB on start (0 = full)", "256")
  .option("--poll-ms <ms>", "poll interval for tailer", "200")
  .option("--redact", "redact long text in activity/log panels", false)
  .option("--title <title>", "HUD title", "Codex HUD")
  .option("--model-label <label>", "override model label (e.g. opus)", undefined)
  .option("--mcp <n>", "override mcp count in header", undefined)
  .option("--theme-file <path>", "theme JSON file", process.env.CODEX_HUD_THEME_FILE)
  .parse(process.argv);

type Opts = {
  sessionsDir?: string;
  today?: boolean;
  date?: string;
  followLatest?: boolean;
  file?: string;
  tailKb: string;
  pollMs: string;
  redact?: boolean;
  title?: string;
  modelLabel?: string;
  mcp?: string;
  themeFile?: string;
};

const opts = program.opts<Opts>();

if (!opts.sessionsDir) {
  console.error("sessions-dir is required (or HOME must be set)");
  process.exit(2);
}

const tailKb = Number(opts.tailKb);
const pollMs = Number(opts.pollMs);
if (!Number.isFinite(tailKb) || tailKb < 0) {
  console.error("--tail-kb must be a non-negative number");
  process.exit(2);
}
if (!Number.isFinite(pollMs) || pollMs < 20) {
  console.error("--poll-ms must be a number >= 20");
  process.exit(2);
}

const dayDir =
  opts.today && !opts.file ? buildTodaySessionsDir(opts.sessionsDir, opts.date) : undefined;

const defaultCodexConfigPath = process.env.HOME ? `${process.env.HOME}/.codex/config.toml` : undefined;
let inferredMcpCount: number | undefined;
if (opts.mcp == null && defaultCodexConfigPath) {
  try {
    inferredMcpCount = countMcpServersFromConfigToml(defaultCodexConfigPath);
  } catch {
    inferredMcpCount = undefined;
  }
}

runHud({
  sessionsRootDir: opts.sessionsDir,
  dayDir,
  followLatest: Boolean(opts.followLatest) && !opts.file,
  file: opts.file,
  tailBytes: tailKb * 1024,
  pollMs,
  redact: Boolean(opts.redact),
  title: opts.title ?? "Codex HUD",
  modelLabel: opts.modelLabel,
  mcpCount: opts.mcp != null ? Number(opts.mcp) : inferredMcpCount,
  themeFile: opts.themeFile,
});
