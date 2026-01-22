<h1 align="center">ConsoleAgent HUD</h1>

<p align="center">
  A dual-mode HUD that tails Claude Code and Codex CLI JSONL logs and renders a live terminal dashboard.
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

## 🧭 Overview <a id="english"></a>

<p align="center">
  <img src="assets/screen.png" alt="ConsoleAgent HUD screenshot" width="720">
</p>

This HUD supports both Claude Code and Codex CLI logs:
- **Claude Code (default)**: `~/.claude/projects/<project>/*.jsonl`
- **Codex CLI**: `~/.codex/sessions/YYYY/MM/DD/rollout-*.jsonl`

It renders a single-pane dashboard optimized for tmux panes or always-on terminals.

## 🖥️ What the HUD Shows
- **Header**: HUD title, uptime seconds, optional model label, inferred MCP server count.
- **Context usage**: Live progress bar, remaining tokens, cached vs. fresh tokens, primary/secondary rate-limit indicators.
- **Context memory heatmap**: 1-day usage difference shown in 3-hour blocks (background colors are themeable).
- **Session info**: Working directory (cwd), approval policy, sandbox type, network access flag.
- **Tool list**: Active tool invocations with elapsed time plus the latest completed tools with ✓/✗ markers (🧰 for MCP tools).
- **Agent status**: Number of concurrent tools and the latest activity line (redacted when requested).
- **Git changes**: `git status -s` output for the inferred repository, pending indicator, and error reporting.
- **Footer shortcuts**: Persistent `q:quit  r:reset transient` reminder.

## 🧾 Usage Log (Context Memory)
The HUD keeps a lightweight usage log to persist context memory deltas for the heatmap:

- **Path**: `~/.claude/usage/YYYY/MM/DD/usage-YYYY-MM-DD.jsonl`
- **Format**: JSONL (`timestamp`, `total_tokens`)
- **Write timing**: once per hour (at HH:00, local time)
- **Behavior**: if the HUD isn't running, that hour is missing; the heatmap will show gaps

## 🛠️ Setup
```bash
git clone https://github.com/Tomatio13/ConsoleAgentHUD.git
cd ConsoleAgentHUD
npm install
```

## 🌐 Run from any directory
During development we typically run `npm run dev` inside the repo, but you can globally link the built CLI once and invoke it from any directory.

1. Build the project so `dist/index.js` exists  
   ```bash
   npm run build
   ```
2. Link the CLI globally (registers the `consoleagent-hud` command)  
   ```bash
   npm link
   ```
3. Run it wherever you like  
   ```bash
   consoleagent-hud --follow-latest
   ```
4. Verify the command  
   ```bash
   consoleagent-hud --help
   ```

- Unlink with `npm unlink -g consoleagent-hud` when you no longer need the global command.  
- After modifying source code, re-run `npm run build` so the linked binary stays in sync.  
- If you prefer a custom command name, run `npm link --no-bin-links` and add an alias such as `alias hud-dev='node /path/to/ConsoleAgentHUD/dist/index.js'` to your shell config.

## 🚀 Usage
### Claude Code (default)
- Follow the latest log for the current project (recommended):
  ```bash
  npm run dev -- --follow-latest
  ```
- MCP count (Claude mode) is inferred from `~/.claude.json` using the current project path.
  If you pass `--project-dir` only, also pass `--project` to let it resolve the correct key.
- Context usage % uses Claude Code's `context_window` when available. If missing, HUD shows `n/a`.
- Screenshot-friendly title/model overrides:
  ```bash
  npm run dev -- --follow-latest --title "ConsoleAgent HUD" --model-label "claude-3-5-sonnet"
  ```
- Attach to a specific JSONL file:
  ```bash
  npm run dev -- --file "$HOME/.claude/projects/-home-user/xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx.jsonl"
  ```
- Follow a different Claude project:
  ```bash
  npm run dev -- --follow-latest --project "/path/to/project"
  ```

### Codex CLI
- Follow today's rollout logs (old Codex format):
  ```bash
  npm run dev -- --mode codex --sessions-dir "$HOME/.codex/sessions" --today --follow-latest
  ```

## 🔧 Environment Variables
Place optional defaults in `.env` to skip repeating CLI flags:
```env
CLAUDE_PROJECTS_DIR=$HOME/.claude/projects
SESSIONS_DIR=$HOME/.codex/sessions
MCP_CONFIG=$HOME/.codex/config.toml
CLAUDE_HUD_THEME_FILE=/path/to/theme.json
```
Remember to ignore `.env` files via `.gitignore`.

## 🎨 Theme (JSON)
You can override colors/symbols via a JSON theme file. Start by copying `assets/themes/default.json` and tweak it.
Color values accept named colors (e.g. `gray`, `cyan`) and HEX (`#RRGGBB` or `#RGB`).

```bash
npm run dev -- --today --follow-latest --theme-file ./assets/themes/default.json
```

Only the keys you provide are applied; missing keys fall back to defaults.

Color keys and examples:

| Key | Usage | Name example | HEX example |
| --- | --- | --- | --- |
| title | Header title | cyan | #00ffff |
| meta | Model label | magenta | #ff00ff |
| accent | Accent (bolt icon) | yellow | #ffff00 |
| text | Base text | white | #ffffff |
| muted | Muted text | gray | #808080 |
| success | Success mark / uptime dot | green | #00ff00 |
| warning | Running mark / active count | yellow | #ffff00 |
| error | Failure mark | red | #ff0000 |
| barFilled | Context bar (filled) | green | #00ff00 |
| barEmpty | Context bar (empty) | gray | #808080 |
| heatmapEmpty | 1-day usage heatmap (empty) | default | n/a |
| heatmap1 | 1-day usage heatmap (low) | blue | #0000ff |
| heatmap2 | 1-day usage heatmap (mid-low) | cyan | #00ffff |
| heatmap3 | 1-day usage heatmap (mid) | green | #00ff00 |
| heatmap4 | 1-day usage heatmap (mid-high) | yellow | #ffff00 |
| heatmap5 | 1-day usage heatmap (high) | red | #ff0000 |

## ⌨️ Key Bindings
- `q`: quit the HUD
- `r`: reset transient state (activity + recent tools)

## 📚 Additional Docs
- Observed rollout JSONL schema: [`docs/log-schema.md`](docs/log-schema.md)

---

## Japanese Summary <a id="日本語"></a>
See [`README_JP.md`](README_JP.md) for the Japanese version.
