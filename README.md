# CodexHud

Codex CLIのセッションログ（`~/.codex/sessions/.../rollout-*.jsonl`）を追尾し、tmux等で常時表示できる **TUI HUD** を表示します。

## セットアップ

```bash
cd /home/masato/Docker/CodexHud
npm install
```

## 起動

### 最新rolloutを追尾（おすすめ）

```bash
npm run dev -- --sessions-dir "$HOME/.codex/sessions" --today --follow-latest
```

スクショ風にヘッダを寄せたい場合:

```bash
npm run dev -- --today --follow-latest --title "Codex HUD" --model-label "gpt-5.2-codex"
```

### 特定のrolloutを追尾

```bash
npm run dev -- --file "$HOME/.codex/sessions/2026/01/03/rollout-2026-01-03T06-34-19-019b80a2-00cf-77d2-8fd7-ad3dbf7b9d02.jsonl"
```

## キー
- `q`: 終了
- `r`: transient stateをリセット（tools/activity等）

## スキーマ
- [`docs/log-schema.md`](docs/log-schema.md)

