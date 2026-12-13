import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { chromium } from 'playwright';

const html = await readFile(join(process.cwd(), 'tests/fixtures/index.html'), 'utf8');
const server = createServer((_request, response) => {
  response.writeHead(200, {
    'content-type': 'text/html; charset=utf-8',
    'cache-control': 'no-store'
  });
  response.end(html);
});

await new Promise<void>((resolve) => server.listen(0, '127.0.0.1', resolve));
const address = server.address();
if (!address || typeof address === 'string') {
  throw new Error('Fixture server did not bind a TCP port');
}
const fixtureOrigin = `http://127.0.0.1:${address.port}`;
let browser: Awaited<ReturnType<typeof chromium.launch>> | undefined;

try {
  browser = await chromium.launch({
    headless: true,
    ...(process.env.BROWSER_EXECUTABLE_PATH
      ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH }
      : {})
  });

  const context = await browser.newContext({
    acceptDownloads: false,
    serviceWorkers: 'block'
  });
  const page = await context.newPage();
  await page.goto(`${fixtureOrigin}/index.html`, { waitUntil: 'domcontentloaded' });
  assert.equal(await page.title(), 'B-MCP Local Test Fixture');

  await page.getByLabel('Search', { exact: true }).fill('B-MCP smoke');
  await page.getByRole('button', { name: 'Submit', exact: true }).click();
  await page.getByText('Submitted: B-MCP smoke', { exact: true }).waitFor({ state: 'visible' });
  assert.match(await page.locator('body').innerText(), /Submitted: B-MCP smoke/);
  await context.close();

  console.log('PASS: Chromium opened the owned fixture, filled a non-sensitive field, clicked the fixture control and observed the result.');
} finally {
  if (browser) await browser.close();
  await new Promise<void>((resolve) => server.close(() => resolve()));
}
