import { BrowserDomainError } from './errors.js';

export type SafeLocator =
  | { readonly kind: 'role'; readonly role: 'button' | 'link' | 'textbox' | 'checkbox' | 'radio' | 'heading'; readonly name: string; readonly exact: true }
  | { readonly kind: 'label'; readonly name: string }
  | { readonly kind: 'placeholder'; readonly name: string }
  | { readonly kind: 'text'; readonly name: string; readonly exact: true }
  | { readonly kind: 'testId'; readonly name: string };

export const ALLOWED_KEYS = new Set(['Enter', 'Tab', 'Escape', 'ArrowDown', 'ArrowUp']);
const MAX_LOCATOR_TEXT = 120;

export function validateLocator(locator: SafeLocator): SafeLocator {
  const name = 'name' in locator ? locator.name : '';
  if (typeof name !== 'string' || name.trim().length === 0 || name.length > MAX_LOCATOR_TEXT) {
    throw new BrowserDomainError('INVALID_ARGUMENT');
  }
  if ((locator.kind === 'role' || locator.kind === 'text') && locator.exact !== true) {
    throw new BrowserDomainError('INVALID_ARGUMENT');
  }
  return locator;
}

export function validateKey(key: string): string {
  if (!ALLOWED_KEYS.has(key)) throw new BrowserDomainError('ACTION_NOT_ALLOWED');
  return key;
}
