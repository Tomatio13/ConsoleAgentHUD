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
  sandboxType?: string;
  networkAccess?: boolean;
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
  primaryUsedPercent?: number;
  primaryWindowMinutes?: number;
  primaryResetsAt?: number; // unix seconds
  secondaryUsedPercent?: number;
  secondaryWindowMinutes?: number;
  secondaryResetsAt?: number; // unix seconds
};

export type ToolCallStart = {
  kind: "start";
  callId: string;
  toolName: string;
  toolLabel?: string;
  toolKind?: "mcp" | "read" | "write" | "edit" | "grep" | "glob" | "task" | "tool";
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

export function parseRecord(line: string): ParsedRecord[] | undefined {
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

  const codex = parseCodexRecord(ts, type, payload);
  if (codex) return [codex];

  const claude = parseClaudeRecord(obj, ts);
  if (claude && claude.length > 0) return claude;

  return [{ kind: "unknown", ts, rawType: type }];
}

function parseCodexRecord(
  ts: number,
  type: string,
  payload: unknown
): ParsedRecord | undefined {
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
    const sandbox = asObject(p.sandbox_policy);
    return {
      kind: "turn_context",
      ts,
      ctx: {
        cwd: asString(p.cwd),
        approval_policy: asString(p.approval_policy),
        model: asString(p.model),
        effort: asString(p.effort),
        sandboxType: sandbox ? asString(sandbox.type) : undefined,
        networkAccess: sandbox ? (sandbox.network_access === true) : undefined,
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
      const rate = asObject(p.rate_limits) ?? {};
      const primary = asObject(rate.primary) ?? {};
      const secondary = asObject(rate.secondary) ?? {};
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
          primaryUsedPercent: asNumber(primary.used_percent),
          primaryWindowMinutes: asNumber(primary.window_minutes),
          primaryResetsAt: asNumber(primary.resets_at),
          secondaryUsedPercent: asNumber(secondary.used_percent),
          secondaryWindowMinutes: asNumber(secondary.window_minutes),
          secondaryResetsAt: asNumber(secondary.resets_at),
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
      const args = asString(p.arguments);
      const input = asString(p.input);
      if (callId) {
        const desc = describeToolStart(toolName, args, input);
        return {
          kind: "tool_call",
          ts,
          call: {
            kind: "start",
            callId,
            toolName,
            toolLabel: desc?.label,
            toolKind: desc?.kind,
          },
        };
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

  return undefined;
}

function describeToolStart(
  toolName: string,
  argsJson?: string,
  input?: string
): { kind: ToolCallStart["toolKind"]; label: string } | undefined {
  if (toolName.startsWith("mcp_") || toolName.startsWith("mcp__")) {
    return { kind: "mcp", label: toolName };
  }

  if (toolName === "apply_patch" && input) {
    const updates = Array.from(input.matchAll(/^\*\*\* (Add|Update) File:\s+(.+)$/gm)).map((m) => ({
      action: m[1],
      file: m[2]?.trim(),
    }));
    const files = updates.map((u) => u.file).filter(Boolean) as string[];
    const first = files[0];
    if (first) {
      const action = updates[0]?.action;
      const kind: ToolCallStart["toolKind"] = action === "Add" ? "write" : "edit";
      const prefix = action === "Add" ? "Write" : "Edit";
      const more = files.length > 1 ? ` (+${files.length - 1})` : "";
      return { kind, label: `${prefix}: ${first}${more}` };
    }
  }

  // Try decode shell_command args to infer Read/Write/etc.
  if (toolName === "shell_command" && argsJson) {
    try {
      const args = JSON.parse(argsJson) as { command?: string; workdir?: string };
      const cmd = args.command ?? "";
      const cmdTrim = cmd.trim();

      // Grep-ish
      if (/^rg\b/.test(cmdTrim)) return { kind: "grep", label: `Grep: ${shrink(cmdTrim)}` };

      const readMatch =
        /^(?:sed\s+-n\s+['"][^'"]+['"]\s+|cat\s+|head(?:\s+-\S+)?\s+|tail(?:\s+-\S+)?\s+)(\S+)\s*$/.exec(cmdTrim);
      if (readMatch?.[1]) return { kind: "read", label: `Read: ${readMatch[1]}` };

      const lsMatch = /^ls\b/.test(cmdTrim);
      if (lsMatch) return { kind: "glob", label: `List: ${shrink(cmdTrim)}` };

      const writeMatch = /^(cp|mv|rm|mkdir|touch)\b/.exec(cmdTrim);
      if (writeMatch) return { kind: "write", label: `Write: ${shrink(cmdTrim)}` };

      return { kind: "task", label: `Task: ${shrink(cmdTrim)}` };
    } catch {
      // ignore
    }
  }

  // Some tool names map directly
  if (toolName === "read_file") return { kind: "read", label: "Read" };
  if (toolName === "list_dir") return { kind: "glob", label: "List" };
  if (toolName === "grep") return { kind: "grep", label: "Grep" };

  return { kind: "tool", label: toolName };
}

function shrink(s: string): string {
  const t = s.replace(/\s+/g, " ").trim();
  return t.length > 60 ? `${t.slice(0, 60)}…` : t;
}

function parseClaudeRecord(obj: Record<string, unknown>, ts: number): ParsedRecord[] | undefined {
  const type = asString(obj.type);
  if (!type) return undefined;

  if (type === "file-history-snapshot") return undefined;

  const records: ParsedRecord[] = [];
  const ctx: TurnContext = {};
  const cwd = asString(obj.cwd);
  if (cwd) ctx.cwd = cwd;

  if (type === "assistant" || type === "user") {
    const msg = asObject(obj.message);
    if (msg) {
      const model = asString(msg.model);
      if (model) ctx.model = model;

      const usage = asObject(msg.usage);
      if (usage) {
        const inputTokens = asNumber(usage.input_tokens);
        const outputTokens = asNumber(usage.output_tokens);
        const contextWindow =
          asNumber((msg as Record<string, unknown>).context_window) ??
          asNumber((usage as Record<string, unknown>).context_window) ??
          asNumber((usage as Record<string, unknown>).model_context_window);
        const totalTokens =
          asNumber(usage.total_tokens) ??
          (inputTokens != null && outputTokens != null ? inputTokens + outputTokens : undefined);
        if (totalTokens != null || inputTokens != null || outputTokens != null) {
          records.push({
            kind: "token_count",
            ts,
            tokens: {
              modelContextWindow: contextWindow,
              totalTokens,
              inputTokens,
              outputTokens,
            },
          });
        }
      }

      const content = Array.isArray(msg.content) ? msg.content : [];
      const activityText = extractClaudeActivityText(content, type);
      if (activityText) records.push({ kind: "activity", ts, activity: { text: activityText } });

      for (const item of content) {
        const cobj = asObject(item);
        if (!cobj) continue;
        const ctype = asString(cobj.type);
        if (ctype === "tool_use" || ctype === "server_tool_use") {
          const callId = asString(cobj.id);
          const toolName = asString(cobj.name) ?? ctype;
          if (!callId) continue;
          const inputRaw = cobj.input;
          const toolInput = normalizeToolInput(inputRaw);
          const desc = describeToolStart(toolName, toolInput.argsJson, toolInput.input);
          records.push({
            kind: "tool_call",
            ts,
            call: {
              kind: "start",
              callId,
              toolName,
              toolLabel: desc?.label,
              toolKind: desc?.kind,
            },
          });
        }
        if (ctype === "tool_result") {
          const callId = asString(cobj.tool_use_id);
          if (!callId) continue;
          const output = stringifyToolResult(cobj.content, cobj.is_error === true);
          records.push({
            kind: "tool_call",
            ts,
            call: {
              kind: "end",
              callId,
              output,
            },
          });
        }
      }
    }
  }

  if (type === "system") {
    const subtype = asString(obj.subtype);
    if (subtype) {
      const message = describeSystemMessage(obj, subtype);
      if (message) records.push({ kind: "activity", ts, activity: { text: message } });
    }
  }

  if (type === "progress") {
    const data = asObject(obj.data);
    const message = describeProgressMessage(data);
    if (message) records.push({ kind: "activity", ts, activity: { text: message } });
  }

  if (Object.keys(ctx).length > 0) {
    records.unshift({ kind: "turn_context", ts, ctx });
  }

  return records.length > 0 ? records : undefined;
}

function extractClaudeActivityText(content: unknown[], recordType: string): string | undefined {
  let firstThinking: string | undefined;
  for (const item of content) {
    const cobj = asObject(item);
    if (!cobj) continue;
    const ctype = asString(cobj.type);
    if (ctype === "text") {
      const text = asString(cobj.text) ?? asString(cobj.input_text);
      if (text) return recordType === "user" ? `user: ${text}` : text;
    }
    if (ctype === "thinking") {
      const thinking = asString(cobj.thinking);
      if (thinking && !firstThinking) firstThinking = thinking;
    }
  }
  if (firstThinking) return `thinking: ${firstThinking}`;
  const toolName = findFirstToolName(content);
  if (toolName) return `tool: ${toolName}`;
  return undefined;
}

function findFirstToolName(content: unknown[]): string | undefined {
  for (const item of content) {
    const cobj = asObject(item);
    if (!cobj) continue;
    const ctype = asString(cobj.type);
    if (ctype === "tool_use" || ctype === "server_tool_use") {
      const name = asString(cobj.name);
      if (name) return name;
    }
  }
  return undefined;
}

function normalizeToolInput(input: unknown): { argsJson?: string; input?: string } {
  if (typeof input === "string") {
    return { argsJson: input, input };
  }
  const obj = asObject(input);
  if (!obj) return {};
  const patch = asString(obj.patch);
  if (patch) return { argsJson: JSON.stringify(obj), input: patch };
  try {
    return { argsJson: JSON.stringify(obj) };
  } catch {
    return {};
  }
}

function stringifyToolResult(content: unknown, isError: boolean): string | undefined {
  let text: string | undefined;
  if (typeof content === "string") {
    text = content;
  } else if (Array.isArray(content)) {
    const parts: string[] = [];
    for (const item of content) {
      const obj = asObject(item);
      const t = obj ? asString(obj.text) ?? asString(obj.content) : undefined;
      if (t) parts.push(t);
    }
    if (parts.length > 0) text = parts.join("\n");
  } else {
    const obj = asObject(content);
    text = obj ? asString(obj.text) : undefined;
  }
  if (text && isError && !/^error\b/i.test(text)) return `Error: ${text}`;
  return text;
}

function describeSystemMessage(obj: Record<string, unknown>, subtype: string): string | undefined {
  if (subtype === "api_error") {
    const err = asObject(obj.error);
    const inner = err ? asObject(err.error) : undefined;
    const msg = inner ? asString(inner.message) : undefined;
    return msg ? `api error: ${msg}` : "api error";
  }
  return `system: ${subtype}`;
}

function describeProgressMessage(data?: Record<string, unknown>): string | undefined {
  if (!data) return undefined;
  const type = asString(data.type);
  if (!type) return undefined;
  if (type === "mcp_progress") {
    const status = asString(data.status);
    const server = asString(data.serverName);
    const tool = asString(data.toolName);
    const parts = ["mcp", server, tool, status].filter(Boolean);
    return parts.join(": ");
  }
  if (type === "hook_progress") {
    const hook = asString(data.hookName) ?? asString(data.hookEvent);
    return hook ? `hook: ${hook}` : "hook";
  }
  if (type === "search_results_received") {
    const query = asString(data.query);
    const count = asNumber(data.resultCount);
    return `search results: ${count ?? "?"} ${query ? `(${query})` : ""}`.trim();
  }
  return `progress: ${type}`;
}
