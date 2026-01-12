import type { ParsedRecord, SessionMeta, TokenCount, TurnContext } from "../parse/events.js";

export type ToolRun = {
  callId: string;
  toolName: string; // raw tool name
  toolLabel: string; // display label (e.g. "Read: foo.ts")
  toolKind?: "mcp" | "read" | "write" | "edit" | "grep" | "glob" | "task" | "tool";
  startTs: number;
  endTs?: number;
  durationMs?: number;
  output?: string;
  status: "running" | "success" | "fail" | "unknown";
};

export type UsageSample = {
  ts: number;
  totalTokens: number;
};

export type SessionState = {
  activeFile?: string;
  sessionMeta?: SessionMeta;
  turnContext?: TurnContext;
  tokens?: TokenCount;
  usageSamples: UsageSample[];
  toolsById: Map<string, ToolRun>;
  recentTools: ToolRun[];
  activity: string[];
  lastActivity?: string;
  hudStartedAt: number;
  lastEventAt?: number;
  // Still used for pseudo-steps (optional). Can be hidden in UI.
  todos: Array<{ text: string; status: "doing" | "done" }>;
  // Git status (real, via `git status -s`)
  gitRepoRoot?: string;
  gitStatusLines: string[];
  gitStatusError?: string;
  gitStatusUpdatedAt?: number;
  gitStatusPending?: boolean;
};

const RECENT_TOOLS_MAX = 30;
const ACTIVITY_MAX = 80;
const USAGE_WINDOW_MINUTES = 60 * 24;
const USAGE_SAMPLES_MAX = 2000;

export function createStore() {
  const state: SessionState = {
    toolsById: new Map(),
    recentTools: [],
    activity: [],
    hudStartedAt: Date.now(),
    todos: [],
    gitStatusLines: [],
    usageSamples: [],
  };

  function setActiveFile(file: string) {
    state.activeFile = file;
  }

  function addActivity(text: string) {
    state.lastEventAt = Date.now();
    state.lastActivity = text;
    state.activity.push(text);
    if (state.activity.length > ACTIVITY_MAX) state.activity.splice(0, state.activity.length - ACTIVITY_MAX);

    // Pseudo Todo: treat **...** activity as a step.
    const m = /^\*\*(.+?)\*\*$/.exec(text.trim());
    if (m) {
      const step = m[1].trim();
      const last = state.todos[state.todos.length - 1];
      if (!last || last.text !== step) {
        if (last && last.status === "doing") last.status = "done";
        state.todos.push({ text: step, status: "doing" });
        if (state.todos.length > 20) state.todos.splice(0, state.todos.length - 20);
      }
    }
  }

  function resetTransient() {
    state.toolsById.clear();
    state.recentTools = [];
    state.activity = [];
    state.lastActivity = undefined;
    state.todos = [];
    // keep git status (not transient)
  }

  function ingest(rec: ParsedRecord) {
    state.lastEventAt = rec.ts;
    switch (rec.kind) {
      case "session_meta":
        state.sessionMeta = rec.meta;
        break;
      case "turn_context":
        state.turnContext = rec.ctx;
        break;
      case "token_count":
        state.tokens = rec.tokens;
        updateUsageSamples(rec.ts, rec.tokens);
        break;
      case "activity":
        addActivity(rec.activity.text);
        break;
      case "tool_call":
        if (rec.call.kind === "start") {
          const run: ToolRun = {
            callId: rec.call.callId,
            toolName: rec.call.toolName,
            toolLabel: rec.call.toolLabel ?? rec.call.toolName,
            toolKind: rec.call.toolKind,
            startTs: rec.ts,
            status: "running",
          };
          state.toolsById.set(run.callId, run);
        } else {
          const existing = state.toolsById.get(rec.call.callId);
          if (existing) {
            existing.endTs = rec.ts;
            existing.durationMs = Math.max(0, rec.ts - existing.startTs);
            existing.output = rec.call.output;
            existing.status = inferStatus(existing.output);
            state.toolsById.delete(existing.callId);
            state.recentTools.unshift(existing);
            if (state.recentTools.length > RECENT_TOOLS_MAX) state.recentTools.pop();

            // git status is updated in runHud when write/edit completes
          } else {
            const run: ToolRun = {
              callId: rec.call.callId,
              toolName: "unknown",
              toolLabel: "unknown",
              startTs: rec.ts,
              endTs: rec.ts,
              durationMs: 0,
              output: rec.call.output,
              status: inferStatus(rec.call.output),
            };
            state.recentTools.unshift(run);
            if (state.recentTools.length > RECENT_TOOLS_MAX) state.recentTools.pop();
          }
        }
        break;
      case "unknown":
        break;
    }
  }

  function pushUsageSample(ts: number, totalTokens: number): boolean {
    if (!Number.isFinite(totalTokens)) return false;
    const last = state.usageSamples[state.usageSamples.length - 1];
    if (last && last.totalTokens === totalTokens && ts - last.ts < 5000) return false;
    state.usageSamples.push({ ts, totalTokens });

    const cutoff = ts - USAGE_WINDOW_MINUTES * 60 * 1000;
    while (state.usageSamples.length && state.usageSamples[0].ts < cutoff) {
      state.usageSamples.shift();
    }
    if (state.usageSamples.length > USAGE_SAMPLES_MAX) {
      state.usageSamples.splice(0, state.usageSamples.length - USAGE_SAMPLES_MAX);
    }
    return true;
  }

  function updateUsageSamples(ts: number, tokens?: TokenCount) {
    const total = tokens?.lastTotalTokens ?? tokens?.totalTokens;
    if (total == null) return;
    pushUsageSample(ts, total);
  }

  function getState(): SessionState {
    return state;
  }

  function setGitRepoRoot(root?: string) {
    state.gitRepoRoot = root;
  }

  function setGitStatus(lines: string[], updatedAt: number) {
    state.gitStatusLines = lines;
    state.gitStatusUpdatedAt = updatedAt;
    state.gitStatusError = undefined;
  }

  function setGitStatusError(msg: string, updatedAt: number) {
    state.gitStatusError = msg;
    state.gitStatusUpdatedAt = updatedAt;
  }

  function setGitStatusPending(p: boolean) {
    state.gitStatusPending = p;
  }

  return {
    ingest,
    pushUsageSample,
    getState,
    setActiveFile,
    addActivity,
    resetTransient,
    setGitRepoRoot,
    setGitStatus,
    setGitStatusError,
    setGitStatusPending,
  };
}

function inferStatus(output?: string): "success" | "fail" | "unknown" {
  if (!output) return "unknown";
  const m = /Exit code:\s*(\d+)/.exec(output);
  if (m) return m[1] === "0" ? "success" : "fail";
  const m2 = /"exit_code"\s*:\s*(\d+)/.exec(output);
  if (m2) return m2[1] === "0" ? "success" : "fail";
  return "unknown";
}
