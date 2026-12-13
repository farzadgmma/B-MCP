# B-MCP — Browser Automation Infrastructure

**Current delivery:** fixture-only single-user MCP PoC, in branch `feat/poc-mcp-browser-runtime`.

> This implementation intentionally does not automate ChatGPT Consumer Web, Arena, or other third-party sites. It does not solve or bypass CAPTCHA/Turnstile/Cloudflare challenges. The only supported target in this PoC is an explicitly allowlisted loopback test fixture.

## Requirements

- Recommended deployment runtime: Node.js 26 LTS (`.nvmrc`).
- Node.js 22+ is accepted for local development; Playwright documents Node 22.x, 24.x and 26.x as supported lines.
- npm with registry access.
- Chromium installed by `npx playwright install chromium`, or set `BROWSER_EXECUTABLE_PATH` to a compatible installed Chromium.

## Install

```bash
nvm install 26
nvm use 26
npm install
npx playwright install chromium
cp .env.example .env
```

The repository does not commit a fabricated lockfile. Generate and commit `package-lock.json` only after a real `npm install` from a reachable registry.

## Run locally

Terminal 1 — start the owned fixture, bound to loopback only:

```bash
npm run fixture:serve
```

Terminal 2 — start the MCP Server. The npm script loads the local `.env` file (created from `.env.example` above):

```bash
npm run dev
```

The MCP Server uses stdio. stdout is reserved for MCP JSON-RPC; logs go to stderr. Register it in a local MCP host using `mcp.config.example.json` and replace the absolute path.

## Tools in this PoC

- `browser.health`
- `browser.session.create`
- `browser.session.status`
- `browser.session.close`
- `browser.navigate`
- `browser.snapshot`
- `browser.click`
- `browser.fill`
- `browser.press`
- `browser.wait`

Sessions are ephemeral and limited to one active session by default. Locator types are constrained; CSS/XPath, arbitrary JS, raw CDP, Shell, filesystem, Cookie export and persistent profiles are not exposed. Sensitive form fields and system shortcuts are rejected. Page-derived text is labelled `UNTRUSTED_PAGE_CONTENT`.

## Tests

```bash
npm test
```

The suite contains:
- deterministic Node unit tests for URL normalization/allowlisting, malformed and oversized URLs, configuration bounds, locator validation, key policy, sensitive-field metadata, and unknown side-effect outcomes;
- Playwright + Chromium browser smoke test against the owned local fixture;
- an end-to-end stdio test using the official MCP TypeScript Client and Server SDKs, covering tool discovery, schema rejection, session status, navigation, fill/press/click/wait/snapshot, structured errors, and idempotent close;
- runtime integration/resilience tests for concurrent session creation, isolated browser storage across contexts, TTL expiry, navigation and action timeout semantics, challenge stop behavior, prompt-injection-like content labelling, snapshot truncation, sensitive-field detection, missing/ambiguous locators, blocked redirect egress, popup/WebSocket policy, failed context/browser cleanup retry, Chromium disconnect, and graceful shutdown during in-flight navigation.

**Execution status:** test source coverage is not proof of a passing run. See `docs/implementation/POC-STATUS.md` for the exact commands that have and have not been executed. The browser/MCP/runtime suites require installed dependencies, the pinned Chromium binary, and loopback networking.

Run the full local quality gate with:

```bash
npm run check
```

This executes typecheck, ESLint, Prettier verification, unit tests and browser/MCP/runtime smoke tests.

The Browser and MCP end-to-end tests require the npm dependencies and Playwright browser binaries installed, and a development environment where loopback HTTP is allowed. The test scripts bind a random local port to avoid port conflicts. The Python Playwright package is not required.

## Security and current limitations

- Fixture mode rejects production startup and public origins.
- No HTTP MCP server, OAuth, Device Gateway, Local Companion, Remote Worker, PostgreSQL, Redis, Outbox, approvals, or multi-tenancy is implemented in this milestone.
- Page routes enforce exact-origin allowlisting as defense-in-depth, but this fixture PoC is not a production SSRF boundary. Production requires network egress enforcement (proxy/firewall), DNS/IP validation, redirect/subresource/WebSocket coverage and per-tenant Process/Container isolation.
- MCP stdio is intended for one trusted local host/process. It is not a multi-user network authentication scheme.
- `browser.click` is restricted to the owned fixture. There is no production ApprovalService, so no external side-effecting site should be enabled.
- If a challenge marker is detected, the operation stops with `CHALLENGE_REQUIRES_USER`; there is no challenge solver or bypass.

## Architecture documentation

The reviewed architecture, ADRs, security model, backlog and release gates are in [`docs/engineering/`](docs/engineering/00-README.md).

## Engineering status

See [`docs/implementation/POC-STATUS.md`](docs/implementation/POC-STATUS.md) for the scope, commands actually run, blocked tests and the next backlog slice. This PoC is not Beta or Production-ready.
