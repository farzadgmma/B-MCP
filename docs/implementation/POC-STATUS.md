# B-MCP Implementation Status — Fixture PoC 0.1.1

**Scope:** local, single-user, fixture-only MCP PoC.  
**Branch:** `feat/poc-mcp-browser-runtime`.  
**Current review:** seven-item delivery checklist reviewed at `e61cc43`; source remediations and resilience tests are in commits `d5f8f72`, `244523d`, and `2ed0142`.  
**Important:** source/configuration changes are not equivalent to passing runtime verification. No test, build, typecheck, lint, or formatter result is claimed for the remediation commit until it is executed on a registry-connected host with browser navigation permitted.

## Checklist status after remediation changes

| ID | Task | Implementation status | Verification status |
|---|---|---|---|
| F-01 | Timeout and retry semantics | Implemented in source: separate navigation/action/wait timeout classes; click/fill/press failures carry `sideEffectState: UNKNOWN` and are non-retryable | Runtime and unit tests added, including click-timeout contract; not executed here |
| F-02 | Sensitive field detection | Implemented in source: includes placeholder, aria-labelledby references/text, aria-describedby references/text and title metadata | Unit test added; not executed here |
| F-03 | Cleanup lifecycle | Implemented in source: cleanup-pending sessions are retained and retried with bounded backoff; TTL cleanup is scheduled; shutdown waits for in-flight creation and operations, is idempotent, and returns a cleanup summary; browser disconnect invalidates ephemeral sessions | Runtime tests added; not executed here |
| F-04 | Runtime resilience tests | Added coverage for concurrent session creation, idle TTL cleanup, sensitive placeholder/aria-labelledby fields, action timeout outcome, disallowed redirect, popup closure, WebSocket blocking, BrowserServer process kill/disconnect and shutdown during in-flight navigation | Test code committed; not executed here |
| F-05 | package-lock.json | Not complete. A generated npm lockfile is deliberately not fabricated | Blocked: npm registry DNS/network is unavailable in the current execution environment |
| F-06 | Build and MCP E2E | Test scripts exist; this remediation did not execute actual package installation, typecheck, build, MCP handshake or Browser E2E | Blocked: dependencies cannot be installed and the current runner cannot reach GitHub/npm or execute the required browser navigation |
| F-07 | Lint and format | Added pinned ESLint/TypeScript-ESLint/Prettier dependencies, flat ESLint config, Prettier config, and npm scripts | Not verified until dependencies are installed and `npm run lint` / `npm run format:check` execute successfully |

## Remediation details

### F-01 — operation outcome semantics

- Removed generic timeout-to-navigation-timeout conversion from the shared session lock.
- Navigation timeout remains separately classified and retryable because this PoC only navigates to the owned fixture.
- Click, fill and press now classify a timeout as `ACTION_TIMEOUT`, and other failures during dispatch as `ACTION_OUTCOME_UNKNOWN`.
- Both action failure codes are non-retryable and return `sideEffectState: UNKNOWN`.
- Bounded text wait timeout is represented by `WAIT_TIMEOUT` and is retryable because it is a read-only wait.
- Production-grade `RECONCILIATION_REQUIRED` persistence is not implemented in this PoC; it remains a prerequisite before enabling external side effects.

### F-02 — sensitive field metadata

The fill guard now considers input type/name/id, autocomplete, aria-label, aria-labelledby IDs and resolved text, aria-describedby IDs and resolved text, placeholder, title, and associated label text. The classifier includes additional English/Persian credential and payment markers. This is defense-in-depth, not a guarantee that arbitrary sensitive content can always be inferred from a form.

### F-03 — cleanup lifecycle

- Session entries are removed only after their BrowserContext closes successfully.
- Failed cleanup remains visible as `CLEANUP_PENDING` and blocks further use of that session.
- Cleanup retries use capped exponential backoff (up to five attempts).
- Idle sessions receive an expiry timer; expiry is no longer dependent only on a later Tool call.
- Shutdown waits for asynchronous session creation and active operations to settle, is serialized/idempotent across concurrent callers, closes contexts and browser, and returns a closed/failed/remaining summary.
- Chromium disconnect invalidates all ephemeral sessions and clears their timers.

### F-04 — added runtime tests

`tests/runtime-resilience.ts` adds:
- concurrent create-session capacity race;
- automatic TTL cleanup of an idle session;
- rejection of sensitive fields identified through placeholder and aria-labelledby;
- redirect to a non-allowlisted origin;
- popup closure and WebSocket blocking;
- shutdown waiting for an in-flight navigation and concurrent shutdown idempotency;
- Chromium process termination and session invalidation.

These tests are source additions only. They must run on a host with installed npm packages, Chromium and loopback navigation permitted.

### F-07 — quality tooling

- ESLint 10.17.0 + @eslint/js 10.0.1 + typescript-eslint 8.75.0 + globals 17.15.0 with flat config for JavaScript and TypeScript.
- Prettier 3.10.2 with repository formatter settings.
- Scripts: `lint`, `lint:fix`, `format`, `format:check`, and aggregate `check`.
- Versions were selected as stable releases visible on 2026-12-13; verify registry resolution again when generating the lockfile.

## Environment and execution constraints

The previous environment report recorded:
- Node.js 22.16.0, npm 10.9.2 and Chromium 144.0.7559.96.
- npm registry access failed with DNS error `EAI_AGAIN`.
- GitHub DNS resolution from the execution container failed.
- Browser navigation was blocked by the execution environment with `net::ERR_BLOCKED_BY_ADMINISTRATOR`.

This remediation session again could not clone the repository directly into the execution container because `github.com` could not be resolved. Changes were committed through the GitHub repository integration. Consequently, the code has been reviewed and updated, but cannot honestly be reported as compiled or runtime-tested here.

## Required completion commands on a connected host

Run from the repository root using Node.js 26:

```bash
nvm install 26
nvm use 26
npm install
npm ci
npm run typecheck
npm run build
npm run lint
npm run format:check
npm test
```

Review the generated `package-lock.json`, commit it, and retain each command's exit code and redacted output. If any command fails, fix the underlying issue and rerun the complete affected gate. Do not mark F-05/F-06 complete until this evidence exists.

## Release decision

- F-01 through F-04: source remediation and tests added; runtime verification pending.
- F-05: blocked, not complete.
- F-06: blocked, not complete.
- F-07: tooling/configuration added; command verification pending.
- PoC Gate B: **NOT PASSED** until real npm install, typecheck/build, browser smoke and MCP stdio E2E pass.
- Beta/Production: **NOT READY**. This remains a fixture-only, single-user PoC with no Control Plane, OAuth/RBAC/Tenant authorization, ApprovalService, PostgreSQL, Redis, Outbox/Fencing, Device Gateway, Remote Worker, network egress enforcement or production process sandbox.
