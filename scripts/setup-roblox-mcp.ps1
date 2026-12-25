# Register Roblox Studio's built-in MCP server with this project's AI clients.
# Thin wrapper around setup-roblox-mcp.mjs (same logic as the shell one).
# Usage: .\scripts\setup-roblox-mcp.ps1 [--check|--dry-run]
node "$PSScriptRoot\setup-roblox-mcp.mjs" @args
exit $LASTEXITCODE
