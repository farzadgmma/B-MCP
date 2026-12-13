import { randomUUID } from 'node:crypto';
import { McpServer } from '@modelcontextprotocol/server';
import * as z from 'zod/v4';
import { BrowserRuntime } from '../browser/runtime.js';
import { BrowserDomainError } from '../domain/errors.js';

const locatorSchema = z.discriminatedUnion('kind', [
  z.object({
    kind: z.literal('role'),
    role: z.enum(['button', 'link', 'textbox', 'checkbox', 'radio', 'heading']),
    name: z.string().min(1).max(120),
    exact: z.literal(true)
  }).strict(),
  z.object({ kind: z.literal('label'), name: z.string().min(1).max(120) }).strict(),
  z.object({ kind: z.literal('placeholder'), name: z.string().min(1).max(120) }).strict(),
  z.object({ kind: z.literal('text'), name: z.string().min(1).max(120), exact: z.literal(true) }).strict(),
  z.object({ kind: z.literal('testId'), name: z.string().min(1).max(120) }).strict()
]);

function textResult(value: unknown) {
  return { content: [{ type: 'text' as const, text: JSON.stringify(value) }] };
}

async function safeTool<T>(operation: () => Promise<T> | T) {
  try {
    return textResult(await operation());
  } catch (error) {
    const safe = error instanceof BrowserDomainError
      ? error.toSafeObject()
      : {
          code: 'INTERNAL_ERROR',
          message: 'خطای داخلی رخ داد.',
          retryable: false,
          correlationId: randomUUID()
        };
    return { content: [{ type: 'text' as const, text: JSON.stringify(safe) }], isError: true };
  }
}

export function createBrowserMcpServer(runtime: BrowserRuntime): McpServer {
  const server = new McpServer({ name: 'b-mcp-browser', version: '0.1.0' });

  server.registerTool('browser.health', {
    description: 'Return safe health and capability metadata. Does not expose secrets or local paths.',
    inputSchema: z.object({}).strict()
  }, async () => safeTool(() => runtime.health()));

  server.registerTool('browser.session.create', {
    description: 'Create one ephemeral browser session for the explicitly configured local test fixture.',
    inputSchema: z.object({}).strict()
  }, async () => safeTool(() => runtime.createSession()));

  server.registerTool('browser.session.status', {
    description: 'Read the status of an existing local PoC session.',
    inputSchema: z.object({ sessionId: z.string().uuid() }).strict()
  }, async ({ sessionId }) => safeTool(() => runtime.sessionStatus(sessionId)));

  server.registerTool('browser.session.close', {
    description: 'Close an ephemeral browser session and clean up its context. Repeated close calls are safe.',
    inputSchema: z.object({ sessionId: z.string().uuid() }).strict()
  }, async ({ sessionId }) => safeTool(() => runtime.closeSession(sessionId)));

  server.registerTool('browser.navigate', {
    description: 'Navigate only to an exact origin configured for the local fixture. Public provider automation is disabled.',
    inputSchema: z.object({ sessionId: z.string().uuid(), url: z.string().min(1).max(2048) }).strict()
  }, async ({ sessionId, url }) => safeTool(() => runtime.navigate(sessionId, url)));

  server.registerTool('browser.snapshot', {
    description: 'Return a bounded visible-text snapshot labelled as untrusted page content. Does not return cookies, form values or raw DOM.',
    inputSchema: z.object({
      sessionId: z.string().uuid(),
      maxChars: z.number().int().min(1000).max(30000).optional()
    }).strict()
  }, async ({ sessionId, maxChars }) => safeTool(() => runtime.snapshot(sessionId, maxChars)));

  server.registerTool('browser.click', {
    description: 'Click exactly one element identified by a constrained accessible locator on the owned fixture.',
    inputSchema: z.object({ sessionId: z.string().uuid(), locator: locatorSchema }).strict()
  }, async ({ sessionId, locator }) => safeTool(() => runtime.click(sessionId, locator)));

  server.registerTool('browser.fill', {
    description: 'Fill one non-sensitive text or search field in the local fixture. Sensitive fields are blocked.',
    inputSchema: z.object({
      sessionId: z.string().uuid(),
      locator: locatorSchema,
      value: z.string().max(2000)
    }).strict()
  }, async ({ sessionId, locator, value }) => safeTool(() => runtime.fill(sessionId, locator, value)));

  server.registerTool('browser.press', {
    description: 'Send one allowlisted non-system key to exactly one fixture element.',
    inputSchema: z.object({
      sessionId: z.string().uuid(),
      locator: locatorSchema,
      key: z.enum(['Enter', 'Tab', 'Escape', 'ArrowDown', 'ArrowUp'])
    }).strict()
  }, async ({ sessionId, locator, key }) => safeTool(() => runtime.press(sessionId, locator, key)));

  server.registerTool('browser.wait', {
    description: 'Wait for exact visible text in the local fixture with a bounded timeout.',
    inputSchema: z.object({
      sessionId: z.string().uuid(),
      text: z.string().min(1).max(160),
      timeoutMs: z.number().int().min(500).max(10000).optional()
    }).strict()
  }, async ({ sessionId, text, timeoutMs }) => safeTool(() => runtime.waitForText(sessionId, text, timeoutMs)));

  return server;
}
