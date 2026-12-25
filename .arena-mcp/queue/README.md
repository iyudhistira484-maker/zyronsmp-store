# MCP request queue (cloud agent → your PC)

A cloud agent (e.g. Arena) commits one request file per MCP tool call here
and pushes the branch. Your PC-side bridge (`scripts/roblox-mcp-bridge.mjs`)
picks each file up, asks you to approve it (unless started with `--yes`),
runs it against Roblox Studio's local MCP server, and commits the result to
`../results/`.

## Request format — `<id>.json`

```json
{
  "tool": "execute_luau",
  "arguments": { "code": "print(game.Name)", "datamodel_type": "Edit", "studio_id": "<from list_roblox_studios>" },
  "requested_by": "arena-agent",
  "note": "why this call is being made"
}
```

- `id` is the filename without `.json` (`[A-Za-z0-9._-]` only). Use increasing
  ids like `0002-...`, `0003-...`; once `<id>.result.json` exists in
  `../results/`, the bridge never re-runs that id — use a new id to retry.
- `arguments` defaults to `{}`. Most Studio tools require `studio_id` from a
  `list_roblox_studios` call first (see `0001-ping.json`).
- Full guide + security model: `docs/arena-mcp-bridge.md`.

⚠️ Anyone who can push to this branch can queue tool calls on the PC running
the bridge. Only run the bridge with Studio open on a machine/repo you trust,
and keep the per-request approval prompt on unless you mean `--yes`.
