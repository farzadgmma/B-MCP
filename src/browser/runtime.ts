import { randomUUID } from 'node:crypto';
import { chromium, type Browser, type BrowserContext, type Locator, type Page } from 'playwright';
import type { BrowserConfig } from '../domain/config.js';
import { BrowserDomainError } from '../domain/errors.js';
import { validateKey, validateLocator, type SafeLocator } from '../domain/locator.js';
import { isSensitiveField } from '../domain/sensitive-field.js';
import { isOriginAllowed, validateNavigationUrl } from '../domain/url-policy.js';

interface Session {
  id: string;
  context: BrowserContext;
  page: Page;
  expiresAt: number;
  busy: boolean;
  cleanupPending: boolean;
  cleanupAttempts: number;
  expiryTimer?: ReturnType<typeof setTimeout>;
}

export class BrowserRuntime {
  private browser?: Browser;
  private launchPromise?: Promise<Browser>;
  private readonly sessions = new Map<string, Session>();
  // Contexts that failed during session creation are retained until cleanup succeeds.
  private readonly orphanedContexts = new Set<BrowserContext>();
  private creating = 0;
  private readonly creationWaiters: Array<() => void> = [];
  private readonly idleWaiters: Array<() => void> = [];
  private closeAllPromise?: Promise<{ closed: number; failed: number; remaining: number }>;
  private closing = false;

  constructor(
    private readonly config: BrowserConfig,
    private readonly launchBrowser: () => Promise<Browser> = () =>
      chromium.launch({
        headless: config.headless,
        ...(config.executablePath ? { executablePath: config.executablePath } : {})
      })
  ) {}

  health() {
    return {
      status: this.browser?.isConnected() ? 'READY' : 'IDLE',
      browserEngine: 'chromium',
      mode: 'fixture',
      activeSessions: this.sessions.size,
      maxSessions: this.config.maxSessions,
      capabilities: [
        'session.create', 'session.status', 'session.close', 'navigate', 'snapshot', 'click',
        'fill', 'press', 'wait'
      ],
      productionEnabled: false
    };
  }

  async createSession() {
    this.assertFixtureMode();
    if (this.closing) throw new BrowserDomainError('BROWSER_UNAVAILABLE');
    await this.cleanupExpired();
    if (this.closing) throw new BrowserDomainError('BROWSER_UNAVAILABLE');
    if (this.sessions.size + this.creating >= this.config.maxSessions) {
      throw new BrowserDomainError('SESSION_LIMIT_REACHED');
    }
    if (this.config.allowedOrigins.size === 0) throw new BrowserDomainError('DOMAIN_NOT_ALLOWED');

    // Reserve capacity synchronously before the first browser-related await.
    this.creating += 1;
    let context: BrowserContext | undefined;
    try {
      const browser = await this.getBrowser();
      if (this.closing) throw new BrowserDomainError('BROWSER_UNAVAILABLE');

      context = await browser.newContext({
        acceptDownloads: false,
        serviceWorkers: 'block',
        javaScriptEnabled: true,
        bypassCSP: false
      });

      await context.route('**/*', async (route) => {
        if (
          isOriginAllowed(route.request().url(), { allowedOrigins: this.config.allowedOrigins })
        ) {
          await route.continue();
        } else {
          await route.abort('blockedbyclient');
        }
      });
      // The owned PoC fixture needs no WebSocket capability.
      await context.routeWebSocket(/.*/, (socket) => socket.close());

      const page = await context.newPage();
      page.setDefaultTimeout(this.config.actionTimeoutMs);
      page.setDefaultNavigationTimeout(this.config.navigationTimeoutMs);
      context.on('page', (opened) => {
        if (opened !== page) void opened.close().catch(() => undefined);
      });

      if (this.closing) throw new BrowserDomainError('BROWSER_UNAVAILABLE');
      const id = randomUUID();
      const expiresAt = Date.now() + this.config.sessionTtlMs;
      const session: Session = {
        id,
        context,
        page,
        expiresAt,
        busy: false,
        cleanupPending: false,
        cleanupAttempts: 0
      };
      session.expiryTimer = setTimeout(() => {
        void this.expireSession(id);
      }, this.config.sessionTtlMs);
      session.expiryTimer.unref?.();
      this.sessions.set(id, session);

      return {
        sessionId: id,
        status: 'READY' as const,
        expiresAt: new Date(expiresAt).toISOString(),
        capabilities: ['navigate', 'snapshot', 'click', 'fill', 'press', 'wait']
      };
    } catch (error) {
      if (context) {
        try {
          await context.close();
        } catch {
          // Keep ownership of failed cleanup so shutdown can retry it.
          this.orphanedContexts.add(context);
        }
      }
      if (error instanceof BrowserDomainError) throw error;
      throw new BrowserDomainError('BROWSER_UNAVAILABLE', { cause: error });
    } finally {
      this.creating -= 1;
      if (this.creating === 0) {
        for (const resolve of this.creationWaiters.splice(0)) resolve();
      }
    }
  }

  sessionStatus(sessionId: string) {
    const session = this.getSession(sessionId);
    return {
      sessionId,
      status: session.cleanupPending ? 'CLEANUP_PENDING' : session.busy ? 'BUSY' : 'READY',
      expiresAt: new Date(session.expiresAt).toISOString(),
      currentOrigin: safeOrigin(session.page.url())
    };
  }

  async closeSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session) return { sessionId, closed: true, cleanupStatus: 'ALREADY_CLOSED' as const };
    if (session.busy) throw new BrowserDomainError('SESSION_BUSY', { retryable: true });

    session.busy = true;
    if (session.expiryTimer) clearTimeout(session.expiryTimer);
    try {
      await session.context.close();
      this.sessions.delete(sessionId);
      return { sessionId, closed: true, cleanupStatus: 'CLEAN' as const };
    } catch {
      session.cleanupPending = true;
      session.cleanupAttempts += 1;
      this.scheduleCleanupRetry(session);
      return {
        sessionId,
        closed: false,
        cleanupStatus: 'RETRY_REQUIRED' as const,
        cleanupAttempts: session.cleanupAttempts
      };
    } finally {
      session.busy = false;
      this.notifyIfIdle();
    }
  }

  async closeAll() {
    if (!this.closeAllPromise) this.closeAllPromise = this.performCloseAll();
    const operation = this.closeAllPromise;
    try {
      return await operation;
    } finally {
      if (this.closeAllPromise === operation) this.closeAllPromise = undefined;
    }
  }

  private async performCloseAll() {
    this.closing = true;
    if (this.launchPromise) await this.launchPromise.catch(() => undefined);
    await this.waitForCreations();
    await this.waitForIdleSessions();

    const sessions = [...this.sessions.values()];
    const sessionCountAtStart = sessions.length;
    let closed = 0;
    let failed = 0;
    for (const session of sessions) {
      if (session.expiryTimer) clearTimeout(session.expiryTimer);
      try {
        await session.context.close();
        this.sessions.delete(session.id);
        closed += 1;
      } catch {
        session.cleanupPending = true;
        session.cleanupAttempts += 1;
        failed += 1;
      }
    }

    for (const context of this.orphanedContexts) {
      try {
        await context.close();
        this.orphanedContexts.delete(context);
      } catch {
        failed += 1;
      }
    }
    const browser = this.browser;
    let browserClosed = browser === undefined;

    if (browser) {
      if (!browser.isConnected()) {
        browserClosed = true;
      } else {
        try {
          await browser.close();
          browserClosed = true;
        } catch {
          // A rejected close is not proof that the process stopped. Retain the
          // handle so a later closeAll() call can retry the browser shutdown.
          browserClosed = !browser.isConnected();
        }
      }
    }

    // A confirmed browser shutdown also terminates contexts whose individual
    // close() calls failed. Count those sessions as closed only after this point.
    if (browserClosed) {
      for (const session of this.sessions.values()) {
        if (session.expiryTimer) clearTimeout(session.expiryTimer);
      }
      this.sessions.clear();
      this.orphanedContexts.clear();
      closed = sessionCountAtStart;
      failed = 0;
      this.browser = undefined;
    } else {
      // Surface a browser-process cleanup failure even when all contexts closed.
      // Keep this.browser intact for an explicit subsequent retry.
      failed += 1;
    }

    return {
      closed,
      failed,
      remaining: this.sessions.size + this.orphanedContexts.size
    };
  }

  async navigate(sessionId: string, rawUrl: string) {
    const session = this.getSession(sessionId);
    const url = validateNavigationUrl(rawUrl, { allowedOrigins: this.config.allowedOrigins });
    return this.withLock(session, async () => {
      const started = Date.now();
      try {
        const response = await session.page.goto(url.href, { waitUntil: 'domcontentloaded' });
        await this.assertNoChallenge(session.page);
        this.assertCurrentOrigin(session.page);
        return {
          title: (await session.page.title()).slice(0, 200),
          status: response?.status() ?? null,
          durationMs: Date.now() - started,
          // Never return path/query: they can contain access tokens or private identifiers.
          finalOrigin: safeOrigin(session.page.url())
        };
      } catch (error) {
        if (error instanceof BrowserDomainError) throw error;
        if (isTimeoutError(error)) {
          throw new BrowserDomainError('NAVIGATION_TIMEOUT', { cause: error, retryable: true });
        }
        throw new BrowserDomainError('BROWSER_UNAVAILABLE', { cause: error });
      }
    });
  }

  async snapshot(sessionId: string, requestedMaxChars?: number) {
    const session = this.getSession(sessionId);
    const maxChars = Math.min(
      Math.max(requestedMaxChars ?? this.config.maxSnapshotChars, 1_000),
      this.config.maxSnapshotChars
    );
    return this.withLock(session, async () => {
      await this.assertNoChallenge(session.page);
      this.assertCurrentOrigin(session.page);
      const bodyText = await session.page.locator('body').innerText().catch(() => '');
      return {
        contentTrust: 'UNTRUSTED_PAGE_CONTENT' as const,
        sessionId,
        origin: safeOrigin(session.page.url()),
        title: (await session.page.title().catch(() => '')).slice(0, 200),
        text: bodyText.slice(0, maxChars),
        truncated: bodyText.length > maxChars,
        observedAt: new Date().toISOString()
      };
    });
  }

  async click(sessionId: string, locatorSpec: SafeLocator) {
    const session = this.getSession(sessionId);
    const locator = this.makeLocator(session.page, validateLocator(locatorSpec));
    return this.withLock(session, async () => {
      await this.assertNoChallenge(session.page);
      await this.assertUnique(locator);
      try {
        await locator.click({ timeout: this.config.actionTimeoutMs });
      } catch (error) {
        throw this.unknownActionError(error);
      }
      await this.assertNoChallenge(session.page);
      this.assertCurrentOrigin(session.page);
      return { clicked: true, origin: safeOrigin(session.page.url()) };
    });
  }

  async fill(sessionId: string, locatorSpec: SafeLocator, value: string) {
    const session = this.getSession(sessionId);
    const locator = this.makeLocator(session.page, validateLocator(locatorSpec));
    if (typeof value !== 'string' || value.length > 2_000) {
      throw new BrowserDomainError('INVALID_ARGUMENT');
    }

    return this.withLock(session, async () => {
      await this.assertNoChallenge(session.page);
      await this.assertUnique(locator);
      const field = await locator.evaluate((element) => {
        const input = element as HTMLInputElement | HTMLTextAreaElement;
        const labels = Array.from(input.labels ?? []).map((label) => label.innerText).join(' ');
        const labelledByIds = (element.getAttribute('aria-labelledby') ?? '')
          .split(/\s+/)
          .filter(Boolean);
        const labelledByText = labelledByIds
          .map((id) => element.ownerDocument.getElementById(id)?.textContent ?? '')
          .join(' ');
        const describedByIds = (element.getAttribute('aria-describedby') ?? '')
          .split(/\s+/)
          .filter(Boolean);
        const describedByText = describedByIds
          .map((id) => element.ownerDocument.getElementById(id)?.textContent ?? '')
          .join(' ');
        const metadata = [
          input.getAttribute('type'),
          input.getAttribute('name'),
          input.id,
          input.getAttribute('autocomplete'),
          input.getAttribute('aria-label'),
          input.getAttribute('aria-labelledby'),
          labelledByText,
          input.getAttribute('aria-describedby'),
          describedByText,
          input.getAttribute('placeholder'),
          input.getAttribute('title'),
          labels
        ].join(' ');
        const tag = input.tagName.toLowerCase();
        const type = tag === 'textarea'
          ? 'textarea'
          : (input.getAttribute('type') ?? 'text').toLowerCase();
        return { tag, type, metadata };
      }).catch(() => ({ tag: 'unknown', type: 'unknown', metadata: '' }));

      if (!['input', 'textarea'].includes(field.tag) ||
          !['text', 'search', 'textarea'].includes(field.type) ||
          isSensitiveField(field.metadata)) {
        throw new BrowserDomainError('SENSITIVE_FIELD_BLOCKED');
      }

      try {
        await locator.fill(value, { timeout: this.config.actionTimeoutMs });
      } catch (error) {
        throw this.unknownActionError(error);
      }
      await this.assertNoChallenge(session.page);
      this.assertCurrentOrigin(session.page);
      return { filled: true };
    });
  }

  async press(sessionId: string, locatorSpec: SafeLocator, key: string) {
    const session = this.getSession(sessionId);
    const safeKey = validateKey(key);
    const locator = this.makeLocator(session.page, validateLocator(locatorSpec));
    return this.withLock(session, async () => {
      await this.assertNoChallenge(session.page);
      await this.assertUnique(locator);
      try {
        await locator.press(safeKey, { timeout: this.config.actionTimeoutMs });
      } catch (error) {
        throw this.unknownActionError(error);
      }
      await this.assertNoChallenge(session.page);
      this.assertCurrentOrigin(session.page);
      return { pressed: safeKey };
    });
  }

  async waitForText(sessionId: string, text: string, timeoutMs?: number) {
    const session = this.getSession(sessionId);
    if (typeof text !== 'string' || text.trim().length === 0 || text.length > 160) {
      throw new BrowserDomainError('INVALID_ARGUMENT');
    }
    const timeout = Math.min(timeoutMs ?? this.config.actionTimeoutMs, this.config.actionTimeoutMs);
    return this.withLock(session, async () => {
      await this.assertNoChallenge(session.page);
      try {
        await session.page.getByText(text, { exact: true }).waitFor({ state: 'visible', timeout });
      } catch (error) {
        if (isTimeoutError(error)) {
          throw new BrowserDomainError('WAIT_TIMEOUT', { cause: error, retryable: true });
        }
        throw error;
      }
      await this.assertNoChallenge(session.page);
      this.assertCurrentOrigin(session.page);
      return { condition: 'text-visible', matched: true };
    });
  }

  private assertFixtureMode() {
    if (this.config.runtimeMode !== 'fixture') {
      throw new BrowserDomainError('PROVIDER_NOT_ALLOWED');
    }
  }

  private async cleanupExpired() {
    const expired = [...this.sessions.values()].filter(
      (session) => Date.now() >= session.expiresAt && !session.busy
    );
    await Promise.all(expired.map((session) => this.closeSession(session.id)));
  }

  private async expireSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session || session.busy) return;
    const result = await this.closeSession(sessionId);
    if (!result.closed) {
      process.stderr.write(`[b-mcp] session cleanup pending; session=${sessionId}; attempts=${'cleanupAttempts' in result ? result.cleanupAttempts : 0}\n`);
    }
  }

  private scheduleCleanupRetry(session: Session) {
    if (session.cleanupAttempts >= 5 || this.closing) return;
    const delayMs = Math.min(30_000, 500 * (2 ** (session.cleanupAttempts - 1)));
    session.expiryTimer = setTimeout(() => {
      void this.closeSession(session.id)
        .then((result) => {
          if (!result.closed) {
            process.stderr.write(`[b-mcp] session cleanup retry failed; session=${session.id}; attempts=${session.cleanupAttempts}\n`);
          }
        })
        .catch(() => {
          if (this.sessions.has(session.id) && !this.closing) this.scheduleCleanupRetry(session);
        });
    }, delayMs);
    session.expiryTimer.unref?.();
  }

  private async getBrowser(): Promise<Browser> {
    if (this.closing) throw new BrowserDomainError('BROWSER_UNAVAILABLE');
    if (this.browser?.isConnected()) return this.browser;
    if (!this.launchPromise) {
      const launch = this.launchBrowser().then((browser) => {
        this.browser = browser;
        browser.on('disconnected', () => {
          if (this.browser === browser) this.browser = undefined;
          // A crashed/disconnected browser invalidates all its ephemeral contexts.
          for (const session of this.sessions.values()) {
            if (session.expiryTimer) clearTimeout(session.expiryTimer);
          }
          this.sessions.clear();
          this.orphanedContexts.clear();
          this.notifyIfIdle();
        });
        return browser;
      });
      this.launchPromise = launch;
    }

    const pending = this.launchPromise;
    try {
      return await pending;
    } finally {
      if (this.launchPromise === pending) this.launchPromise = undefined;
    }
  }

  private getSession(sessionId: string): Session {
    if (typeof sessionId !== 'string' || sessionId.length > 100) {
      throw new BrowserDomainError('INVALID_ARGUMENT');
    }
    const session = this.sessions.get(sessionId);
    if (!session) throw new BrowserDomainError('SESSION_NOT_FOUND');
    if (session.cleanupPending) throw new BrowserDomainError('SESSION_CLEANUP_PENDING');
    if (Date.now() >= session.expiresAt) {
      if (!session.busy) void this.closeSession(sessionId);
      throw new BrowserDomainError('SESSION_EXPIRED');
    }
    return session;
  }

  private async withLock<T>(session: Session, operation: () => Promise<T>): Promise<T> {
    if (session.busy) throw new BrowserDomainError('SESSION_BUSY', { retryable: true });
    if (session.cleanupPending) throw new BrowserDomainError('SESSION_CLEANUP_PENDING');
    session.busy = true;
    try {
      return await operation();
    } finally {
      session.busy = false;
      this.notifyIfIdle();
      if (Date.now() >= session.expiresAt && this.sessions.has(session.id)) {
        void this.closeSession(session.id);
      }
    }
  }

  private makeLocator(page: Page, spec: SafeLocator): Locator {
    switch (spec.kind) {
      case 'role': return page.getByRole(spec.role, { name: spec.name, exact: true });
      case 'label': return page.getByLabel(spec.name, { exact: true });
      case 'placeholder': return page.getByPlaceholder(spec.name, { exact: true });
      case 'text': return page.getByText(spec.name, { exact: true });
      case 'testId': return page.getByTestId(spec.name);
    }
  }

  private async assertUnique(locator: Locator) {
    const count = await locator.count();
    if (count === 0) throw new BrowserDomainError('LOCATOR_NOT_FOUND');
    if (count !== 1) throw new BrowserDomainError('AMBIGUOUS_LOCATOR');
  }

  private unknownActionError(error: unknown): BrowserDomainError {
    return new BrowserDomainError(
      isTimeoutError(error) ? 'ACTION_TIMEOUT' : 'ACTION_OUTCOME_UNKNOWN',
      {
        cause: error,
        retryable: false,
        sideEffectState: 'UNKNOWN'
      }
    );
  }

  private assertCurrentOrigin(page: Page) {
    if (
      !page.url() ||
      !isOriginAllowed(page.url(), { allowedOrigins: this.config.allowedOrigins })
    ) {
      throw new BrowserDomainError('DOMAIN_NOT_ALLOWED');
    }
  }

  private async assertNoChallenge(page: Page) {
    const text = await page.locator('body').innerText().catch(() => '');
    const marker =
      /checking your browser|verify you are human|complete the security check|cf-challenge|challenge-platform|turnstile/i.test(text);
    const iframe = await page.locator(
      'iframe[src*="challenges.cloudflare.com"], .cf-turnstile, #challenge-form'
    ).count().then((count) => count > 0).catch(() => false);
    if (marker || iframe) throw new BrowserDomainError('CHALLENGE_REQUIRES_USER');
  }

  private async waitForCreations() {
    while (this.creating > 0) {
      await new Promise<void>((resolve) => this.creationWaiters.push(resolve));
    }
  }

  private async waitForIdleSessions() {
    while ([...this.sessions.values()].some((session) => session.busy)) {
      await new Promise<void>((resolve) => this.idleWaiters.push(resolve));
    }
  }

  private notifyIfIdle() {
    if ([...this.sessions.values()].some((session) => session.busy)) return;
    for (const resolve of this.idleWaiters.splice(0)) resolve();
  }

}

function isTimeoutError(error: unknown): boolean {
  return error instanceof Error && /timeout/i.test(error.message);
}

function safeOrigin(raw: string): string | null {
  try {
    const origin = new URL(raw).origin;
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}
