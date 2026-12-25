#!/usr/bin/env node
/**
 * Git-queue bridge: let a cloud agent (e.g. Arena) drive Roblox Studio's
 * built-in MCP server without exposing anything to the internet.
 *
 * How it works:
 *   1. The cloud agent commits a request file to `.arena-mcp/queue/<id>.json`
 *      and pushes this branch (GitHub is reachable from cloud sandboxes).
 *   2. THIS script, running on your Windows/macOS PC next to Studio, polls
 *      the queue, shows you each request, and — after you approve — calls
 *      the tool on Studio's local MCP server (stdio, via
 *      tools/roblox-studio-mcp.mjs).
 *   3. The result is written to `.arena-mcp/results/<id>.result.json`,
 *      committed and pushed so the cloud agent can read it next turn.
 *
 * It only runs while you run it, with Studio open. Nothing listens on the
 * network. Anyone who can push to this repo/branch can queue requests, so
 * the default is an interactive [y/N/a] approval per request ("a" =
 * approve-all for the rest of this run only) — use `--yes`/`--approve-all`
 * only on a repo/branch you fully trust, and `--allow=tool1,tool2` to
 * restrict which tools may run at all. See docs/arena-mcp-bridge.md.
 *
 * Usage:
 *   node scripts/roblox-mcp-bridge.mjs --check     handshake + list tools, exit
 *   node scripts/roblox-mcp-bridge.mjs --once      process pending requests, exit
 *   node scripts/roblox-mcp-bridge.mjs             watch mode (poll + process)
 *   npm run bridge:check / bridge:once / bridge   same via package.json
 *
 * Options:
 *   --yes, --approve-all     auto-approve queued requests (no prompt);
 *                            at a prompt, answering "a" does the same for
 *                            the rest of this run only
 *   --allow=a,b,c            only these MCP tools may run
 *   --no-push                write results locally, don't commit/push them
 *   --interval=5             watch-mode poll interval, seconds (default 5)
 *   --timeout=30             per-request MCP timeout, seconds (default 30)
 *   --project-dir=PATH       repo root (default: parent of scripts/)
 *   --studio-mcp-path=PATH   StudioMCP binary override (or env ROBLOX_STUDIO_MCP_PATH)
 */
import { spawn, execFile } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import readline from 'node:readline';
import { fileURLToPath } from 'node:url';
import { resolveStudioMcp, DOCS_URL } from '../tools/roblox-studio-mcp.mjs';

// ---------------------------------------------------------------------------
// Minimal MCP client over stdio (newline-delimited JSON-RPC 2.0, no deps)
// ---------------------------------------------------------------------------
class McpStdioClient {
  constructor(command, args, { timeoutMs = 30_000 } = {}) {
    this.command = command;
    this.args = args;
    this.timeoutMs = timeoutMs;
    this.child = null;
    this.buffer = '';
    this.pending = new Map();
    this.nextId = 1;
  }

  async start() {
    if (this.child) return;
    this.child = spawn(this.command, this.args, { stdio: ['pipe', 'pipe', 'inherit'] });
    this.buffer = '';
    this.child.stdout.setEncoding('utf8');
    this.child.stdout.on('data', (chunk) => this.onData(chunk));
    this.child.on('error', (err) => this.failAll(new Error(`Failed to start MCP server: ${err.message}`)));
    this.child.on('exit', (code, signal) => {
      this.child = null;
      this.failAll(new Error(`Studio MCP server exited early (code=${code}, signal=${signal})`));
    });
    await this.request('initialize', {
      protocolVersion: '2025-03-26',
      capabilities: {},
      clientInfo: { name: 'zyronsmp-arena-bridge', version: '0.1.0' },
    });
    this.notify('notifications/initialized', {});
  }

  failAll(err) {
    for (const p of this.pending.values()) {
      clearTimeout(p.timer);
      p.reject(err);
    }
    this.pending.clear();
  }

  onData(chunk) {
    this.buffer += chunk;
    let idx;
    while ((idx = this.buffer.indexOf('\n')) >= 0) {
      const line = this.buffer.slice(0, idx).trim();
      this.buffer = this.buffer.slice(idx + 1);
      if (!line) continue;
      let msg;
      try {
        msg = JSON.parse(line);
      } catch {
        console.error(`[bridge] ignoring non-JSON output from MCP server: ${line.slice(0, 200)}`);
        continue;
      }
      if (msg.id !== undefined && this.pending.has(msg.id)) {
        const p = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        clearTimeout(p.timer);
        if (msg.error) p.reject(new Error(`MCP error ${msg.error.code}: ${msg.error.message}`));
        else p.resolve(msg.result);
      }
      // Notifications (no id / unknown id) are ignored.
    }
  }

  notify(method, params) {
    this.child?.stdin.write(JSON.stringify({ jsonrpc: '2.0', method, params }) + '\n');
  }

  request(method, params) {
    if (!this.child) return Promise.reject(new Error('MCP server is not running'));
    const id = this.nextId++;
    return new Promise((resolvePromise, rejectPromise) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        rejectPromise(new Error(`MCP request "${method}" timed out after ${this.timeoutMs}ms`));
      }, this.timeoutMs);
      this.pending.set(id, { resolve: resolvePromise, reject: rejectPromise, timer });
      this.child.stdin.write(JSON.stringify({ jsonrpc: '2.0', id, method, params }) + '\n');
    });
  }

  async listTools() {
    await this.start();
    return this.request('tools/list', {});
  }

  async callTool(name, args) {
    await this.start();
    return this.request('tools/call', { name, arguments: args ?? {} });
  }

  close() {
    if (this.child) {
      this.child.stdin.end();
      this.child.kill();
      this.child = null;
    }
    this.failAll(new Error('Bridge shutting down'));
  }
}

// ---------------------------------------------------------------------------
// Queue processing
// ---------------------------------------------------------------------------
const ID_RE = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

// Meta tool name: handled by the bridge itself (never sent to Studio). Returning
// the server's full tools/list lets the requesting agent learn exact argument
// names/schemas for tools it has not called yet (e.g. generate_mesh).
const META_LIST_TOOLS = '__list_tools';

function isPlainObject(v) {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

function writeResult(resultsDir, result) {
  writeFileSync(join(resultsDir, `${result.id}.result.json`), JSON.stringify(result, null, 2) + '\n');
}

async function processQueue({ queueDir, resultsDir, client, opts, ask }) {
  mkdirSync(queueDir, { recursive: true });
  mkdirSync(resultsDir, { recursive: true });
  const processed = [];
  const skipped = [];
  const files = readdirSync(queueDir).filter((f) => f.endsWith('.json')).sort();

  for (const file of files) {
    const id = file.slice(0, -'.json'.length);
    if (!ID_RE.test(id)) {
      console.error(`[bridge] skipping ${file}: id must match ${ID_RE}`);
      skipped.push(id);
      continue;
    }
    if (existsSync(join(resultsDir, `${id}.result.json`))) {
      skipped.push(id); // already done
      continue;
    }

    const finish = (result) => {
      writeResult(resultsDir, result);
      processed.push(id);
      console.log(`[bridge] ${result.id}: ${result.status}`);
    };

    let req;
    try {
      req = JSON.parse(readFileSync(join(queueDir, file), 'utf8'));
    } catch (err) {
      finish({ id, status: 'error', error: `Invalid JSON in queue file: ${err.message}`, finished_at: new Date().toISOString() });
      continue;
    }
    if (!isPlainObject(req) || typeof req.tool !== 'string' || !req.tool.trim()) {
      finish({ id, status: 'error', error: 'Request must be an object with a non-empty "tool" string', finished_at: new Date().toISOString() });
      continue;
    }
    if (req.arguments !== undefined && !isPlainObject(req.arguments)) {
      finish({ id, tool: req.tool, status: 'error', error: '"arguments" must be an object', finished_at: new Date().toISOString() });
      continue;
    }
    if (opts.allow && !opts.allow.has(req.tool)) {
      finish({ id, tool: req.tool, status: 'error', error: `Tool "${req.tool}" is not in this bridge's --allow list`, finished_at: new Date().toISOString() });
      continue;
    }

    const summary = `${req.tool}(${JSON.stringify(req.arguments ?? {})})${req.note ? ` — ${req.note}` : ''}`;
    let approved = opts.yes;
    if (!approved) {
      if (!ask) {
        console.log(`[bridge] ${id} pending approval: run in a terminal to approve, or restart with --yes/--approve-all. Request: ${summary}`);
        skipped.push(id);
        continue;
      }
      const answer = await ask(`[bridge] Approve MCP call ${summary}? [y/N/a=all remaining this run] `);
      if (answer === 'all') {
        opts.yes = true; // auto-approve everything else in this bridge run
        approved = true;
        console.log('[bridge] Auto-approve ON for the rest of this run (you pressed "a"). Restart the bridge without it to prompt per request again.');
      } else {
        approved = answer === 'yes';
      }
    }

    try {
      const result = req.tool === META_LIST_TOOLS ? await client.listTools() : await client.callTool(req.tool, req.arguments ?? {});
      finish({
        id,
        tool: req.tool,
        status: result?.isError ? 'tool_error' : 'ok',
        requested_by: req.requested_by ?? null,
        note: req.note ?? null,
        result,
        finished_at: new Date().toISOString(),
      });
    } catch (err) {
      finish({ id, tool: req.tool, status: 'error', error: err.message, finished_at: new Date().toISOString() });
    }
  }
  return { processed, skipped };
}

// ---------------------------------------------------------------------------
// Git sync (results must get back to GitHub for the cloud agent to read)
// ---------------------------------------------------------------------------
function git(args, cwd) {
  return new Promise((resolvePromise) => {
    execFile('git', args, { cwd }, (err, stdout, stderr) => {
      resolvePromise({ ok: !err, stdout: stdout ?? '', stderr: stderr ?? '' });
    });
  });
}

async function pullIfClean(projectDir) {
  const status = await git(['status', '--porcelain'], projectDir);
  if (!status.ok) return; // not a git repo: local-only mode
  if (status.stdout.trim()) {
    console.log('[bridge] working tree has uncommitted changes — skipping pull (commit/stash to sync queue).');
    return;
  }
  const pull = await git(['pull', '--ff-only'], projectDir);
  if (!pull.ok) console.error(`[bridge] git pull failed (continuing locally): ${pull.stderr.trim()}`);
}

async function commitAndPushResults(projectDir, processedIds, opts) {
  if (opts.noPush) {
    console.log('[bridge] --no-push: results written locally only.');
    return;
  }
  const add = await git(['add', '--', '.arena-mcp/results'], projectDir);
  if (!add.ok) {
    console.error('[bridge] not a git repo (or git missing) — results stay local. Commit & push them yourself if your agent is in the cloud.');
    return;
  }
  const staged = await git(['diff', '--cached', '--quiet'], projectDir);
  if (staged.ok) return; // exit 0 = nothing staged
  const commit = await git(['commit', '--only', '-m', `mcp-bridge: result(s) for ${processedIds.join(', ')}`, '--', '.arena-mcp/results'], projectDir);
  if (!commit.ok) {
    console.error(`[bridge] commit failed: ${commit.stderr.trim()}\n[bridge] Results are saved locally; commit & push .arena-mcp/results yourself.`);
    return;
  }
  const push = await git(['push'], projectDir);
  if (push.ok) console.log(`[bridge] pushed result(s): ${processedIds.join(', ')}`);
  else console.error(`[bridge] push failed: ${push.stderr.trim()}\n[bridge] Results are committed locally; run git push yourself.`);
}

// ---------------------------------------------------------------------------
// CLI
// ---------------------------------------------------------------------------
function parseArgs(argv) {
  const opts = { check: false, once: false, yes: false, noPush: false, allow: null, interval: 5, timeout: 30, projectDir: null, studioMcpPath: null };
  for (const arg of argv) {
    if (arg === '--check') opts.check = true;
    else if (arg === '--once') opts.once = true;
    else if (arg === '--yes' || arg === '--approve-all' || arg === '--auto-approve-all') opts.yes = true;
    else if (arg === '--no-push') opts.noPush = true;
    else if (arg === '--help' || arg === '-h') opts.help = true;
    else if (arg.startsWith('--allow=')) opts.allow = new Set(arg.slice('--allow='.length).split(',').map((s) => s.trim()).filter(Boolean));
    else if (arg.startsWith('--interval=')) opts.interval = Math.max(1, Number(arg.slice('--interval='.length)) || 5);
    else if (arg.startsWith('--timeout=')) opts.timeout = Math.max(1, Number(arg.slice('--timeout='.length)) || 30);
    else if (arg.startsWith('--project-dir=')) opts.projectDir = arg.slice('--project-dir='.length);
    else if (arg.startsWith('--studio-mcp-path=')) opts.studioMcpPath = arg.slice('--studio-mcp-path='.length);
    else throw new Error(`Unknown argument: ${arg} (see --help)`);
  }
  return opts;
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  if (opts.help) {
    console.log('Usage: node scripts/roblox-mcp-bridge.mjs [--check|--once] [--yes|--approve-all] [--allow=a,b] [--no-push] [--interval=5] [--timeout=30]');
    return;
  }
  const scriptDir = dirname(fileURLToPath(import.meta.url));
  const projectDir = opts.projectDir ? resolve(opts.projectDir) : resolve(scriptDir, '..');
  const queueDir = join(projectDir, '.arena-mcp', 'queue');
  const resultsDir = join(projectDir, '.arena-mcp', 'results');

  const env = { ...process.env };
  if (opts.studioMcpPath) env.ROBLOX_STUDIO_MCP_PATH = opts.studioMcpPath;
  const resolved = resolveStudioMcp(env, process.platform);
  if (resolved.error) {
    console.error(`[bridge] Cannot reach Roblox Studio's MCP server:\n  ${resolved.error}`);
    process.exit(1);
  }

  const client = new McpStdioClient(resolved.command, resolved.args, { timeoutMs: opts.timeout * 1000 });

  // Interactive approval only on a TTY (watch/once run from a terminal).
  let ask = null;
  let rl = null;
  if (process.stdin.isTTY) {
    rl = readline.createInterface({ input: process.stdin, output: process.stdout });
    ask = (prompt) => new Promise((res) => rl.question(prompt, (answer) => {
      const a = answer.trim().toLowerCase();
      res(/^a(ll)?$/.test(a) ? 'all' : /^y(es)?$/.test(a) ? 'yes' : 'no');
    }));
  }

  const cleanup = () => {
    client.close();
    rl?.close();
  };
  process.on('SIGINT', () => {
    console.log('\n[bridge] stopping.');
    cleanup();
    process.exit(0);
  });
  process.on('SIGTERM', () => {
    cleanup();
    process.exit(0);
  });

  try {
    if (opts.check) {
      const { tools } = await client.listTools();
      console.log(`[bridge] Connected to Studio MCP server. ${tools.length} tools available:`);
      for (const tool of tools) console.log(`  - ${tool.name}`);
      return;
    }

    if (opts.once) {
      const { processed, skipped } = await processQueue({ queueDir, resultsDir, client, opts, ask });
      if (processed.length) await commitAndPushResults(projectDir, processed, opts);
      console.log(`[bridge] done. processed: ${processed.join(', ') || '(none)'}; skipped: ${skipped.join(', ') || '(none)'}`);
      return;
    }

    console.log(`[bridge] watching ${queueDir} every ${opts.interval}s. Ctrl+C to stop. ${opts.yes ? 'Auto-approve ON (--yes).' : 'Each request asks for approval.'}`);
    for (;;) {
      await pullIfClean(projectDir);
      const { processed } = await processQueue({ queueDir, resultsDir, client, opts, ask });
      if (processed.length) await commitAndPushResults(projectDir, processed, opts);
      await sleep(opts.interval * 1000);
    }
  } finally {
    if (opts.check || opts.once) cleanup();
  }
}

main().catch((err) => {
  console.error(`[bridge] ${err.message}`);
  console.error(`[bridge] Docs: ${DOCS_URL} and docs/arena-mcp-bridge.md`);
  process.exit(1);
});
