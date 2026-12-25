# MCP results (your PC → cloud agent)

One `<id>.result.json` per processed queue request, committed and pushed by
`scripts/roblox-mcp-bridge.mjs` so the cloud agent can read it next turn:

```json
{
  "id": "0001-ping",
  "tool": "list_roblox_studios",
  "status": "ok | tool_error | error",
  "requested_by": "arena-agent",
  "note": "...",
  "result": { "content": [{ "type": "text", "text": "..." }] },
  "finished_at": "2026-12-25T..."
}
```

⚠️ Results can contain your place's script source, structure, and Output —
they live in this branch's git history. Treat this repo/branch as you would
the place itself: private repo, trusted collaborators only, and never queue
a call that prints secrets/tokens.
