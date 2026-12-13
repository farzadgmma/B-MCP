import { serveStdio } from '@modelcontextprotocol/server/stdio';
import { loadBrowserConfig } from './domain/config.js';
import { BrowserRuntime } from './browser/runtime.js';
import { createBrowserMcpServer } from './mcp/server.js';

async function main(): Promise<void> {
  const runtime = new BrowserRuntime(loadBrowserConfig(process.env));
  const createServer = () => {
    const server = createBrowserMcpServer(runtime);
    // MCP stdio closes on stdin EOF; release the Browser resources with it.
    server.server.onclose = () => {
      void runtime.closeAll();
    };
    return server;
  };

  // serveStdio returns a handle immediately. It does not return a Promise
  // that remains pending for the lifetime of the client connection.
  const handle = serveStdio(createServer);
  let shuttingDown = false;

  const shutdown = async (signal: string): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    console.error(`[b-mcp] received ${signal}; closing MCP and browser resources`);
    await handle.close().catch(() => undefined);
    await runtime.closeAll();
  };

  process.once('SIGINT', () => void shutdown('SIGINT'));
  process.once('SIGTERM', () => void shutdown('SIGTERM'));
  console.error('[b-mcp] fixture-only Browser MCP server listening on stdio');
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : 'unknown startup error';
  console.error(`[b-mcp] startup failed: ${message}`);
  process.exitCode = 1;
});
