# B-MCP Implementation Status — Fixture PoC 0.1.0

**Scope:** local, single-user, fixture-only MCP PoC.  
**Status:** source baseline prepared and committed to the feature branch. Unit/policy tests pass. Real package install, SDK-backed typecheck/build, MCP stdio handshake and browser navigation remain unverified in this execution environment.  
**Branch:** `feat/poc-mcp-browser-runtime`.

## Implemented in this milestone

- Strict TypeScript ESM project structure, Node LTS version pin (`.nvmrc` = 26), pinned direct dependency versions.
- MCP Server using the official TypeScript SDK v2 surface (`McpServer`, `registerTool`, `serveStdio`).
- Correct stdio lifecycle: `serveStdio` returns a handle immediately; SIGINT/SIGTERM closes the handle, and server/EOF close releases Browser resources.
- Playwright-managed Chromium runtime; no attachment to the user's default Chrome profile and no CDP endpoint.
- Ephemeral BrowserContext and session lifecycle (create/status/close/TTL/cleanup), one active session by default.
- Capacity reservation before asynchronous browser creation to prevent concurrent session-limit races.
- Exact-origin allowlist restricted to HTTP loopback fixture origins; non-loopback IP literals and unsupported schemes are rejected.
- Route-level same-origin restriction, Service Worker blocking and WebSocket blocking; unexpected popup pages are closed.
- Constrained Locator schema; nested objects reject unknown properties; unique match requirement; limited key allowlist.
- Snapshot size cap; page text explicitly labelled `UNTRUSTED_PAGE_CONTENT`; result metadata avoids reflecting query strings and path segments.
- Refusal to fill password, OTP, token, payment, banking and other sensitive fields using English and Persian metadata markers.
- Explicit stop on challenge markers; no CAPTCHA/Turnstile/Cloudflare bypass, solver or token injection.
- Safe structured error mapping; raw Playwright exceptions are not returned to the model.
- `.env` loading through Node's `--env-file-if-exists` CLI option; no dependency added for dotenv.
- Local fixture HTTP server, Playwright Browser smoke test and official MCP Client/Server stdio E2E test scripts.
- Seven deterministic policy tests pass in this execution environment.

## Explicitly not implemented

- Local Companion / Device Gateway / WSS pairing.
- Remote Worker pool, container sandbox, network egress proxy/firewall.
- Product Control Plane, OAuth/RBAC/Tenant authorization, PostgreSQL, Redis, Outbox/Fencing.
- Approval UI / ApprovalService.
- Persistent profile / Session Vault / Secret Manager.
- Public third-party Provider adapters (including ChatGPT Consumer Web and `arena.ir`).
- Production SSRF guarantee, production multi-tenant isolation or SLO.
- Generated `package-lock.json`; it must be created by a real npm install on a registry-connected host and then reviewed/committed.

## Environment observed for this execution

- Linux x64 container.
- Node.js `v22.16.0`, npm `10.9.2`, global TypeScript `5.8.3`.
- Chromium `/usr/bin/chromium`, version `144.0.7559.96`.
- Python `3.13.5`; Python Playwright package is installed.
- Playwright documentation lists Node 22.x, 24.x and 26.x as supported. Node 26 is the recommended deployment line in `.nvmrc`.
- The container has no installed Node `playwright` or MCP SDK packages; the npm registry and GitHub are not reachable directly from this container. Repository writes use the authenticated GitHub API connector.

## Commands actually run

- `node --version` — PASS, `v22.16.0`.
- `npm --version` — PASS, `10.9.2`.
- `chromium --version` — PASS, `Chromium 144.0.7559.96`.
- `node --env-file-if-exists=/tmp/nonexistent.env -e ...` — PASS; the current Node runtime supports the `.env` CLI flag used by project scripts.
- `tsc -p tsconfig.domain-test.json` — PASS; compiles dependency-free policy/config/error modules.
- `node --test tests/unit/*.test.mjs` — PASS, 7/7 tests (exact-origin allowlist, lookalike domains, forbidden URL schemes and IPs, locator/key allowlists, fail-closed config, sensitive-field classifier).
- `node --check scripts/serve-fixture.mjs` — PASS.
- `node --check tests/unit/policy.test.mjs` — PASS.
- `package.json` and `mcp.config.example.json` JSON parse — PASS.
- Local fixture server + `curl http://127.0.0.1:<port>/` — PASS; server bound to `127.0.0.1` and returned the owned fixture HTML.
- Python Playwright `chromium.launch()` — PASS; Chromium started and reported version `144.0.7559.96`.
- A temporary TypeScript syntax/internal-boundary sanity check with non-committed ambient declarations for unavailable external SDKs — PASS. This is **not** a real typecheck against the installed MCP SDK or Playwright declarations and is not counted as an SDK/build pass.
- `npm view @modelcontextprotocol/server@2.5.0` — BLOCKED, npm registry DNS error (`EAI_AGAIN`).
- `git ls-remote https://github.com/farzadgmma/B-MCP.git HEAD` — BLOCKED, GitHub DNS resolution unavailable in the execution container. Repository writes use the authenticated GitHub API connector.
- Chromium navigation via Python Playwright — BLOCKED by execution-environment policy (`net::ERR_BLOCKED_BY_ADMINISTRATOR`) for both loopback HTTP and `file://` navigation.

The following checks are committed as repeatable scripts but were **not run** because dependencies are not installed and browser navigation is blocked in this environment:

- `npm install` and generated `package-lock.json`.
- `npm run typecheck` against actual installed MCP SDK and Playwright declarations.
- `npm run build` against actual installed MCP SDK and Playwright packages.
- `npm run test:browser`.
- `npm run test:mcp` (official MCP Client/Server stdio handshake and browser E2E).

## Release decision

- **Code baseline:** fixture-only PoC; not a complete product runtime.
- **Unit policy tests:** PASS (7/7).
- **Fixture static server:** PASS over loopback using `curl`.
- **Chromium process launch:** PASS.
- **Browser navigation / MCP handshake / real package build:** NOT VERIFIED in this execution environment.
- **PoC Gate B:** NOT PASSED. Do not report the MCP implementation as runtime-verified until real package installation, typecheck/build and the two E2E scripts pass on a host that permits loopback browser navigation.

## Next required engineering work

1. On a registry-connected build host, run `nvm install 26 && nvm use 26 && npm install`; review and commit the generated `package-lock.json`.
2. Run `npm run typecheck && npm run build`; resolve any actual SDK/Playwright API or type drift.
3. Run `npm run test:browser` and `npm run test:mcp`; capture exit codes and redacted evidence.
4. If the real MCP E2E finds API/type mismatches, fix those before declaring PoC Gate B.
5. Begin Control Plane/Approval/Outbox/Process Isolation work only after infrastructure discovery and the relevant Product Owner decisions; these remain prerequisites before any multi-user or third-party target is enabled.

## Security review notes for this PoC

- This is a local fixture runner, not an SSRF-safe remote browser service. Its allowlist is intentionally limited to explicit loopback origins and must not be broadened to public origins.
- BrowserContext is only state isolation, not a process/container boundary. The PoC is single-user and uses an in-process session map.
- The Browser Runtime has no ApprovalService; the only intended target is the owned fixture. Do not point it at third-party or side-effecting sites.
- No production credentials, browser profiles, storage state, downloads or traces are persisted by this PoC.
