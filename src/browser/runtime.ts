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
}

export class BrowserRuntime {
  private browser?: Browser | undefined;
  private launchPromise?: Promise<Browser> | undefined;
  private readonly sessions = new Map<string, Session>();
  private creating = 0;
  private closing = false;

  constructor(private readonly config: BrowserConfig) {}

  health() {
    return {
      status: this.browser?.isConnected() ? 'READY' : 'IDLE',
      browserEngine: 'chromium',
      mode: 'fixture',
      activeSessions: this.sessions.size,
      maxSessions: this.config.maxSessions,
      capabilities: ['session.create', 'session.status', 'session.close', 'navigate', 'snapshot', 'click', 'fill', 'press', 'wait'],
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

    // Reserve capacity synchronously before the first await; otherwise two
    // concurrent calls could both pass the maximum-session check.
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
        if (isOriginAllowed(route.request().url(), { allowedOrigins: this.config.allowedOrigins })) {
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
      this.sessions.set(id, { id, context, page, expiresAt, busy: false });
      return {
        sessionId: id,
        status: 'READY' as const,
        expiresAt: new Date(expiresAt).toISOString(),
        capabilities: ['navigate', 'snapshot', 'click', 'fill', 'press', 'wait']
      };
    } catch (error) {
      if (context) await context.close().catch(() => undefined);
      if (error instanceof BrowserDomainError) throw error;
      throw new BrowserDomainError('BROWSER_UNAVAILABLE', { cause: error });
    } finally {
      this.creating -= 1;
    }
  }

  sessionStatus(sessionId: string) {
    const session = this.getSession(sessionId);
    return {
      sessionId,
      status: session.busy ? 'BUSY' : 'READY',
      expiresAt: new Date(session.expiresAt).toISOString(),
      currentOrigin: safeOrigin(session.page.url())
    };
  }

  async closeSession(sessionId: string) {
    const session = this.sessions.get(sessionId);
    if (!session) return { sessionId, closed: true, cleanupStatus: 'ALREADY_CLOSED' };
    if (session.busy) throw new BrowserDomainError('SESSION_BUSY', { retryable: true });
    this.sessions.delete(sessionId);
    try {
      await session.context.close();
      return { sessionId, closed: true, cleanupStatus: 'CLEAN' };
    } catch {
      return { sessionId, closed: true, cleanupStatus: 'CLEANUP_WARNING' };
    }
  }

  async closeAll() {
    this.closing = true;
    if (this.launchPromise) await this.launchPromise.catch(() => undefined);
    const sessions = [...this.sessions.values()];
    this.sessions.clear();
    await Promise.allSettled(sessions.map((session) => session.context.close()));
    if (this.browser?.isConnected()) await this.browser.close().catch(() => undefined);
    this.browser = undefined;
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
        if (/timeout/i.test(error instanceof Error ? error.message : '')) {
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
      await locator.click({ timeout: this.config.actionTimeoutMs });
      await this.assertNoChallenge(session.page);
      this.assertCurrentOrigin(session.page);
      return { clicked: true, origin: safeOrigin(session.page.url()) };
    });
  }

  async fill(sessionId: string, locatorSpec: SafeLocator, value: string) {
    const session = this.getSession(sessionId);
    const locator = this.makeLocator(session.page, validateLocator(locatorSpec));
    if (typeof value !== 'string' || value.length > 2_000) throw new BrowserDomainError('INVALID_ARGUMENT');

    return this.withLock(session, async () => {
      await this.assertNoChallenge(session.page);
      await this.assertUnique(locator);
      const field = await locator.evaluate((element) => {
        const input = element as HTMLInputElement | HTMLTextAreaElement;
        const labels = Array.from(input.labels ?? []).map((label) => label.innerText).join(' ');
        const metadata = [
          input.getAttribute('type'),
          input.getAttribute('name'),
          input.id,
          input.getAttribute('autocomplete'),
          input.getAttribute('aria-label'),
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

      await locator.fill(value, { timeout: this.config.actionTimeoutMs });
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
      await locator.press(safeKey, { timeout: this.config.actionTimeoutMs });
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
      await session.page.getByText(text, { exact: true }).waitFor({ state: 'visible', timeout });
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
    for (const session of expired) this.sessions.delete(session.id);
    await Promise.allSettled(expired.map((session) => session.context.close()));
  }

  private async getBrowser(): Promise<Browser> {
    if (this.closing) throw new BrowserDomainError('BROWSER_UNAVAILABLE');
    if (this.browser?.isConnected()) return this.browser;
    if (!this.launchPromise) {
      const launch = chromium.launch({
        headless: this.config.headless,
        ...(this.config.executablePath ? { executablePath: this.config.executablePath } : {})
      }).then((browser) => {
        this.browser = browser;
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
    if (Date.now() >= session.expiresAt) {
      if (!session.busy) void this.closeSession(sessionId);
      throw new BrowserDomainError('SESSION_EXPIRED');
    }
    return session;
  }

  private async withLock<T>(session: Session, operation: () => Promise<T>): Promise<T> {
    if (session.busy) throw new BrowserDomainError('SESSION_BUSY', { retryable: true });
    session.busy = true;
    try {
      return await operation();
    } catch (error) {
      if (error instanceof BrowserDomainError) throw error;
      if (/timeout/i.test(error instanceof Error ? error.message : '')) {
        throw new BrowserDomainError('NAVIGATION_TIMEOUT', { cause: error, retryable: true });
      }
      throw new BrowserDomainError('BROWSER_UNAVAILABLE', { cause: error });
    } finally {
      session.busy = false;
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

  private assertCurrentOrigin(page: Page) {
    if (!page.url() || !isOriginAllowed(page.url(), { allowedOrigins: this.config.allowedOrigins })) {
      throw new BrowserDomainError('DOMAIN_NOT_ALLOWED');
    }
  }

  private async assertNoChallenge(page: Page) {
    const text = await page.locator('body').innerText().catch(() => '');
    const marker = /checking your browser|verify you are human|complete the security check|cf-challenge|challenge-platform|turnstile/i.test(text);
    const iframe = await page.locator(
      'iframe[src*="challenges.cloudflare.com"], .cf-turnstile, #challenge-form'
    ).count().then((count) => count > 0).catch(() => false);
    if (marker || iframe) throw new BrowserDomainError('CHALLENGE_REQUIRES_USER');
  }
}

function safeOrigin(raw: string): string | null {
  try {
    const origin = new URL(raw).origin;
    return origin === 'null' ? null : origin;
  } catch {
    return null;
  }
}
