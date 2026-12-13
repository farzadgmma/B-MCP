export type BrowserErrorCode =
  | 'INVALID_ARGUMENT'
  | 'UNAUTHORIZED'
  | 'FORBIDDEN'
  | 'PROVIDER_NOT_ALLOWED'
  | 'DOMAIN_NOT_ALLOWED'
  | 'UNSAFE_URL'
  | 'SESSION_NOT_FOUND'
  | 'SESSION_EXPIRED'
  | 'SESSION_BUSY'
  | 'SESSION_CLEANUP_PENDING'
  | 'SESSION_LIMIT_REACHED'
  | 'NAVIGATION_TIMEOUT'
  | 'ACTION_TIMEOUT'
  | 'ACTION_OUTCOME_UNKNOWN'
  | 'WAIT_TIMEOUT'
  | 'LOCATOR_NOT_FOUND'
  | 'AMBIGUOUS_LOCATOR'
  | 'SENSITIVE_FIELD_BLOCKED'
  | 'ACTION_NOT_ALLOWED'
  | 'CHALLENGE_REQUIRES_USER'
  | 'RESOURCE_LIMIT_EXCEEDED'
  | 'BROWSER_UNAVAILABLE'
  | 'INTERNAL_ERROR';

export type SideEffectState = 'NOT_STARTED' | 'MAY_HAVE_STARTED' | 'CONFIRMED' | 'UNKNOWN';

const SAFE_MESSAGES: Record<BrowserErrorCode, string> = {
  INVALID_ARGUMENT: 'ورودی درخواست معتبر نیست.',
  UNAUTHORIZED: 'احراز هویت معتبر نیست.',
  FORBIDDEN: 'این عملیات مجاز نیست.',
  PROVIDER_NOT_ALLOWED: 'Provider برای این محیط فعال نیست.',
  DOMAIN_NOT_ALLOWED: 'این دامنه در فهرست مجاز این محیط نیست.',
  UNSAFE_URL: 'نشانی مقصد از نظر سیاست امنیتی مجاز نیست.',
  SESSION_NOT_FOUND: 'نشست مرورگر پیدا نشد.',
  SESSION_EXPIRED: 'نشست مرورگر منقضی شده است.',
  SESSION_BUSY: 'نشست در حال اجرای عملیات دیگری است.',
  SESSION_CLEANUP_PENDING: 'پاک‌سازی نشست کامل نشده و دسترسی به آن مسدود است.',
  SESSION_LIMIT_REACHED: 'سقف نشست‌های فعال پر شده است.',
  NAVIGATION_TIMEOUT: 'زمان مجاز بارگذاری صفحه پایان یافت.',
  ACTION_TIMEOUT: 'زمان عملیات تعاملی پایان یافت؛ نتیجه عملیات ممکن است نامشخص باشد.',
  ACTION_OUTCOME_UNKNOWN: 'نتیجه عملیات تعاملی نامشخص است؛ اجرای مجدد خودکار ممنوع است.',
  WAIT_TIMEOUT: 'شرط انتظار در زمان مجاز برقرار نشد.',
  LOCATOR_NOT_FOUND: 'عنصر موردنظر پیدا نشد.',
  AMBIGUOUS_LOCATOR: 'Locator بیش از یک عنصر را شناسایی می‌کند.',
  SENSITIVE_FIELD_BLOCKED: 'پرکردن فیلد حساس از طریق Tool مجاز نیست.',
  ACTION_NOT_ALLOWED: 'این نوع تعامل در PoC فعال نیست.',
  CHALLENGE_REQUIRES_USER: 'صفحه به تأیید انسانی نیاز دارد؛ اجرای خودکار متوقف شد.',
  RESOURCE_LIMIT_EXCEEDED: 'محدودیت منابع یا اندازه خروجی نقض شده است.',
  BROWSER_UNAVAILABLE: 'موتور مرورگر در دسترس نیست.',
  INTERNAL_ERROR: 'خطای داخلی رخ داد.'
};

export interface BrowserDomainErrorOptions {
  readonly cause?: unknown;
  readonly retryable?: boolean;
  readonly correlationId?: string;
  readonly sideEffectState?: SideEffectState;
}

export class BrowserDomainError extends Error {
  readonly code: BrowserErrorCode;
  readonly retryable: boolean;
  readonly correlationId: string;
  readonly sideEffectState?: SideEffectState;

  constructor(code: BrowserErrorCode, options: BrowserDomainErrorOptions = {}) {
    super(SAFE_MESSAGES[code], options.cause === undefined ? undefined : { cause: options.cause });
    this.name = 'BrowserDomainError';
    this.code = code;
    this.retryable = options.retryable ?? false;
    this.correlationId = options.correlationId ?? globalThis.crypto.randomUUID();
    if (options.sideEffectState !== undefined) {
      this.sideEffectState = options.sideEffectState;
    }
  }

  toSafeObject(): {
    code: BrowserErrorCode;
    message: string;
    retryable: boolean;
    correlationId: string;
    sideEffectState?: SideEffectState;
  } {
    return {
      code: this.code,
      message: this.message,
      retryable: this.retryable,
      correlationId: this.correlationId,
      ...(this.sideEffectState === undefined ? {} : { sideEffectState: this.sideEffectState })
    };
  }
}

export function toSafeError(error: unknown): ReturnType<BrowserDomainError['toSafeObject']> {
  if (error instanceof BrowserDomainError) return error.toSafeObject();
  return new BrowserDomainError('INTERNAL_ERROR').toSafeObject();
}
