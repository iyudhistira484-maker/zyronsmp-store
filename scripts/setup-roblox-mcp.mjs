#!/usr/bin/env node
/**
 * Register Roblox Studio's built-in MCP server ("Roblox_Studio") with the
 * AI clients configured in this project, using the real Studio binary for
 * your OS (no Node launcher, no third-party server):
 *
 *   .mcp.json                  Claude Code (project scope)
 *   .cursor/mcp.json           Cursor
 *   .vscode/mcp.json           VS Code ("servers" schema)
 *   .gemini/settings.json      Gemini CLI
 *   .codex/config.toml         Codex (project config)
 *   Claude Desktop config      only if that file already exists (backed up)
 *
 * Usage:
 *   node scripts/setup-roblox-mcp.mjs             register (binary must exist)
 *   node scripts/setup-roblox-mcp.mjs --check     report status, change nothing
 *   node scripts/setup-roblox-mcp.mjs --dry-run   show what would be written
 *   npm run mcp:setup  /  npm run mcp:check       same, via package.json
 *
 * Options:
 *   --os=windows|macos|linux     override OS detection (testing/dry-runs)
 *   --studio-mcp-path=PATH       use this StudioMCP binary instead of auto-detect
 *   --project-dir=PATH           project root (default: parent of scripts/)
 *   --no-claude-desktop          skip the Claude Desktop global config
 *
 * Before running this, install Roblox Studio and enable its MCP server:
 * Assistant > ... > Settings > MCP Servers > "Enable Studio as MCP server".
 * This script never downloads Studio and never edits Studio's own settings.
 */
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { homedir } from 'node:os';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { resolveStudioMcp, DOCS_URL, SETUP_URL } from '../tools/roblox-studio-mcp.mjs';

const SERVER_NAME = 'Roblox_Studio';

// ---------- args ----------
function parseArgs(argv) {
  const opts = { check: false, dryRun: false, noClaudeDesktop: false, os: null, studioMcpPath: null, projectDir: null };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--dry-run') opts.dryRun = true;
    else if (arg === '--no-claude-desktop') opts.noClaudeDesktop = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg.startsWith('--os=')) opts.os = arg.slice('--os='.length).toLowerCase();
    else if (arg.startsWith('--studio-mcp-path=')) opts.studioMcpPath = arg.slice('--studio-mcp-path='.length);
    else if (arg.startsWith('--project-dir=')) opts.projectDir = arg.slice('--project-dir='.length);
    else throw new Error(`Unknown argument: ${arg} (see --help)`);
  }
  return opts;
}

function detectOs(opts) {
  if (opts.os) {
    const map = { windows: 'win32', win32: 'win32', macos: 'darwin', mac: 'darwin', darwin: 'darwin', linux: 'linux' };
    if (!map[opts.os]) throw new Error(`Unknown --os value "${opts.os}" (expected windows, macos or linux)`);
    return map[opts.os];
  }
  return process.platform;
}

// ---------- canonical entry per OS ----------
function canonicalEntry(os, resolved) {
  // resolved comes from the launcher resolver (handles overrides).
  if (resolved?.command) return { command: resolved.command, args: resolved.args ?? [] };
  if (os === 'win32') {
    return { command: 'cmd.exe', args: ['/c', 'cd /d %LOCALAPPDATA%\\Roblox && .\\mcp.bat'] };
  }
  if (os === 'darwin') {
    const home = join(homedir(), 'Applications/RobloxStudio.app/Contents/MacOS/StudioMCP');
    const app = '/Applications/RobloxStudio.app/Contents/MacOS/StudioMCP';
    return { command: existsSync(app) ? app : home, args: [] };
  }
  return null; // linux: no Studio binary exists
}

function claudeDesktopConfigPath(os) {
  if (os === 'win32') {
    const appData = process.env.APPDATA;
    return appData ? join(appData, 'Claude', 'claude_desktop_config.json') : null;
  }
  if (os === 'darwin') {
    return join(homedir(), 'Library/Application Support/Claude/claude_desktop_config.json');
  }
  return null;
}

// ---------- file helpers ----------
function readJson(file) {
  if (!existsSync(file)) return {};
  const text = readFileSync(file, 'utf8').trim();
  if (!text) return {};
  return JSON.parse(text); // throws on invalid JSON: caller reports, never overwrites
}

function upsertTomlSection(file, section) {
  const header = `[mcp_servers.${SERVER_NAME}]`;
  const existing = existsSync(file) ? readFileSync(file, 'utf8') : '';
  const lines = existing.split(/\r?\n/);
  const start = lines.findIndex((line) => line.trim() === header);
  if (start === -1) {
    const prefix = existing.trim() ? `${existing.replace(/\s+$/, '')}\n\n` : '# Codex project config. Docs: https://create.roblox.com/docs/studio/mcp\n';
    return prefix + section;
  }
  let end = start + 1;
  while (end < lines.length && !/^\s*\[/.test(lines[end])) end += 1;
  const before = lines.slice(0, start).join('\n').replace(/\s+$/, '');
  const after = lines.slice(end).join('\n').trim();
  return [before, section.trim(), after].filter(Boolean).join('\n\n') + '\n';
}

function tomlString(value) {
  return JSON.stringify(value); // valid TOML basic string for our values
}

function tomlSection(entry) {
  const args = entry.args?.length ? `\nargs = [${entry.args.map(tomlString).join(', ')}]` : '';
  return `[mcp_servers.${SERVER_NAME}]\ncommand = ${tomlString(entry.command)}${args}\n`;
}

// ---------- plan ----------
function buildPlan(projectDir, os, entry, opts) {
  const jsonTargets = [
    { file: join(projectDir, '.mcp.json'), key: 'mcpServers', label: 'Claude Code' },
    { file: join(projectDir, '.cursor', 'mcp.json'), key: 'mcpServers', label: 'Cursor' },
    { file: join(projectDir, '.gemini', 'settings.json'), key: 'mcpServers', label: 'Gemini CLI' },
    { file: join(projectDir, '.vscode', 'mcp.json'), key: 'servers', label: 'VS Code' },
  ];
  const desktopPath = !opts.noClaudeDesktop ? claudeDesktopConfigPath(os) : null;
  if (desktopPath && existsSync(desktopPath)) {
    jsonTargets.push({ file: desktopPath, key: 'mcpServers', label: 'Claude Desktop (global)', backup: true });
  }
  return {
    jsonTargets,
    tomlTarget: { file: join(projectDir, '.codex', 'config.toml'), label: 'Codex' },
    entry,
  };
}

function applyPlan(plan, dryRun) {
  const results = [];
  for (const target of plan.jsonTargets) {
    let data;
    try {
      data = readJson(target.file);
    } catch (err) {
      results.push({ label: target.label, file: target.file, status: `FAILED to parse existing JSON (${err.message}); left untouched — fix it by hand` });
      continue;
    }
    if (typeof data[target.key] !== 'object' || data[target.key] === null) data[target.key] = {};
    data[target.key][SERVER_NAME] = plan.entry;
    const text = JSON.stringify(data, null, 2) + '\n';
    if (dryRun) {
      results.push({ label: target.label, file: target.file, status: 'would write', preview: text });
    } else {
      if (target.backup && existsSync(target.file)) {
        writeFileSync(`${target.file}.bak`, readFileSync(target.file, 'utf8'));
      }
      mkdirSync(dirname(target.file), { recursive: true });
      writeFileSync(target.file, text);
      results.push({ label: target.label, file: target.file, status: target.backup ? 'written (previous file backed up to .bak)' : 'written' });
    }
  }

  const section = tomlSection(plan.entry);
  const tomlText = upsertTomlSection(plan.tomlTarget.file, section);
  if (dryRun) {
    results.push({ label: plan.tomlTarget.label, file: plan.tomlTarget.file, status: 'would write', preview: tomlText });
  } else {
    mkdirSync(dirname(plan.tomlTarget.file), { recursive: true });
    writeFileSync(plan.tomlTarget.file, tomlText);
    results.push({ label: plan.tomlTarget.label, file: plan.tomlTarget.file, status: 'written' });
  }
  return results;
}

// ---------- status ----------
function countSkills(dir) {
  if (!existsSync(dir)) return 0;
  return readdirSync(dir, { withFileTypes: true })
    .filter((entry) => entry.isDirectory())
    .filter((entry) => existsSync(join(dir, entry.name, 'SKILL.md'))).length;
}

function hasServerEntry(file, key) {
  try {
    return Boolean(readJson(file)?.[key]?.[SERVER_NAME]);
  } catch {
    return false;
  }
}

function printCheck(projectDir, os, resolved, plan) {
  console.log('Roblox MCP / skills status');
  console.log('==========================');
  console.log(`OS:                      ${os === 'win32' ? 'Windows' : os === 'darwin' ? 'macOS' : os}`);
  if (resolved.error) {
    console.log(`Studio MCP binary:       NOT FOUND`);
    console.log(`  ${resolved.error.split('\n').join('\n  ')}`);
  } else {
    console.log(`Studio MCP binary:       ${resolved.command} ${resolved.args.join(' ')}`.trim());
  }
  console.log('');
  console.log('MCP client configs ("Roblox_Studio" registered?):');
  for (const target of plan.jsonTargets) {
    console.log(`  ${existsSync(target.file) && hasServerEntry(target.file, target.key) ? 'YES' : 'no '}  ${target.label.padEnd(24)} ${target.file}`);
  }
  const tomlOk = existsSync(plan.tomlTarget.file) && readFileSync(plan.tomlTarget.file, 'utf8').includes(`[mcp_servers.${SERVER_NAME}]`);
  console.log(`  ${tomlOk ? 'YES' : 'no '}  ${plan.tomlTarget.label.padEnd(24)} ${plan.tomlTarget.file}`);
  const desktop = claudeDesktopConfigPath(os);
  if (desktop && !plan.jsonTargets.some((t) => t.file === desktop)) {
    console.log(`  (skip)  Claude Desktop        ${desktop} (file does not exist yet)`);
  }
  console.log('');
  console.log(`Skills (.claude/skills):  ${countSkills(join(projectDir, '.claude', 'skills'))} SKILL.md`);
  console.log(`Skills (.agents/skills):  ${countSkills(join(projectDir, '.agents', 'skills'))} SKILL.md`);
}

// ---------- main ----------
function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: node scripts/setup-roblox-mcp.mjs [--check|--dry-run] [--os=windows|macos] [--studio-mcp-path=PATH] [--project-dir=PATH] [--no-claude-desktop]');
    return;
  }
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const projectDir = opts.projectDir ? resolve(opts.projectDir) : resolve(scriptDir, '..');
  const os = detectOs(opts);

  const env = { ...process.env };
  if (opts.studioMcpPath) env.ROBLOX_STUDIO_MCP_PATH = opts.studioMcpPath;
  // An explicit --studio-mcp-path always resolves concretely; a bare --os
  // override is for dry-runs, so treat the binary check as skipped.
  const resolved = opts.studioMcpPath
    ? resolveStudioMcp(env, os)
    : opts.os
      ? { error: 'forced --os: binary check skipped' }
      : resolveStudioMcp(env, os);
  const binaryFound = !resolved.error;
  const entry = canonicalEntry(os, binaryFound ? resolved : null);
  const plan = buildPlan(projectDir, os, entry ?? { command: '', args: [] }, opts);

  if (opts.check) {
    printCheck(projectDir, os, binaryFound ? resolved : (opts.os ? { error: `not checked (--os=${opts.os} override)` } : resolved), plan);
    process.exit(binaryFound ? 0 : 1);
  }

  if (!entry) {
    console.error(
      `Roblox Studio's MCP server is only available on Windows and macOS; this OS is "${os}".\n` +
      `Install Roblox Studio on a Windows/Mac machine (${SETUP_URL}), enable "Enable Studio as MCP server" ` +
      `in Assistant > ... > Settings > MCP Servers, then run this script there. Docs: ${DOCS_URL}`,
    );
    process.exit(1);
  }

  if (!binaryFound && !opts.dryRun) {
    console.error(`Cannot register the MCP server yet:\n  ${resolved.error}\n`);
    console.error('Nothing was changed. After installing Studio and enabling its MCP server, re-run: npm run mcp:setup');
    process.exit(1);
  }

  if (!binaryFound && opts.dryRun) {
    console.log(`Dry run (--os override or binary not found on this machine). Planned entry:\n  ${JSON.stringify(entry)}\n`);
  }

  const results = applyPlan(plan, opts.dryRun);
  for (const result of results) {
    console.log(`${opts.dryRun ? '[dry-run] ' : ''}${result.label}: ${result.status}`);
    console.log(`           ${result.file}`);
    if (result.preview) console.log(result.preview.split('\n').map((line) => `           ${line}`).join('\n'));
  }
  if (!opts.dryRun) {
    console.log(
      `\nDone. Restart your AI client, open a place in Roblox Studio, and ask the assistant:\n` +
      `  "list my open Roblox Studio windows"\n` +
      `It should name the place you have open (tool: list_roblox_studios). ` +
      `See docs/roblox-mcp-setup.md for verifying each client and troubleshooting.`,
    );
  }
}

try {
  main();
} catch (err) {
  console.error(`setup-roblox-mcp: ${err.message}`);
  process.exit(1);
}
