import assert from 'node:assert/strict';
import { createServer, type Server } from 'node:http';
import { once } from 'node:events';
import test from 'node:test';
import { chromium, type Browser } from 'playwright';
import { BrowserRuntime } from '../src/browser/runtime.js';
import { loadBrowserConfig } from '../src/domain/config.js';

const fixtureHtml = `<!doctype html>
<html lang="en">
<head><meta charset="utf-8"><title>B-MCP resilience fixture</title></head>
<body>
  <label for="search">Search</label>
  <input id="search" name="search" type="search">
  <label for="password">Password</label>
  <input id="password" name="password" type="text" placeholder="Enter account password">
  <span id="security-label">Payment security code</span>
  <input id="security" aria-labelledby="security-label" type="text">
  <button id="popup" type="button" onclick="window.open('https://example.com/'); document.querySelector('#popup-state').textContent='Popup requested';">Open popup</button>
  <p id="popup-state">Popup idle</p>
  <button id="socket" type="button" onclick="const socket = new WebSocket('ws://127.0.0.1:1/ws'); socket.onclose = () => document.querySelector('#socket-state').textContent='Socket closed'; socket.onerror = () => document.querySelector('#socket-state').textContent='Socket blocked';">Open websocket</button>
  <p id="socket-state">Socket idle</p>
</body>
</html>`;

async function startFixture(): Promise<{ server: Server; origin: string }> {
  const server = createServer((request, response) => {
    const url = new URL(request.url ?? '/', 'http://127.0.0.1');
    if (url.pathname === '/redirect') {
      response.writeHead(302, { location: 'https://example.com/' }).end();
      return;
    }
    const respond = () => {
      response.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' });
      response.end(fixtureHtml);
    };
    if (url.pathname === '/slow') {
      setTimeout(respond, 400);
      return;
    }
    respond();
  });
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  if (!address || typeof address === 'string') throw new Error('fixture did not bind');
  return { server, origin: `http://127.0.0.1:${address.port}` };
}

function makeRuntime(origin: string, sessionTtlMs = 30_000, launcher?: () => Promise<Browser>) {
  const config = {
    ...loadBrowserConfig({
      NODE_ENV: 'test',
      BROWSER_RUNTIME_MODE: 'fixture',
      BROWSER_ALLOWED_ORIGINS: origin,
      BROWSER_HEADLESS: 'true',
      BROWSER_MAX_SESSIONS: '1'
    }),
    sessionTtlMs
  };
  return new BrowserRuntime(config, launcher);
}

test('runtime lifecycle and browser boundary resilience', async (t) => {
  const { server, origin } = await startFixture();
  const runtime = makeRuntime(origin, 30_000);
  try {
    await t.test('reserves capacity before concurrent session creation', async () => {
      const results = await Promise.allSettled([runtime.createSession(), runtime.createSession()]);
      assert.equal(results.filter((item) => item.status === 'fulfilled').length, 1);
      assert.equal(results.filter((item) => item.status === 'rejected').length, 1);
      const winner = results.find((item) => item.status === 'fulfilled');
      assert.ok(winner && winner.status === 'fulfilled');
      await runtime.closeSession(winner.value.sessionId);
    });

    await t.test('expires and cleans an idle ephemeral session automatically', async () => {
      const ttlRuntime = makeRuntime(origin, 800);
      try {
        const session = await ttlRuntime.createSession();
        await new Promise((resolve) => setTimeout(resolve, 1_100));
        assert.throws(
          () => ttlRuntime.sessionStatus(session.sessionId),
          (error: unknown) => error instanceof Error && 'code' in error && error.code === 'SESSION_NOT_FOUND'
        );
      } finally {
        await ttlRuntime.closeAll();
      }
    });

    await t.test('blocks fields marked sensitive only by placeholder or aria-labelledby', async () => {
      const session = await runtime.createSession();
      try {
        await runtime.navigate(session.sessionId, origin);
        await assert.rejects(
          () => runtime.fill(session.sessionId, { kind: 'placeholder', name: 'Enter account password' }, 'must-not-enter'),
          (error: unknown) => error instanceof Error && 'code' in error && error.code === 'SENSITIVE_FIELD_BLOCKED'
        );
        await assert.rejects(
          () => runtime.fill(session.sessionId, { kind: 'label', name: 'Payment security code' }, 'must-not-enter'),
          (error: unknown) => error instanceof Error && 'code' in error && error.code === 'SENSITIVE_FIELD_BLOCKED'
        );
      } finally {
        await runtime.closeSession(session.sessionId);
      }
    });

    await t.test('blocks redirects to origins outside the fixture allowlist', async () => {
      const session = await runtime.createSession();
      await assert.rejects(() => runtime.navigate(session.sessionId, `${origin}/redirect`));
      await runtime.closeSession(session.sessionId);
    });

    await t.test('closes popups and blocks websocket connections', async () => {
      const session = await runtime.createSession();
      await runtime.navigate(session.sessionId, origin);
      await runtime.click(session.sessionId, { kind: 'role', role: 'button', name: 'Open popup', exact: true });
      await runtime.waitForText(session.sessionId, 'Popup requested', 5_000);
      await runtime.click(session.sessionId, { kind: 'role', role: 'button', name: 'Open websocket', exact: true });
      const deadline = Date.now() + 5_000;
      let snapshot = await runtime.snapshot(session.sessionId);
      while (!/Socket (closed|blocked)/.test(snapshot.text) && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 100));
        snapshot = await runtime.snapshot(session.sessionId);
      }
      assert.match(snapshot.text, /Socket (closed|blocked)/);
      assert.equal(snapshot.origin, origin);
      assert.match(snapshot.text, /Popup requested/);
      await runtime.closeSession(session.sessionId);
    });
    await t.test('graceful shutdown waits for in-flight navigation and is idempotent', async () => {
      const shutdownRuntime = makeRuntime(origin);
      const session = await shutdownRuntime.createSession();
      const navigation = shutdownRuntime.navigate(session.sessionId, `${origin}/slow`);
      await Promise.resolve();
      const shutdownA = shutdownRuntime.closeAll();
      const shutdownB = shutdownRuntime.closeAll();
      const [navigationResult, closeResultA, closeResultB] = await Promise.all([
        navigation,
        shutdownA,
        shutdownB
      ]);
      assert.equal(navigationResult.finalOrigin, origin);
      assert.deepEqual(closeResultA, closeResultB);
      assert.equal(closeResultA.remaining, 0);
    });
  } finally {
    await runtime.closeAll();
    await new Promise<void>((resolve, reject) => server.close((error) => error ? reject(error) : resolve()));
  }
});

test('invalidates sessions after the Chromium process disconnects', { skip: process.platform === 'win32' }, async () => {
  const { server, origin } = await startFixture();
  let launched: Browser | undefined;
  const runtime = makeRuntime(origin, 30_000, async () => {
    launched = await chromium.launch({ headless: true });
    return launched;
  });
  try {
    const session = await runtime.createSession();
    const child = launched?.process();
    assert.ok(child, 'Chromium process handle must be available for the crash test');
    const disconnected = once(launched!, 'disconnected');
    child.kill('SIGKILL');
    await disconnected;
    assert.throws(
      () => runtime.sessionStatus(session.sessionId),
      (error: unknown) => error instanceof Error && 'code' in error && error.code === 'SESSION_NOT_FOUND'
    );
  } finally {
    await runtime.closeAll();
    await new Promise<void>((resolve) => server.close(() => resolve()));
  }
});
