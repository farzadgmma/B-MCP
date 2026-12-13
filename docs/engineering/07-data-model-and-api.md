# 07 — مدل داده و APIهای Backend

## 1. اصول داده

- PostgreSQL منبع حقیقت برای Job، Session metadata، Approval و Audit است.
- Redis برای Queue/Lock/Rate Limit/Transient coordination است؛ دادهٔ حیاتی فقط در Redis نگهداری نشود.
- محتوای کامل صفحه و Secret در جدول‌های عملیاتی ذخیره نشود مگر ضرورت، رضایت و Retention مشخص داشته باشد.
- تمام موجودیت‌های متعلق به کاربر باید `tenant_id` و مالکیت روشن داشته باشند.
- زمان‌ها UTC و در DB از نوع `timestamptz` ذخیره شوند.

## 2. موجودیت‌ها

### `browser_devices`

- `id` UUID
- `tenant_id` UUID
- `user_id` UUID
- `display_name`
- `public_key_thumbprint`
- `credential_reference` (اشاره‌گر Secret Store، نه Secret خام)
- `status`: `PENDING_PAIRING | ACTIVE | REVOKED | OFFLINE`
- `last_seen_at`, `created_at`, `revoked_at`

### `browser_sessions`

- `id` UUID/opaque ID
- `tenant_id`, `user_id`, `device_id` nullable
- `mode`: `EPHEMERAL | PERSISTENT_LOCAL | PERSISTENT_REMOTE`
- `browser_engine`, `runtime_id`
- `status`: `CREATING | READY | BUSY | WAITING_FOR_USER | CLOSING | CLOSED | EXPIRED | FAILED`
- `allowed_origins` JSONB یا relation مجزا
- `capabilities` JSONB
- `secret_reference` nullable
- `expires_at`, `last_activity_at`, `created_at`, `closed_at`

### `browser_jobs`

- `id` UUID
- `tenant_id`, `user_id`, `session_id`
- `idempotency_key` unique per tenant
- `target_provider_id` nullable (فقط برای Browser Target ثبت‌شده)، `mode`: `LOCAL | REMOTE`
- `status`: `QUEUED | AUTHORIZING | RUNNING | WAITING_FOR_USER | RETRY_SCHEDULED | RECONCILIATION_REQUIRED | SUCCEEDED | FAILED | CANCELLED | REJECTED | EXPIRED`
- `requested_capabilities` JSONB
- `policy_version`
- `input_reference` (به ورودی محدود/رمزنگاری‌شده یا storage اشاره کند)
- `result_reference` nullable
- `error_code`, `safe_error_message`
- `attempt`, `max_attempts`, `worker_id`, `lease_expires_at`, `last_heartbeat_at`
- `created_at`, `started_at`, `finished_at`, `expires_at`

### `browser_approvals`

- `id` UUID
- `tenant_id`, `user_id`, `job_id`
- `approval_type`: `HUMAN_CHALLENGE | SENSITIVE_ACTION | REAUTH | PERMISSION`
- `operation_summary`
- `operation_hash` از Canonical Arguments و Destination
- `destination_origin`
- `policy_version` در زمان درخواست
- `data_summary` بدون Secret
- `status`: `PENDING | APPROVED | DENIED | EXPIRED | CANCELLED`
- `approved_by`, `approved_at`, `expires_at`, `consumed_at`
- `approval_nonce_hash`؛ Nonce خام فقط یک‌بار در مسیر امن UI/سرور و هرگز در Log ذخیره شود

### `browser_audit_events`

- `id` UUID
- `tenant_id`, `actor_type`, `actor_id`
- `job_id`, `session_id`, `device_id` nullable
- `event_type`
- `origin`, `tool_name`, `policy_decision`
- `correlation_id`
- `metadata_redacted` JSONB
- `created_at`

### `provider_registry`

- `provider_id`, `display_name`, `mode` (مقادیر API/Browser فقط در registry عمومی Control Plane هستند؛ Browser MCP برای jobهای خودش فقط target browser مجاز را reference می‌کند)
- `status`: `UNREVIEWED | APPROVED | SUSPENDED | PROHIBITED`
- `terms_url`, `api_docs_url`, `reviewed_at`, `reviewed_by`
- `allowed_origins`, `allowed_capabilities`
- `policy_version`, `notes`

## 3. Job State Machine

```mermaid
stateDiagram-v2
  [*] --> QUEUED
  QUEUED --> AUTHORIZING
  AUTHORIZING --> RUNNING
  AUTHORIZING --> REJECTED
  RUNNING --> WAITING_FOR_USER
  WAITING_FOR_USER --> RUNNING
  WAITING_FOR_USER --> EXPIRED
  RUNNING --> SUCCEEDED
  RUNNING --> FAILED: known terminal failure
  RUNNING --> RECONCILIATION_REQUIRED: side effect uncertain
  RUNNING --> CANCELLED
  QUEUED --> CANCELLED
  FAILED --> RETRY_SCHEDULED: retry policy permits
  RETRY_SCHEDULED --> QUEUED: create a new attempt
  RECONCILIATION_REQUIRED --> SUCCEEDED: effect confirmed
  RECONCILIATION_REQUIRED --> FAILED: no effect confirmed
```

قواعد انتقال:
- `SUCCEEDED`, `REJECTED`, `CANCELLED`, `EXPIRED` Terminal هستند. `FAILED` نیز پایان یک Attempt است؛ فقط Retry Policy مجاز می‌تواند Attempt جدید بسازد. `RECONCILIATION_REQUIRED` تا تعیین نتیجه نباید Retry شود.
- Retry فقط در خطاهای مشخص و عملیات idempotent مجاز است. برای side effect با outcome نامعلوم، Attempt جدید ممنوع و Reconciliation اجباری است.
- Job برگشت‌ناپذیر پس از ارسال به Provider نباید کورکورانه Retry شود.
- `WAITING_FOR_USER` با Expiry مشخص و Cancel قابل خاتمه است.

## 4. REST API پیشنهادی Control Plane

Prefix نمونه: `/api/v1/browser`

| Method | Endpoint | کاربرد |
|---|---|---|
| POST | `/sessions` | ایجاد Session مجاز و Ephemeral |
| GET | `/sessions/{sessionId}` | مشاهده وضعیت Session متعلق به کاربر |
| POST | `/jobs` | ایجاد Job |
| GET | `/jobs/{jobId}` | مشاهده وضعیت Job متعلق به کاربر |
| POST | `/jobs/{jobId}/cancel` | درخواست Cancel |
| GET | `/approvals/{approvalId}` | مشاهده وضعیت Approval متعلق به کاربر/UI |
| POST | `/jobs/{jobId}/approvals/{approvalId}` | ثبت Approve/Deny فقط از UI احراز‌شده |
| POST | `/devices/pairing-sessions` | شروع Pairing |
| POST | `/devices/pairing-sessions/{id}/complete` | تکمیل Pairing با یک‌بارمصرف |
| GET | `/devices` | لیست دستگاه‌های خود کاربر |
| DELETE | `/devices/{deviceId}` | Revoke دستگاه |
| GET | `/sessions` | Sessionهای مجاز کاربر |
| POST | `/sessions/{sessionId}/close` | بستن Session |
| GET | `/providers` | Providerهای فعال مجاز برای Tenant |

الزامات:
- Auth middleware و Tenant Scope در تمام Routeها.
- Request schema validation.
- Rate limit و body-size cap.
- Idempotency برای `POST /jobs`.
- Response شامل `requestId` و `correlationId`.
- SSE/WebSocket برای Eventهای Job فقط با Auth و Subscription scope؛ polling برای MVP قابل قبول است.

## 5. Event Contract

نمونه:

```json
{
  "eventId": "uuid",
  "eventType": "browser.job.status_changed",
  "version": 1,
  "tenantId": "tenant-uuid",
  "jobId": "job-uuid",
  "occurredAt": "2026-12-12T20:00:00Z",
  "correlationId": "corr-id",
  "payload": {
    "previousStatus": "RUNNING",
    "status": "WAITING_FOR_USER",
    "reasonCode": "CHALLENGE_REQUIRES_USER"
  }
}
```

Event نباید شامل Cookie، Password، raw HTML یا متن حساس صفحه باشد.

## 6. نمونه DDL اولیه (برای بحث، نه migration آماده)

```sql
CREATE TABLE browser_jobs (
  id uuid PRIMARY KEY,
  tenant_id uuid NOT NULL,
  user_id uuid NOT NULL,
  session_id uuid,
  idempotency_key text NOT NULL,
  target_provider_id text NOT NULL,
  mode text NOT NULL,
  status text NOT NULL,
  policy_version text NOT NULL,
  input_reference text,
  result_reference text,
  error_code text,
  safe_error_message text,
  attempt integer NOT NULL DEFAULT 0,
  max_attempts integer NOT NULL DEFAULT 1,
  created_at timestamptz NOT NULL DEFAULT now(),
  started_at timestamptz,
  finished_at timestamptz,
  expires_at timestamptz NOT NULL,
  UNIQUE (tenant_id, idempotency_key)
);

CREATE INDEX browser_jobs_tenant_created_idx
  ON browser_jobs (tenant_id, created_at DESC);

CREATE INDEX browser_jobs_status_created_idx
  ON browser_jobs (status, created_at);
```

## 7. حذف و Retention

پیشنهاد اولیه:
- Ephemeral Browser Context: پس از Job close و تأیید cleanup حذف شود.
- Screenshot/Trace: خاموش به‌صورت پیش‌فرض؛ در صورت نیاز مدت کوتاه (مثلاً حداکثر 24 ساعت در PoC/Beta) و دسترسی محدود.
- Audit metadata: مدت نگهداری مطابق سیاست سازمانی/قانونی؛ محتوای حساس در آن ذخیره نشود.
- Persistent Session: فقط با رضایت و مدت مشخص؛ کاربر بتواند revoke و delete کند.
- حذف Tenant باید به حذف/غیرفعال‌سازی Device، Session، Artifact و Secret Reference منجر شود.

## 8. موجودیت‌های تکمیلی برای اجرای قابل بازیابی

### `browser_job_attempts`

- `id`, `job_id`, `attempt_no`, `worker_id`, `lease_token_hash`
- `status`, `started_at`, `heartbeat_at`, `finished_at`
- `effect_state`: `NOT_STARTED | MAY_HAVE_STARTED | CONFIRMED | UNKNOWN`
- `error_code`, `result_reference`, `created_at`

هر Dispatch یک Attempt مستقل می‌سازد. Worker Lease باید قابل انقضا و fencing-token داشته باشد تا Worker قدیمی نتواند بعد از واگذاری Lease نتیجهٔ جدید را overwrite کند.

### `browser_job_events`

- `id`, `job_id`, `attempt_id`, `sequence`, `event_type`, `payload_redacted`, `occurred_at`
- Unique: `(job_id, sequence)` برای ترتیب قابل‌ردیابی.
- payload شامل Secret، Cookie یا raw page content نمی‌شود.

### `browser_outbox`

- `id`, `aggregate_type`, `aggregate_id`, `event_type`, `payload_redacted`, `created_at`, `published_at`, `publish_attempts`
- Job و Outbox record در یک DB transaction ذخیره می‌شوند؛ publisher پس از Commit پیام Queue را می‌فرستد.

### `browser_artifacts`

- `id`, `tenant_id`, `user_id`, `job_id`, `storage_key`, `media_type`, `size_bytes`, `sha256`, `encryption_key_ref`, `expires_at`, `deleted_at`
- هیچ storage key یا path قابل حدس نباید به‌تنهایی مجوز دسترسی باشد.

## 9. قواعد Consistency و Queue

- PostgreSQL مرجع حقیقت است؛ Redis/Queue فقط delivery و coordination است.
- تحویل Queue را at-least-once فرض کنید؛ exactly-once برای اثر جانبی خارجی ادعا نشود.
- ایجاد Job و Outbox باید اتمیک باشد. Queue message فقط حاوی شناسه و metadata حداقلی است، نه Cookie یا ورودی حساس.
- Worker پیش از اجرا مالکیت Job، Lease/Fencing Token، Policy Version و Scope را بررسی کند.
- `idempotency_key` باید در هر Tenant یکتا و دارای TTL/retention مستند باشد؛ تکرار key با payload متفاوت باید `409 IDEMPOTENCY_CONFLICT` بدهد.
- Retry به Attempt جدید منجر می‌شود و audit trail Attempt قبلی حفظ می‌شود.

## 10. ملاحظات DDL و Migration

DDL نمونهٔ بالا صرفاً نمونهٔ بحث است و Production-ready نیست. قبل از migration واقعی باید این موارد به آن افزوده شوند:

- CHECK constraints برای Enum/Status/Mode و Positive timeout/attemptها.
- foreign key و حذف/soft-delete متناسب با retention.
- unique index برای `(tenant_id, idempotency_key)` و قاعدهٔ conflict payload.
- partial index برای Jobهای صف/فعال و lease expiry.
- Row-Level Security در صورت استفاده، همراه با `SET LOCAL` در Transaction و تست pool reuse؛ RLS به‌تنهایی جایگزین Authorization application layer نیست.
- migration rollback/forward-only strategy و backup پیش از migration پرریسک.

## 11. API تأیید و وضعیت نامعلوم

- `POST /jobs/{jobId}/approvals/{approvalId}` فقط برای احراز هویت UI و با CSRF/anti-replay در صورت Cookie Auth؛ API نباید در دسترس Tool مدل باشد.
- payload باید `decision: APPROVE | DENY` و نسخهٔ binding را ارسال کند؛ سرور مجدداً actor، operation hash، expiry و nonce را اعتبارسنجی می‌کند.
- `GET /jobs/{jobId}` باید `RECONCILIATION_REQUIRED` و اقدام بعدی مجاز را صریح نشان دهد.
- لغو یا انقضای Approval قبل از Dispatch باید اجرا را متوقف کند؛ پس از شروع side effect فقط status واقعی گزارش شود.
