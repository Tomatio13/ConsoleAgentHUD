import { Command } from "commander";
import { createReadStream } from "node:fs";
import { createInterface } from "node:readline";
import { parseRecord } from "./parse/events.js";
import { createStore } from "./state/store.js";

const program = new Command();
program
  .name("consoleagent-hud-inspect")
  .requiredOption("--file <path>", "rollout jsonl file")
  .option("--max-lines <n>", "stop after reading N lines (0 = all)", "0")
  .parse(process.argv);

const opts = program.opts<{ file: string; maxLines: string }>();
const maxLines = Number(opts.maxLines);

const store = createStore();
let lines = 0;

const rl = createInterface({
  input: createReadStream(opts.file, { encoding: "utf8" }),
  crlfDelay: Infinity,
});

for await (const line of rl) {
  lines += 1;
  const recs = parseRecord(line);
  if (recs) {
    for (const rec of recs) store.ingest(rec);
  }
  if (maxLines > 0 && lines >= maxLines) break;
}

const state = store.getState();
const activeTools = Array.from(state.toolsById.values()).map((t) => ({
  tool: t.toolName,
  label: t.toolLabel,
  kind: t.toolKind,
  callId: t.callId,
}));

const summary = {
  file: state.activeFile,
  session: state.sessionMeta,
  turn: state.turnContext,
  tokens: state.tokens,
  activeTools,
  recentTools: state.recentTools.slice(0, 5).map((t) => ({
    tool: t.toolName,
    label: t.toolLabel,
    kind: t.toolKind,
    status: t.status,
    durationMs: t.durationMs,
  })),
  lastActivity: state.lastActivity,
  activityCount: state.activity.length,
  linesRead: lines,
};

process.stdout.write(JSON.stringify(summary, null, 2) + "\n");
