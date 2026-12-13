# 08 — بک‌لاگ اجرایی و تسک‌های مهندسی

## روش اجرا

- هر تسک باید در یک Branch کاری کوچک اجرا و با تست شواهددار بسته شود.
- هیچ تسک با عبارت «انجام شد» بدون فایل/Commit/فرمان/خروجی تست Done نیست.
- ابتدا Repository و Master Plan واقعی خوانده شود؛ مسیر و Naming با ساختار موجود سازگار گردد.
- PR/GitHub Actions مبنای کار نیست؛ طبق قید پروژه، Build/Test روی سرور و Docker انجام شود.
- تسک امنیتی را نمی‌توان به‌خاطر جلو افتادن Feature حذف کرد.

## EPIC B0 — Discovery و Baseline

این بک‌لاگ، سیستم هدف را پوشش می‌دهد؛ اجرای PoC محدود طبق Roadmap می‌تواند بخش‌های B4/B5/B6 را تا فاز بعدی عقب بیندازد، اما آن‌ها را برای Beta حذف نمی‌کند.

### B0-01 — بررسی Repository و وضعیت موجود
- **اولویت:** P0 | **وابستگی:** ندارد
- ساختار Backend، Frontend، Auth، DB، Queue، Docker، Logging و Test Framework را مستند کن.
- dependencyهای موجود و نسخه‌های واقعی را گزارش کن.
- **Done:** گزارش مسیر/ماژول، دیاگرام وضع موجود، ریسک ادغام و فهرست کدهای قابل reuse.

### B0-02 — بررسی نیاز محصول و Providerها
- **اولویت:** P0 | **وابستگی:** B0-01
- `ChatGPT`, `arena.ir` و هر سایت هدف را از نظر API رسمی، Terms، مجوز، robots، سیاست Automation و دامنه بررسی کن.
- **Done:** ماتریس Provider با وضعیت Approved/Unreviewed/Prohibited؛ هیچ Provider نامطمئن فعال نباشد.

### B0-03 — نسخه و Supply Chain Baseline
- **اولویت:** P0 | **وابستگی:** B0-01
- Node LTS، MCP SDK stable، Playwright و dependencyهای لازم را از منابع رسمی بررسی و Version pin کن.
- **Done:** فایل‌های Version، lockfile، dependency report و روش update مشخص باشند.

## EPIC B1 — Design Freeze

### B1-01 — تطبیق ADR با معماری موجود
- **اولویت:** P0 | **وابستگی:** B0-01
- ADRهای این بسته را با Backend واقعی و محدودیت استقرار تطبیق بده.
- **Done:** ADRهای نهایی با دلیل پذیرش/رد، Owner و تاریخ.

### B1-02 — Security Threat Review
- **اولویت:** P0 | **وابستگی:** B1-01
- Data Flow، Trust Boundary، SSRF، Prompt Injection، Session Theft و Tenant Isolation را Review کن.
- **Done:** Threat Register با Risk Level، Mitigation و Test ID.

### B1-03 — Tool Contract Freeze
- **اولویت:** P0 | **وابستگی:** B1-01
- Schema واقعی MCP Tools و Error Contract را مشخص کن.
- **Done:** Contract Tests و نمونه Tool Call برای هر ابزار MVP.

### B1-04 — Provider Compliance Gate
- **اولویت:** P0 | **وابستگی:** B0-02
- برای هر Provider مورد نظر تصمیم ثبت کن.
- **Done:** ChatGPT Web اتوماتیک در حالت غیرفعال/خارج دامنه بماند مگر تأیید مجاز معتبر؛ `arena.ir` تا بررسی در حالت Unreviewed.

## EPIC B2 — Core Contracts و MCP Server

### B2-01 — ایجاد Package قراردادهای دامنه
- **اولویت:** P1 | **وابستگی:** B1-03
- Typeهای Session، Job، Error، Policy، Locator و Event ایجاد کن.
- **Done:** Typecheck، Unit Test و خروجی build موفق.

### B2-02 — پیاده‌سازی MCP Server Skeleton
- **اولویت:** P1 | **وابستگی:** B2-01
- SDK رسمی پین‌شده، `tools/list`, `tools/call`, health و transport انتخاب‌شده را پیاده کن.
- **Done:** Integration Test واقعی MCP Client/Server، نه فقط تست function داخلی.

### B2-03 — Error Mapping و Validation
- **اولویت:** P1 | **وابستگی:** B2-02
- Schema validation، Error Code و Redaction را اضافه کن.
- **Done:** ورودی نامعتبر و خطاهای runtime Error Contract ثابت داشته باشند.

## EPIC B3 — Browser Runtime و Session

### B3-01 — Playwright Runtime Adapter
- **اولویت:** P1 | **وابستگی:** B2-01
- Chromium managed launch و graceful shutdown.
- **Done:** smoke test بازکردن صفحه آزمایشی و cleanup.

### B3-02 — Session Manager
- **اولویت:** P1 | **وابستگی:** B3-01
- Session lifecycle، TTL، ownership، lock و close.
- **Done:** Sessionها جدا و تست cross-session isolation سبز.

### B3-03 — Domain/URL Policy
- **اولویت:** P1 | **وابستگی:** B1-02, B3-01
- scheme allowlist، hostname allowlist، IP classification، redirect/DNS checks.
- **Done:** SSRF test cases و policy denial.

### B3-04 — Navigation + Snapshot
- **اولویت:** P1 | **وابستگی:** B3-02, B3-03
- navigation محدود و snapshot accessibility/text با سقف خروجی.
- **Done:** دو Tool واقعی، timeout و error handling.

### B3-05 — Locator Actions
- **اولویت:** P1 | **وابستگی:** B3-04
- click/fill/press/wait با locator uniqueness و action policy.
- **Done:** تست عدم کلیک روی Locator چندتایی و تست فرم مجاز.

### B3-06 — Challenge Detection/HITL
- **اولویت:** P1 | **وابستگی:** B3-05
- حالت challenge/manual verification و resume/cancel/expiry.
- **Done:** تست با صفحه شبیه‌سازی‌شده؛ هیچ bypass/solver وجود نداشته باشد.

## EPIC B4 — Control Plane و Orchestration

### B4-01 — Job Persistence و State Machine
- **اولویت:** P1 | **وابستگی:** B1-01
- Job schema/migration/state transitions.
- **Done:** transition tests و rejection transition نامعتبر.

### B4-02 — Queue Adapter
- **اولویت:** P1 | **وابستگی:** B4-01
- Queue/Worker dispatch با Redis در Beta؛ Adapter قابل Mock.
- **Done:** restart/retry/duplicate delivery tests.

### B4-03 — Auth/RBAC/Tenant Scope
- **اولویت:** P0 | **وابستگی:** B4-01
- integration با Auth فعلی پروژه؛ enforce ownership per request.
- **Done:** Tenant A به هیچ Session/Job Tenant B دسترسی ندارد.

### B4-04 — Approval API و UI Contract
- **اولویت:** P1 | **وابستگی:** B4-01
- Approval entity، one-time nonce، expiry و binding به operation.
- **Done:** تست تأیید منقضی/تکراری/برای عملیات متفاوت رد شود.

### B4-05 — Quota، Rate Limit و Cancellation
- **اولویت:** P1 | **وابستگی:** B4-02
- per-tenant concurrency، resource quotas و cancel.
- **Done:** فشار بیش از سقف رد یا صف شود؛ cancel در نقطه امن.

## EPIC B5 — Local Companion

### B5-01 — Pairing و Device Identity
- **اولویت:** P1 | **وابستگی:** B4-03
- Pairing code یکبارمصرف، دستگاه قابل Revocation.
- **Done:** کد مصرف‌شده/منقضی و دستگاه revoked نتواند متصل شود.

### B5-02 — Outbound WSS Channel
- **اولویت:** P1 | **وابستگی:** B5-01
- TLS/WSS، heartbeat، reconnect با backoff، signed job envelope.
- **Done:** هیچ inbound public port لازم نباشد؛ replay و invalid signature رد شود.

### B5-03 — Local Isolated Browser Profile
- **اولویت:** P1 | **وابستگی:** B5-02, B3-01
- پروفایل اختصاصی؛ Default Chrome profile ممنوع.
- **Done:** Login user-controlled و persistence/cleanup policy شفاف.

### B5-04 — Companion Lifecycle و UX
- **اولویت:** P2 | **وابستگی:** B5-03
- Tray/status، pause، disconnect، revoke، consent.
- **Done:** کاربر در هر لحظه بداند مرورگر تحت کنترل Job است و بتواند متوقف کند.

## EPIC B6 — Remote Worker

### B6-01 — Worker Container
- **اولویت:** P1 | **وابستگی:** B3-02, B4-02
- image غیر root، محدودیت منابع و Workspace اختصاصی.
- **Done:** container inspection و security baseline.

### B6-02 — Egress Isolation
- **اولویت:** P0 | **وابستگی:** B3-03, B6-01
- Network policy و منع دسترسی به internal/metadata endpoints.
- **Done:** تست اتصال ممنوعه از داخل Worker شکست بخورد.

### B6-03 — Worker Recovery
- **اولویت:** P2 | **وابستگی:** B6-01
- crash cleanup، stale lease، graceful shutdown.
- **Done:** Worker kill در زمان Job باعث state درست و عدم تکرار غیرمجاز شود.

## EPIC B7 — Security و Privacy

### B7-01 — Secret Store و Encryption
- **اولویت:** P0 | **وابستگی:** B4-03
- مدیریت کلید/Secret، Rotation و Revocation.
- **Done:** Secret در DB/Log/Trace plaintext نباشد.

### B7-02 — Redaction Pipeline
- **اولویت:** P0 | **وابستگی:** B2-03
- Redact Header، URL query، input حساس، screenshot/trace.
- **Done:** Canary Secret در هیچ log artifact ظاهر نشود.

### B7-03 — Prompt Injection Tests
- **اولویت:** P0 | **وابستگی:** B3-04, B3-05
- صفحه و Tool Output حاوی دستور غیرقابل‌اعتماد.
- **Done:** مدل نتواند از طریق متن صفحه Policy یا دسترسی را تغییر دهد.

### B7-04 — Supply Chain Security
- **اولویت:** P1 | **وابستگی:** B0-03
- lockfile، vulnerability scan، SBOM و patch workflow.
- **Done:** گزارش Dependency و روش رسیدگی به CVE.

## EPIC B8 — Observability و Operations

### B8-01 — Structured Logs/Metrics/Traces
- **اولویت:** P1 | **وابستگی:** B4-01
- correlation IDs و metricهای queue/worker/browser.
- **Done:** trace یک Job end-to-end و Redaction verification.

### B8-02 — Backup/Restore و Retention
- **اولویت:** P1 | **وابستگی:** B4-01, B7-01
- Backup Postgres و Secret Store؛ پاک‌سازی Artifact.
- **Done:** Restore Drill مستند و موفق.

### B8-03 — Runbooks
- **اولویت:** P2 | **وابستگی:** B8-01
- Worker unhealthy، stuck Job، lost device، leaked secret، provider outage.
- **Done:** هر Incident Runbook دارای detection، containment، recovery و verification.

## EPIC B9 — Product Integration و Release

### B9-01 — Frontend Job Flow
- **اولویت:** P1 | **وابستگی:** B4-04, B4-05
- ایجاد Job، مشاهده پیشرفت، approval، نتیجه و cancellation.
- **Done:** E2E از UI تا نتیجه مرورگر آزمایشی.

### B9-02 — Model Router Integration
- **اولویت:** P1 | **وابستگی:** B2-02, B9-01
- Model Router بتواند Tool را طبق policy و scope انتخاب کند.
- **Done:** API Provider و Browser Tool دو مسیر مستقل باشند.

### B9-03 — Load/Resilience Test
- **اولویت:** P1 | **وابستگی:** B6-03, B8-01
- concurrency، queue backpressure، crash و downstream timeout.
- **Done:** اهداف NFR و سقف منابع پاس شوند.

### B9-04 — Release Gate و Rollback
- **اولویت:** P0 | **وابستگی:** همه Epicهای P0/P1
- Release Checklist، migration/rollback و feature flag.
- **Done:** Gateهای سند 13 بدون استثنای باز اجرا شوند.

## ترتیب اولویت اجرایی

1. B0 و B1: Discovery، Compliance و Security Design.
2. B2 و B3: MCP + Browser Runtime محدود برای PoC.
3. B4 و B7: Control Plane، Auth و امنیت قبل از Multi-user.
4. B5: Local Companion برای سناریوی مرورگر شخصی.
5. B6: Remote Worker برای توسعهٔ چندکاربره.
6. B8 و B9: عملیات، یکپارچه‌سازی، بار و Release.

**ممنوعیت:** شروع B5/B6 برای چندکاربره‌کردن پیش از پاس شدن Tenant Isolation، URL Policy و Secret Handling.

## EPIC B10 — Reliability و Security Controls تکمیلی

### B10-01 — MCP Stateless Contract و Job Resource
- **اولویت:** P0 | **وابستگی:** B1-03
- وضعیت Job/Session را از MCP transport جدا کن؛ برای کار طولانی `jobId` و query/cancel مشخص تعریف کن.
- **Done:** قطع اتصال MCP باعث گم‌شدن Job نشود؛ Integration Test پس از reconnect وضعیت معتبر را بخواند.

### B10-02 — Outbox و Attempt/Fencing
- **اولویت:** P0 برای Beta | **وابستگی:** B4-01, B4-02
- DB Outbox، Attempt table، Lease expiry و fencing token اضافه کن.
- **Done:** Crash بین Commit DB و Queue publish باعث گم‌شدن Job نشود؛ Worker قدیمی نتواند نتیجه را ثبت کند.

### B10-03 — Unknown Outcome/Reconciliation
- **اولویت:** P0 | **وابستگی:** B4-01, B4-02
- `RECONCILIATION_REQUIRED` و سیاست عدم retry خودکار برای side effect نامعلوم را پیاده کن.
- **Done:** timeout بعد از dispatch عملیات mock را دوباره اجرا نکند و وضعیت نامعلوم آشکار باشد.

### B10-04 — Approval Binding و Replay Protection
- **اولویت:** P0 | **وابستگی:** B4-04
- Approval فقط از UI احراز‌شده؛ bind به Actor/Job/Origin/Action/Argument hash/Policy/expiry/nonce.
- **Done:** approval برای تغییر یک فیلد، مقصد، Job یا Actor رد شود؛ replay رد شود.

### B10-05 — Network Egress Enforcement
- **اولویت:** P0 برای Remote Worker | **وابستگی:** B3-03, B6-01
- Egress proxy/firewall و test harness برای DNS/redirect/subresource/WebSocket.
- **Done:** درخواست به loopback/private/metadata از داخل Worker در سطح شبکه fail شود.

### B10-06 — Browser Process Isolation Baseline
- **اولویت:** P0 پیش از SaaS Beta | **وابستگی:** B6-01
- سطح جداسازی Process/Container براساس Tenant Trust Tier تعریف کن؛ Context را Sandbox تلقی نکن.
- **Done:** تست cross-tenant فایل/Process/Context و document معماری جداسازی.

### B10-07 — Public Repository Secret Hygiene
- **اولویت:** P0 | **وابستگی:** B0-01
- `.gitignore`, secret scanning policy و جلوگیری از commit Storage State/Trace/Profile/Downloads.
- **Done:** Canary secret و فایل‌های auth test توسط pre-commit/server check شناسایی و رد شوند.

## اصلاح ترتیب اجرا

1. B0/B1 کامل: Repository Discovery، مجوز Provider، ADR و Threat Model.
2. B2/B3 در **Local PoC تک‌کاربره با Fixture**؛ بدون Provider ثالث، Remote Worker یا Persistent Profile.
3. B4/B7/B10 بخش‌های P0 قبل از هر قابلیت چندکاربره یا اثر جانبی واقعی.
4. B5 Local Companion فقط با Device Gateway و Device Identity مستقل.
5. B6 Remote Worker بعد از Egress و Process Isolation؛ Context-only برای SaaS کافی نیست.
6. B8/B9 و Release فقط پس از عبور Gateها.

**قاعدهٔ سخت:** توالی تسک‌ها می‌تواند با شواهد Repository تغییر کند، اما P0های امنیتی/مجوزی پیش‌نیاز فعال‌کردن Browser Execution چندکاربره‌اند.
