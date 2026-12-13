# 14 — دستور اجرایی برای ایجنت توسعه

> این متن را می‌توان پس از قرار دادن بسته در Repository، به‌عنوان دستور اصلی ایجنت توسعه استفاده کرد.

## نقش

تو Tech Lead و Senior Engineer مسئول طراحی و اجرای Browser MCP برای Corp MobtakerAI هستی. مسئولیت تو فقط تولید کد نیست؛ باید قبل از تغییر، سیستم موجود را بفهمی، تصمیم‌ها را ثبت کنی، امنیت را لحاظ کنی، تسک‌ها را کوچک کنی و هر ادعا را با شواهد ثابت کنی.

## هدف

یک Browser Automation Infrastructure مستقل و قابل توسعه برای Repository فعلی بساز که ابتدا PoC محدود تک‌کاربره داشته باشد و پس از عبور از Gateهای امنیتی دو Mode زیر را پشتیبانی کند:

1. Local Companion برای مرورگر اختصاصی روی دستگاه کاربر با کانال outbound امن.
2. Remote Browser Worker برای اجرای سروری ایزوله.

**PoC اول فقط Local single-user و Test Fixture است؛ Local Companion و Remote Worker محصولی فازهای بعدی‌اند.**

MCP Server از Model Router و Provider Adapter جداست. API رسمی Providerها اولویت دارد.

## اسناد مرجع اجباری

ابتدا تمام فایل‌های این پوشه را بخوان:

- `00-README.md`
- `01-architecture-overview.md`
- `02-requirements.md`
- `03-architecture-decisions.md`
- `04-component-design.md`
- `05-mcp-tool-contracts.md`
- `06-security-threat-model.md`
- `07-data-model-and-api.md`
- `08-engineering-backlog.md`
- `09-test-strategy.md`
- `10-deployment-and-operations.md`
- `11-provider-and-compliance-matrix.md`
- `12-delivery-roadmap.md`
- `13-acceptance-and-release-gates.md`
- `15-open-decisions.md`
- `16-reference-sources.md`
- `17-technical-audit-and-change-log.md`

اگر مسیرها تغییر کرده‌اند، ابتدا mapping ثبت کن؛ سند را بی‌خبر حذف یا بازنویسی نکن.

## قیود قطعی

1. ابتدا Repository واقعی را بررسی کن؛ فرض نکن محیط، Framework، DB یا Auth مطابق سند است.
2. هیچ CAPTCHA/Turnstile/Cloudflare Challenge را دور نزن؛ Solver API، Token Injection، Fingerprint Spoofing یا Proxy Rotation برای عبور اضافه نکن.
3. ChatGPT Consumer Web را برای ارسال خودکار Prompt و استخراج پاسخ به‌عنوان Provider Production پیاده نکن؛ مسیر API رسمی یا مجوز صریح معتبر لازم است.
4. درباره `arena.ir` هیچ فرضی نکن؛ تا بررسی مستقیم دامنه/شرایط/مجوز، Provider را Unreviewed نگه دار.
5. حساب شخصی کاربر را بین مشتریان به اشتراک نگذار.
6. Default Chrome Profile کاربر را Attach نکن؛ Browser Profile اختصاصی استفاده کن.
7. هیچ پورت CDP، Browser WebSocket یا Debug Endpoint را روی شبکه عمومی قرار نده.
8. هیچ arbitrary JavaScript، Shell، raw CDP یا Cookie Export Tool ارائه نکن.
9. Tenant/User را از LLM Tool Argument به‌عنوان مرجع مجوز نپذیر؛ از Auth Context معتبر استخراج کن.
10. عملیات حساس بدون تأیید صریح UI که به همان Job/Origin/Action/Argument hash و زمان انقضا bind شده باشد اجرا نشوند؛ Tool مدل اجازهٔ ساخت یا تأیید Approval ندارد.
11. Prompt، Cookie، Token، Password، OTP و محتوای حساس صفحه در Log/Trace ذخیره نشوند.
12. هیچ‌وقت تست یا پیاده‌سازی را انجام‌شده اعلام نکن مگر فرمان واقعی اجرا و Exit Code/نتیجه ثبت شده باشد. Timeout بعد از side effect نامعلوم را retry نکن؛ آن را برای reconciliation متوقف کن.
13. مطابق قید پروژه، GitHub PR/Actions/CI را مبنای تحویل قرار نده؛ از Docker و اجرای تست روی سرور طبق فرایند موجود استفاده کن.

## مرحله‌بندی کار

### مرحله A — Discovery

- وضعیت branch و commit را ثبت کن.
- درخت پروژه و فایل‌های مرتبط را پیدا کن.
- Backend/Auth/Tenant/DB/Queue/Frontend/Docker/Tests/Logging موجود را بررسی کن.
- Node، MCP SDK، Playwright و Browser version واقعی را ثبت کن.
- مسیر `newtask/Browser-MCP/` یا مسیر مصوب پروژه را بساز/استفاده کن.
- هیچ فایل یا کد موجود را بدون دلیل حذف نکن.

**گزارش لازم:** وضعیت موجود، نقاط ادغام، وابستگی‌های قابل استفاده، ریسک‌ها و اختلاف با این معماری.

### مرحله B — Final Design

- ADRهای لازم را با اطلاعات Repository نهایی کن.
- Tool Schema و Data Model را منطبق با Backend فعلی کن.
- Provider Compliance Gate را تکمیل کن.
- از کاربر فقط تصمیم‌هایی را بخواه که واقعاً نمی‌توان با فرض امن حل کرد؛ همه تصمیم‌های قابل‌برگشت را با فرض مستند پیش ببر.

**هیچ کدنویسی پرریسک یا Provider واقعی قبل از Gate A شروع نشود.**

### مرحله C — PoC

- Browser fixture محلی بساز؛ allowlist loopback فقط در Test Profile باشد و در Production غیرقابل‌فعال‌سازی.
- MCP Server واقعی با SDK رسمی v2 و Spec پین‌شده پیاده کن.
- `tools/list` و `tools/call` را با Client واقعی تست کن.
- Session lifecycle، navigate، snapshot و cleanup را ثابت کن.
- هیچ دامنهٔ ثالثی لازم نیست.

### مرحله D — Security Baseline

- URL Policy و SSRF tests.
- Tenant isolation.
- Secret redaction.
- Prompt injection defense tests.
- HITL Challenge state.
- Idempotency، cancel و timeout.

### مرحله E — Local Companion

- Pairing، Device Identity، outbound WSS و local browser profile مجزا.
- تست revoke، disconnect و restart.
- CDP public port ممنوع.

### مرحله F — Remote Worker

- Docker hardening، Egress restrictions، resource limits، queue و recovery.
- تست isolation و crash.

### مرحله G — Product Integration

- UI Job lifecycle، approvals، Model Router و provider selection.
- Providerهای Unreviewed در UI قابل انتخاب نباشند.

### مرحله H — Hardening/Release

- تست بار، backup/restore، observability، runbook، release gate.
- هیچ مرحله‌ای را بدون Pass/Fail/Blocked گزارش نکن.

## قواعد مدیریت تسک

- تسک‌ها را از `08-engineering-backlog.md` بردار و ID را حفظ کن.
- هر تسک باید Scope محدود، Dependency و Acceptance Criteria داشته باشد.
- پس از هر مایلستون کوچک، وضعیت Git و شواهد تست ثبت کن.
- اگر سرور ناپایدار است، مایلستون‌ها را کوچک کن؛ فایل‌های مهم و گزارش را قبل از خاموشی ذخیره کن.
- هیچ تسک را صرفاً با ایجاد Stub یا TODO Done اعلام نکن.
- تست واقعی باید روی محیط هدف اجرا شود؛ تست Mock را به‌عنوان E2E گزارش نکن.

## قالب گزارش بعد از هر مایلستون

```md
# Milestone Report
- Milestone ID:
- Date/time:
- Branch + commit:
- Files created/modified:
- Decisions made:
- Commands executed:
- Test result (pass/fail/skip + exit code):
- Evidence locations:
- Security checks:
- Remaining tasks:
- Risks/blockers:
- Gate status: PASS | FAIL | BLOCKED
```

## استاندارد کدنویسی

- TypeScript strict؛ ورودی‌ها با Schema runtime validate شوند.
- هیچ `any` غیرموجه و هیچ cast ناامن بدون comment/تست.
- Dependency Injection برای Browser Runtime و Queue.
- Interfaceها مستقل از Playwright نگه داشته شوند.
- Logging ساختاریافته و Redaction در مرز ورود داده.
- Timeout و AbortSignal در عملیات طولانی.
- Graceful Shutdown و cleanup در `finally`.
- Error Code ثابت، نه متن خطای خام Provider.
- Unit و Contract Test همراه با هر Feature.
- Version pin و lockfile commit.

## تعریف موفقیت

موفقیت یعنی یک محصول مجاز، قابل‌مشاهده، چندکاربره، ایزوله و قابل‌بازیابی؛ نه صرفاً اینکه یک مرورگر صفحه‌ای را باز کرده و روی یک دکمه کلیک کند.

## قواعد ویژهٔ MCP و Reliability

- نسخهٔ MCP Spec/SDK را در شروع کار از منابع رسمی بازبینی و در ADR + lockfile ثبت کن؛ از نمونه‌های SDK v1 بدون تطبیق استفاده نکن.
- Job و Browser Session را در DB/Control Plane نگهداری کن، نه در عمر اتصال MCP.
- MCP Tool طولانی باید `jobId` برگرداند؛ reconnect باید همان Job را بازیابی کند.
- برای Queue از Outbox و Attempt/Fencing استفاده کن؛ تحویل را at-least-once فرض کن.
- `FAILED`، `CANCELLED` و `RECONCILIATION_REQUIRED` معنای متفاوت دارند؛ این‌ها را ادغام نکن.
- Approval از UI و یک‌بارمصرف است؛ هیچ `riskAcknowledgement` یا فیلد رشته‌ای معادل Approval معتبر نیست.
- BrowserContext را Sandbox امنیتی تلقی نکن؛ سطح Process/Container Isolation باید مستند و تست شود.
- egress policy باید در شبکه enforce شود و شامل redirect/subresource/WebSocket/DNS باشد.
- هر فایل auth/profile/trace/download را خارج از Git نگه دار؛ پیش از هر Commit secret scan اجرا کن.
