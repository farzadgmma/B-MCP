# 02 — نیازمندی‌های سیستم (SRS)

## 1. دامنه و فرض‌ها

سیستم یک Browser MCP قابل‌استفاده در Corp MobtakerAI است. این سند نیازمندی‌ها را مستقل از UI Framework فعلی پروژه تعریف می‌کند. پیش از پیاده‌سازی، ایجنت باید ساختار واقعی Repository را بررسی و نام مسیرها/قراردادها را با معماری موجود تطبیق دهد.

اولویت‌ها به سیستم هدف اشاره دارند: **MUST** برای محصول هدف اجباری است، **SHOULD** برای Beta مهم است، **COULD** قابل تعویق است. PoC اول یک برش تک‌کاربرهٔ محدود است و فقط آیتم‌هایی که در Roadmap و Gate B صریحاً آمده‌اند را اجرا می‌کند؛ بنابراین نبود Backend/Queue/Companion در PoC نقص تحویل محسوب نمی‌شود.

## 2. نقش‌ها

- **End User:** مالک Job و داده‌ای که اجازه دسترسی به آن را داده است.
- **Tenant Admin:** تنظیم Policy، Provider Allowlist، Quota و مدیریت اعضا.
- **Platform Admin:** مدیریت Workerها، سلامت سیستم و Incident؛ بدون دسترسی خودکار به محتوای نشست کاربر.
- **Agent Runtime:** عامل هوش مصنوعی مجاز به فراخوانی مجموعه Toolهای مشخص.
- **Local Device:** دستگاه Pairشده با مالک مشخص.
- **Browser Worker:** مجری ایزولهٔ Jobها.

## 3. نیازمندی‌های عملکردی

| ID | اولویت | نیازمندی | معیار اولیه |
|---|---|---|---|
| FR-001 | MUST | ایجاد Job مرورگر از Backend | Job با ID یکتا، مالک و Policy ثبت شود |
| FR-002 | MUST | کشف Toolهای MCP | `tools/list` نام، شرح و Schema معتبر برگرداند |
| FR-003 | MUST | فراخوانی Tool | `tools/call` ورودی را اعتبارسنجی و نتیجه استاندارد برگرداند |
| FR-004 | MUST | ایجاد Browser Session ایزوله | Context به Tenant/User bind شود |
| FR-005 | MUST | Navigation محدود | فقط URL با scheme مجاز و Host مطابق Policy پذیرفته شود |
| FR-006 | MUST | دریافت Snapshot | خروجی قابل‌فهم و محدود از صفحه، با حجم حداکثری مشخص |
| FR-007 | MUST | تعامل با Locator | Click/Fill/Press فقط روی locatorهای معتبر و در Domain مجاز |
| FR-008 | MUST | توقف و Cancel | Job قابل Cancel و توقف در نقطه‌های امن باشد |
| FR-009 | MUST | Timeout | Navigation، Action، Job و Session Timeout مجزا داشته باشند |
| FR-010 | MUST | HITL | چالش، Login، Permission و عملیات حساس به وضعیت انتظار انسانی بروند |
| FR-011 | MUST | Audit | ایجاد، تأیید، اجرا، خطا، Cancel و پایان Job ثبت شود |
| FR-012 | MUST | مدیریت نشست | Session قابل ایجاد، مشاهده وضعیت، بستن و ابطال باشد |
| FR-013 | MUST | عدم افشای Secret | Cookie/Token/Password از خروجی، لاگ و Trace حذف شوند |
| FR-014 | MUST | Tenant Isolation | تست منفی برای دسترسی Tenant A به Session Tenant B پاس شود |
| FR-015 | SHOULD | Local Companion | Pairing و اتصال خروجی احراز‌شده برای فاز Local Companion/Beta پشتیبانی شود |
| FR-016 | SHOULD | Remote Worker | Worker بتواند Job مجاز را در Process/Container ایزوله اجرا کند؛ Context تنها کافی نیست |
| FR-017 | MUST | Provider Policy | هر Host/Provider قبل از اجرا مجوزدهی شود |
| FR-018 | MUST | Human challenge | CAPTCHA/Anti-Bot به‌عنوان Challenge ثبت شود، نه خطای قابل Retry |
| FR-019 | MUST | خطای ساختاریافته | Error Code، Retryability و Correlation ID موجود باشد |
| FR-020 | MUST | Idempotency | درخواست Job تکراری با Idempotency Key باعث Job تکراری نشود |
| FR-021 | SHOULD | Screenshot | اسکرین‌شات اختیاری، با Redaction و کنترل نگهداری |
| FR-022 | SHOULD | دانلود امن | دانلود با اندازه/نوع/مسیر محدود و اسکن بدافزار |
| FR-023 | SHOULD | اعلان وضعیت | Backend رویدادهای Job را از طریق کانال مناسب به UI Push کند |
| FR-024 | SHOULD | Quota | محدودیت Job، مدت، مصرف منابع و هم‌زمانی per Tenant |
| FR-025 | COULD | Multi-browser | افزودن Firefox/WebKit فقط پس از تست سازگاری |
| FR-026 | COULD | Browser Extension | فقط با Threat Model و مجوزهای حداقلی جداگانه |

## 4. نیازمندی‌های غیرعملکردی

| ID | موضوع | الزام هدف MVP/Beta |
|---|---|---|
| NFR-001 | امنیت | TLS در تمام کانال‌های شبکه؛ هیچ پورت کنترل مرورگر روی Public Interface |
| NFR-002 | ایزوله‌سازی | جداسازی منطقی Context به‌علاوه مرز Process/Container متناسب با سطح اعتماد؛ Context به‌تنهایی مرز امنیتی چندمستاجری نیست |
| NFR-003 | Availability | Backend و Worker Health Check و Graceful Shutdown |
| NFR-004 | Reliability | Job State پایدار؛ Restart باعث گم‌شدن وضعیت ثبت‌شده نشود |
| NFR-005 | Performance | هدف اولیه p95 کمتر از 500ms فقط برای Toolهای محلی read-only و بدون راه‌اندازی مرورگر/شبکه؛ پس از Baseline اندازه‌گیری و تثبیت شود؛ زمان عملیات صفحه تابع مقصد است |
| NFR-006 | Resource Control | محدودیت CPU/RAM/صفحه/زمان/دانلود per Worker و Tenant |
| NFR-007 | Observability | Structured Logs، Metrics، Trace، Audit؛ بدون داده حساس |
| NFR-008 | Maintainability | Adapter Interface و جداسازی Provider از Core |
| NFR-009 | Compatibility | نسخه Node LTS در Runtime policy تثبیت و نسخه Playwright/SDK در lockfile پین شود؛ سازگاری هر ارتقا در ماتریس تست ثبت شود |
| NFR-010 | Privacy | سیاست Retention و حذف Session/Artifact قابل پیکربندی باشد |
| NFR-011 | Recovery | Backup و Restore PostgreSQL و Secret Store مستند و تمرین شوند |
| NFR-012 | Accessibility | UI وضعیت، خطا و درخواست تأیید برای کاربر قابل‌فهم باشد |
| NFR-013 | Scalability | Worker pool و per-tenant concurrency بدون تغییر قرارداد MCP |
| NFR-014 | Auditability | تمام عملیات دارای Actor، Tenant، Job، زمان و نتیجه باشند |
| NFR-015 | Supply Chain | قفل وابستگی‌ها، اسکن آسیب‌پذیری و SBOM برای Release |

## 5. حدود اولیه و محدودیت‌ها

مقادیر زیر نقطه شروع‌اند و باید در تست بار و تنظیمات محصول تثبیت شوند:

- حداکثر زمان Job معمولی: 120 ثانیه؛ قابل افزایش فقط با Policy.
- حداکثر Navigation Timeout: 30 ثانیه.
- حداکثر Action Timeout: 10 ثانیه.
- حداکثر Snapshot پیش‌فرض: 100KB متن یا حد توکن معادل؛ امکان Pagination/Truncation.
- هم‌زمانی اولیه: یک Job فعال برای هر Session و سقف configurable برای Tenant.
- حداکثر تعداد Tab در هر Session: 5 در MVP.
- دانلود در MVP خاموش؛ فعال‌سازی تنها بعد از پیاده‌سازی اسکن و Policy.
- اجرای arbitrary JavaScript و Shell از Toolها ممنوع.

## 6. نیازمندی‌های احراز هویت و مجوز

- Backend باید کاربر و Tenant را از Identity Provider معتبر استخراج کند.
- MCP Server نباید صرفاً به یک `tenantId` ارسالی توسط مدل اعتماد کند.
- هر Tool Call باید از سمت Backend یا MCP Auth Context به Tenant/User/Scopes bind شود.
- برای Remote HTTP MCP از OAuth مطابق نسخهٔ جاری MCP و Best Practices استفاده شود؛ Token باید برای Resource/Server مقصد باشد و Audience آن بررسی شود.
- برای stdio محلی، Secret از Environment/OS Secret Store دریافت شود؛ این Transport جایگزین Auth چندکاربرهٔ شبکه‌ای نیست.
- Local Companion از Device Credential کوتاه‌عمر/قابل‌چرخش استفاده کند؛ کلید دستگاه به یک Tenant و User bind شود.

## 7. الزامات انطباق

- فهرست Providerهای مجاز باید از فایل Configuration/Database قابل مدیریت باشد.
- Provider با وضعیت `UNREVIEWED` یا `PROHIBITED` قابل اجرا نیست.
- Terms و API policy باید قبل از فعال‌سازی Adapter ثبت و تاریخ بازبینی داشته باشد.
- برای ChatGPT Consumer Web، Browser Adapter در Production غیرفعال باشد؛ استفاده از API رسمی یا سایر مسیرهای مجاز جایگزین شود.
- برای `arena.ir` تا زمان بررسی واقعی دامنه، مالک، Terms، Robots/API و مجوز، وضعیت `UNREVIEWED` است.

## 8. نیازمندی‌های تکمیلی امنیت و صحت اجرا

| ID | اولویت | نیازمندی | معیار پذیرش |
|---|---|---|---|
| FR-027 | MUST | Device Gateway | تمام Jobهای Local از مسیر Gateway با Scope، Expiry و شناسهٔ دستگاه عبور کنند؛ اتصال مستقیم MCP به CDP ممنوع باشد |
| FR-028 | MUST | Approval Binding | Approval به Tenant/User/Job/Origin/Action/Arguments hash و Expiry bind شود؛ یک‌بارمصرف باشد و فقط از UI احراز‌شده صادر شود |
| FR-029 | MUST | Unknown Outcome | اگر اثر جانبی خارجی پس از Timeout/Disconnect نامعلوم است، Job به `RECONCILIATION_REQUIRED` برود و خودکار Retry نشود |
| FR-030 | MUST | Network Egress Enforcement | محدودیت مقصد در لایهٔ شبکه/Proxy اعمال شود؛ بررسی URL در برنامه به‌تنهایی کافی نیست |
| FR-031 | MUST | MCP Statelessness | وضعیت حیاتی Job/Session به اتصال یا Session ID پروتکل MCP وابسته نباشد و در Control Plane پایدار شود |
| FR-032 | MUST | Audit Correlation | Tool Call، Job، Attempt، Approval و Browser Command با شناسه‌های correlation قابل ردیابی باشند، بدون ثبت Secret یا محتوای کامل صفحه |
| FR-033 | MUST | Browser Process Isolation | سطح جداسازی Process/Container با مرز Tenant و طبقه‌بندی داده تطبیق داده شود؛ اشتراک Context به‌عنوان Sandbox پذیرفته نیست |
| FR-034 | MUST | Safe Local Development | هر allowlist برای Loopback/Private IP فقط در Test Profile صریح فعال شود و در Build/Config Production رد شود |
| FR-035 | SHOULD | Artifact Lifecycle | Screenshot/Download/Trace دارای مالک، مجوز، رمزگذاری، TTL و حذف قابل اثبات باشد |

## 9. قواعد پذیرش و رفتار نامطمئن

- «درخواست پذیرفته شد» با «اقدام مقصد انجام شد» یکی نیست؛ پاسخ Tool باید این دو را متمایز کند.
- پس از Cancel، توقف در نقطهٔ امن اعلام شود؛ نباید وانمود شود side-effect ارسال‌شده به مقصد rollback شده است.
- تمام Retryها باید بر اساس نوع عملیات، وضعیت Attempt قبلی و قابلیت idempotency تصمیم‌گیری شوند.
- هیچ تأیید انسانی نباید مجوز کلی برای تمام عملیات همان Session تلقی شود.
- در صورت اختلاف Policy ذخیره‌شده و Policy جاری، Policy سخت‌گیرانه‌تر اعمال و Job متوقف شود.
