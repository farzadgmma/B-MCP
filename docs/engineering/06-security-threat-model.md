# 06 — مدل تهدید و معماری امنیت

## 1. دارایی‌های حساس

- Session Cookie، Local Storage، OAuth Token و Device Credential.
- اطلاعات شخصی/سازمانی در صفحات وب و Promptها.
- Browser Profile، Downloadها، Screenshotها و Traceها.
- Tenant/User/Job metadata و Audit Log.
- دسترسی به حساب‌های ثالث، پنل‌های مالی، ایمیل و داشبوردهای مدیریتی.
- دسترسی شبکه‌ای Worker و Local Companion.

## 2. مرزهای اعتماد

1. کاربر و دستگاه Pairشده.
2. Frontend و Backend.
3. Agent/LLM و Tool Output.
4. MCP Client و MCP Server.
5. Browser Worker و وب‌سایت مقصد.
6. Tenantهای مختلف.
7. Provider API و Browser UI.
8. Host OS و Sandbox مرورگر.

هر داده‌ای که از صفحه، DOM، فایل، تصویر، OCR یا Tool Result می‌آید، **Untrusted Input** است.

## 3. تهدیدها و کنترل‌ها

| ID | تهدید | اثر | کنترل الزامی |
|---|---|---|---|
| TH-01 | Prompt Injection از محتوای صفحه | Agent دستور مهاجم را اجرا و داده را افشا می‌کند | جداکردن داده/دستور در Prompt، Policy مستقل در Backend، تأیید عملیات حساس، محدودیت Tool و Domain |
| TH-02 | Cross-Tenant Session Access | مشاهده/کنترل مرورگر کاربر دیگر | Ownership Check در هر Tool، Context جدا، DB Row-Level/tenant scoping، تست منفی |
| TH-03 | افشای CDP | کنترل کامل مرورگر و دسترسی به نشست | عدم Exposure؛ فقط loopback؛ Companion outbound; custom profile؛ Firewall |
| TH-04 | SSRF از URL Navigation | دسترسی به localhost، شبکه داخلی، metadata | URL canonicalization، IP classification، DNS/redirect revalidation، Egress firewall |
| TH-05 | Session/Token Theft | تصاحب حساب کاربر | Secret Store، رمزگذاری، حداقل دسترسی، عدم Log، Revocation و Rotation |
| TH-06 | Malicious Download | اجرای فایل مخرب/سرقت داده | Download disabled در MVP؛ MIME/size allowlist، malware scanning، isolated storage |
| TH-07 | Clickjacking/Unexpected UI | کلیک ناخواسته روی عملیات خطرناک | Snapshot تازه، locator uniqueness، confirmation binding، محدودیت origin |
| TH-08 | Browser Escape/Compromise | دسترسی از Browser به Worker Host | Container hardening، non-root، seccomp/AppArmor، read-only FS، no docker socket |
| TH-09 | Malicious MCP Server/Tool Metadata | Tool Description کاربر یا مدل را فریب دهد | فقط MCP Server ثبت‌شده و Trusted؛ Tool Annotation فقط Hint؛ Allowlist Tool |
| TH-10 | DoS/Unbounded Consumption | هزینه و مصرف منابع کنترل‌نشده | Quota، Rate Limit، Timeout، Concurrency، CPU/RAM cap، Snapshot cap |
| TH-11 | Credential Leakage in Trace | Token در Trace/Screenshot/Log ثبت شود | Redaction، disable trace by default، کوتاه‌مدت و رمزنگاری Artifact |
| TH-12 | Duplicate Action | خرید/ارسال تکراری | Idempotency Key، Job lock، confirmation token، non-retry for irreversible actions |
| TH-13 | Device Spoofing | دستگاه مهاجم به Tenant وصل شود | Pairing code کوتاه‌عمر، device key، revocation، device attestation در صورت نیاز |
| TH-14 | DNS Rebinding / Redirect Abuse | عبور از URL Allowlist | resolve/check در زمان اتصال و redirect، network policy، proxy/egress enforcement |
| TH-15 | Worker-to-Worker Data Leak | آرتیفکت/فایل بین Jobها نشت کند | Workspace per-job، UID/volume مجزا، پاک‌سازی و تست isolation |

## 4. دفاع در برابر SSRF و URL Abuse

URL Policy باید حداقل موارد زیر را کنترل کند:

- فقط `http` و `https`.
- رد Userinfo در URL (`https://user:pass@host`).
- رد IPهای loopback، unspecified، private، link-local، multicast و reserved در IPv4/IPv6.
- رد دامنه‌ها و IPهای metadata providerهای Cloud.
- بررسی DNS A/AAAA و بازبینی مقصد بعد از Redirect.
- اعتبارسنجی Host header و جلوگیری از DNS rebinding با Egress proxy/Firewall.
- مسدودکردن schemeهای `file`, `data`, `javascript`, `blob` برای navigation بیرونی و URLهای داخلی مرورگر.
- اعمال Policy روی subresource و WebSocket نیز در Remote Worker.
- Allowlist باید exact host یا wildcard محدود و reviewشده باشد؛ wildcard سطح بالای بی‌قید ممنوع.

## 5. کنترل Prompt Injection

هیچ راهکار Prompt-only کافی نیست. کنترل باید چندلایه باشد:

1. Snapshot با برچسب صریح `UNTRUSTED_PAGE_CONTENT` به Agent برسد.
2. دستورهای صفحه نتوانند System Policy یا Tool Permission را تغییر دهند.
3. Backend برای هر Tool Call مستقل از تصمیم LLM مجوز را بررسی کند.
4. Secret هرگز در Context مدل قرار نگیرد مگر نیاز محصولی و رضایت/سیاست صریح وجود داشته باشد.
5. Tool Scope حداقلی و برای هر Job محدود شود.
6. Domain Allowlist و Action Policy در Backend اعمال شود.
7. هر عملیات خروجی‌دهندهٔ داده یا برگشت‌ناپذیر، تأیید انسانی بگیرد.
8. Test Suite شامل دستورهای مخفی در HTML، متن، aria-label، فایل، تصویر و نتیجهٔ Navigation باشد.

## 6. سیاست CAPTCHA و Anti-Bot

- CAPTCHA، Turnstile، Cloudflare Challenge و رفتار مشابه با کد `CHALLENGE_REQUIRES_USER` مشخص شوند.
- هیچ سرویس حل CAPTCHA، مدل OCR برای عبور، Token Injection، Fingerprint Spoofing، Residential Proxy Rotation یا روش پنهان‌سازی Automation پیاده نشود.
- کاربر فقط در همان مرورگر/سایت و در چهارچوب مجاز می‌تواند مرحله انسانی را تکمیل کند.
- پس از تأیید انسانی، Worker فقط ادامهٔ همان Workflow مجاز را انجام می‌دهد؛ تکرار Challenge یا نشانهٔ منع دسترسی، Job را متوقف می‌کند.
- Challenge را با Retry خودکار بی‌پایان تکرار نکنید.

## 7. حفاظت از Secret و Session

- هیچ Password یا MFA code در Prompt/Tool Argument استاندارد پذیرفته نشود.
- ورود تعاملی توسط خود کاربر در Browser Window باشد.
- Persistent Profile فقط با رضایت آگاهانه و فضای اختصاصی کاربر.
- در Remote Mode، Secret/Storage State فقط با KMS/Secret Manager و Encryption at Rest.
- کلید رمزنگاری از دیتابیس جدا و قابل Rotation باشد.
- Cookie export Tool وجود نداشته باشد.
- لاگ‌ها Authorization header، Cookie، Query token و inputهای sensitive را Redact کنند.
- Session revocation باید فوری اثر کند و Worker باید فرمان close/terminate دریافت کند.

## 8. Browser Sandbox

- Non-root user.
- Container بدون `--privileged`.
- عدم Mount کردن Docker Socket.
- Filesystem فقط در مسیر Workspace قابل نوشتن.
- محدودیت CPU، RAM، PID، File Descriptor و Disk.
- Capabilityهای Linux حداقلی و seccomp/AppArmor.
- Egress allowlist و عدم دسترسی به شبکه مدیریت.
- Browser Worker از Control Plane و Database credential عمومی نگیرد؛ فقط Credential محدود برای Job/Queue.
- Patch Browser و Playwright با cadence امنیتی مشخص.

## 9. Security Gate

قبل از Beta باید Threat Model Review، تست Tenant Isolation، SSRF suite، Prompt Injection suite، Secret scanning، Dependency audit و بررسی Container hardening پاس شود. قبل از Production تست نفوذ مستقل توصیه می‌شود.

## 10. طبقه‌بندی جداسازی و Blast Radius

| سطح | سناریو | مرز لازم |
|---|---|---|
| L0 — Local PoC | یک کاربر، Fixture محلی، بدون دادهٔ حساس | یک Process/Browser مجاز؛ Contextهای جدا؛ هیچ شبکه/Provider ثالث |
| L1 — Single-tenant Beta | یک Tenant مورد اعتماد | Worker Process مستقل، Workspace جدا، egress policy، Profile اختصاصی |
| L2 — Multi-tenant SaaS | Tenantهای مستقل/غیرقابل‌اعتماد | Container/Sandbox مستقل بر اساس Tenant/Job، credential محدود، egress proxy، quota و storage جدا |
| L3 — High-risk account | حساب مالی/اداری/دادهٔ حساس | عدم فعال‌سازی تا Security Review خاص؛ sandbox قوی‌تر، approval و audit تکمیلی، ترجیح API رسمی |

Playwright BrowserContext فقط جداسازی state مرورگر را فراهم می‌کند و جایگزین Process/Container Isolation نیست. تصمیم نهایی سطح جداسازی باید با Threat Model و تست‌های واقعی اثبات شود.

## 11. مدل تأیید عملیات (Approval Security)

- Approval فقط از رابط کاربری احراز‌شده صادر می‌شود؛ LLM و MCP Tool نمی‌توانند آن را بسازند یا Approve کنند.
- Approval به Job، کاربر، Tenant، Origin، Action، هش Argumentهای canonical و Policy Version bind می‌شود.
- Approval کوتاه‌عمر، یک‌بارمصرف، قابل ابطال و ضد replay است.
- تغییر مقصد/Locator/مقدار/نوع عملیات باعث رد Approval و درخواست تأیید جدید می‌شود.
- Approval صادرشده پس از تغییر Policy یا لغو دسترسی فوراً نامعتبر است.

## 12. Unknown Outcome و Side Effects

- timeout بعد از ارسال فرم یا درخواست خارجی به معنای شکست عملیات نیست.
- در وضعیت نامعلوم، Job به `RECONCILIATION_REQUIRED` می‌رود و هیچ retry خودکاری انجام نمی‌شود.
- Reconciliation باید از طریق وضعیت قابل مشاهده/شناسه تراکنش/تأیید انسانی و بدون تکرار همان side effect انجام شود.
- Cancel یک Job، rollback مقصد را تضمین نمی‌کند؛ این تفاوت باید به UI نمایش داده شود.
