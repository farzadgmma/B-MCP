# 10 — استقرار و عملیات

## 1. الگوی استقرار

### Local Development / POC

- MCP Server با `stdio` یا Transport محلی انتخاب‌شده.
- Chromium توسط Playwright در پروفایل مجزا اجرا شود.
- در صورت نیاز، PostgreSQL/Redis با Docker Compose برای تست Orchestration.
- تست‌ها روی fixtureهای محلی و صفحات تحت مالکیت اجرا شوند.

### Server / Beta

```mermaid
flowchart LR
  LB[Reverse Proxy / TLS] --> API[Backend API]
  API --> DB[(PostgreSQL)]
  API --> R[(Redis)]
  R --> W1[Browser Worker 1]
  R --> W2[Browser Worker 2]
  API --> MCP[MCP HTTP Gateway]
  MCP --> R
  LC[Local Companion] -. outbound WSS .-> API
  API --> OBS[Metrics / Logs / Traces]
  W1 --> OBS
  W2 --> OBS
```

- Reverse Proxy تنها نقطهٔ ورودی عمومی است.
- MCP HTTP با TLS، Auth، Origin validation و Rate Limit.
- Browser Worker در شبکهٔ داخلی محدود؛ هیچ ورودی عمومی مستقیم.
- Local Companion فقط اتصال outbound برقرار می‌کند.
- PostgreSQL و Redis از اینترنت عمومی بسته باشند.

## 2. Docker Hardening

- تصویر رسمی و پین‌شده.
- اجرای Non-root.
- `read_only: true` در صورت سازگاری؛ مسیرهای موقت محدود.
- `cap_drop: [ALL]` و افزودن حداقل Capability لازم.
- `no-new-privileges`.
- CPU، memory، pids و disk quota.
- بدون Docker Socket.
- بدون Host Network.
- Volume اختصاصی برای هر Worker/Job در صورت نیاز.
- Network policy برای مسدودکردن private/metadata egress.
- `init: true` برای Reaping Processها در صورت نیاز.
- Healthcheck واقعی و readiness جدا از liveness.

## 3. Configuration

نمونه متغیرها؛ مقدار واقعی Secret نباید در فایل نمونه وارد شود:

```dotenv
NODE_ENV=production
LOG_LEVEL=info
BROWSER_ENGINE=chromium
BROWSER_HEADLESS=true
BROWSER_MAX_CONTEXTS=2
BROWSER_MAX_PAGES_PER_CONTEXT=5
BROWSER_JOB_TIMEOUT_MS=120000
BROWSER_NAVIGATION_TIMEOUT_MS=30000
BROWSER_ACTION_TIMEOUT_MS=10000
BROWSER_ALLOWED_ORIGINS=https://example.org
DATABASE_URL_FILE=/run/secrets/database_url
REDIS_URL_FILE=/run/secrets/redis_url
MCP_TRANSPORT=streamable-http
MCP_AUTH_ISSUER_URL=https://identity.example.invalid
MCP_RESOURCE_AUDIENCE=https://mcp.example.invalid
ARTIFACT_RETENTION_HOURS=24
```

- Config schema در Startup validate شود.
- `BROWSER_ALLOWED_ORIGINS` در Production نباید wildcard عمومی داشته باشد.
- Secretها از Docker Secret، OS Secret Store یا Vault/KMS تزریق شوند؛ `.env` فقط برای Development محلی.
- Startup اگر تنظیم امنیتی اجباری غایب باشد Fail Closed کند.

## 4. Monitoring و Alerting

### Metrics
- `browser_jobs_total{status,mode,provider}`
- `browser_job_duration_seconds`
- `browser_queue_wait_seconds`
- `browser_worker_active_jobs`
- `browser_worker_crashes_total`
- `browser_sessions_active`
- `browser_session_cleanup_failures_total`
- `browser_tool_calls_total{tool,error_code}`
- `browser_human_approvals_total{type,status}`
- `browser_policy_denials_total{reason}`
- `browser_resource_usage_bytes`

Labelها نباید Tenant ID با cardinality بالا یا داده محرمانه داشته باشند؛ Tenant-specific analytics از مسیر امن جداگانه باشد.

### Alertها
- Worker crash rate بالاتر از حد.
- Session cleanup failure.
- Queue age بالا.
- DB/Redis connectivity failure.
- Policy Denial spike یا suspicious tool usage.
- Device credential failures غیرعادی.
- CPU/RAM saturation.
- Error rate/Job failure spike.

## 5. Logging

Structured JSON با فیلدهای:
- timestamp, level, service, version
- trace_id, correlation_id, job_id, session_id
- tenant pseudonymous reference (در صورت نیاز)
- event_name, tool_name, duration_ms
- error_code, retryable

ممنوع در Log:
- Password، OTP، Cookie، Authorization header، API key.
- Raw HTML کامل.
- متن کامل Prompt/صفحه مگر با opt-in و Redaction.
- Screenshot یا Browser Trace بدون سیاست نگهداری.

## 6. Backup و Recovery

- PostgreSQL Backup منظم و تست Restore.
- Redis را به‌عنوان Queue/Cache در نظر بگیر؛ قابلیت بازسازی Jobهای قابل Dispatch از DB لازم است.
- Secret Store backup و key rotation plan.
- Artifactها در Storage مجزا و رمزنگاری‌شده.
- Sessionهای Ephemeral پس از Crash از نو ساخته شوند؛ Sessionهای Persistent از طریق Lifecycle امن بازیابی شوند، نه با کپی خام پروفایل به Worker دلخواه.
- هر Restore باید با آزمون مالکیت Tenant و عدم نشت داده بررسی شود.

## 7. Graceful Shutdown

- دریافت Job جدید متوقف شود.
- Jobهای در حال اجرا تا deadline یا نقطه امن ادامه پیدا کنند.
- Jobهای non-terminal به وضعیت قابل بازیابی برگردند.
- Browser Contextها بسته یا به‌صورت امن terminate شوند.
- Lease/Lockها آزاد یا منقضی شوند.
- هر Job نتیجهٔ نهایی یا وضعیت بازیابی داشته باشد.

## 8. Runbookهای الزامی

1. Worker unhealthy/crashed.
2. Job stuck in RUNNING.
3. Local Companion lost.
4. Session suspected compromised.
5. Secret leakage incident.
6. Provider policy change / automation prohibited.
7. Database/Redis outage.
8. Browser resource exhaustion.
9. SSRF/prompt-injection incident.
10. Artifact retention/deletion failure.

هر Runbook باید Detection، Containment، Recovery، Verification و Communication Owner را تعریف کند.

## 9. Network و Device Gateway

- Remote Worker باید فقط از طریق Network Egress Proxy/Firewall به مقصدهای Approved دسترسی داشته باشد.
- دسترسی به PostgreSQL، Redis، Cloud Metadata، Kubernetes API، Docker Socket و شبکهٔ Control Plane از Browser Namespace ممنوع است؛ Worker فقط credential محدود به Queue/Result Endpoint دارد.
- Local Companion فقط اتصال outbound `wss://` به Device Gateway برقرار می‌کند. Gateway باید Pairing، Token/Device Proof، revocation، heartbeat، message size limit و replay protection داشته باشد.
- CDP endpoint در Localhost تنها داخل Process/namespace مورد اعتماد قابل استفاده است؛ هیچ UI/Agent remote اجازه دریافت arbitrary CDP URL ندارد.

## 10. Secret Injection و Configuration Correctness

- مقدارهای `*_FILE` فقط وقتی معتبرند که loader برنامه واقعاً از خواندن فایل پشتیبانی کند؛ در غیر این صورت secret را توسط Runtime/Secret Manager به Environment امن تزریق کنید.
- رشته‌هایی مثل `secret://...` نمونهٔ URL قابل اتصال به PostgreSQL/Redis نیستند؛ فقط در صورت پیاده‌سازی Secret Resolver اختصاصی قابل استفاده‌اند.
- `.env.example` فقط نام متغیر و placeholder غیرمحرمانه داشته باشد؛ `.env`، Browser Profile و Playwright `storageState` در `.gitignore` باشند.
- startup باید TLS/Auth/allowlist/egress configuration لازم را validate کند و در حالت ناقص Fail Closed باشد.

## 11. Version و Release Evidence

- `node --version`, `npm ls`, MCP SDK, Playwright, Browser revision و OS/Container image digest در هر Milestone ثبت شود.
- dependency نسخه‌دار در lockfile باشد؛ Docker image با digest pin شود.
- patch سطح امنیتی Browser/Playwright در maintenance plan تعریف شود؛ ارتقای Browser با regression suite همراه باشد.
- لاگ‌های تست و Traceهای مورد نیاز قبل از انتشار redacted و با TTL محدود نگهداری شوند.
