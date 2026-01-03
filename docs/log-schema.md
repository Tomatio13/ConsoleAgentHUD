# Codex rollout JSONL schema (observed)

このドキュメントは、`~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl` の **観測ベース** スキーマ（Codex CLI v0.77.0）をまとめたものです。
1行=1JSONのJSONLで、トップレベルに `timestamp`, `type`, `payload` を持ちます。

## Top-level: record

```json
{
  "timestamp": "2026-01-02T21:34:19.350Z",
  "type": "session_meta" | "turn_context" | "response_item" | "event_msg",
  "payload": {}
}
```

## `type: "session_meta"`
- **用途**: セッション開始時のメタ情報。
- **主なフィールド**:
  - `payload.id`: セッションID（uuid風）
  - `payload.cwd`: 実行時の作業ディレクトリ
  - `payload.cli_version`: Codex CLIのバージョン
  - `payload.originator`: `codex_cli_rs` など
  - `payload.instructions`: 長文の指示（AGENTS.mdやSkills一覧など含みうる）
  - `payload.git`: `commit_hash`, `branch`, `repository_url` が入る場合あり

## `type: "turn_context"`
- **用途**: 1ターン（会話の1往復）ごとの実行コンテキスト。
- **主なフィールド**:
  - `payload.cwd`, `payload.approval_policy`, `payload.sandbox_policy`, `payload.model`, `payload.effort` など

## `type: "event_msg"`
`payload.type` でイベント種別が分岐します。

### `payload.type: "token_count"`
- **用途**: トークン使用量のスナップショット。
- **主なフィールド**:
  - `payload.info.total_token_usage.{input_tokens,output_tokens,reasoning_output_tokens,total_tokens}`
  - `payload.info.model_context_window`
- **HUDでの派生値**:
  - `used = total_tokens`
  - `left = model_context_window - total_tokens`
  - `usagePercent = used / model_context_window`

### `payload.type: "agent_reasoning"`
- **用途**: “いま何してる”に近い短い説明テキスト。
- **主なフィールド**:
  - `payload.text`: 例 `**Searching for relevant plugin**`

### `payload.type: "user_message"`
- **用途**: ユーザーの入力を別形式でも記録（メッセージ本文、画像など）。
- **主なフィールド**:
  - `payload.message`
  - `payload.images`

## `type: "response_item"`
`payload.type` で分岐します。

### `payload.type: "message"`
- **用途**: ユーザー/アシスタントのメッセージ。`content[]`に`input_text`等が入る。

### `payload.type: "reasoning"`
- **用途**: 要約/思考スナップショット。
- **主なフィールド**:
  - `payload.summary[]`: `summary_text`が入ることがある
  - `payload.encrypted_content`: 非公開

### `payload.type: "function_call"` / `"function_call_output"`
- **用途**: ツール呼び出し（開始/終了）。主に`name == "shell_command"`等。
- **主なフィールド（開始）**:
  - `payload.name`: ツール名
  - `payload.arguments`: JSON文字列の場合あり
  - `payload.call_id`
- **主なフィールド（終了）**:
  - `payload.call_id`（開始と紐付け）
  - `payload.output`: 文字列（例: `Exit code: 0 ...`）
  - `payload.duration_ms`: Codex CLIが付与する場合あり

### `payload.type: "custom_tool_call"` / `"custom_tool_call_output"`
- **用途**: MCP/拡張ツールの呼び出し（開始/終了）。
- **主なフィールド（開始）**:
  - `payload.name`: 例 `apply_patch`
  - `payload.call_id`
  - `payload.input`
- **主なフィールド（終了）**:
  - `payload.call_id`
  - `payload.output`（JSON文字列のことがある）
  - `payload.duration_ms`

### HUD派生: README_JP「ツール一覧」の根拠
- `call_id` をキーに開始/終了イベントを照合し、未終了レコードを「進行中」、完了済みを「直近完了」としてHUDに割り当てる。
- 経過時間: 進行中は `now - start.timestamp`、終了後は `payload.duration_ms` があればそれを採用し、なければ `end.timestamp - start.timestamp` を再計算する。
- 成功/失敗マーク: `function_call_output` / `custom_tool_call_output` の `payload.output` から `Exit code: 0` や `Error` 文字列を簡易パースして決定（失敗時は×、成功時は✓）。
- MCP判定: `custom_*` 系イベントを検出した場合、HUD上で 🧰 アイコンを付与。
- 並列実行は `call_id` が異なるレコードを同時に保持することで実現し、各アイテムに経過時間を個別表示する。

### `payload.type: "ghost_snapshot"`
- **用途**: 変更前のスナップショット（git関連）。
- **主なフィールド**:
  - `payload.ghost_commit.{id,parent,...}`

## 重要な観測結果（現時点）
- **ToDoリスト/サブエージェントの明示イベントは見当たらない**（`2026/01/03`配下の複数rolloutで文字列検索してもヒットなし）。
  - 代替として、`agent_reasoning` / `reasoning.summary` を “ステップ” としてHUD表示する。
  - “並行タスク” は `call_id` 単位の同時進行（複数のtool call）で擬似的に表現する。

