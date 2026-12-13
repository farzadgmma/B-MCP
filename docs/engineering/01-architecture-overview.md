# 01 — نمای کلان معماری

## 1. هدف و دامنه

B-MCP زیرساخت مستقل اتوماسیون مرورگر است که ابزارهای Browser را از طریق Model Context Protocol (MCP) در اختیار Agentهای مجاز می‌گذارد. Model Router و Provider APIها مصرف‌کننده‌های مستقل‌اند؛ منطق اختصاصی ChatGPT یا Arena در هسته قرار نمی‌گیرد.

دو شیوهٔ اجرا در معماری هدف:

- **Local:** مرورگر اختصاصی روی دستگاه کاربر؛ Local Companion با اتصال خروجی احراز‌شده به Device Gateway متصل می‌شود.
- **Remote:** مرورگر روی Worker سرور و داخل Process/Container/Sandbox محدود اجرا می‌شود.

هر دو از قرارداد Browser Runtime مشترک استفاده می‌کنند؛ اما هویت، ذخیره‌سازی، Lifecycle، شبکه و مرز اعتماد آن‌ها مستقل است.

## 2. نمای منطقی و مرزبندی

User / Product Frontend
→ Backend Control Plane: Identity، RBAC، Tenant Policy، Job، Approval، Quota و Audit
→ Device Gateway / Worker Dispatcher
→ Local Companion → Dedicated Browser Profile
→ Remote Browser Worker → Sandboxed Browser Process

Agent Runtime / Model Router
→ Official Provider API Adapters
→ MCP Client → Browser MCP Server → Control Plane

| لایه | مسئولیت | ممنوعیت اصلی |
|---|---|---|
| Frontend | Prompt، انتخاب Mode، Job و تأیید | اتصال مستقیم به CDP یا نگهداری Secret |
| Control Plane | Auth، RBAC، Tenant، Job، Approval، Quota و Audit | اجرای مستقیم Playwright |
| Agent Runtime / Model Router | انتخاب API یا Tool طبق Policy | اعطای مستقل دسترسی |
| MCP Client/Server | کشف و فراخوانی ابزار مرورگر | مالکیت Job یا تصمیم مستقل AuthZ |
| Device Gateway | Pairing، هویت دستگاه، dispatch و replay protection | ارائهٔ CDP یا Shell عمومی |
| Browser Worker | اجرای تعامل مرورگر در Scope مجاز | دسترسی به Session یا فایل Tenant دیگر |
| Provider API Adapter | اتصال رسمی و مجاز به API | اتکا به UI شکننده در صورت وجود API بهتر |
| Observability | رخداد، متریک، Trace و Audit | ثبت Cookie، Password یا Token |

## 3. Local Companion

1. کاربر در Frontend یک Job ایجاد می‌کند.
2. Control Plane هویت، Tenant، Device، Provider و Policy را بررسی می‌کند.
3. Companion اتصال خروجی TLS/WSS به Device Gateway برقرار می‌کند؛ هیچ پورت CDP روی اینترنت یا LAN باز نمی‌شود.
4. Gateway فقط فرمان محدود و نسخه‌دار را با Job ID، Device ID، Scope، Expiry، Policy Version و Correlation ID می‌فرستد.
5. Companion فرمان را در Browser Profile اختصاصی اجرا و نتیجهٔ redacted را ارسال می‌کند.
6. کاربر می‌تواند Pause، Cancel، Disconnect یا Revoke انجام دهد.

Pairing با کد کوتاه‌عمر و یک‌بارمصرف انجام می‌شود. Credential دستگاه قابل Rotation و Revoke است. Companion هیچ Shell، JavaScript دلخواه یا CDP خام دریافت نمی‌کند.

## 4. Remote Worker

- Dispatcher Job را به Worker دارای ظرفیت تخصیص می‌دهد.
- Worker پیش از اجرا Tenant/User/Job/Attempt/Lease/Policy Version را بررسی می‌کند.
- Browser در Process مجزا و برای چندمستاجری در Container/Sandbox متناسب با Trust Tier اجرا می‌شود.
- Egress به مقصدهای مجاز محدود می‌شود.
- Profile، Workspace، Downloads و Artifact از سایر کاربران جدا هستند.
- پس از Job، Context و فایل‌های Ephemeral پاک‌سازی می‌شوند.

## 5. Playwright و CDP

پیش‌فرض Playwright با Chromium مدیریت‌شده است. BrowserContext کوکی و Storage را جدا می‌کند، اما مرز امنیتی OS/Process نیست. Context-only isolation برای PoC تک‌کاربره قابل قبول است، نه برای Tenantهای غیرقابل‌اعتماد در SaaS.

Persistent Context فقط با رضایت کاربر و Profile اختصاصی مجاز است. CDP Attach یک Adapter اختیاری برای مرورگر Chromium اختصاصی است؛ Default Chrome Profile نباید متصل شود. CDP فقط روی Loopback/کانال مورد اعتماد است و Endpoint دلخواه از Agent پذیرفته نمی‌شود. Playwright اتصال CDP را کم‌وفادارتر از Playwright Protocol معرفی می‌کند.

## 6. Provider و انطباق

- **API Provider:** در Model Router/Backend قرار دارد و برای مدل‌ها مسیر ترجیحی است.
- **Browser Target Adapter:** فقط برای دامنه‌ای فعال می‌شود که Automation آن مجاز و بازبینی شده باشد؛ Origin Allowlist، Capability، Policy Version و Health Check مستقل دارد.

ChatGPT Consumer Web برای ارسال خودکار Prompt و استخراج پاسخ در دامنهٔ Production این طرح نیست، مگر مجوز معتبر و بررسی جاری فراهم شود. وضعیت arena.ir تا بررسی مستقیم Unreviewed است؛ شرایط arena.ai به آن تعمیم داده نمی‌شود.

## 7. چرخهٔ Job و قابلیت اطمینان

مراحل عادی Job عبارت‌اند از QUEUED، AUTHORIZING، RUNNING و سپس SUCCEEDED یا FAILED. در Login/Challenge/Approval، وضعیت WAITING_FOR_USER ثبت می‌شود. اگر اثر جانبی خارجی انجام شده باشد اما نتیجه نامعلوم بماند، وضعیت RECONCILIATION_REQUIRED استفاده می‌شود و Retry کورکورانه ممنوع است. Cancel نیز rollback اثر جانبی خارجی را تضمین نمی‌کند.

- URL validation در برنامه لازم است، اما برای SSRF کافی نیست؛ DNS، Redirect، subresource، WebSocket و Egress باید در شبکه enforce شوند.
- PostgreSQL منبع حقیقت Job/Session/Approval/Audit است؛ Redis فقط صف و هماهنگی را انجام می‌دهد.
- Job و Outbox در یک تراکنش ثبت می‌شوند؛ Queue تحویل at-least-once دارد و Worker باید Attempt/Fencing/Idempotency را بررسی کند.
- وضعیت Business به عمر اتصال MCP وابسته نیست؛ Tool طولانی باید jobId برگرداند و وضعیت از Control Plane بازیابی شود.
- Snapshot، Screenshot، Trace و Download باید سقف حجم، ACL، Redaction، TTL و مالکیت داشته باشند.

## 8. PoC، Beta و Production

**PoC:** تک‌کاربره، فقط Test Fixture تحت مالکیت پروژه، MCP stdio، Chromium مدیریت‌شده، Session موقت، Navigate، Snapshot، تعامل غیرحساس و Cleanup. هیچ Provider ثالث، ChatGPT Web، Arena، CAPTCHA Solver، Persistent Profile، Redis، Remote Worker یا Multi-tenancy لازم نیست.

**Beta:** قبل از چندکاربره‌کردن باید Control Plane پایدار، Auth/RBAC، Approval Binding، Outbox/Attempts/Fencing، URL و Network Egress Policy، Secret Handling، Device Gateway و Process Isolation تکمیل و تست شوند.

**Production:** نیازمند Release Gateهای امنیت، Privacy/Retention، Capacity، Recovery، Monitoring، Provider Compliance و Security Review مستقل است.

## 9. خارج از دامنه

- CAPTCHA/Cloudflare/Turnstile bypass، Fingerprint spoofing، Token injection یا Proxy rotation برای عبور از کنترل امنیتی.
- استخراج خودکار از سرویس‌هایی که شرایط آن را منع می‌کند.
- اشتراک حساب شخصی بین مشتریان.
- اجرای Shell، JavaScript دلخواه، CDP خام، Cookie Export یا دسترسی عمومی فایل‌سیستم از MCP Tool.
- خرید، پرداخت، ارسال پیام یا اقدام برگشت‌ناپذیر بدون Approval دقیق و معتبر.
