#!/usr/bin/env node
/**
 * Cross-platform launcher for Roblox Studio's built-in MCP server.
 *
 * Roblox Studio ships the MCP server itself (there is nothing separate to
 * download since March 2026; the old open-source `studio-rust-mcp-server`
 * is archived). This launcher finds the bundled binary for your OS and
 * proxies stdio to it, so one MCP config works on Windows and macOS:
 *
 *   Windows: cmd.exe /c "cd /d %LOCALAPPDATA%\Roblox && .\mcp.bat"
 *            (mcp.bat must run from its own folder)
 *   macOS:   /Applications/RobloxStudio.app/Contents/MacOS/StudioMCP
 *            (or ~/Applications/RobloxStudio.app/...)
 *
 * Override the binary location with ROBLOX_STUDIO_MCP_PATH.
 * Roblox Studio does not run on Linux, so this fails there with a clear
 * message instead of a cryptic spawn error.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export const DOCS_URL = 'https://create.roblox.com/docs/studio/mcp';
export const SETUP_URL = 'https://create.roblox.com/docs/studio/setup';

const INSTALL_HINT =
  `Install the latest Roblox Studio from ${SETUP_URL}, open a place, then in Studio open ` +
  `Assistant > ... > Settings > MCP Servers (older versions: Manage MCP Servers) and turn on ` +
  `"Enable Studio as MCP server". Docs: ${DOCS_URL}`;

/**
 * Resolve how to spawn Studio's MCP server.
 * Returns { command, args } or { error } (human-readable, stderr-safe).
 */
export function resolveStudioMcp(env = process.env, platform = process.platform) {
  const override = env.ROBLOX_STUDIO_MCP_PATH?.trim();
  if (override) {
    // A .bat/.cmd override needs cmd.exe on Windows.
    if (platform === 'win32' && /\.(bat|cmd)$/i.test(override)) {
      return { command: 'cmd.exe', args: ['/c', override] };
    }
    return { command: override, args: [] };
  }

  if (platform === 'win32') {
    const localAppData = env.LOCALAPPDATA;
    if (!localAppData) {
      return { error: `LOCALAPPDATA is not set, so the Roblox Studio MCP server cannot be located. ${INSTALL_HINT}` };
    }
    const batPath = join(localAppData, 'Roblox', 'mcp.bat');
    if (!existsSync(batPath)) {
      return { error: `Roblox Studio MCP server not found at ${batPath}. ${INSTALL_HINT}` };
    }
    // Keep %LOCALAPPDATA% literal: cmd.exe expands it, exactly like Roblox's
    // own plugin config, and mcp.bat must run from its own folder.
    return { command: 'cmd.exe', args: ['/c', 'cd /d %LOCALAPPDATA%\\Roblox && .\\mcp.bat'] };
  }

  if (platform === 'darwin') {
    const candidates = [
      '/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP',
      join(homedir(), 'Applications/RobloxStudio.app/Contents/MacOS/StudioMCP'),
    ];
    const found = candidates.find((candidate) => existsSync(candidate));
    if (!found) {
      return {
        error:
          `Roblox Studio MCP server not found. Looked in:\n  ${candidates.join('\n  ')}\n${INSTALL_HINT}`,
      };
    }
    return { command: found, args: [] };
  }

  return {
    error:
      `Roblox Studio's built-in MCP server is only available on Windows and macOS ` +
      `(this platform: ${platform}). Roblox Studio itself does not run on Linux, so an AI ` +
      `client here cannot connect to a live Studio session. ${INSTALL_HINT}`,
  };
}

function main() {
  const resolved = resolveStudioMcp();
  if (resolved.error) {
    console.error(`[roblox-studio-mcp] ${resolved.error}`);
    process.exit(1);
  }

  const child = spawn(resolved.command, resolved.args, { stdio: 'inherit' });

  child.on('error', (err) => {
    console.error(`[roblox-studio-mcp] Failed to start "${resolved.command}": ${err.message}`);
    console.error(`[roblox-studio-mcp] ${INSTALL_HINT}`);
    process.exit(1);
  });

  child.on('exit', (code, signal) => {
    if (signal) {
      process.kill(process.pid, signal);
      return;
    }
    process.exit(code ?? 1);
  });

  for (const signal of ['SIGINT', 'SIGTERM']) {
    process.on(signal, () => {
      if (!child.killed) child.kill(signal);
    });
  }
}

const isMain = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isMain) main();
