import assert from 'node:assert/strict';
import { createServer as createHttpServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { Client } from '@modelcontextprotocol/client';
import { StdioClientTransport } from '@modelcontextprotocol/client/stdio';

const fixtureHtml = await readFile(join(process.cwd(), 'tests/fixtures/index.html'), 'utf8');
const fixtureServer = createHttpServer((_request, response) => {
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store'
  });
  response.end(fixtureHtml);
});
await new Promise<void>((resolve) => fixtureServer.listen(0, '127.0.0.1', resolve));
const fixtureAddress = fixtureServer.address();
if (!fixtureAddress || typeof fixtureAddress === 'string') {
  throw new Error('Fixture server did not bind a TCP port');
}
const fixtureOrigin = `http://127.0.0.1:${fixtureAddress.port}`;

const transport = new StdioClientTransport({
  command: process.execPath,
  args: ['--import', 'tsx', 'src/index.ts'],
  cwd: process.cwd(),
  env: {
    ...Object.fromEntries(
      Object.entries(process.env).filter((entry): entry is [string, string] => typeof entry[1] === 'string')
    ),
    NODE_ENV: 'test',
    BROWSER_RUNTIME_MODE: 'fixture',
    BROWSER_ALLOWED_ORIGINS: fixtureOrigin,
    BROWSER_HEADLESS: 'true',
    ...(process.env.BROWSER_EXECUTABLE_PATH
      ? { BROWSER_EXECUTABLE_PATH: process.env.BROWSER_EXECUTABLE_PATH }
      : {})
  }
});
const client = new Client({ name: 'b-mcp-smoke-test', version: '0.1.0' });

type ToolCallResult = {
  content: Array<{ type?: string; text?: unknown }>;
  isError?: boolean | undefined;
};

function contentText(result: ToolCallResult): string {
  assert.equal(
    result.isError ?? false,
    false,
    result.content.map((part) => (typeof part.text === 'string' ? part.text : '')).join('\n')
  );
  return result.content
    .filter((part) => part.type === 'text')
    .map((part) => (typeof part.text === 'string' ? part.text : ''))
    .join('\n');
}

try {
  await client.connect(transport);

  const toolList = await client.listTools() as { tools: Array<{ name: string }> };
  const required = [
    'browser.health',
    'browser.session.create',
    'browser.navigate',
    'browser.snapshot',
    'browser.fill',
    'browser.click',
    'browser.session.close'
  ];
  for (const name of required) {
    assert.ok(toolList.tools.some((tool) => tool.name === name), `missing tool ${name}`);
  }

  const healthCall = await client.callTool({
    name: 'browser.health',
    arguments: {}
  });
  const health = JSON.parse(contentText(healthCall)) as { productionEnabled: boolean };
  assert.equal(health.productionEnabled, false);

  const createCall = await client.callTool({
    name: 'browser.session.create',
    arguments: {}
  });
  const created = JSON.parse(contentText(createCall)) as { sessionId: string };
  assert.ok(created.sessionId);

  const navigateCall = await client.callTool({
    name: 'browser.navigate',
    arguments: {
      sessionId: created.sessionId,
      url: `${fixtureOrigin}/index.html`
    }
  });
  const navigated = JSON.parse(contentText(navigateCall)) as { title: string };
  assert.equal(navigated.title, 'B-MCP Local Test Fixture');

  const blockedCall = await client.callTool({
    name: 'browser.navigate',
    arguments: {
      sessionId: created.sessionId,
      url: `http://127.0.0.1.evil.example:${fixtureAddress.port}/`
    }
  });
  assert.equal(blockedCall.isError, true, 'an unapproved origin must be rejected');
  assert.match(
    blockedCall.content.map((part) => part.type === 'text' ? part.text ?? '' : '').join(' '),
    /DOMAIN_NOT_ALLOWED/
  );

  const fillCall = await client.callTool({
    name: 'browser.fill',
    arguments: {
      sessionId: created.sessionId,
      locator: { kind: 'label', name: 'Search' },
      value: 'MCP integration'
    }
  });
  contentText(fillCall);

  const sensitiveCall = await client.callTool({
    name: 'browser.fill',
    arguments: {
      sessionId: created.sessionId,
      locator: { kind: 'label', name: 'Password' },
      value: 'must-not-enter'
    }
  });
  assert.equal(sensitiveCall.isError, true, 'password field must be rejected');
  assert.match(
    sensitiveCall.content.map((part) => part.type === 'text' ? part.text ?? '' : '').join(' '),
    /SENSITIVE_FIELD_BLOCKED/
  );

  const clickCall = await client.callTool({
    name: 'browser.click',
    arguments: {
      sessionId: created.sessionId,
      locator: { kind: 'role', role: 'button', name: 'Submit', exact: true }
    }
  });
  contentText(clickCall);

  const waitCall = await client.callTool({
    name: 'browser.wait',
    arguments: {
      sessionId: created.sessionId,
      text: 'Submitted: MCP integration'
    }
  });
  contentText(waitCall);

  const snapshotCall = await client.callTool({
    name: 'browser.snapshot',
    arguments: { sessionId: created.sessionId }
  });
  const snapshot = JSON.parse(contentText(snapshotCall)) as {
    contentTrust: string;
    text: string;
    truncated: boolean;
  };
  assert.equal(snapshot.contentTrust, 'UNTRUSTED_PAGE_CONTENT');
  assert.match(snapshot.text, /Submitted: MCP integration/);
  assert.doesNotMatch(snapshot.text, /must-not-enter/);

  // --- Gate B negative/fuzz cases: malformed tool arguments must be rejected ---
  const unknownSessionCall = await client.callTool({
    name: 'browser.session.status',
    arguments: { sessionId: globalThis.crypto.randomUUID() }
  });
  assert.equal(unknownSessionCall.isError, true, 'an unknown session id must be rejected');
  assert.match(
    unknownSessionCall.content.map((part) => part.type === 'text' ? part.text ?? '' : '').join(' '),
    /SESSION_NOT_FOUND/
  );

  async function expectSchemaRejection(name: string, args: Record<string, unknown>) {
    try {
      const result = await client.callTool({ name, arguments: args }) as ToolCallResult;
      assert.equal(result.isError ?? false, true, `${name} must reject invalid arguments`);
    } catch {
      // transport-level rejection (JSON-RPC error) is an acceptable rejection path
    }
  }

  await expectSchemaRejection('browser.click', {
    sessionId: created.sessionId,
    locator: { kind: 'role', role: 'button', name: 'Submit' }
  });

  await expectSchemaRejection('browser.press', {
    sessionId: created.sessionId,
    locator: { kind: 'label', name: 'Search' },
    key: 'F5'
  });

  await expectSchemaRejection('browser.wait', {
    sessionId: created.sessionId,
    text: 'Submitted: MCP integration',
    timeoutMs: 99_999
  });

  const closeCall = await client.callTool({
    name: 'browser.session.close',
    arguments: { sessionId: created.sessionId }
  });
  contentText(closeCall);

  console.log('PASS: official MCP client initialized, listed tools, navigated the owned fixture, rejected an unapproved origin and password fill, interacted, snapshotted, closed the session, and rejected unknown-session plus malformed-argument calls.');
} finally {
  await client.close().catch(() => undefined);
  await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
}
