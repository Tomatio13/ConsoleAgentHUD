import { Command } from "commander";
import { buildTodaySessionsDir } from "./utils/sessionsDir.js";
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

runHud({
  sessionsRootDir: opts.sessionsDir,
  dayDir,
  followLatest: Boolean(opts.followLatest) && !opts.file,
  file: opts.file,
  tailBytes: tailKb * 1024,
  pollMs,
  redact: Boolean(opts.redact),
});

