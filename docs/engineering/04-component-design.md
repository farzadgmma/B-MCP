# 04 — طراحی اجزا و مرز ماژول‌ها

## 1. ساختار پیشنهادی Repository

ایجنت باید ابتدا ساختار واقعی پروژه را بررسی کند. ساختار زیر پیشنهاد است، نه دستور برای بازنویسی Monorepo موجود:

```text
packages/
  browser-mcp-contracts/       # Shared domain types, schemas, error codes
  browser-mcp-server/          # MCP transport + tool registration
  browser-runtime/              # Playwright adapter and lifecycle
  browser-policy/               # URL, domain, action and risk policy
  browser-session/              # Session ownership/lifecycle abstraction
  browser-worker/               # Remote execution worker
  browser-local-companion/      # Local device companion
  browser-target-adapters/     # Approved browser target policies only
  device-gateway/              # Outbound Local Companion command channel
  worker-dispatch/             # Remote worker lease/dispatch adapter
  # Agent Runtime, Model Router, product UI and official model API adapters
  # remain external consumers/integrations, not part of Browser MCP core.
apps/
  web/                          # Existing Corp MobtakerAI UI
infra/
  docker/
  compose/
docs/
  engineering/
```

اگر پروژه از قبل Backend/Queue/Auth مشترک دارد، از آن reuse شود؛ ساخت سرویس موازی بدون دلیل معماری ممنوع است.

## 2. اجزای اصلی

### 2.1 `BrowserMcpServer`

مسئولیت:
- ثبت Toolها با Schema معتبر.
- استخراج Auth Context از Transport/Host قابل اعتماد.
- اعتبارسنجی ورودی و اجرای Policy قبل از Dispatch.
- تبدیل Exceptionها به Error Contract.
- مدیریت اتصال و Lifecycle Transport.

نباید:
- خود Browser را برای هر فراخوانی از نو ایجاد کند.
- مالکیت Tenant را از آرگومان مدل بپذیرد.
- Browser/Context object را به بیرون نشت دهد.

### 2.2 `BrowserRuntime`

Interface پیشنهادی:

```ts
interface BrowserRuntime {
  createSession(input: CreateSessionInput): Promise<BrowserSessionHandle>;
  closeSession(sessionId: SessionId, reason: CloseReason): Promise<void>;
  navigate(sessionId: SessionId, input: NavigateInput): Promise<NavigationResult>;
  snapshot(sessionId: SessionId, input: SnapshotInput): Promise<PageSnapshot>;
  click(sessionId: SessionId, input: LocatorActionInput): Promise<ActionResult>;
  fill(sessionId: SessionId, input: FillInput): Promise<ActionResult>;
  press(sessionId: SessionId, input: PressInput): Promise<ActionResult>;
  waitFor(sessionId: SessionId, input: WaitInput): Promise<WaitResult>;
  getStatus(sessionId: SessionId): Promise<SessionStatus>;
}
```

Interface بالا قراردادی است؛ ایجنت باید آن را با API واقعی Playwright نسخهٔ پین‌شده پیاده کند.

### 2.3 `BrowserPolicyEngine`

سیاست‌ها:
- مجاز بودن Provider/Origin/Domain.
- Scheme و URL validation.
- Action risk classification.
- Human approval requirements.
- Quota و rate limits.
- Download permission.
- Session retention.

Policy باید deny-by-default باشد. Allowlist باید نسخه‌دار و Audit شود.

### 2.4 `SessionManager`

مسئولیت:
- ایجاد شناسه Session.
- Bind به Tenant/User/Device/Worker.
- ثبت وضعیت و زمان انقضا.
- قفل تک‌Job برای Session در MVP.
- مدیریت close/cleanup و recovery.
- ذخیره Secret فقط از طریق Secret Store؛ نه در DB به‌صورت plaintext.

### 2.5 `JobOrchestrator`

مسئولیت:
- ثبت Job و Idempotency.
- بررسی مجوز و Quota.
- Dispatch به Local Companion یا Remote Worker.
- کنترل Retry/Timeout/Cancel.
- ذخیره Job Event و نتیجه.
- تغییر وضعیت به `WAITING_FOR_USER` در Challenge/Approval.

### 2.6 `LocalCompanion`

مسئولیت:
- Pairing دستگاه و Device Credential.
- اتصال outbound به Backend با WSS.
- دریافت Jobهای محدود و اعتبارسنجی Scope.
- اجرای Browser Runtime محلی در User Data Directory اختصاصی.
- ارسال Event/Result با حداقل داده لازم.
- توقف و قطع امن در خروج کاربر، انقضای Credential یا قطع ارتباط.

Companion نباید API عمومی localhost برای کنترل Browser باز کند مگر از طریق IPC محلی امن و احراز هویت‌شده. پورت HTTP ناامن و CORS به‌تنهایی امنیت محسوب نمی‌شوند.

### 2.7 `RemoteBrowserWorker`

مسئولیت:
- Poll/Subscribe صف مجاز.
- ساخت Sandbox و Browser Context.
- اعمال Egress Policy.
- اجرای Job، Heartbeat و نتیجه.
- cleanup حتی پس از Crash.

یک Worker نباید Sessionهای دو Tenant را در یک Persistent Profile به اشتراک بگذارد.

### 2.8 `BrowserTargetAdapter`

این Adapter فقط برای تعامل مرورگری با یک دامنهٔ مشخص و صریحاً Approved است؛ API رسمی مدل‌ها در Model Router/Backend خارج از این Repository باقی می‌ماند.

```ts
interface BrowserTargetAdapter {
  readonly targetId: string;
  readonly policyVersion: string;
  allowedOrigins(): readonly string[];
  allowedCapabilities(): readonly BrowserCapability[];
  healthCheck(): Promise<TargetHealth>;
  classifyAction(input: BrowserAction): Promise<ActionRiskDecision>;
}
```

Adapter برای سایت ممنوع/بررسی‌نشده نباید ثبت یا فعال شود. API Adapterهای OpenAI و سایر مدل‌ها خارج از Browser MCP و در Model Router قرار دارند.

## 3. مدیریت وضعیت

- State machine Job در سند `07-data-model-and-api.md` تعریف شده است.
- Runtime eventها به‌صورت typed event منتشر شوند: `session.created`, `navigation.started`, `navigation.completed`, `approval.required`, `job.succeeded`, `job.failed`.
- Eventها شامل متن کامل صفحه یا Secret نباشند.
- Job Worker idempotent باشد؛ در duplicate dispatch دوباره خرید/ارسال پیام انجام ندهد.

## 4. مدیریت خطا

خطاهای دامنه‌ای حداقل:

- `INVALID_ARGUMENT`
- `UNAUTHORIZED`
- `FORBIDDEN`
- `TENANT_SCOPE_MISMATCH`
- `PROVIDER_NOT_ALLOWED`
- `DOMAIN_NOT_ALLOWED`
- `UNSAFE_URL`
- `SESSION_NOT_FOUND`
- `SESSION_EXPIRED`
- `SESSION_BUSY`
- `SESSION_CLEANUP_PENDING`
- `NAVIGATION_TIMEOUT`
- `ACTION_TIMEOUT`
- `ACTION_OUTCOME_UNKNOWN`
- `WAIT_TIMEOUT`
- `LOCATOR_NOT_FOUND`
- `AMBIGUOUS_LOCATOR`
- `ACTION_REQUIRES_APPROVAL`
- `CHALLENGE_REQUIRES_USER`
- `RATE_LIMITED`
- `RESOURCE_LIMIT_EXCEEDED`
- `WORKER_UNAVAILABLE`
- `CANCELLED`
- `INTERNAL_ERROR`

هر Error باید `retryable`، `safeMessage`، `correlationId` و در صورت نیاز `userAction` داشته باشد. Stack Trace فقط در Log امن نگهداری شود.

## 5. مرزهای وابستگی

- MCP Server به Interfaceهای Browser Runtime، Policy و Session وابسته است؛ مستقیماً به جزییات DB یا UI وابسته نیست.
- Runtime به Playwright وابسته است؛ Core فقط Domain Contract می‌شناسد.
- Model Router به MCP Client و Provider API adapter وابسته است؛ Browser MCP از Model Router شناختی ندارد.
- Frontend فقط با Backend API کار می‌کند؛ هرگز مستقیم به Worker یا CDP متصل نمی‌شود.

## 6. اجزای تکمیلی لازم برای Production

### 6.1 `DeviceGateway`

- کانال outbound احراز‌شدهٔ WSS از دستگاه Pairشده را terminate می‌کند.
- Job envelope را با Tenant/User/Device/Job/Scope/Expiry تطبیق می‌دهد.
- از replay با `commandId`، nonce، expiry و sequence کنترل‌شده جلوگیری می‌کند.
- این Gateway کنترل عمومی CDP یا Shell ارائه نمی‌کند؛ فقط commandهای versioned دامنه‌ای می‌پذیرد.

### 6.2 `ApprovalService`

- Approval را فقط پس از احراز هویت مجدد/معتبر کاربر از طریق UI صادر می‌کند.
- Approval به operation hash، destination origin، Job، Actor و expiry bind می‌شود.
- nonce را یک‌بارمصرف نگه می‌دارد و از مصرف مجدد جلوگیری می‌کند.
- مدل و MCP Tool حق Approve کردن درخواست خود را ندارند.

### 6.3 `NetworkEgressPolicy`

- مقصدهای مجاز را در سطح URL و شبکه بررسی می‌کند.
- DNS resolution، IP class، Redirect و subresource را در برابر policy می‌سنجد.
- در Remote Worker، egress proxy/firewall تنها مرجع enforce شبکه است.

### 6.4 `ArtifactStore`

- فایل‌ها را با owner، tenant، job، media type، size و expiry ثبت می‌کند.
- Artifactها private، encrypted و دارای signed short-lived access URL هستند.
- خام HTML، profile و storage state در حالت عادی ذخیره/صادر نمی‌شوند.

### 6.5 `OutboxPublisher`

- Job/Approval و پیام Dispatch را در یک تراکنش DB با Outbox ثبت می‌کند.
- Publisher بعد از Commit رویداد را به Queue می‌فرستد؛ تحویل Queue ممکن است at-least-once باشد.
- Worker با Job Attempt و Idempotency کنترل‌شده Duplicate Delivery را بی‌اثر می‌کند.

## 7. قرارداد اجرایی داخلی

- Commandها نسخه‌دار، typed و محدود به Enum هستند؛ arbitrary JavaScript، arbitrary URL fetch یا Shell در Command Bus وجود ندارد.
- هر command دارای `commandId`, `jobId`, `attemptId`, `tenantId`, `userId`, `deviceId/workerId`, `expiresAt`, `policyVersion` و `correlationId` است.
- Device/Worker قبل از اجرا ownership، expiry، scope، policy version و امضای/اعتبار کانال را بررسی می‌کند.
- Result شامل outcome صریح است: `COMPLETED`, `REJECTED`, `FAILED`, `UNKNOWN`; نتیجهٔ `UNKNOWN` باید به reconciliation منجر شود.
