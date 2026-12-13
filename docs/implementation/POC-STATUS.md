# B-MCP Implementation Status — Fixture PoC 0.1.2

**Scope:** local, single-user, fixture-only MCP PoC.  
**Branch:** `feat/poc-mcp-browser-runtime`.  
**Reviewed base:** `main`; no PR was created and `main` was not modified.  
**Last reviewed branch head before this status update:** `3ad372fae027aee0e9e676a4cd0a39129bfb2b7e471e4aa1f51f341ef2ce0dc9`.  

> **Release truth:** adding tests is not the same as executing them. The full project test/build gate is still BLOCKED by unavailable npm/GitHub DNS and missing Playwright/MCP dependencies in the execution container. No browser or MCP E2E pass is claimed.

## Seven-item delivery checklist

| ID | Task | Implementation status | Verification status |
|---|---|---|---|
| F-01 | Timeout and retry semantics | Separate navigation/action/wait timeout classes. Click/fill/press dispatch failures are non-retryable and carry `sideEffectState: UNKNOWN`. | Regression tests added; full runtime execution pending. |
| F-02 | Sensitive field detection | Uses type/name/id, autocomplete, aria-label/labelledby/describedby, placeholder, title and associated labels; English/Persian markers. | Unit/runtime tests added; domain-policy test subset passed in an isolated scratch harness only. |
| F-03 | Cleanup lifecycle | TTL cleanup, bounded retry, cleanup-pending state, graceful shutdown, disconnected-browser invalidation. Failed browser close retains the browser handle; failed context close during session creation is retained as an orphan for shutdown retry. | New regression tests added for both failed-cleanup paths; not executed with Playwright here. |
| F-04 | Runtime resilience tests | Expanded lifecycle, isolation, URL/redirect, challenge, locator, timeout, popup/WebSocket, snapshot and process-disconnect coverage. | Source committed; browser-backed tests not run. |
| F-05 | package-lock.json | **Not complete.** A real generated lockfile is still absent; no hand-authored lockfile was added. | Blocked by npm registry DNS failure. |
| F-06 | Build and MCP E2E | Browser smoke and official MCP stdio Client/Server E2E scripts exist and have expanded coverage. | Full install, build, typecheck, MCP handshake, Chromium E2E and runtime suite not run. |
| F-07 | Lint and format | ESLint flat config, pinned versions, Prettier config and scripts exist. | Not verified; ESLint/Prettier are not installed in this environment. |

## Test inventory added or expanded

### Unit / domain policy
- Exact-origin allowlisting and rejected hosts, ports and lookalikes.
- Userinfo/credentials, unsupported URL schemes, private/link-local/mapped IP literals, malformed and oversized URLs.
- Configuration boundaries and production/public-origin fail-closed behavior.
- Locator text constraints and safe key allowlist.
- Sensitive credential/payment markers, including Persian labels and metadata.
- Non-retryable unknown side-effect outcome contract.

### Browser integration / runtime resilience
- Concurrent session creation and capacity reservation.
- Separate BrowserContext localStorage isolation.
- Automatic idle-session TTL expiry.
- Challenge detection and stop behavior.
- Snapshot maximum length and truncation flag.
- Sensitive placeholder, aria-labelledby and aria-describedby detection; explicit password-type controls are also rejected.
- Missing and ambiguous locator rejection.
- Navigation timeout is classified separately as retryable; click/fill/press timeouts are unknown and non-retryable.
- Prompt-injection-like page text remains labelled as untrusted snapshot content.
- Redirect target receives no request when outside the allowed origin.
- Popup closure and WebSocket blocking.
- Graceful shutdown while navigation is in flight; concurrent shutdown idempotency.
- Retry of a failed BrowserContext cleanup after session creation fails.
- Retry of browser shutdown after the first browser.close() attempt fails.
- Failure-safe setup/teardown in cleanup regression tests so a Chromium launch failure does not leave the fixture server open.
- Chromium process disconnect invalidates ephemeral sessions.

### MCP end-to-end contract
The stdio smoke test uses the official MCP Client against the project Server and checks tool discovery, session creation/status/close, schema-invalid request rejection as MCP protocol errors, invalid UUID, read-wait timeout mapping, navigation, origin rejection, safe fill, sensitive-fill rejection, press, click, wait, snapshot redaction and idempotent close.

## Verification ledger for this session

| Check | Result | Evidence / limitation |
|---|---|---|
| Repository branch state | Verified | Latest branch head and compare-to-main were read through GitHub integration. |
| Domain policy subset | **12 passed, 0 failed** | Ran TypeScript domain compilation and Node test runner in a temporary scratch harness using the fetched domain/test sources. This was **not** the repository's `npm run test:unit`, and is not a substitute for the full package installation. |
| `npm install` / lockfile generation | BLOCKED | `npm view @modelcontextprotocol/server@2.5.0` failed with DNS `EAI_AGAIN registry.npmjs.org`. |
| Direct GitHub clone | BLOCKED | `git ls-remote` failed because the container could not resolve `github.com`. |
| Full TypeScript project typecheck/build | NOT RUN | Runtime/browser/MCP packages are not installed in this execution container. |
| Browser smoke / runtime resilience / MCP E2E | NOT RUN | Playwright and MCP SDK packages/browser binaries are unavailable here; loopback/browser execution cannot be independently verified. |
| ESLint / Prettier | NOT RUN | Tool binaries are not installed and package installation is blocked. |
| npm audit / SBOM | NOT RUN | No generated lockfile or installed dependency graph is available. |

The isolated 12-test domain run is useful partial evidence only. It does not change the release gate to PASS.

## Important changes in this review

- `performCloseAll()` no longer discards the Browser handle after a failed close while the process remains connected; a later explicit shutdown can retry.
- BrowserContexts whose initial cleanup fails during session creation are retained and revisited by shutdown instead of being silently lost.
- MCP contract tests now exercise all registered tools and key schema/error/close paths.
- Runtime tests now cover cross-context storage isolation, challenge detection, bounded snapshots, redirect egress denial, locator cardinality and failed-cleanup retry paths.
- README and this status report distinguish test coverage from test execution.

## Reproducible completion sequence on the connected server

Use Node.js 26 as specified by `.nvmrc`. From the repository root:

```bash
nvm install 26
nvm use 26

# Generate the real lockfile from the pinned package manifest, then commit/review it.
npm install
npx playwright install chromium

# Full checks before accepting the generated lockfile.
npm run typecheck
npm run build
npm run lint
npm run format:check
npm test
npm audit --audit-level=high

# After package-lock.json has been reviewed and committed:
npm ci
npm run check
```

Retain command, environment/version, exit code, test counts and redacted logs. Fix failures and rerun the affected checks. Then run the same commands inside the target server/Docker environment; a local machine pass alone does not verify the deployment image.

## Scope boundary and release decision

This milestone is a fixture-only local PoC. It is **not** a production browser automation service. The following remain outside the implemented PoC and must be completed before Beta/Production: Control Plane, OAuth/RBAC/tenant ownership, ApprovalService, PostgreSQL, Redis/queue/outbox/fencing, Local Companion/Device Gateway, Remote Worker, network-level egress firewall/proxy, per-tenant process/container isolation, observability/operations and production reconciliation for unknown external side effects.

- F-01 to F-04: implementation and test sources added; browser-backed verification pending.
- F-05: BLOCKED; no genuine `package-lock.json`.
- F-06: BLOCKED; the real build/MCP/Chromium E2E gate has not been run.
- F-07: tooling added; command verification pending.
- **PoC Gate B: BLOCKED / NOT PASSED.** It must not be reported as green until install, typecheck/build, browser smoke, MCP stdio E2E and cleanup evidence are green on the connected host.
- **Beta/Production: NOT READY.**
