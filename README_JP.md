<h1 align="center">ConsoleAgent HUD</h1>

<p align="center">
  Claude Code / Codex CLI の JSONL ログをライブで追尾し、ターミナル上に HUD を描画する TUI アプリです。
</p>

<p align="center">
  <a href="README_JP.md"><img src="https://img.shields.io/badge/ドキュメント-日本語-white.svg" alt="JA doc" /></a>
  <a href="README.md"><img src="https://img.shields.io/badge/english-document-white.svg" alt="EN doc" /></a>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/node.js-20.x-339933?logo=node.js" alt="Node.js badge" />
  <img src="https://img.shields.io/badge/typescript-5.7-3178C6?logo=typescript" alt="TypeScript badge" />
  <img src="https://img.shields.io/badge/blessed-TUI-555555" alt="Blessed badge" />
</p>

---

## 🧭 概要

<p align="center">
  <img src="assets/screen.png" alt="ConsoleAgent HUD screenshot" width="720">
</p>

この HUD は Claude Code と Codex CLI の両方に対応します。
- **Claude Code（デフォルト）**: `~/.claude/projects/<project>/*.jsonl`
- **Codex CLI**: `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`

最新トークン使用量・ツール呼び出し・Git 変更状況を 1 画面に集約します。tmux/pane 常駐を想定した軽量 HUD です。

## 🖥️ 表示される情報
- **ヘッダー**: HUD タイトル、起動からの経過秒数、任意のモデルラベル、推定 MCP サーバー数。
- **コンテキスト使用量**: 現在のトークン使用率バー、残りトークン、新規/キャッシュ済みトークン、一次/二次レート制限の進捗。
- **コンテキストメモリ・ヒートマップ**: 1日分の使用量差分を3時間単位で表示（背景色はテーマで変更可能）。
- **セッション情報**: 実行中ディレクトリ（cwd）、承認ポリシー、サンドボックス種別、ネットワーク許可状態。
- **ツール一覧**: 進行中ツール（経過時間表示）と直近の完了ツール（成功/失敗マーク、所要時間、MCP ツールには 🧰 アイコン）。
- **エージェント状態**: 実行中ツール数、直近アクティビティ行（必要に応じて redact）、並列ツールの経過時間。
- **Git 変更**: アタッチ済みリポジトリの `git status -s` 結果、更新中インジケーター、取得エラー表示。
- **ショートカット**: フッターに常時 `q:quit  r:reset transient` を表示。

## 🧾 使用量ログ（コンテキストメモリ）
ヒートマップ用に、コンテキスト使用量のログを保持します。

- **保存先**: `~/.claude/usage/YYYY/MM/DD/usage-YYYY-MM-DD.jsonl`
- **形式**: JSONL（`timestamp`, `total_tokens`）
- **書き込みタイミング**: 毎時00分（ローカル時刻）
- **動作**: HUDを起動していない時間帯は欠損し、ヒートマップに空きが出ます

## 🛠️ セットアップ
```bash
git clone https://github.com/Tomatio13/ConsoleAgentHUD.git
cd ConsoleAgentHUD
npm install
```

## 🌐 任意ディレクトリから起動する
開発中はリポジトリ直下で `npm run dev` を叩く想定ですが、ビルド済みバイナリをグローバルへリンクすると、どのディレクトリからでも HUD を起動できます。

1. 1 度ビルドして `dist/index.js` を生成  
   ```bash
   npm run build
   ```
2. `npm link` で CLI 名（`consoleagent-hud`）をグローバルへ登録  
   ```bash
   npm link
   ```
3. 以降は好きなディレクトリで `consoleagent-hud` を実行  
   ```bash
   consoleagent-hud --follow-latest
   ```
4. 動作確認  
   ```bash
   consoleagent-hud --help
   ```

- リンク解除は `npm unlink -g consoleagent-hud`。  
- コードを変更したら再度 `npm run build` を実行して最新の `dist/index.js` を反映してください。  
- `consoleagent-hud` というコマンド名を使いたくない場合は、`npm link --no-bin-links` 後に `alias hud-dev='node /path/to/ConsoleAgentHUD/dist/index.js'` のようなエイリアスを `.zshrc` へ追加する方法でも同じ効果が得られます。

## 🚀 起動例
### Claude Code（デフォルト）
- 最新ログを自動追尾（推奨）
  ```bash
  npm run dev -- --follow-latest
  ```
- MCP 数（Claude モード）は `~/.claude.json` のプロジェクトパスを参照して推定します。  
  `--project-dir` のみ指定する場合は、`--project` も併せて指定してください。
- コンテキスト使用率は Claude Code の `context_window` が取得できる場合に表示します。取得できない場合は `n/a` になります。
- スクリーンショット向けのカスタムタイトル
  ```bash
  npm run dev -- --follow-latest --title "ConsoleAgent HUD" --model-label "claude-3-5-sonnet"
  ```
- 任意の JSONL を直接指定
  ```bash
  npm run dev -- --file "$HOME/.claude/projects/-home-user/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.jsonl"
  ```
- 別プロジェクトのログを追尾
  ```bash
  npm run dev -- --follow-latest --project "/path/to/project"
  ```

### Codex CLI
- 当日の rollout ログを追尾（旧フォーマット）
  ```bash
  npm run dev -- --mode codex --sessions-dir "$HOME/.codex/sessions" --today --follow-latest
  ```

## 🔧 環境変数
`.env`（任意）に以下のような値を置くと CLI オプション指定を省略できます。
```env
CLAUDE_PROJECTS_DIR=$HOME/.claude/projects
SESSIONS_DIR=$HOME/.codex/sessions
MCP_CONFIG=$HOME/.codex/config.toml
CLAUDE_HUD_THEME_FILE=/path/to/theme.json
```
`.env` をリポジトリに含めないよう `.gitignore` へ追記してください。

## 🎨 テーマ (JSON)
JSON ファイルで色や記号を上書きできます。`assets/themes/default.json` をコピーして微調整してください。
色は `gray` のような名前指定に加えて、HEX（`#RRGGBB` / `#RGB`）も指定できます。

```bash
npm run dev -- --today --follow-latest --theme-file ./assets/themes/default.json
```

指定していないキーは既定値で補完されます。

色キーと指定例:

| キー | 用途 | 名前例 | HEX例 |
| --- | --- | --- | --- |
| title | ヘッダーのタイトル | cyan | #00ffff |
| meta | モデルラベル | magenta | #ff00ff |
| accent | アクセント（⚡） | yellow | #ffff00 |
| text | 基本文字色 | white | #ffffff |
| muted | 補助テキスト | gray | #808080 |
| success | 成功マーク / 稼働ドット | green | #00ff00 |
| warning | 実行中マーク / アクティブ数 | yellow | #ffff00 |
| error | 失敗マーク | red | #ff0000 |
| barFilled | コンテキストバー（埋め） | green | #00ff00 |
| barEmpty | コンテキストバー（空） | gray | #808080 |
| heatmapEmpty | 1日使用量ヒートマップ（空） | default | n/a |
| heatmap1 | 1日使用量ヒートマップ（低） | blue | #0000ff |
| heatmap2 | 1日使用量ヒートマップ（やや低） | cyan | #00ffff |
| heatmap3 | 1日使用量ヒートマップ（中） | green | #00ff00 |
| heatmap4 | 1日使用量ヒートマップ（やや高） | yellow | #ffff00 |
| heatmap5 | 1日使用量ヒートマップ（高） | red | #ff0000 |

## ⌨️ キーバインド
- `q`: HUD を終了
- `r`: transient state（activity/tools 表示）をリセット

## 📚 追加ドキュメント
- rollout JSONL の観測スキーマ: [`docs/log-schema.md`](docs/log-schema.md)

---

## English Summary
英語版の全文は [`README.md`](README.md) を参照してください。
