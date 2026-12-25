# Roblox Studio MCP server — setup guide

Roblox Studio ships a **built-in MCP server** (stdio transport). Once enabled, an AI client
(Claude Code, Claude Desktop, Codex, Cursor, VS Code, Gemini CLI, Antigravity, …) can talk to
your **open** Studio session: explore the DataModel, read and edit scripts, run Luau, start
playtests, read the Output, capture screenshots/video, simulate input, insert/search assets,
generate meshes/materials, and more.

Official docs: <https://create.roblox.com/docs/studio/mcp> ·
Studio setup: <https://create.roblox.com/docs/studio/setup>

> **Do not install the old open-source server.** `Roblox/studio-rust-mcp-server` was archived
> (April 2026) when MCP moved into Studio itself. Third-party `npx` servers (e.g. forks of the
> archived community server) are a different, unofficial bridge — this repo only wires up
> Roblox's built-in one.

### Which AI can connect — and which cannot

The MCP server is a **local stdio process on the same machine as Roblox Studio**, so the AI
client must run on that same Windows/macOS machine:

- ✅ **Can connect:** Claude Code, Codex, Cursor, VS Code, Gemini CLI, Claude Desktop,
  ChatGPT desktop — installed locally next to Studio (that's what `npm run mcp:setup` registers).
- ❌ **Cannot connect:** cloud / sandbox agents such as Arena, claude.ai web, ChatGPT web,
  or a Linux CI box. They run on a separate Linux machine in the cloud: they cannot see your
  PC, your `localhost`, or a Studio session, and there is no Roblox connector for them.
  (Don't tunnel the MCP server to the internet to work around this — anyone who reaches it
  could edit your place, and the official server is local-only by design.)

A cloud agent like Arena is still useful **without** a live connection, via this loop:
the agent writes Luau/files in this repo → you pull on your PC and sync with
[Rojo](https://rojo.space) into Studio (or paste a script) → you playtest and paste the
Output/errors back → the agent fixes the code. For direct, live control of Studio
(`list_roblox_studios`, `execute_luau`, playtest, screenshots), use a local client above —
or use this repo's Git-queue bridge (`scripts/roblox-mcp-bridge.mjs`, see
[arena-mcp-bridge.md](arena-mcp-bridge.md)): the cloud agent queues tool calls in
`.arena-mcp/queue/`, a script **on your PC** runs them against Studio's MCP server after
your approval and commits results back. That is the only route that works for agents
like Arena, which have no remote-MCP connector and restricted network egress.

## 1. Enable it in Studio (you must do this part yourself)

1. Install the **latest Roblox Studio** (Windows or macOS — Studio does not run on Linux)
   and sign in.
2. Open a place (existing place, a local file, or **Baseplate** from the start page).
3. Open the **Assistant** panel (top-right of Studio).
4. Click **… → Settings → MCP Servers** (older versions: **… → Manage MCP Servers**).
5. Turn on **Enable Studio as MCP server**.

When a client connects, a **green indicator** shows how many clients are attached.
Roblox also has **Quick Connect** in this same pane: turn on your client there and Studio
registers the server for you. If your client isn't listed, install the client and restart
Studio. Quick Connect and this repo's `npm run mcp:setup` end up registering the same thing —
pick one per client (see “Duplicate tools” below).

## 2. Register the server with your client

### Option A — this repo's setup script (recommended for this project)

```bash
npm run mcp:setup     # Windows/macOS, from the repo root
npm run mcp:check     # status report only: binary found? clients registered? skills?
```

It writes the `Roblox_Studio` entry with your OS's real Studio binary:

| OS | Command registered |
| --- | --- |
| Windows | `cmd.exe /c "cd /d %LOCALAPPDATA%\Roblox && .\mcp.bat"` (`mcp.bat` must run from its own folder) |
| macOS | `/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP` (or `~/Applications/...` if installed there) |

Files updated (existing entries/servers are preserved; invalid JSON is reported, never overwritten):

- `.mcp.json` — Claude Code, project scope (approve it once when Claude Code asks)
- `.cursor/mcp.json` — Cursor
- `.vscode/mcp.json` — VS Code (this file's schema uses `servers`, not `mcpServers`)
- `.gemini/settings.json` — Gemini CLI
- `.codex/config.toml` — Codex project config (`[mcp_servers.Roblox_Studio]`)
- Claude Desktop's global config — **only if it already exists**; previous content is backed
  up to `claude_desktop_config.json.bak`. Pass `--no-claude-desktop` to skip.

Before setup, the committed configs instead point at `tools/roblox-studio-mcp.mjs`, a small
cross-platform Node launcher that finds the same binary at runtime — so the repo clones and
works (with Node installed) before you ever run the setup script.
Set `ROBLOX_STUDIO_MCP_PATH` to force a non-standard binary location.

### Option B — manual JSON (e.g. Claude Desktop or another client by hand)

Windows:

```json
{
  "mcpServers": {
    "Roblox_Studio": {
      "command": "cmd.exe",
      "args": ["/c", "cd /d %LOCALAPPDATA%\\Roblox && .\\mcp.bat"]
    }
  }
}
```

macOS:

```json
{
  "mcpServers": {
    "Roblox_Studio": {
      "command": "/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP"
    }
  }
}
```

Codex equivalent (`~/.codex/config.toml` or this project's `.codex/config.toml`):

```toml
[mcp_servers.Roblox_Studio]
command = "cmd.exe"   # Windows; macOS: "/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP"
args = ["/c", "cd /d %LOCALAPPDATA%\\Roblox && .\\mcp.bat"]
```

Or via CLI: `claude mcp add Roblox_Studio -- <command>` /
`codex mcp add Roblox_Studio -- <command>` (on Windows the command is
`cmd.exe /c "cd /d %LOCALAPPDATA%\Roblox && .\mcp.bat"`).

## 3. Verify

1. **Restart the AI client** after registering (servers load at session start; in a new
   Codex/ChatGPT thread just say *"continue Roblox setup"*).
2. Keep **Roblox Studio open with a place loaded** and the switch in step 1 on.
3. Ask the assistant: **“list my open Roblox Studio windows.”**
   It should call `list_roblox_studios` and name your place. Then try a read-only request:
   *“What's in ServerScriptService?”* or *“Read the Output.”*
4. Cross-check both ends: green indicator in Studio's MCP pane, and `claude mcp list` /
   `codex mcp list` showing `Roblox_Studio` connected (Claude Code: `/mcp` in-session).

Every tool call takes a `studio_id` from `list_roblox_studios` — with several Studio windows
open, the assistant must target the right one. Have it confirm the place name before it
changes anything.

## What the assistant can do (tool overview)

Tool names come from your Studio version's live list — trust that over any doc.
Typical groups: `list_roblox_studios`, `get_studio_state`; explore via `search_game_tree`,
`inspect_instance`, `script_search`, `script_grep`, `script_read`; edit via `multi_edit` and
run code via `execute_luau` (Edit / Server / Client DataModel); playtest via
`start_stop_play`, `get_console_output`, `screen_capture`, `character_navigation`,
keyboard/mouse input; assets via `search_asset`, `insert_asset`, generation tools;
knowledge via `skill` / `list_skills` (Roblox-authored skills built into Studio) and
`http_get` (Roblox docs only). The `roblox-studio-mcp` skill in `.claude/skills` is a
detailed reference for working this way.

## Permissions & safety

- **Save or publish a version of your place first.** The assistant edits your open place
  directly; not every change can be undone in Studio.
- Studio-side **MCP Permissions** (bottom-right MCP status, or Assistant settings;
  per user and per game: Safe / Balanced / Full access / Custom) gate what external clients
  may do. Only you can raise them — an assistant asking you to enable a scope is normal;
  it should never work around a denial.
- Review scripts/models an assistant inserted before publishing, especially anything from
  the Creator Store. Keep approvals on for code-execution tools.
- Never give an assistant your Roblox password or cookie — sign in to Studio yourself.
  The official `roblox-get-started` skill (installed here) follows the same rule.

## Duplicate tools?

If Studio tools appear twice, the server is registered twice (e.g. Quick Connect **and**
this repo's config, or the official plugin **and** a manual entry). Keep one per client:

- Claude Code: `claude mcp list`, then `claude mcp remove Roblox_Studio` if a non-plugin
  Studio entry duplicates `plugin:roblox-studio:<os>` (the other OS entry showing “failed”
  is expected with the official plugin). Start a new session afterwards.
- Codex: `codex mcp list`; keep `Roblox_Studio`, `codex mcp remove <other-name>`.
- ChatGPT desktop: **Settings → MCP servers**, delete the duplicate.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `npm run mcp:check` says binary not found | Install/update Roblox Studio; confirm the path it printed exists (`%LOCALAPPDATA%\Roblox\mcp.bat` on Windows, `/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP` on macOS). Non-standard install: `ROBLOX_STUDIO_MCP_PATH=...` or `--studio-mcp-path=...` |
| Client shows server failed / tools missing | Restart **both** Studio and the client (configs load at startup). Check the config is valid JSON — a missing comma breaks the whole file. On Claude Code, `/mcp` shows the exact error |
| Server connected, `list_roblox_studios` returns empty | No place is open, or **Enable Studio as MCP server** is off. Open a place (Assistant panel only appears then) and re-check the switch |
| Tools exist in one client but not another | Each client needs its own registration (step 2) and a restart/new session |
| Wrong place gets edited | Multiple Studio instances: the assistant must pick by `studio_id` from `list_roblox_studios` and confirm the place name with you before mutating |
| Portable launcher fails but binary exists | `node` may be missing from the client's PATH — run `npm run mcp:setup` to register the binary directly instead |
| Running on Linux | Studio doesn't run on Linux, so no local MCP connection is possible from this machine. Write/plan Luau here (skills still apply; Rojo sync works), and use a Windows/Mac machine for live Studio work |
| Permission/403 errors from a tool | Enable the needed scope under Studio's MCP Permissions for that game, or approve the assistant's permission-change request in Studio |

## The skills

Installed project-locally (start a **new** agent session to pick them up):

- `.claude/skills/` — Claude Code
- `.agents/skills/` — Codex, Cursor, Gemini CLI, Copilot, OpenCode, and other Agent-Skills clients

31 skills: Roblox's official `roblox-get-started` (guided Studio connection/setup) plus the
23 from [EL4CTEO/roblox-skills](https://github.com/EL4CTEO/roblox-skills), plus targeted
builder skills — `roblox-3d-model`, `roblox-map`, `roblox-texture-gen` (SyphoDev),
`studify` (RoClicks), and `roblox-vfx`, `roblox-gamepasses`, `roblox-audit` (nonlooped)
(Luau, architecture, networking, security, code review, DataStores, monetization,
analytics/liveops, Open Cloud, game systems, characters/animation, NPC AI, physics, input,
UI, audio, world building, text chat, performance, teleport/matchmaking, testing, tooling,
Studio MCP). Pinned sources/commits and licenses: [../THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md).

Refresh the EL4CTEO pack with:

```bash
npx skills add EL4CTEO/roblox-skills -a claude-code -a codex -a cursor -y
```

Roblox's official plugin (alternative/complement — same built-in server; don't double-register):

```bash
# Claude Code:  /plugin → search "Roblox Studio" → install
codex plugin marketplace add Roblox/roblox-studio-agent-plugin   # then /plugins → install Roblox Studio → /new
```

Studio's own built-in skills update with Studio itself and are read live via the MCP
`skill` / `list_skills` tools.
