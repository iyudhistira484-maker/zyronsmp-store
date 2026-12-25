#!/usr/bin/env bash
# Register Roblox Studio's built-in MCP server with this project's AI clients.
# Thin wrapper around setup-roblox-mcp.mjs (same logic as the PowerShell one).
# Usage: scripts/setup-roblox-mcp.sh [--check|--dry-run]
set -euo pipefail
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
exec node "$SCRIPT_DIR/setup-roblox-mcp.mjs" "$@"
