import type { ParsedRecord, SessionMeta, TokenCount, TurnContext } from "../parse/events.js";

export type ToolRun = {
  callId: string;
  toolName: string;
  startTs: number;
  endTs?: number;
  durationMs?: number;
  output?: string;
  status: "running" | "success" | "fail" | "unknown";
};

export type SessionState = {
  activeFile?: string;
  sessionMeta?: SessionMeta;
  turnContext?: TurnContext;
  tokens?: TokenCount;
  toolsById: Map<string, ToolRun>;
  recentTools: ToolRun[];
  activity: string[];
  lastActivity?: string;
};

const RECENT_TOOLS_MAX = 30;
const ACTIVITY_MAX = 80;

export function createStore() {
  const state: SessionState = {
    toolsById: new Map(),
    recentTools: [],
    activity: [],
  };

  function setActiveFile(file: string) {
    state.activeFile = file;
  }

  function addActivity(text: string) {
    state.lastActivity = text;
    state.activity.push(text);
    if (state.activity.length > ACTIVITY_MAX) state.activity.splice(0, state.activity.length - ACTIVITY_MAX);
  }

  function resetTransient() {
    state.toolsById.clear();
    state.recentTools = [];
    state.activity = [];
    state.lastActivity = undefined;
  }

  function ingest(rec: ParsedRecord) {
    switch (rec.kind) {
      case "session_meta":
        state.sessionMeta = rec.meta;
        break;
      case "turn_context":
        state.turnContext = rec.ctx;
        break;
      case "token_count":
        state.tokens = rec.tokens;
        break;
      case "activity":
        addActivity(rec.activity.text);
        break;
      case "tool_call":
        if (rec.call.kind === "start") {
          const run: ToolRun = {
            callId: rec.call.callId,
            toolName: rec.call.toolName,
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
          } else {
            // end without start: still record as recent
            const run: ToolRun = {
              callId: rec.call.callId,
              toolName: "unknown",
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
        // ignore
        break;
    }
  }

  function getState(): SessionState {
    return state;
  }

  return { ingest, getState, setActiveFile, addActivity, resetTransient };
}

function inferStatus(output?: string): "success" | "fail" | "unknown" {
  if (!output) return "unknown";
  const m = /Exit code:\s*(\d+)/.exec(output);
  if (m) return m[1] === "0" ? "success" : "fail";
  const m2 = /"exit_code"\s*:\s*(\d+)/.exec(output);
  if (m2) return m2[1] === "0" ? "success" : "fail";
  return "unknown";
}

