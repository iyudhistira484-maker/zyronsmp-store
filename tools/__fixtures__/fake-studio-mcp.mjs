#!/usr/bin/env node
/**
 * Test fixture: a minimal fake MCP stdio server that mimics the shape of
 * Roblox Studio's built-in MCP server (initialize / tools/list / tools/call,
 * newline-delimited JSON-RPC over stdio). Used by
 * tools/roblox-mcp-bridge.test.mjs so the bridge can be tested end-to-end
 * without Roblox Studio. NOT used in production.
 */
import readline from 'node:readline';

const TOOLS = [
  {
    name: 'list_roblox_studios',
    description: 'Lists the connected Roblox Studio instances (fake).',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'execute_luau',
    description: 'Executes Luau code in Roblox Studio (fake).',
    inputSchema: {
      type: 'object',
      properties: {
        code: { type: 'string' },
        datamodel_type: { type: 'string', enum: ['Edit', 'Server', 'Client'] },
        studio_id: { type: 'string' },
      },
      required: ['code', 'datamodel_type', 'studio_id'],
    },
  },
];

function send(obj) {
  process.stdout.write(JSON.stringify(obj) + '\n');
}

function toolText(text, isError = false) {
  return { content: [{ type: 'text', text }], isError };
}

const rl = readline.createInterface({ input: process.stdin });
rl.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try {
    msg = JSON.parse(line);
  } catch {
    return;
  }
  const { id, method, params } = msg;

  if (method === 'initialize') {
    send({
      jsonrpc: '2.0',
      id,
      result: {
        protocolVersion: params?.protocolVersion ?? '2025-03-26',
        capabilities: { tools: {} },
        serverInfo: { name: 'fake-studio-mcp', version: '0.0.1' },
      },
    });
    return;
  }

  if (method === 'notifications/initialized') return; // notification: no reply

  if (method === 'tools/list') {
    send({ jsonrpc: '2.0', id, result: { tools: TOOLS } });
    return;
  }

  if (method === 'tools/call') {
    const name = params?.name;
    const args = params?.arguments ?? {};
    if (name === 'list_roblox_studios') {
      send({ jsonrpc: '2.0', id, result: toolText('[fake] Studio instance: FakePlace (studio_id=fake-123)') });
    } else if (name === 'execute_luau') {
      if (!args.studio_id || !args.code || !args.datamodel_type) {
        send({ jsonrpc: '2.0', id, result: toolText('[fake] execute_luau requires studio_id, code, datamodel_type', true) });
      } else {
        send({
          jsonrpc: '2.0',
          id,
          result: toolText(`[fake] ran Luau in ${args.datamodel_type} @${args.studio_id}: ${String(args.code).slice(0, 80)}`),
        });
      }
    } else {
      send({ jsonrpc: '2.0', id, result: toolText(`[fake] unknown tool: ${name}`, true) });
    }
    return;
  }

  if (id !== undefined) {
    send({ jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } });
  }
});
