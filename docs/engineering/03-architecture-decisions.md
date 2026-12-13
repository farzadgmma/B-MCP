# 03 — Architecture Decision Records (ADR)

این تصمیم‌ها baseline پیشنهادی معماری‌اند؛ تا پایان Gate B1 وضعیت همهٔ آن‌ها `Proposed` است. ایجنت حق ندارد تصمیم را بی‌ثبت ADR تغییر دهد. پس از تطبیق با Repository، وضعیت هر ADR به `Accepted`، `Rejected` یا `Superseded` تغییر کند.

## ADR-001: جداسازی Control Plane از Execution Plane

- **Status:** Proposed
- **Context:** کنترل کاربر، مجوز و وضعیت Job با اجرای مرورگر، دسترسی شبکه و فایل باید از نظر Blast Radius جدا باشد.
- **Decision:** Backend Control Plane مسئول Auth/RBAC/Policy/Job/Quota/Audit است. Browser Worker فقط Job امضاشده و محدود را اجرا می‌کند.
- **Consequences:** نیاز به قرارداد داخلی نسخه‌دار، Event و ذخیره وضعیت؛ اما کنترل دسترسی و مقیاس‌پذیری بهبود می‌یابد.

## ADR-002: TypeScript و Node.js LTS

- **Status:** Proposed
- **Decision:** زبان اصلی TypeScript؛ Runtime برابر Node.js 26 LTS در تاریخ این سند. Version دقیق Node و Dependency در `.nvmrc`/`package.json engines`/Lockfile تثبیت شود.
- **Rationale:** SDK رسمی MCP TypeScript و Playwright اکوسیستم بالغ TypeScript دارند؛ قابلیت اشتراک Type بین MCP، Backend و Local Companion.
- **Consequences:** TypeScript strict، lint، formatting و typecheck اجباری. Node Current/Alpha برای Production ممنوع.

## ADR-003: SDK رسمی MCP نسخهٔ دوم

- **Status:** Proposed
- **Decision:** برای پروژهٔ جدید، v2 رسمی در زمان شروع پیاده‌سازی baseline است (`@modelcontextprotocol/server` و در صورت نیاز `@modelcontextprotocol/client`). نسخه دقیق stable از npm Registry، Release Tag و Security Advisory بررسی و سپس در lockfile پین شود. اگر محیط پروژه با SDK سازگار نیست، مهاجرت با ADR جداگانه انجام شود.
- **Rationale:** در تاریخ تهیه، Repository رسمی SDK نسخهٔ دوم را مسیر پایدار و مطابق Spec مورخ 2026-07-28 معرفی کرده است.
- **Consequences:** از نمونه‌های نسخهٔ قدیمی v1 بدون تطبیق استفاده نشود؛ APIهای واقعی از Documentation همان نسخه استخراج شوند. `package-lock.json` commit شود.

## ADR-004: Transportها

- **Status:** Proposed
- **Decision:**
  - `stdio` برای MCP Server محلی که توسط یک Host مورد اعتماد اجرا می‌شود.
  - `Streamable HTTP` برای سرویس Remote؛ با احراز هویت و اعتبارسنجی درخواست.
  - HTTP+SSE قدیمی فقط در صورت نیاز سازگاری مستند و با تاریخ حذف.
- **Protocol baseline:** برای Spec `2026-07-28`، وضعیت Business به اتصال/session پروتکل وابسته نیست؛ Job و Session در Control Plane persist می‌شوند.
- **Consequences:** Transport و Business Logic مستقل بمانند. Remote MCP باید Origin/Host validation، Auth، Rate Limit و TLS داشته باشد؛ Auth برای HTTP مطابق نسخه Spec/SDK پین‌شده پیاده شود.

## ADR-005: Playwright به‌عنوان Browser Automation Adapter

- **Status:** Proposed
- **Decision:** Playwright برای Chromium در MVP. Browser abstraction به Core ارائه شود تا در آینده Engine دیگری اضافه شود.
- **Default:** Browser launch مدیریت‌شده + Context مجزا.
- **Persistent:** پروفایل اختصاصی با دسترسی فایل محدود و رمزگذاری ذخیره‌سازی.
- **CDP:** اختیاری، فقط با endpoint محلی/دستگاه Pairشده، مرورگر اختصاصی و عدم استفاده از Default Profile.
- **Consequences:** نیاز به تست نسخه‌های Browser و Playwright؛ CDP نباید به Tool عمومی تبدیل شود.

## ADR-006: Context Isolation و مالکیت Session

- **Status:** Proposed
- **Decision:** هر Session به دقیقاً یک Tenant و User bind می‌شود. Contextهای غیرپایدار برای Jobهای کوتاه؛ Persistent Context فقط با رضایت صریح کاربر و سیاست نگهداری مشخص.
- **Consequences:** Storage State، Cookie و Downloads در فضای جدا. Session ID تصادفی/غیرقابل حدس، ولی صرف داشتن ID جایگزین Auth نمی‌شود.

## ADR-007: Local Companion به‌جای Public CDP

- **Status:** Proposed
- **Decision:** اتصال Browser سیستم کاربر با Companion محلی انجام شود که outbound `wss` دارد. Backend هیچ CDP Port روی Internet/ LAN باز نمی‌کند.
- **Consequences:** Pairing، Device Revocation، Heartbeat و reconnect لازم می‌شود.

## ADR-008: PostgreSQL به‌عنوان Source of Truth و Redis برای صف

- **Status:** Proposed
- **Decision:** PostgreSQL منبع پایدار Job/Session/Audit است؛ Redis با Queue Library سازگار برای Dispatch، Lock و Backpressure.
- **POC:** می‌توان صف in-process داشت، اما Interface باید قابل‌جایگزینی باشد و وضعیت Job در حافظه تنها منبع حقیقت نباشد.
- **Consequences:** Outbox/Idempotency، Recovery پس از Restart، Redis outage و duplicate delivery باید طراحی و تست شوند.

## ADR-009: Browser MCP از Model Router مستقل است

- **Status:** Proposed
- **Decision:** Browser MCP هیچ LLM Provider را انتخاب نمی‌کند. Model Router تصمیم می‌گیرد API یا Tool را فراخوانی کند. MCP Server فقط ابزار مرورگر ارائه می‌دهد.
- **Consequences:** تغییر مدل یا Provider به بازنویسی Browser MCP نیاز ندارد.

## ADR-010: API رسمی اولویت دارد

- **Status:** Proposed
- **Decision:** اگر Provider API رسمی و مجاز دارد، همان Adapter استفاده شود. Browser UI Adapter آخرین گزینه و تنها پس از بررسی Terms/مالکیت/مجوز.
- **Consequences:** ChatGPT Consumer Web به‌صورت پیش‌فرض در لیست مجاز Browser Provider قرار نمی‌گیرد.

## ADR-011: Human-in-the-loop برای Challenge و عملیات پرریسک

- **Status:** Proposed
- **Decision:** CAPTCHA/Turnstile/Anti-Bot، Re-authentication، Permission Prompt و عملیات حساس، Job را به `WAITING_FOR_USER` می‌برند. هیچ CAPTCHA solving service یا روش دورزدن اضافه نمی‌شود.
- **Consequences:** UI باید تأیید، Resume، Cancel و Expiry را پشتیبانی کند.

## ADR-012: Toolهای محدود و بدون arbitrary code execution

- **Status:** Proposed
- **Decision:** Toolهای سطح بالا مانند navigate/snapshot/click/fill/press/wait تعریف می‌شوند. Tool برای اجرای JS دلخواه، CDP raw، Shell، فایل‌سیستم یا مرورگر Remote Debug endpoint ارائه نمی‌شود.
- **Consequences:** انعطاف‌پذیری کم‌تر از یک REPL خام، اما کنترل امنیتی و Audit بهتر.

## ADR-013: Policy-Driven Domain Access و SSRF Defense

- **Status:** Proposed
- **Decision:** URL قبل از Navigation parse، canonicalize و با allowlist تطبیق داده شود؛ redirect و subresource نیز تحت Network Policy باشند. اجرای Worker باید در Network Sandbox باشد.
- **Consequences:** نیاز به سیاست DNS/IP، منع private/link-local/metadata، کنترل redirect و egress firewall.

## ADR-014: Observability بدون نشت داده

- **Status:** Proposed
- **Decision:** OpenTelemetry-compatible traces/metrics و JSON logs، با Redaction پیش‌فرض. محتوای کامل DOM، Screenshot و فایل‌ها به‌صورت پیش‌فرض ثبت نمی‌شوند.
- **Consequences:** برای Incident Debug باید Artifact را با رضایت کاربر و Retention کوتاه ذخیره کرد.

## ADR-015: عدم ادعای Production تا عبور از Gateها

- **Status:** Proposed
- **Decision:** PoC، Beta و Production سه سطح مستقل‌اند. سبز شدن PoC مجوز انتشار عمومی نیست.
- **Consequences:** Release Gate امنیت، ایزوله‌سازی، تست بار، بازیابی و انطباق اجباری است.


## ADR-016: BrowserContext مرز امنیتی Process نیست

- **Status:** Proposed
- **Context:** BrowserContext کوکی و Storage را جدا می‌کند، اما Process مرورگر و Kernel/Host را از Tenant دیگر جدا نمی‌کند.
- **Decision:** Context isolation برای PoC تک‌کاربره کافی است؛ برای Beta/Production چندمستاجری، Worker Process و Container/Sandbox متناسب با طبقه‌بندی اعتماد جدا شود. Tenantهای با سطح اعتماد متفاوت در یک Browser Process مشترک اجرا نشوند.
- **Consequences:** مصرف RAM/CPU و هزینهٔ Worker بیشتر می‌شود؛ اما Blast Radius و ریسک cross-tenant کاهش می‌یابد.

## ADR-017: وضعیت برنامه خارج از MCP Transport نگهداری می‌شود

- **Status:** Proposed
- **Context:** Specification هدف `2026-07-28` هستهٔ پروتکل را به سمت تعامل stateless و درخواست/پاسخ توسعه داده است. Job و Session محصول نباید به اتصال MCP وابسته باشند.
- **Decision:** Job، Session، Approval، Attempt و Event در Control Plane پایدار شوند. MCP Tool طولانی‌مدت `jobId` برگرداند و خواندن وضعیت/لغو از قرارداد برنامه‌ای مستقل انجام شود؛ MCP transport session مرجع دادهٔ محصول نیست.
- **Consequences:** بازیابی پس از قطع اتصال و اتصال مجدد ممکن می‌شود؛ طراحی API و Persistence لازم است.

## ADR-018: عدم Retry در وضعیت اثر جانبی نامعلوم

- **Status:** Proposed
- **Context:** timeout یا قطع اتصال پس از Submit ممکن است پیش از دریافت پاسخ رخ دهد، درحالی‌که مقصد عملیات را انجام داده باشد.
- **Decision:** چنین Jobی به `RECONCILIATION_REQUIRED` می‌رود. Retry فقط بعد از اثبات عدم انجام اثر جانبی یا وجود idempotency تضمین‌شده و scopeدار مجاز است.
- **Consequences:** گاهی کاربر باید وضعیت را دستی بررسی کند؛ از خرید/ارسال تکراری جلوگیری می‌شود.

## ADR-019: تأیید انسانی از UI و با Binding یک‌بارمصرف

- **Status:** Proposed
- **Context:** مدل یا Tool نباید بتواند با نوشتن یک رشته مانند `user-approved` مجوز جعل کند.
- **Decision:** Approval فقط از UI احراز‌شده صادر شود و به Tenant، User، Job، Origin، نوع Action، هش ورودی نرمال‌شده، زمان انقضا و nonce یک‌بارمصرف bind شود. Tool فقط شناسهٔ تأیید صادرشده توسط سرور را می‌پذیرد؛ سرور تمام Bindingها را دوباره اعتبارسنجی می‌کند.
- **Consequences:** Approval UX و ذخیرهٔ هش/مصرف nonce لازم است؛ تأیید کلی Session کافی نیست.

## ADR-020: Egress در لایهٔ شبکه enforce می‌شود

- **Status:** Proposed
- **Context:** صفحه وب می‌تواند Redirect، iframe، image، script، WebSocket یا DNS rebinding ایجاد کند؛ Validate کردن URL اولیه به‌تنهایی SSRF را نمی‌بندد.
- **Decision:** URL Policy در برنامه همراه با egress proxy/firewall و DNS/IP policy اعمال شود. همهٔ اتصال‌های مرورگر از مسیر کنترل‌شده عبور کنند؛ دسترسی Worker به شبکه مدیریت و metadata مسدود باشد.
- **Consequences:** نیاز به زیرساخت شبکهٔ کنترل‌شده و تست از داخل Worker وجود دارد.
