import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const repoRoot = resolveTestRoot();
const BRIDGE = join(repoRoot, 'scripts', 'roblox-mcp-bridge.mjs');
const FAKE_MCP = join(repoRoot, 'tools', '__fixtures__', 'fake-studio-mcp.mjs');

function resolveTestRoot() {
  return dirname(dirname(fileURLToPath(import.meta.url)));
}

function makeProject() {
  const dir = mkdtempSync(join(tmpdir(), 'zyron-bridge-test-'));
  mkdirSync(join(dir, '.arena-mcp', 'queue'), { recursive: true });
  mkdirSync(join(dir, '.arena-mcp', 'results'), { recursive: true });
  return dir;
}

function runBridge(args, projectDir) {
  return new Promise((resolvePromise) => {
    execFile(
      process.execPath,
      [BRIDGE, ...args, `--project-dir=${projectDir}`, '--no-push'],
      {
        env: { ...process.env, ROBLOX_STUDIO_MCP_PATH: FAKE_MCP },
        stdio: ['ignore', 'pipe', 'pipe'], // non-TTY stdin, closed immediately
      },
      (err, stdout, stderr) => {
        resolvePromise({ code: err ? (err.code ?? 1) : 0, stdout, stderr });
      },
    );
  });
}

function queue(projectDir, id, content) {
  const text = typeof content === 'string' ? content : JSON.stringify(content);
  writeFileSync(join(projectDir, '.arena-mcp', 'queue', `${id}.json`), text);
}

function readResult(projectDir, id) {
  return JSON.parse(readFileSync(join(projectDir, '.arena-mcp', 'results', `${id}.result.json`), 'utf8'));
}

test('--check handshakes with the MCP server and lists tools', async () => {
  const dir = makeProject();
  const run = await runBridge(['--check'], dir);
  assert.equal(run.code, 0, run.stderr);
  assert.match(run.stdout, /Connected to Studio MCP server/);
  assert.match(run.stdout, /list_roblox_studios/);
  assert.match(run.stdout, /execute_luau/);
});

test('--once --yes executes a queued tool call and writes the result', async () => {
  const dir = makeProject();
  queue(dir, '0001-ping', { tool: 'list_roblox_studios', arguments: {}, requested_by: 'test' });
  const run = await runBridge(['--once', '--yes'], dir);
  assert.equal(run.code, 0, `${run.stdout}\n${run.stderr}`);
  const result = readResult(dir, '0001-ping');
  assert.equal(result.status, 'ok');
  assert.equal(result.tool, 'list_roblox_studios');
  assert.match(result.result.content[0].text, /FakePlace/);
});

test('without --yes and without a TTY, requests stay pending (no result file)', async () => {
  const dir = makeProject();
  queue(dir, '0002-needs-approval', { tool: 'list_roblox_studios', arguments: {} });
  const run = await runBridge(['--once'], dir);
  assert.equal(run.code, 0, `${run.stdout}\n${run.stderr}`);
  assert.equal(existsSync(join(dir, '.arena-mcp', 'results', '0002-needs-approval.result.json')), false);
  assert.match(run.stdout, /pending approval/);
});

test('invalid requests produce error results instead of crashing', async () => {
  const dir = makeProject();
  queue(dir, '0003-bad-json', '{ not json');
  queue(dir, '0004-no-tool', { arguments: {} });
  const run = await runBridge(['--once', '--yes'], dir);
  assert.equal(run.code, 0, `${run.stdout}\n${run.stderr}`);
  assert.equal(readResult(dir, '0003-bad-json').status, 'error');
  assert.match(readResult(dir, '0003-bad-json').error, /Invalid JSON/);
  assert.equal(readResult(dir, '0004-no-tool').status, 'error');
  assert.match(readResult(dir, '0004-no-tool').error, /non-empty "tool"/);
});

test('--allow restricts which tools may run', async () => {
  const dir = makeProject();
  queue(dir, '0005-luau', {
    tool: 'execute_luau',
    arguments: { code: 'print(1)', datamodel_type: 'Edit', studio_id: 'fake-123' },
  });
  const run = await runBridge(['--once', '--yes', '--allow=list_roblox_studios'], dir);
  assert.equal(run.code, 0, `${run.stdout}\n${run.stderr}`);
  const result = readResult(dir, '0005-luau');
  assert.equal(result.status, 'error');
  assert.match(result.error, /--allow list/);
});

test('already-processed requests are not re-run', async () => {
  const dir = makeProject();
  queue(dir, '0006-once', { tool: 'list_roblox_studios', arguments: {} });
  await runBridge(['--once', '--yes'], dir);
  const first = readResult(dir, '0006-once');
  const second = await runBridge(['--once', '--yes'], dir);
  assert.equal(second.code, 0, `${second.stdout}\n${second.stderr}`);
  assert.deepEqual(readResult(dir, '0006-once'), first);
});

test('--approve-all is an alias for --yes (auto-approves without a TTY)', async () => {
  const dir = makeProject();
  queue(dir, '0007-alias', { tool: 'list_roblox_studios', arguments: {} });
  queue(dir, '0008-alias', { tool: 'list_roblox_studios', arguments: {} });
  const run = await runBridge(['--once', '--approve-all'], dir);
  assert.equal(run.code, 0, `${run.stdout}\n${run.stderr}`);
  assert.equal(readResult(dir, '0007-alias').status, 'ok');
  assert.equal(readResult(dir, '0008-alias').status, 'ok');
});

test('__list_tools meta-request returns the full tools/list schemas', async () => {
  const dir = makeProject();
  queue(dir, '0009-list-tools', { tool: '__list_tools', arguments: {}, requested_by: 'test' });
  const run = await runBridge(['--once', '--yes'], dir);
  assert.equal(run.code, 0, `${run.stdout}\n${run.stderr}`);
  const result = readResult(dir, '0009-list-tools');
  assert.equal(result.status, 'ok');
  assert.equal(result.tool, '__list_tools');
  const names = result.result.tools.map((t) => t.name);
  assert.ok(names.includes('list_roblox_studios'));
  const luau = result.result.tools.find((t) => t.name === 'execute_luau');
  assert.deepEqual(luau.inputSchema.required, ['code', 'datamodel_type', 'studio_id']);
});
