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
      Object.entries(process.env).filter(
        (entry): entry is [string, string] => typeof entry[1] === 'string'
      )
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

function contentText(result: {
  content: Array<{ type: string; text?: string }>;
  isError?: boolean;
}): string {
  assert.equal(
    result.isError ?? false,
    false,
    result.content.map((part) => part.text ?? '').join('\n')
  );
  return result.content
    .filter((part) => part.type === 'text')
    .map((part) => part.text ?? '')
    .join('\n');
}

try {
  await client.connect(transport);

  const toolList = await client.listTools() as { tools: Array<{ name: string }> };
  const required = [
    'browser.health',
    'browser.session.create',
    'browser.session.status',
    'browser.session.close',
    'browser.navigate',
    'browser.snapshot',
    'browser.click',
    'browser.fill',
    'browser.press',
    'browser.wait'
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

  const statusCall = await client.callTool({
    name: 'browser.session.status',
    arguments: { sessionId: created.sessionId }
  });
  const status = JSON.parse(contentText(statusCall)) as { status: string };
  assert.equal(status.status, 'READY');

  const invalidStatusCall = await client.callTool({
    name: 'browser.session.status',
    arguments: { sessionId: 'not-a-uuid' }
  });
  assert.equal(invalidStatusCall.isError, true, 'invalid UUIDs must fail the MCP input contract');

  const unexpectedFieldCall = await client.callTool({
    name: 'browser.snapshot',
    arguments: { sessionId: created.sessionId, unexpected: true }
  });
  assert.equal(
    unexpectedFieldCall.isError,
    true,
    'strict input schemas must reject unknown fields'
  );

  const waitTimeoutCall = await client.callTool({
    name: 'browser.wait',
    arguments: {
      sessionId: created.sessionId,
      text: 'this text is never rendered by the fixture',
      timeoutMs: 500
    }
  });
  assert.equal(waitTimeoutCall.isError, true);
  const waitTimeoutError = JSON.parse(
    waitTimeoutCall.content.map((part) => part.type === 'text' ? part.text ?? '' : '').join(' ')
  ) as { code: string; retryable: boolean };
  assert.equal(waitTimeoutError.code, 'WAIT_TIMEOUT');
  assert.equal(waitTimeoutError.retryable, true);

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

  const pressCall = await client.callTool({
    name: 'browser.press',
    arguments: {
      sessionId: created.sessionId,
      locator: { kind: 'label', name: 'Search' },
      key: 'Tab'
    }
  });
  contentText(pressCall);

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

  const closeCall = await client.callTool({
    name: 'browser.session.close',
    arguments: { sessionId: created.sessionId }
  });
  contentText(closeCall);

  const repeatedCloseCall = await client.callTool({
    name: 'browser.session.close',
    arguments: { sessionId: created.sessionId }
  });
  const repeatedClose = JSON.parse(contentText(repeatedCloseCall)) as { cleanupStatus: string };
  assert.equal(repeatedClose.cleanupStatus, 'ALREADY_CLOSED');

  const missingStatusCall = await client.callTool({
    name: 'browser.session.status',
    arguments: { sessionId: created.sessionId }
  });
  assert.equal(missingStatusCall.isError, true, 'closed sessions must no longer be readable');

  console.log('PASS: official MCP client initialized, listed all tools, validated schemas, exercised timeout/error semantics, navigated and interacted with the owned fixture, snapshotted, and closed idempotently.');
} finally {
  await client.close().catch(() => undefined);
  await new Promise<void>((resolve) => fixtureServer.close(() => resolve()));
}
