import { isIP } from 'node:net';
import { BrowserDomainError } from './errors.js';

const FORBIDDEN_SCHEMES = new Set([
  'file:', 'javascript:', 'data:', 'blob:', 'chrome:', 'devtools:', 'about:', 'ftp:'
]);

export interface UrlPolicyConfig {
  readonly allowedOrigins: ReadonlySet<string>;
}

function isLoopback(hostname: string): boolean {
  const host = hostname.toLowerCase();
  return host === 'localhost' || host === '127.0.0.1' || host === '[::1]';
}

export function validateNavigationUrl(raw: string, config: UrlPolicyConfig): URL {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > 2_048) {
    throw new BrowserDomainError('INVALID_ARGUMENT');
  }

  let url: URL;
  try {
    url = new URL(raw);
  } catch {
    throw new BrowserDomainError('UNSAFE_URL');
  }

  if (!['http:', 'https:'].includes(url.protocol) || FORBIDDEN_SCHEMES.has(url.protocol)) {
    throw new BrowserDomainError('UNSAFE_URL');
  }
  if (url.username || url.password || !url.hostname || url.hostname.endsWith('.')) {
    throw new BrowserDomainError('UNSAFE_URL');
  }

  // The PoC allows only explicit loopback fixture origins. Reject every other
  // IPv4/IPv6 literal before comparing with the exact-origin allowlist.
  const ipVersion = isIP(url.hostname.replace(/^\[|\]$/g, ''));
  if (ipVersion !== 0 && !isLoopback(url.hostname)) {
    throw new BrowserDomainError('UNSAFE_URL');
  }

  if (!config.allowedOrigins.has(url.origin)) {
    throw new BrowserDomainError('DOMAIN_NOT_ALLOWED');
  }

  return url;
}

export function isOriginAllowed(raw: string, config: UrlPolicyConfig): boolean {
  try {
    const url = new URL(raw);
    return ['http:', 'https:'].includes(url.protocol) &&
      !url.username &&
      !url.password &&
      config.allowedOrigins.has(url.origin);
  } catch {
    return false;
  }
}
