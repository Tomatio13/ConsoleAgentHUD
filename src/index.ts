#!/usr/bin/env node
import { Command } from "commander";
import { buildTodaySessionsDir } from "./utils/sessionsDir.js";
import { countMcpServersFromConfigToml } from "./utils/mcpCount.js";
import { countMcpServersFromClaudeJson } from "./utils/claudeMcpCount.js";
import { resolveClaudeProjectDir } from "./utils/claudeProjects.js";
import { runHud } from "./ui/runHud.js";

const program = new Command();

program
  .name("consoleagent-hud")
  .description("ConsoleAgent HUD for Claude Code and Codex logs")
  .option("--mode <claude|codex>", "log format mode", "claude")
  .option(
    "--claude-projects-dir <dir>",
    "Claude projects root dir",
    process.env.CLAUDE_PROJECTS_DIR ?? (process.env.HOME ? `${process.env.HOME}/.claude/projects` : undefined)
  )
  .option("--project <path>", "project root path used to pick Claude project dir", process.cwd())
  .option("--project-dir <dir>", "explicit Claude project dir (overrides --project)")
  .option(
    "--sessions-dir <dir>",
    "Codex sessions root dir",
    process.env.SESSIONS_DIR ?? (process.env.HOME ? `${process.env.HOME}/.codex/sessions` : undefined)
  )
  .option("--today", "use today's Codex sessions directory (YYYY/MM/DD)", true)
  .option("--date <YYYY-MM-DD>", "override date used with --today")
  .option("--follow-latest", "follow latest rollout file in day directory", true)
  .option("--file <path>", "follow a specific rollout jsonl file (disables --follow-latest)")
  .option("--tail-kb <kb>", "read only last N KB on start (0 = full)", "256")
  .option("--poll-ms <ms>", "poll interval for tailer", "200")
  .option("--redact", "redact long text in activity/log panels", false)
  .option("--title <title>", "HUD title", "ConsoleAgent HUD")
  .option("--model-label <label>", "override model label (e.g. opus)", undefined)
  .option("--mcp <n>", "override mcp count in header", undefined)
  .option(
    "--theme-file <path>",
    "theme JSON file",
    process.env.CLAUDE_HUD_THEME_FILE ?? process.env.CODEX_HUD_THEME_FILE
  )
  .parse(process.argv);

type Opts = {
  mode?: string;
  claudeProjectsDir?: string;
  project?: string;
  projectDir?: string;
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

const mode = (opts.mode ?? "claude").toLowerCase();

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

let followLatestDir: string | undefined;
let followLatestGlob: string | undefined;
let followLatestRecursive = false;
let followLatestIgnoreSubagents = true;
let sessionsRootDir: string | undefined;
let claudeProjectPathForMcp: string | undefined;

if (mode === "claude") {
  sessionsRootDir = opts.claudeProjectsDir;
  if (!sessionsRootDir) {
    console.error("claude-projects-dir is required (or HOME must be set)");
    process.exit(2);
  }
  const projectDir =
    opts.projectDir ??
    (opts.project ? resolveClaudeProjectDir(sessionsRootDir, opts.project) : undefined);
  if (opts.projectDir) {
    if (opts.project && opts.project !== process.cwd()) {
      claudeProjectPathForMcp = opts.project;
    }
  } else {
    claudeProjectPathForMcp = opts.project ?? process.cwd();
  }
  if (!projectDir && !opts.file) {
    console.error("project-dir is required (or --file must be set)");
    process.exit(2);
  }
  followLatestDir = projectDir;
  followLatestGlob = "*.jsonl";
  followLatestRecursive = false;
  followLatestIgnoreSubagents = true;
} else if (mode === "codex") {
  sessionsRootDir = opts.sessionsDir;
  if (!sessionsRootDir) {
    console.error("sessions-dir is required (or HOME must be set)");
    process.exit(2);
  }
  followLatestDir =
    opts.today && !opts.file ? buildTodaySessionsDir(sessionsRootDir, opts.date) : undefined;
  followLatestGlob = "rollout-*.jsonl";
  followLatestRecursive = false;
  followLatestIgnoreSubagents = false;
} else {
  console.error(`Unknown mode: ${opts.mode}`);
  process.exit(2);
}

const defaultCodexConfigPath = process.env.HOME ? `${process.env.HOME}/.codex/config.toml` : undefined;
const defaultClaudeConfigPath = process.env.CLAUDE_CONFIG ?? (process.env.HOME ? `${process.env.HOME}/.claude.json` : undefined);
let inferredMcpCount: number | undefined;
if (mode === "claude" && opts.mcp == null && defaultClaudeConfigPath && claudeProjectPathForMcp) {
  try {
    inferredMcpCount = countMcpServersFromClaudeJson(defaultClaudeConfigPath, claudeProjectPathForMcp);
  } catch {
    inferredMcpCount = undefined;
  }
}

if (mode === "codex" && opts.mcp == null && defaultCodexConfigPath) {
  try {
    inferredMcpCount = countMcpServersFromConfigToml(defaultCodexConfigPath);
  } catch {
    inferredMcpCount = undefined;
  }
}

runHud({
  sessionsRootDir: sessionsRootDir ?? "",
  followLatestDir,
  followLatestGlob,
  followLatestRecursive,
  followLatestIgnoreSubagents,
  followLatest: Boolean(opts.followLatest) && !opts.file,
  file: opts.file,
  tailBytes: tailKb * 1024,
  pollMs,
  redact: Boolean(opts.redact),
  title: opts.title ?? "ConsoleAgent HUD",
  modelLabel: opts.modelLabel,
  mcpCount: opts.mcp != null ? Number(opts.mcp) : inferredMcpCount,
  themeFile: opts.themeFile,
});
