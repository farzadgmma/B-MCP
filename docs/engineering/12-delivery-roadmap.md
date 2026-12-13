# 12 — Roadmap و دروازه‌های تحویل

## فاز 0 — Discovery و Compliance (قبل از کدنویسی)

**هدف:** فهمیدن سیستم موجود و مشخص‌کردن اینکه کدام Providerها واقعاً مجازند.

خروجی:
- Repository Map و Integration Map.
- Provider Compliance Matrix.
- تصمیم Local vs Remote برای MVP.
- تأیید Stack/SDK/Version.
- Risk Register و ADR.

**Exit Gate:** هیچ وابستگی مبهم به اتوماسیون ChatGPT Web یا دورزدن Challenge باقی نماند.

## فاز 1 — MCP + Browser PoC محدود

**هدف:** اثبات پروتکل و کنترل مرورگر روی یک صفحهٔ آزمایشی مجاز و تحت کنترل خودمان.

Scope:
- MCP Server skeleton.
- Browser health.
- Session create/status/close.
- Navigate به `http://127.0.0.1` fixture فقط در تست محلی؛ این استثناء توسعه‌ای باید در Production غیرفعال باشد.
- Snapshot.
- Click/Fill محدود.
- Cleanup.

خروجی:
- Source Code.
- MCP Client integration test.
- Browser fixture.
- Demo evidence redacted.

**Exit Gate:** Protocol، session isolation، error handling و cleanup سبز؛ هیچ Provider واقعی ثالث لازم نیست.

## فاز 2 — Security Baseline و Control Plane

**هدف:** تبدیل PoC تک‌کاربره به سرویس قابل‌کنترل.

Scope:
- Authentication/RBAC/Tenant scope.
- PostgreSQL Job/Session/Audit.
- URL allowlist/SSRF Defense.
- HITL state.
- Secret redaction.
- Idempotency و cancellation.

**Exit Gate:** Tenant isolation، SSRF suite، Prompt Injection tests و Secret leakage tests سبز.

## فاز 3 — Local Companion

**هدف:** انجام کار در مرورگر محلی کاربر بدون افشای CDP.

Scope:
- Device pairing.
- Outbound WSS.
- Browser profile اختصاصی.
- Pause/Stop/Revocation.
- User login دستی.

**Exit Gate:** دستگاه revoked/unauthorized نتواند اجرا کند؛ Companion بدون public inbound port کار کند.

## فاز 4 — Remote Worker و Queue

**هدف:** اجرای ایزوله روی سرور.

Scope:
- Redis/BullMQ یا Queue انتخاب‌شده.
- Worker Container و resource limits.
- Egress network policy.
- Crash recovery و cleanup.

**Exit Gate:** Worker network isolation و per-tenant concurrency تست شوند.

## فاز 5 — Product Integration

**هدف:** اتصال از رابط کاربری Corp MobtakerAI.

Scope:
- Create Job.
- Real-time/polling status.
- Human approval UX.
- Result display.
- Model Router tool calling.
- Usage/quota accounting.

**Exit Gate:** E2E از UI تا Browser fixture پاس شود؛ Providerهای Unreviewed قابل انتخاب نباشند.

## فاز 6 — Beta Hardening

**هدف:** تحمل بار محدود و عملیات واقعی کنترل‌شده.

Scope:
- Load/resilience tests.
- Backup/restore drill.
- Monitoring/alerts.
- Runbooks.
- Dependency/SBOM review.
- Security review.

**Exit Gate:** Gate سند 13 برای Beta پاس شود.

## فاز 7 — Production Readiness

**هدف:** انتشار کنترل‌شده.

Scope:
- Penetration test / external review بر اساس ریسک.
- Capacity plan و SLO.
- Disaster recovery.
- Privacy/retention policy.
- Provider-by-provider approval.
- Rollback and incident exercise.

**Exit Gate:** تمام معیارهای Production Gate سند 13 تأیید و Owner مشخص داشته باشند.

## قاعدهٔ تحویل مایلستون

برای جلوگیری از از دست رفتن کار در سرور/خاموشی:
- هر مایلستون حداکثر چند تسک مستقل داشته باشد.
- پس از پاس شدن تست‌ها، commit محلی و در صورت تأیید روند پروژه push به branch انجام شود.
- قبل از هر shutdown، وضعیت Git، artifactها و jobهای فعال ثبت شوند.
- هیچ مایلستون بزرگ و مبهمی با چندین خروجی بدون checkpoint اجرا نشود.

## تصریح دامنهٔ PoC

PoC اولیه **Local, single-user, test-fixture-only** است. در این مرحله:

- `stdio` MCP Transport و یک MCP Client واقعی.
- Managed Chromium و Ephemeral Context.
- Fixture محلی/داخلی با allowlist ویژهٔ `NODE_ENV=test`.
- Session create/status/close، navigate، snapshot و فقط تعامل غیرحساس.
- بدون Login ثالث، ChatGPT Web، Arena، CAPTCHA Solver، Persistent profile، Remote Worker، Redis، چندمستاجری یا عملیات مالی.
- تمام fixture exceptionها در Production غیرقابل‌فعال‌سازی باشند.

## Dependency Gate قبل از Beta

Beta فقط بعد از تکمیل Auth/RBAC، Device/Worker identity، outbox، attempt/fencing، unknown-outcome handling، approval binding، egress enforcement و process/container isolation شروع شود. کم‌کردن Scope برای PoC مجاز است؛ حذف این کنترل‌ها برای Beta/Production مجاز نیست.
