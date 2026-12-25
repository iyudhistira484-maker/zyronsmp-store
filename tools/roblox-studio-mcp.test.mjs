import assert from 'node:assert/strict';
import { test } from 'node:test';
import { resolveStudioMcp } from './roblox-studio-mcp.mjs';

test('explicit ROBLOX_STUDIO_MCP_PATH wins on every platform', () => {
  const env = { ROBLOX_STUDIO_MCP_PATH: '/opt/custom/StudioMCP' };
  assert.deepEqual(resolveStudioMcp(env, 'darwin'), { command: '/opt/custom/StudioMCP', args: [] });
  assert.deepEqual(resolveStudioMcp(env, 'linux'), { command: '/opt/custom/StudioMCP', args: [] });
});

test('windows .bat override goes through cmd.exe', () => {
  const env = { ROBLOX_STUDIO_MCP_PATH: 'C:\\Roblox\\mcp.bat' };
  assert.deepEqual(resolveStudioMcp(env, 'win32'), {
    command: 'cmd.exe',
    args: ['/c', 'C:\\Roblox\\mcp.bat'],
  });
});

test('windows without LOCALAPPDATA fails with guidance, not a crash', () => {
  const result = resolveStudioMcp({}, 'win32');
  assert.match(result.error, /LOCALAPPDATA/);
  assert.match(result.error, /create\.roblox\.com\/docs\/studio\/mcp/);
});

test('windows with a missing mcp.bat names the expected path', () => {
  const result = resolveStudioMcp({ LOCALAPPDATA: '/definitely/not/here' }, 'win32');
  assert.match(result.error, /Roblox.*mcp\.bat/);
});

test('linux gets a clear "Studio is Windows/Mac only" error', () => {
  const result = resolveStudioMcp({}, 'linux');
  assert.match(result.error, /only available on Windows and macOS/);
  assert.match(result.error, /linux/);
});
