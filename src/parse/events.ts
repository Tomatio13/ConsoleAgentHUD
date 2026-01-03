export type BaseRecord = {
  timestamp: string;
  type: string;
  payload: unknown;
};

export type SessionMeta = {
  id?: string;
  timestamp?: string;
  cwd?: string;
  originator?: string;
  cli_version?: string;
  git?: {
    commit_hash?: string;
    branch?: string;
    repository_url?: string;
  };
};

export type TurnContext = {
  cwd?: string;
  approval_policy?: string;
  model?: string;
  effort?: string;
};

export type TokenCount = {
  modelContextWindow?: number;
  totalTokens?: number;
  inputTokens?: number;
  outputTokens?: number;
  reasoningOutputTokens?: number;
  cachedInputTokens?: number;
  lastTotalTokens?: number;
  lastCachedInputTokens?: number;
};

export type ToolCallStart = {
  kind: "start";
  callId: string;
  toolName: string;
};

export type ToolCallEnd = {
  kind: "end";
  callId: string;
  output?: string;
};

export type Activity = {
  text: string;
};

export type ParsedRecord =
  | { kind: "session_meta"; ts: number; meta: SessionMeta }
  | { kind: "turn_context"; ts: number; ctx: TurnContext }
  | { kind: "token_count"; ts: number; tokens: TokenCount }
  | { kind: "tool_call"; ts: number; call: ToolCallStart | ToolCallEnd }
  | { kind: "activity"; ts: number; activity: Activity }
  | { kind: "unknown"; ts: number; rawType: string };

function toTs(s: string): number {
  const t = Date.parse(s);
  return Number.isFinite(t) ? t : Date.now();
}

function asObject(v: unknown): Record<string, unknown> | undefined {
  if (v && typeof v === "object" && !Array.isArray(v)) return v as Record<string, unknown>;
  return undefined;
}

function asString(v: unknown): string | undefined {
  return typeof v === "string" ? v : undefined;
}

function asNumber(v: unknown): number | undefined {
  return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}

export function parseRecord(line: string): ParsedRecord | undefined {
  let raw: unknown;
  try {
    raw = JSON.parse(line);
  } catch {
    return undefined;
  }

  const obj = asObject(raw);
  if (!obj) return undefined;
  const ts = toTs(asString(obj.timestamp) ?? "");
  const type = asString(obj.type) ?? "unknown";
  const payload = obj.payload;

  if (type === "session_meta") {
    const p = asObject(payload) ?? {};
    const git = asObject(p.git);
    return {
      kind: "session_meta",
      ts,
      meta: {
        id: asString(p.id),
        timestamp: asString(p.timestamp),
        cwd: asString(p.cwd),
        originator: asString(p.originator),
        cli_version: asString(p.cli_version),
        git: git
          ? {
              commit_hash: asString(git.commit_hash),
              branch: asString(git.branch),
              repository_url: asString(git.repository_url),
            }
          : undefined,
      },
    };
  }

  if (type === "turn_context") {
    const p = asObject(payload) ?? {};
    return {
      kind: "turn_context",
      ts,
      ctx: {
        cwd: asString(p.cwd),
        approval_policy: asString(p.approval_policy),
        model: asString(p.model),
        effort: asString(p.effort),
      },
    };
  }

  if (type === "event_msg") {
    const p = asObject(payload) ?? {};
    const innerType = asString(p.type);
    if (innerType === "token_count") {
      const info = asObject(p.info) ?? {};
      const total = asObject(info.total_token_usage) ?? {};
      const last = asObject(info.last_token_usage) ?? {};
      return {
        kind: "token_count",
        ts,
        tokens: {
          modelContextWindow: asNumber(info.model_context_window),
          totalTokens: asNumber(total.total_tokens),
          inputTokens: asNumber(total.input_tokens),
          outputTokens: asNumber(total.output_tokens),
          reasoningOutputTokens: asNumber(total.reasoning_output_tokens),
          cachedInputTokens: asNumber(total.cached_input_tokens),
          lastTotalTokens: asNumber(last.total_tokens),
          lastCachedInputTokens: asNumber(last.cached_input_tokens),
        },
      };
    }
    if (innerType === "agent_reasoning") {
      const text = asString(p.text);
      if (!text) return { kind: "unknown", ts, rawType: `${type}:${innerType ?? ""}` };
      return { kind: "activity", ts, activity: { text } };
    }
    if (innerType === "user_message") {
      const msg = asString(p.message);
      if (msg) return { kind: "activity", ts, activity: { text: `user: ${msg}` } };
      return { kind: "unknown", ts, rawType: `${type}:${innerType ?? ""}` };
    }
  }

  if (type === "response_item") {
    const p = asObject(payload) ?? {};
    const innerType = asString(p.type);

    if (innerType === "reasoning") {
      const summary = p.summary;
      if (Array.isArray(summary) && summary.length > 0) {
        const first = asObject(summary[0]);
        const text = first ? asString(first.summary_text) : undefined;
        if (text) return { kind: "activity", ts, activity: { text } };
      }
      return { kind: "unknown", ts, rawType: `${type}:${innerType ?? ""}` };
    }

    if (innerType === "function_call" || innerType === "custom_tool_call") {
      const callId = asString(p.call_id);
      const toolName = asString(p.name) ?? innerType;
      if (callId) {
        return { kind: "tool_call", ts, call: { kind: "start", callId, toolName } };
      }
    }

    if (innerType === "function_call_output" || innerType === "custom_tool_call_output") {
      const callId = asString(p.call_id);
      const output = asString(p.output);
      if (callId) {
        return { kind: "tool_call", ts, call: { kind: "end", callId, output } };
      }
    }
  }

  return { kind: "unknown", ts, rawType: type };
}

