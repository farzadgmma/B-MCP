import { BrowserDomainError } from './errors.js';

export interface BrowserConfig {
  readonly runtimeMode: 'fixture';
  readonly nodeEnvironment: 'development' | 'test';
  readonly allowedOrigins: ReadonlySet<string>;
  readonly executablePath?: string;
  readonly headless: boolean;
  readonly maxSessions: number;
  readonly sessionTtlMs: number;
  readonly actionTimeoutMs: number;
  readonly navigationTimeoutMs: number;
  readonly maxSnapshotChars: number;
}

function parseInteger(name: string, value: string | undefined, fallback: number, min: number, max: number): number {
  if (value === undefined || value.trim() === '') return fallback;
  const parsed = Number(value);
  if (!Number.isSafeInteger(parsed) || parsed < min || parsed > max) {
    throw new Error(`${name} must be an integer between ${min} and ${max}`);
  }
  return parsed;
}

function parseBoolean(name: string, value: string | undefined, fallback: boolean): boolean {
  if (value === undefined) return fallback;
  if (value === 'true') return true;
  if (value === 'false') return false;
  throw new Error(`${name} must be true or false`);
}

export function loadBrowserConfig(env: Record<string, string | undefined> = {}): BrowserConfig {
  const runtimeMode = env.BROWSER_RUNTIME_MODE ?? 'fixture';
  if (runtimeMode !== 'fixture') {
    throw new BrowserDomainError('PROVIDER_NOT_ALLOWED');
  }
  const nodeEnvironment = env.NODE_ENV ?? 'development';
  if (nodeEnvironment !== 'development' && nodeEnvironment !== 'test') {
    throw new Error('The fixture-only Browser Runtime supports only development or test environments');
  }

  const allowedOrigins = new Set<string>();
  const rawOrigins = env.BROWSER_ALLOWED_ORIGINS ?? '';
  for (const raw of rawOrigins.split(',').map((item) => item.trim()).filter(Boolean)) {
    let url: URL;
    try {
      url = new URL(raw);
    } catch {
      throw new Error('Invalid origin in BROWSER_ALLOWED_ORIGINS');
    }
    if (url.protocol !== 'http:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) {
      throw new Error('Fixture origins must be plain http origins without credentials, path, query or fragment');
    }
    const hostname = url.hostname.toLowerCase();
    if (hostname !== '127.0.0.1' && hostname !== 'localhost' && hostname !== '[::1]') {
      throw new Error('Fixture mode only accepts loopback origins; public Provider automation is disabled');
    }
    allowedOrigins.add(url.origin);
  }

  return Object.freeze({
    runtimeMode,
    nodeEnvironment,
    allowedOrigins,
    ...(env.BROWSER_EXECUTABLE_PATH ? { executablePath: env.BROWSER_EXECUTABLE_PATH } : {}),
    headless: parseBoolean('BROWSER_HEADLESS', env.BROWSER_HEADLESS, true),
    maxSessions: parseInteger('BROWSER_MAX_SESSIONS', env.BROWSER_MAX_SESSIONS, 1, 1, 4),
    sessionTtlMs: parseInteger('BROWSER_SESSION_TTL_MS', env.BROWSER_SESSION_TTL_MS, 900_000, 30_000, 3_600_000),
    actionTimeoutMs: parseInteger('BROWSER_ACTION_TIMEOUT_MS', env.BROWSER_ACTION_TIMEOUT_MS, 10_000, 500, 30_000),
    navigationTimeoutMs: parseInteger('BROWSER_NAVIGATION_TIMEOUT_MS', env.BROWSER_NAVIGATION_TIMEOUT_MS, 30_000, 1_000, 60_000),
    maxSnapshotChars: parseInteger('BROWSER_MAX_SNAPSHOT_CHARS', env.BROWSER_MAX_SNAPSHOT_CHARS, 20_000, 1_000, 30_000)
  });
}
