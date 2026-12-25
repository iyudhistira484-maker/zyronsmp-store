# zyronsmp-store

Roblox project with AI tooling fully installed:

- **Roblox Studio MCP server** — Roblox Studio's official built-in MCP server registered for
  Claude Code, Cursor, VS Code, Codex, and Gemini CLI, so an AI assistant can explore your open
  place, read/edit scripts, run Luau, playtest, read the Output, and capture screenshots.
- **24 Roblox agent skills** — installed project-locally for Claude Code (`.claude/skills/`) and
  for Codex/Cursor/etc. (`.agents/skills/`):
  the official Roblox `roblox-get-started` setup skill plus the 23-skill
  [EL4CTEO/roblox-skills](https://github.com/EL4CTEO/roblox-skills) pack
  (Luau, architecture, networking, security, DataStores, monetization, UI, testing, tooling, …).
  See [THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md) for sources and licenses.

> The MCP server itself ships **inside Roblox Studio** (since March 2026) — there is nothing
> separate to install for it, and the old archived GitHub server should not be used.
> Studio runs on **Windows and macOS only**; on Linux you can still write code and plan,
> but no client can connect to a live Studio session from that machine.

## Quick start (Windows / macOS, ~3 minutes)

1. **Install the latest [Roblox Studio](https://create.roblox.com/docs/studio/setup)**,
   sign in, and open a place (or create a new one from the **Baseplate** template).
2. **Turn on the MCP server in Studio:** open the **Assistant** panel →
   **… → Settings → MCP Servers** (older Studio: **Manage MCP Servers**) →
   turn on **Enable Studio as MCP server**.
3. **Register it with your AI clients** (also rewrites the committed portable configs to call
   Studio's binary directly — no Node needed for MCP afterwards):

   ```bash
   npm run mcp:setup        # or: node scripts/setup-roblox-mcp.mjs
   ```

   This updates `.mcp.json` (Claude Code), `.cursor/mcp.json`, `.vscode/mcp.json`,
   `.gemini/settings.json`, `.codex/config.toml`, and Claude Desktop's config if it exists
   (the existing file is backed up to `.bak` first). Check anytime with `npm run mcp:check`.
4. **Restart your AI client** (Claude Code / Cursor / VS Code / Codex) so it loads the server.
5. **Verify:** ask the assistant *"list my open Roblox Studio windows"* — it should name the
   place you have open (tool `list_roblox_studios`). In Studio, the MCP panel shows a green
   indicator with the number of connected clients.

Full guide, per-client notes, tool list, and troubleshooting: **[docs/roblox-mcp-setup.md](docs/roblox-mcp-setup.md)**

### Optionally: Roblox's official agent plugin instead of hand-registering

- **Claude Code:** run `/plugin`, search **Roblox Studio**, install it.
- **Codex CLI:** `codex plugin marketplace add Roblox/roblox-studio-agent-plugin`, then in
  `/plugins` install **Roblox Studio**.
- **ChatGPT desktop:** open **Plugins**, install **Roblox Studio**.

It registers the same built-in server and ships the `roblox-get-started` skill (also installed
here project-locally, so you don't need the plugin). **Use one registration per client** —
if Studio tools appear twice, remove the hand-added `Roblox_Studio` entry
(e.g. `claude mcp remove Roblox_Studio`) and keep the plugin's.

## What's installed

| Path | What |
| --- | --- |
| `.mcp.json`, `.cursor/mcp.json`, `.vscode/mcp.json`, `.gemini/settings.json`, `.codex/config.toml` | `Roblox_Studio` MCP server entries (portable Node-launcher versions; `npm run mcp:setup` rewrites them to Studio's real binary) |
| `tools/roblox-studio-mcp.mjs` | Cross-platform launcher: finds `StudioMCP` (macOS) / `mcp.bat` (Windows) and proxies stdio. Override with `ROBLOX_STUDIO_MCP_PATH` |
| `scripts/setup-roblox-mcp.mjs` (+ `.sh` / `.ps1` wrappers) | `--check` status report, `--dry-run` preview, default: register the server with all clients above |
| `.claude/skills/`, `.agents/skills/` | 24 skills each — start a new agent session so they are discovered |
| `default.project.json`, `src/` | Optional [Rojo](https://rojo.space) layout (`src/server`, `src/client`, `src/shared`) if you prefer file-based sync over editing inside Studio via MCP |

## Skills included

`roblox-get-started` (official setup skill) · `roblox-luau` · `roblox-architecture` ·
`roblox-networking` · `roblox-security` · `roblox-code-review` · `roblox-data-stores` ·
`roblox-monetization` · `roblox-analytics-liveops` · `roblox-open-cloud` · `roblox-game-systems` ·
`roblox-characters-animation` · `roblox-npc-ai` · `roblox-physics` · `roblox-input` · `roblox-ui` ·
`roblox-audio` · `roblox-world-building` · `roblox-text-chat` · `roblox-performance` ·
`roblox-teleport-matchmaking` · `roblox-testing` · `roblox-tooling` · `roblox-studio-mcp`

## Commands

```bash
npm run mcp:setup     # register Roblox_Studio with all configured clients
npm run mcp:check     # is Studio's MCP binary present? are clients registered? skills count?
npm run mcp:studio    # run Studio's MCP server directly (stdio; used by the launcher configs)
npm test              # launcher resolution tests (node --test)
```

## Security — read this

An MCP client can **read and modify the place you have open**: edit scripts, insert assets,
run Luau, start/stop playtests. Before large changes, **save or publish a version of your
place** (not every change is undoable), review scripts an assistant added before publishing,
and only connect clients you trust. The actual permission switch is yours: Studio →
**Assistant → … → Settings → MCP Servers**, plus per-game **MCP Permissions**
(Safe / Balanced / Full access). Never share your Roblox password with an assistant —
sign in to Studio yourself.

## Updating the skills

The copies in `.claude/skills` / `.agents/skills` are pinned snapshots (see
[THIRD_PARTY_NOTICES.md](THIRD_PARTY_NOTICES.md)). To refresh them:

```bash
npx skills add EL4CTEO/roblox-skills -a claude-code -a codex -a cursor -y   # EL4CTEO pack
```

For Roblox's official setup skill/plugin, update Roblox Studio itself and/or reinstall the
**Roblox Studio** plugin in your client (`/plugin` in Claude Code). Studio's own built-in
skills (debugging, profiling, …) are served over MCP by your installed Studio version.
