# 17 — گزارش ممیزی فنی و Change Log

**نسخه اسناد:** 1.1.0  
**تاریخ ممیزی:** 2026-12-12  
**دامنه:** اسناد 00 تا 16، Manifest و Repository مقصد.  
**محدودیت:** این یک ممیزی اسنادی است؛ هیچ Source Code، Build، Runtime، MCP Handshake، Browser E2E، تست نفوذ یا تست بار در این Commit اجرا نشده است.

## 1. وضعیت Repository

- Repository: farzadgmma/B-MCP
- Default branch: main
- Visibility هنگام ممیزی: Public
- Repository قبل از این Push خالی بود.
- دسترسی GitHub برای خواندن و Push فایل‌ها موجود بود.
- هیچ کد اجرایی برای ممیزی کد یا تست محصول موجود نبود.

## 2. یافته‌های ممیزی

| ID | شدت | یافته | اصلاح اعمال‌شده |
|---|---|---|---|
| AUD-01 | Critical | BrowserContext ممکن بود مرز امنیتی چندمستاجری تلقی شود | جداسازی Process/Container/Sandbox براساس Trust Tier الزام شد |
| AUD-02 | High | اتصال Local Companion فاقد Gateway و Device Trust روشن بود | Device Gateway، Pairing، Device Credential، Expiry و Replay Protection اضافه شد |
| AUD-03 | Critical | Approval رشته‌ای یا کلی قابل جعل/بازاستفاده بود | تأیید فقط از UI احراز‌شده، Server-issued، یک‌بارمصرف و Bind به عملیات مشخص شد |
| AUD-04 | Critical | Retry پس از Side Effect با نتیجه نامعلوم ممکن بود تکرار شود | RECONCILIATION_REQUIRED و منع Retry کورکورانه تعریف شد |
| AUD-05 | High | URL Allowlist به‌تنهایی SSRF را متوقف نمی‌کند | Egress Firewall/Proxy و کنترل DNS، IP، Redirect، Subresource و WebSocket اضافه شد |
| AUD-06 | High | وضعیت Job می‌توانست به عمر اتصال MCP وابسته شود | Job/Session در Control Plane پایدار و مستقل از Transport تعریف شد |
| AUD-07 | High | Crash بین DB Commit و Queue Publish می‌توانست Job را گم کند | Outbox، Attempt، Lease و Fencing به Data Model و Backlog اضافه شد |
| AUD-08 | High | Request Approval و Approval واقعی در قرارداد Tool مبهم بود | Approval از MCP خارج؛ approval.status فقط Read-only است و Approve از UI انجام می‌شود |
| AUD-09 | Medium | مثال secret:// بدون Resolver واقعی گمراه‌کننده بود | Secret Manager یا *_FILE فقط با loader واقعی مستند شد |
| AUD-10 | Medium | Loopback Fixture ممکن بود در Production باز بماند | Loopback فقط Test Profile و Production fail-closed تعریف شد |
| AUD-11 | Medium | نسخه‌های MCP/Node و شرایط Provider نیازمند تاریخ و بازبینی بودند | منابع رسمی، تاریخ بررسی و Re-review در Reference ثبت شد |
| AUD-12 | Medium | Repository در GitHub Public بود، درحالی‌که پیشنهاد اولیه Private بود | Visibility تغییر داده نشد؛ تصمیم به مالک واگذار و هشدار ثبت شد |
| AUD-13 | Medium | PoC و Beta از نظر نیازمندی‌های چندکاربره هم‌راستا نبودند | PoC تک‌کاربره و Fixture-only شد؛ Companion/Remote/Queue به مراحل بعد رفتند |
| AUD-14 | Medium | Browser Target و API Model Provider در معماری ادغام شده بودند | API Adapter از Browser Target Adapter جدا شد |
| AUD-15 | Medium | Secret/Storage State/Trace/Profile ممکن بود وارد Git شوند | .gitignore و Secret Hygiene Gate اضافه شد |

## 3. اصلاحات نسخه 1.1.0

1. دامنهٔ پروژه به زیرساخت مستقل B-MCP تغییر کرد؛ Corp MobtakerAI مصرف‌کننده است.
2. معماری Control Plane، Device Gateway، Execution Plane و Worker Sandbox روشن شد.
3. BrowserContext از مرز امنیتی OS/Process تفکیک شد.
4. Approval به Job، کاربر، Tenant، Origin، Action، هش Argument، Policy Version، Expiry و Nonce bind شد؛ MCP Tool امکان Approve ندارد.
5. وضعیت اثر جانبی نامعلوم و Reconciliation اضافه شد.
6. Outbox، Attempt، Lease، Fencing و Idempotency به مدل و بک‌لاگ افزوده شد.
7. Egress enforcement در سطح شبکه لازم شد؛ URL validation تنها کنترل SSRF نیست.
8. MCP transport از Business State جدا شد.
9. Toolهای Job و Approval status تعریف شدند؛ Approve فقط در UI مجاز است.
10. PoC/Beta/Production، نیازمندی‌ها، تست‌ها و Release Gate هم‌راستا شدند.
11. Provider API از Browser Target Adapter جدا شد؛ ChatGPT Consumer Web برای اتوماسیون Production غیرفعال و arena.ir Unreviewed باقی ماند.
12. .gitignore برای Secret، Browser Profile، Storage State، Trace، Download و Artifact اضافه شد.

## 4. موارد باز برای مالک محصول

- آیا Repository باید Public بماند یا Private شود؟ Visibility در زمان ممیزی Public بود و تغییر داده نشد.
- آیا target دقیق Arena، arena.ir است؟ شرایط و مجوز این دامنه احراز نشده است.
- اولین سایت/Workflow مجاز پس از Test Fixture چیست و مالک مجوز Automation چه کسی است؟
- پس از PoC، Local Companion اولویت دارد یا Remote Worker؟
- سیاست Retention، محل داده و مدت نگهداری Artifact چیست؟
- License پروژه چیست؟ تا بررسی وابستگی‌ها و مالکیت کد، License انتخاب نشده است.

این پرسش‌ها مانع شروع PoC محدود نیستند؛ اما قبل از Provider واقعی، Multi-tenancy و Production باید حل شوند.

## 5. محدودیت ممیزی و شواهد

- ممیزی روی اسناد انجام شده است؛ نه Source Code.
- هیچ MCP Server، Browser Worker، Local Companion، Docker Image یا Provider Adapter در این Commit پیاده‌سازی نشده است.
- هیچ تست اجرایی یا Security Penetration Test انجام نشده است.
- وضعیت Terms/Provider یک Snapshot مستنداتی است؛ قبل از هر Release دوباره بررسی شود.
- این سند مشاوره حقوقی یا تأیید Production نیست.

## 6. Change Log

| نسخه | تاریخ | تغییر |
|---|---|---|
| 1.0.0 | 2026-12-12 | بستهٔ اولیهٔ مستندات مهندسی |
| 1.1.0 | 2026-12-12 | ممیزی و اصلاح 15 گروه یافته؛ یکسان‌سازی قراردادها، مدل داده، تست‌ها و مرز PoC/Beta/Production |

## 7. معیار بستن ممیزی اسناد

- [x] اسناد اصلی و Cross-referenceها بازبینی شدند.
- [x] یافته‌های Critical/High در معماری، Security، Data Model، Backlog و Test Strategy اصلاح شدند.
- [x] Providerها و منابع، تاریخ بررسی و وضعیت بازبینی دارند.
- [x] Manifest و Hashها پس از آخرین تغییر بازتولید شدند.
- [x] ادعای پیاده‌سازی یا تست اجرایی بدون شواهد مطرح نشده است.
- [ ] اجرای PoC و تست‌های واقعی؛ خارج از Scope این Commit.
- [ ] تصویب ADRها پس از Discovery؛ Gate B1.

**نتیجه:** این بسته برای شروع Discovery و Design Freeze مناسب است؛ مجوز شروع اجرای چندمستاجری یا Production نیست.
