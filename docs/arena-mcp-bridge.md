# Cloud agent → local Roblox Studio: the Git-queue MCP bridge

Roblox Studio's MCP server is a **local stdio process** (see
[roblox-mcp-setup.md](roblox-mcp-setup.md)). A cloud/sandbox agent such as
Arena cannot reach it directly: it runs on a separate Linux machine, has no
Roblox connector, and cannot add arbitrary remote MCP servers in-session.
This doc describes the bridge that works anyway, plus the standard
alternative for clients that *do* support remote MCP connectors.

## The loop

```
┌────────────────────────────┐        git push         ┌────────────────────────────┐
│ Cloud agent (Arena, ...)   │ ──────────────────────► │ GitHub branch              │
│ writes .arena-mcp/queue/   │   .arena-mcp/queue/*.json│ (this repo)               │
│ <id>.json, commits, pushes │                         └─────────────┬──────────────┘
└────────────────────────────┘                                       │ git pull
┌────────────────────────────┐                                       ▼
│ Cloud agent reads          │        git push        ┌────────────────────────────┐
│ .arena-mcp/results/*.json  │ ◄──────────────────────│ Your PC: bridge script   │
│ next turn and continues    │   results committed    │ approves → calls Studio    │
└────────────────────────────┘                        │ MCP (stdio) → result file│
                                                    └────────────────────────────┘
```

Nothing listens on the network and no port is exposed. The local half is
`scripts/roblox-mcp-bridge.mjs` (zero dependencies; it speaks MCP's
newline-delimited JSON-RPC over stdio to the binary resolved by
`tools/roblox-studio-mcp.mjs`).

### Why not the supergateway/tunnel route here?

Turning stdio into Streamable HTTP (e.g. `supergateway --stdio "..." --outputTransport streamableHttp --apiKey <secret>`)
behind an HTTPS tunnel **does** work for AI clients with remote-MCP
connectors (Claude custom connectors, ChatGPT) — those connect from their
cloud to your public URL. It does **not** work for the Arena agent in this
setup: Arena exposes no custom-remote-MCP connector tool, and its sandbox
egress is limited to GitHub/npm/PyPI, so it could not reach the tunnel
anyway. The Git queue uses exactly the network path Arena already has,
keeps an auditable history, and needs no public exposure. If you later use
claude.ai/ChatGPT connectors, supergateway + a tunnel with `--apiKey` (and
ideally OAuth/Cloudflare Access in front) is the way — see
[roblox-mcp-setup.md](roblox-mcp-setup.md) for the direct binary commands it
would wrap. Consider the risk either way: whoever can call that endpoint
can run Luau in your open place.

## Security model (read before running)

- **Who can queue:** anyone with push access to this branch. Treat branch
  push access exactly like “can run Luau in my open Studio place”, because
  that is literally what a queued `execute_luau` does.
- **Approval by default:** each request prints tool + arguments and waits
  for `[y/N/a]` in your terminal (`y` = this one, `a` = approve-all for the
  rest of this bridge run, then the prompt stops appearing). Starting with
  `--yes` / `--approve-all` (or `npm run bridge:auto`) skips prompts from
  the first request. Only use auto-approve on a repo/branch you fully
  trust: anyone with push access can then run tools (including
  `execute_luau`) in your open place without you seeing a prompt. Restart
  the bridge without the flag (or without pressing `a`) to prompt again.
- **Tool allowlist:** `--allow=list_roblox_studios,script_read,...` rejects
  every other tool before approval. Start read-only while testing.
- **Results are committed:** script contents, DataModel details, and Output
  can land in git history. Private repo, trusted collaborators, and never
  queue a call that prints secrets.
- The bridge only polls while you run it, with Studio open and its MCP
  switch on. Ctrl+C stops it. Studio's own **MCP Permissions** still apply.

## On your PC (Windows/macOS)

Prereqs: Node ≥ 18, Roblox Studio open with a place, **Enable Studio as MCP
server** on (Assistant → … → Settings → MCP Servers).

```bash
git checkout arena/80ffa9a0-zyronsmp-store    # the branch the agent pushes to
git pull
npm run bridge:check                          # handshake + list Studio's tools
npm run bridge:once                           # process queued requests now (prompt per request)
# or leave it running:
npm run bridge                                # watch mode: pull → prompt → run → commit+push result
```

There's already a queued smoke test to try (`0001-ping` →
`list_roblox_studios`, read-only): after the first successful run,
`.arena-mcp/results/0001-ping.result.json` will name your open place(s) and
their `studio_id`s — the agent uses that id in every later call.

Useful flags: `--yes`/`--approve-all` (or answering `a` at a prompt),
`npm run bridge:auto`, `--allow=a,b`, `--no-push` (results stay local),
`--interval=5` (poll seconds), `--timeout=30` (per-call seconds; raise for
asset generation), `--studio-mcp-path=...` (non-standard Studio install).

## Request / result format

Queue (`.arena-mcp/queue/<id>.json`; id = filename, `[A-Za-z0-9._-]`,
never reused — once a result exists the bridge skips that id):

```json
{
  "tool": "execute_luau",
  "arguments": {
    "code": "print(game.ServerScriptService.Main)",
    "datamodel_type": "Edit",
    "studio_id": "<from 0001-ping result>"
  },
  "requested_by": "arena-agent",
  "note": "inspect the Main script"
}
```

Result (`.arena-mcp/results/<id>.result.json`):
`{ id, tool, status: "ok" | "tool_error" | "error", requested_by, note,
result | error, finished_at }` — `tool_error` means the tool ran but
returned an error (see `result.content`); `error` means the bridge itself
could not run it (bad JSON, not allowlisted, MCP failure/timeout).

## For the cloud agent (Arena side)

1. `git pull` / fetch the branch; read any `.arena-mcp/results/*.result.json`
   newer than your last turn.
2. To call a tool: write `.arena-mcp/queue/<next-id>.json`, commit, push.
   First call should be `list_roblox_studios` to get `studio_id`s; include
   the chosen `studio_id` in every later call's `arguments`.
3. Tell the user which id(s) you queued and what they do; then end the turn.
   The user runs the bridge (they see and approve each call), and the result
   arrives by git. Latency is one human + poll cycle per batch — queue
   several independent read-only calls at once to save round-trips.
4. Never queue calls that print credentials/secrets, and default to
   read-only tools until the user confirms writes are welcome.

## Troubleshooting

| Symptom | Fix |
| --- | --- |
| `bridge:check` says MCP binary not found / not connected | Studio must be open with a place **and** “Enable Studio as MCP server” on. Run `npm run mcp:check` for the detailed diagnosis |
| Request stays “pending approval” | The bridge needs a terminal to prompt (or `--yes`). `--once` in a non-terminal script will skip prompting and leave requests pending by design |
| Bridge says working tree dirty, queue never updates | Commit/stash your local changes so the bridge can `git pull --ff-only` safely; it never clothespins uncommitted work |
| Result `status: "error"` with timeout | Raise `--timeout` (asset generation and playtests can be slow); check Studio/Output for the real error |
| Result `status: "tool_error"` | The call reached Studio and failed there — the error text is in `result.content`. Fix the arguments (usually a wrong/missing `studio_id`) and queue a **new** id |
| Push failed after processing | Results are saved/committed locally; the bridge prints the git error. Fix credentials/branch, then `git push` manually — the agent reads results from the branch |
| Wrong Studio instance used | Multiple Studio windows: re-run `list_roblox_studios` and pass the intended `studio_id` explicitly |
