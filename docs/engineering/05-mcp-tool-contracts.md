# 05 — قرارداد ابزارهای MCP

## 1. اصول طراحی Tool

- فقط ابزارهای محدود و سطح‌بالا expose شوند.
- هر ورودی با Schema سخت‌گیرانه (مثلاً Zod/Standard Schema مطابق SDK پین‌شده) اعتبارسنجی شود.
- Toolها باید annotation ریسک داشته باشند، اما Annotation جایگزین Policy و Auth نیست.
- `tenantId`, `userId`, `role` یا `deviceId` را از مدل نپذیرید؛ از Auth Context معتبر استخراج کنید.
- `sessionId` به‌تنهایی مجوز نیست؛ مالکیت آن در هر فراخوانی بررسی شود.
- Toolهای destructive یا open-world نیازمند تأیید هستند.
- خروجی‌ها size-limited و Secret-redacted باشند.
- در هیچ Tool، `javascript`, `evaluate`, `cdp_send`, `shell`, `file_read` یا `cookie_export` وجود نداشته باشد.

## 2. Tool List نسخهٔ اول

| Tool | سطح ریسک | رفتار | Annotation پیشنهادی |
|---|---|---|---|
| `browser.health` | پایین | سلامت Runtime/Worker و قابلیت‌ها | read-only, idempotent |
| `browser.session.create` | متوسط | ایجاد Session متعلق به کاربر | non-read-only, idempotent با request key |
| `browser.session.status` | پایین | وضعیت Session خود کاربر | read-only, idempotent |
| `browser.session.close` | متوسط | بستن Session متعلق به کاربر | non-read-only, idempotent |
| `browser.navigate` | بالا | رفتن به URL مجاز | open-world, non-idempotent |
| `browser.snapshot` | متوسط | خروجی ساختاریافته محدود از صفحه | read-only, open-world |
| `browser.click` | بالا | کلیک روی locator مشخص | open-world, non-idempotent |
| `browser.fill` | بالا | پرکردن فیلد | open-world, non-idempotent |
| `browser.press` | بالا | ارسال کلید مجاز | open-world, non-idempotent |
| `browser.wait` | پایین | انتظار برای وضعیت تعریف‌شده | read-only |
| `browser.approval.status` | پایین | مشاهده وضعیت Approval متعلق به کاربر | read-only, idempotent |
| `browser.job.get` | پایین | مشاهده وضعیت Job متعلق به کاربر | read-only, idempotent |
| `browser.job.cancel` | متوسط | لغو Job متعلق به کاربر | idempotent |

این Toolها در اولین MVP قابل محدودکردن‌اند؛ برای PoC لازم نیست همه فعال باشند.

## 3. Schemaهای دامنه‌ای پیشنهادی

### `browser.session.create`

ورودی:

```json
{
  "mode": "ephemeral",
  "browser": "chromium",
  "startUrl": "https://example.org",
  "purpose": "کاربر به‌طور صریح خواسته صفحه مجاز باز شود",
  "requestedCapabilities": ["navigate", "snapshot", "click", "fill"]
}
```

قواعد:
- `mode` در MVP فقط `ephemeral`؛ Persistent با رضایت و Policy جدا.
- `browser` فقط از Enum پشتیبانی‌شده.
- `startUrl` قبل از اجرا Validate شود.
- `purpose` برای Audit است، نه مجوز.
- Capabilities از درخواست Agent بیشتر از Policy نمی‌شوند.

خروجی:

```json
{
  "sessionId": "opaque-session-id",
  "status": "READY",
  "expiresAt": "2026-12-12T22:30:00Z",
  "capabilities": ["navigate", "snapshot", "click", "fill"]
}
```

### `browser.navigate`

ورودی:

```json
{
  "sessionId": "opaque-session-id",
  "url": "https://example.org/path",
  "waitUntil": "domcontentloaded",
  "timeoutMs": 30000
}
```

قواعد:
- فقط `http:` و `https:`.
- URL باید canonicalize شود.
- Host باید در Provider/Domain Allowlist باشد.
- Hostهای loopback، private، link-local، multicast و cloud metadata مسدود شوند مگر یک استثنای توسعه‌ای صریح و جداگانه.
- Redirect chain و مقصد نهایی دوباره بررسی شوند.
- schemeهای `file:`, `javascript:`, `data:`, `chrome:`, `devtools:`, `browser:`, `extension:`، `ftp:` و URLهای داخلی ممنوع‌اند.
- `waitUntil` محدود به Enum معتبر Playwright باشد؛ در صورت تفاوت API نسخه، Adapter آن را ترجمه کند.

خروجی:

```json
{
  "url": "https://example.org/path",
  "title": "Example Domain",
  "status": 200,
  "loadState": "DOM_CONTENT_LOADED",
  "durationMs": 842,
  "finalOrigin": "https://example.org"
}
```

### `browser.snapshot`

ورودی:

```json
{
  "sessionId": "opaque-session-id",
  "format": "accessibility",
  "maxChars": 20000,
  "includeVisibleText": true
}
```

خروجی باید ساختاریافته، دارای `truncated` و `observedAt` باشد. اطلاعات حساس مثل Password Input Value، Token Field، Cookie و Hidden Input به خروجی اضافه نشوند. برای انتخاب locator، شناسه‌های کوتاه و موقتی قابل استفاده ارائه شوند؛ به عنصر داده‌محور و cross-session دسترسی داده نشود.

### `browser.click`

ورودی:

```json
{
  "sessionId": "opaque-session-id",
  "locator": {
    "kind": "role",
    "role": "button",
    "name": "Continue",
    "exact": true
  },
  "approvalId": "server-issued-single-use-approval-id"
}
```

`approvalId` در Schema ورودی اختیاری است، اما اگر Policy Engine بر اساس Origin، نوع عنصر، مقصد و اثر احتمالی Action تأیید را لازم بداند، بدون Approval معتبر هیچ کلیکی انجام نمی‌شود و Tool با `ACTION_REQUIRES_APPROVAL` و یک `approvalRequestId`/مسیر UI امن پاسخ می‌دهد. UI پس از تأیید کاربر، شناسهٔ یک‌بارمصرف صادرشده از سرور را در فراخوانی مجدد همان عملیات قرار می‌دهد. اگر locator، Origin، دادهٔ نرمال‌شده یا Policy Version تغییر کند، Approval قبلی نامعتبر است. مدل نمی‌تواند Approval صادر یا تأیید کند.

Locatorهای قابل‌قبول در MVP:
- `role` + `name` + `exact`
- `label`
- `placeholder`
- `text` فقط با محدودیت exact و طول
- `testId` فقط در Providerهایی که قرارداد DOM آزمایشگاهی مشخص دارند

Selector CSS/XPath عمومی در MVP غیرفعال یا محدود شود. اگر Locator بیش از یک عنصر Match کرد، Tool باید `AMBIGUOUS_LOCATOR` بدهد؛ حدس زدن ممنوع.

### `browser.fill`

ورودی:

```json
{
  "sessionId": "opaque-session-id",
  "locator": {"kind": "label", "name": "Search"},
  "value": "query text"
}
```

در MVP فقط دادهٔ غیرحساس از طریق `value` پذیرفته می‌شود. Password، OTP، Recovery Code، Payment Data و هر دادهٔ حساس باید مستقیماً توسط کاربر در UI مرورگر وارد شود؛ هیچ مقدار حساس از LLM Tool Argument پذیرفته نمی‌شود. اگر در آینده Secret Input Flow اضافه شد، باید خارج از Tool Call متنی، با کانال امن و Threat Model جدا باشد.

### `browser.press`

فقط کلیدهای allowlist شده مانند `Enter`, `Tab`, `Escape`, `ArrowDown` و ترکیب‌های مشخص پذیرفته شوند. ارسال `Control+L`, `Alt+F4`, کلیدهای سیستمی یا shortcutهای غیرضروری ممنوع باشد مگر Feature مجزای Local Companion با تأیید کاربر.

### `browser.wait`

فقط Conditionهای محدود:
- `load-state`
- `url-matches` با الگوی امن
- `locator-visible`
- `locator-hidden`
- `text-visible` محدود

از `waitForTimeout` ثابت به‌عنوان سازوکار اصلی Synchronization استفاده نشود.

## 4. Tool Error Contract

نمونه:

```json
{
  "code": "DOMAIN_NOT_ALLOWED",
  "message": "این دامنه برای این Session مجاز نیست.",
  "retryable": false,
  "correlationId": "corr-id",
  "userAction": null
}
```

نمونهٔ نیاز به تأیید:

```json
{
  "code": "ACTION_REQUIRES_APPROVAL",
  "message": "این عملیات پیش از اجرا نیازمند تأیید کاربر است.",
  "retryable": false,
  "correlationId": "corr-id",
  "userAction": {
    "type": "APPROVAL_REQUIRED",
    "approvalRequestId": "opaque-server-issued-request-id",
    "expiresAt": "2026-12-12T22:00:00Z"
  }
}
```

`approvalRequestId` در این پاسخ فقط یک اشاره‌گر به درخواست است و به‌تنهایی مجوز اجرا نیست؛ UI آن را با Auth Context کاربر بازیابی و Approve/Deny می‌کند.

نمونه Challenge:

```json
{
  "code": "CHALLENGE_REQUIRES_USER",
  "message": "سایت یک مرحلهٔ تأیید انسانی درخواست کرده است.",
  "retryable": false,
  "correlationId": "corr-id",
  "userAction": {
    "type": "MANUAL_VERIFICATION",
    "expiresAt": "2026-12-12T22:00:00Z"
  }
}
```

### Timeout و نتیجهٔ نامعلوم عملیات

- `NAVIGATION_TIMEOUT`: زمان Navigation پایان یافته است؛ فقط در Scope محدود PoC می‌تواند retryable باشد.
- `WAIT_TIMEOUT`: شرط انتظار read-only برقرار نشده است و می‌تواند با همان ورودی دوباره بررسی شود.
- `ACTION_TIMEOUT`: Click/Fill/Press هنگام dispatch timeout شده است؛ `retryable=false` و `sideEffectState=UNKNOWN`.
- `ACTION_OUTCOME_UNKNOWN`: خطای غیرقابل‌طبقه‌بندی پس از شروع dispatch تعاملی؛ `retryable=false` و `sideEffectState=UNKNOWN`.
- Consumer نباید Action دارای `sideEffectState=UNKNOWN` را خودکار تکرار کند. در Control Plane آینده این وضعیت باید به `RECONCILIATION_REQUIRED` نگاشت شود.

## 5. تأیید عملیات حساس

عملیات زیر باید پیش از اجرا نیازمند تأیید صریح UI باشند:

- پرداخت، خرید، ثبت سفارش یا انتقال وجه.
- ارسال پیام/ایمیل/فرم به شخص ثالث.
- حذف، انتشار عمومی یا تغییر مجوز.
- تغییر تنظیمات حساب، رمز یا ایمیل.
- بارگذاری فایل یا دادهٔ حساس.
- پذیرش Terms، قرارداد یا رضایت حقوقی از طرف کاربر.

تأیید باید از UI احراز‌شده و به **خلاصهٔ دقیق عملیات، مقصد، دادهٔ نرمال‌شده/هش آن، Job، Actor و عواقب** bind شود. `approvalId` را فقط سرور صادر می‌کند؛ یک‌بارمصرف و کوتاه‌عمر است. فیلد متنی مانند `riskAcknowledgement` به‌هیچ‌وجه مجوز نیست. تأیید کلی برای کل Session کافی نیست.

## 6. Pagination و حجم خروجی

- Snapshot باید سقف داده داشته باشد.
- برای صفحه‌های طولانی از Cursor/Range یا Pagination استفاده شود.
- تصویر Full Page به‌صورت پیش‌فرض غیر فعال باشد.
- خروجی شامل DOM خام کامل نباشد.
- Response size، token estimate و truncation metadata ثبت شود.

## 7. نسخه‌بندی قرارداد

- قراردادها در Package مستقل و SemVer مدیریت شوند.
- تغییر ناسازگار Tool Name/Schema، Major Version می‌خواهد.
- هر Tool یک `contractVersion` یا Server Version قابل مشاهده داشته باشد.
- تغییر Schema ابتدا در تست contract و سپس در UI/Agent Runtime به‌روز شود.

## 8. مرز Tool و Job

- عملیات سریع و bounded می‌توانند نتیجه را در همان `tools/call` برگردانند؛ هر عملیات طولانی باید به Job سطح برنامه تبدیل شود و `jobId` برگرداند.
- ارتباط MCP وسیلهٔ انتقال درخواست/پاسخ است؛ وضعیت Job و Session در Control Plane ذخیره می‌شود و با قطع MCP از بین نمی‌رود.
- پیشنهاد Toolهای وضعیت: `browser.job.get`, `browser.job.cancel`, `browser.session.status`, `browser.approval.status`.
- Endpoint یا Tool تأیید (`approve`) از طرف مدل تعریف نشود. Approve/Deny فقط از UI احراز‌شده و API کنترل‌پلین انجام می‌شود.
- `browser.approval.status` فقط وضعیت Approvalهایی را نمایش می‌دهد که مالکیت آن‌ها برای Auth Context احراز شده باشد.

## 9. قاعدهٔ قرارداد Approval

نمونهٔ مفهومی (فیلدهای واقعی در Schema نهایی باید با Runtime Schema validate شوند):

```json
{
  "approvalId": "opaque-server-issued-id",
  "binding": {
    "tenantId": "server-derived",
    "userId": "server-derived",
    "jobId": "job-id",
    "origin": "https://approved.example",
    "action": "click",
    "normalizedArgumentsSha256": "sha256:..."
  },
  "expiresAt": "2026-12-12T22:00:00Z",
  "singleUse": true
}
```

`tenantId` و `userId` در این نمونه فقط metadata سمت سرورند؛ هیچ‌کدام از آن‌ها از مدل به‌عنوان منبع مجوز پذیرفته نمی‌شوند. هر تفاوتی در مقصد، locator، داده یا عملیات Approval را باطل می‌کند.

## 10. MCP Tool Annotations و structured output

- `readOnlyHint`, `destructiveHint`, `idempotentHint` و `openWorldHint` باید مطابق رفتار واقعی Tool تنظیم شوند؛ این annotationها جایگزین AuthZ/Policy نیستند.
- در صورت پشتیبانی SDK/Spec پین‌شده، `outputSchema` و `structuredContent` برای خروجی‌های machine-readable تعریف شود و یک خلاصهٔ متنی امن نیز ارائه گردد.
- خطاهای دامنه‌ای باید کد ثابت و پیام امن داشته باشند؛ Exception خام Browser/Provider به مدل نشت نکند.

## 11. قرارداد Toolهای وضعیت و Lifecycle

نمونه‌های زیر قرارداد مفهومی‌اند؛ Schema نهایی باید در کد و Contract Test با SDK پین‌شده تعریف شود.

### `browser.health`

- Input: بدون پارامتر.
- Output: `status`, `browserEngine`, `runtimeVersion`, `capabilities`, `degradedReasons`.
- نباید Environment Secret، مسیرهای محلی حساس یا مشخصات دستگاه را افشا کند.

### `browser.session.status`

- Input: `{ "sessionId": "opaque-session-id" }`.
- Output: `sessionId`, `status`, `expiresAt`, `currentOrigin`, `capabilities`, `lastActivityAt`.
- `currentOrigin` فقط Origin را نشان دهد؛ URL path/query ممکن است دادهٔ حساس داشته باشد.

### `browser.session.close`

- Input: `{ "sessionId": "opaque-session-id", "reason": "USER_REQUESTED" }`.
- Output: `closed`, `cleanupStatus`, `sessionStatus`.
- درخواست close باید idempotent باشد؛ حذف Session با بستن Browser Context یکسان نیست و نتیجهٔ cleanup ثبت شود.

### `browser.job.get`

- Input: `{ "jobId": "opaque-job-id" }`.
- Output: `jobId`, `status`, `attempt`, `createdAt`, `updatedAt`, `safeError`, `resultSummary`, `nextRequiredAction`.
- نتیجه فقط برای Auth Context مالک Job برگردد. `RECONCILIATION_REQUIRED` باید روشن و جداگانه نمایش داده شود.

### `browser.job.cancel`

- Input: `{ "jobId": "opaque-job-id", "reason": "USER_REQUESTED" }`.
- Output: `cancelRequested`, `jobStatus`, `sideEffectState`.
- پاسخ `cancelRequested=true` تضمین rollback یا لغو اثر جانبی ارسال‌شده به سایت نیست.

### `browser.approval.status`

- Input: `{ "approvalId": "opaque-approval-id" }`.
- Output: `status`, `expiresAt`, `boundJobId`, `boundOrigin`, `boundAction`.
- هیچ Endpoint/Toolای برای Approve از طرف مدل وجود ندارد؛ این Tool صرفاً read-only است.
