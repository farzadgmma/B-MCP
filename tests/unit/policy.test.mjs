import test from 'node:test';
import assert from 'node:assert/strict';
import { validateNavigationUrl } from '../../.test-dist/domain/url-policy.js';
import { BrowserDomainError } from '../../.test-dist/domain/errors.js';
import { validateLocator, validateKey } from '../../.test-dist/domain/locator.js';
import { loadBrowserConfig } from '../../.test-dist/domain/config.js';
import { isSensitiveField } from '../../.test-dist/domain/sensitive-field.js';

const allowedOrigins = new Set(['http://127.0.0.1:4173']);

test('accepts only an exact configured fixture origin', () => {
  const url = validateNavigationUrl('http://127.0.0.1:4173/index.html', { allowedOrigins });
  assert.equal(url.origin, 'http://127.0.0.1:4173');
});

test('rejects unapproved hosts, ports and subdomain lookalikes', () => {
  for (const url of [
    'http://127.0.0.1:4174/',
    'http://127.0.0.1.evil.example:4173/',
    'http://127.0.0.1:4173.evil.example/',
    'http://localhost:4173/',
    'https://127.0.0.1:4173/'
  ]) {
    assert.throws(() => validateNavigationUrl(url, { allowedOrigins }), BrowserDomainError);
  }
});

test('rejects credentials, non-http schemes and non-loopback IP literals', () => {
  for (const url of [
    'http://user:pass@127.0.0.1:4173/',
    'file:///etc/passwd',
    'javascript:alert(1)',
    'http://10.0.0.1:4173/',
    'http://169.254.169.254/latest/meta-data/',
    'http://0x0a000001:4173/',
    'http://167772161:4173/'
  ]) {
    assert.throws(() => validateNavigationUrl(url, { allowedOrigins }), BrowserDomainError);
  }
});

test('accepts exact, constrained locator forms and rejects fuzzy locators', () => {
  assert.equal(
    validateLocator({ kind: 'role', role: 'button', name: 'Submit', exact: true }).name,
    'Submit'
  );
  assert.throws(
    () => validateLocator({ kind: 'role', role: 'button', name: 'Submit', exact: false }),
    BrowserDomainError
  );
  assert.throws(
    () => validateLocator({ kind: 'text', name: 'x'.repeat(121), exact: true }),
    BrowserDomainError
  );
});

test('allows only the small non-system key allowlist', () => {
  assert.equal(validateKey('Enter'), 'Enter');
  assert.throws(() => validateKey('Control+L'), BrowserDomainError);
  assert.throws(() => validateKey('Alt+F4'), BrowserDomainError);
});

test('fixture config fails closed for production or public origins', () => {
  assert.throws(
    () => loadBrowserConfig({ NODE_ENV: 'production', BROWSER_RUNTIME_MODE: 'fixture' }),
    /only development or test environments/
  );
  assert.throws(
    () => loadBrowserConfig({ NODE_ENV: 'test', BROWSER_ALLOWED_ORIGINS: 'https://chatgpt.com' }),
    /plain http origins/
  );
  const config = loadBrowserConfig({
    NODE_ENV: 'test',
    BROWSER_ALLOWED_ORIGINS: 'http://127.0.0.1:4173'
  });
  assert.deepEqual([...config.allowedOrigins], ['http://127.0.0.1:4173']);
  assert.equal(config.nodeEnvironment, 'test');
});

test('blocks password, authentication, payment and financial form metadata', () => {
  for (const marker of [
    'password', 'otp_code', 'access_token', 'credit card number', 'debit_card',
    'billing address', 'cvv', 'cvc', 'IBAN', 'routing_number', 'recovery code',
    'رمز عبور', 'شماره کارت', 'کد تأیید'
  ]) {
    assert.equal(isSensitiveField(marker), true, `expected ${marker} to be classified sensitive`);
  }
  assert.equal(isSensitiveField('Search query'), false);
});

test('rejects malformed, oversized and unsupported navigation URLs', () => {
  for (const url of [
    '',
    'x'.repeat(2_049),
    'blob:http://127.0.0.1:4173/id',
    'ftp://127.0.0.1:4173/file',
    'http://localhost.:4173/',
    'http://[::ffff:7f00:1]:4173/',
    'http://192.168.1.10:4173/',
    'http://[fe80::1]:4173/'
  ]) {
    assert.throws(
      () => validateNavigationUrl(url, { allowedOrigins }),
      BrowserDomainError,
      `expected URL to be rejected: ${url.slice(0, 80)}`
    );
  }
});

test('enforces configuration bounds and rejects non-loopback origins', () => {
  for (const env of [
    { NODE_ENV: 'test', BROWSER_MAX_SESSIONS: '5' },
    { NODE_ENV: 'test', BROWSER_SESSION_TTL_MS: '29999' },
    { NODE_ENV: 'test', BROWSER_SESSION_TTL_MS: '3600001' },
    { NODE_ENV: 'test', BROWSER_ACTION_TIMEOUT_MS: '499' },
    { NODE_ENV: 'test', BROWSER_NAVIGATION_TIMEOUT_MS: '60001' },
    { NODE_ENV: 'test', BROWSER_MAX_SNAPSHOT_CHARS: '999' },
    { NODE_ENV: 'test', BROWSER_ALLOWED_ORIGINS: 'http://192.168.1.10:4173' },
    { NODE_ENV: 'test', BROWSER_ALLOWED_ORIGINS: 'http://localhost.:4173' }
  ]) {
    assert.throws(() => loadBrowserConfig(env));
  }
});

test('accepts only valid locator names and rejects unsupported/system keys', () => {
  for (const locator of [
    { kind: 'label', name: '' },
    { kind: 'placeholder', name: ' '.repeat(4) },
    { kind: 'testId', name: 'x'.repeat(121) }
  ]) {
    assert.throws(() => validateLocator(locator), BrowserDomainError);
  }
  for (const key of ['Control+L', 'Alt+F4', 'Meta+R', 'Shift+Insert', 'F12']) {
    assert.throws(() => validateKey(key), BrowserDomainError);
  }
});

test('unknown interactive outcomes are explicitly non-retryable', () => {
  const error = new BrowserDomainError('ACTION_TIMEOUT', {
    retryable: false,
    sideEffectState: 'UNKNOWN'
  });
  assert.deepEqual(
    {
      code: error.toSafeObject().code,
      retryable: error.toSafeObject().retryable,
      sideEffectState: error.toSafeObject().sideEffectState
    },
    {
      code: 'ACTION_TIMEOUT',
      retryable: false,
      sideEffectState: 'UNKNOWN'
    }
  );
});

test('sensitive-field metadata includes placeholder and aria-labelledby content', () => {
  assert.equal(isSensitiveField('type=text placeholder=Enter your account password'), true);
  assert.equal(isSensitiveField('aria-labelledby=payment-security-code'), true);
  assert.equal(isSensitiveField('aria-labelledby=عنوان کد ملی'), true);
  assert.equal(isSensitiveField('placeholder=Search products'), false);
});
