# 15 — تصمیم‌های باز و فرض‌های موقت

این سند برای تصمیم‌های محصولی/زیرساختی است. ایجنت باید ابتدا تصمیم‌های قابل‌حل با فرض امن را پیش ببرد و فقط مواردی را متوقف کند که واقعاً مانع ایمن یا صحیح بودن اجرا هستند.

## A. تصمیم‌های لازم برای Product Owner

| ID | سؤال | فرض موقت ایمن | چه زمانی لازم است؟ |
|---|---|---|---|
| OD-01 | منظور دقیق از سایت Arena، `arena.ir` است یا `arena.ai`؟ | `arena.ir` به‌عنوان target نامشخص و Unreviewed ثبت شود | قبل از هر Provider Adapter |
| OD-02 | آیا Local Browser اولین MVP است یا Remote Worker؟ | PoC مرورگر محلی ایزوله؛ سپس Local Companion | قبل از طراحی UX نهایی |
| OD-03 | چه کاربران و Tenantهایی اجازه Browser Automation دارند؟ | فقط مالک حساب و افراد مجاز همان Tenant | قبل از Beta |
| OD-04 | آیا Session باید بین Jobها پایدار بماند؟ | خیر؛ Ephemeral پیش‌فرض | قبل از persistent profile |
| OD-05 | چه عملیات‌هایی نیازمند تأیید انسانی‌اند؟ | تمام عملیات خارجی/حساس و برگشت‌ناپذیر | قبل از Beta |
| OD-06 | آیا در محیط Corp از IdP فعلی استفاده می‌شود؟ | Auth فعلی Repository reuse شود | بعد از Discovery |
| OD-07 | سقف هم‌زمانی و Quota هر Tenant چیست؟ | یک Job به‌ازای Session؛ سقف اولیه کوچک و configurable | قبل از Load Test |
| OD-08 | داده‌ها در کدام منطقه/سرور نگهداری شوند؟ | مطابق زیرساخت فعلی؛ بدون جابه‌جایی خارج از منطقه مصوب | قبل از Production |

## B. تصمیم‌هایی که ایجنت باید از Repository استخراج کند

- Backend framework و API conventions.
- Frontend framework و design system.
- AuthN/AuthZ و tenant model فعلی.
- PostgreSQL schema/migration tool.
- Redis/Queue موجود یا دلیل افزودن آن.
- Docker Compose/production topology.
- Logging/metrics/tracing موجود.
- Test framework و commandهای استاندارد پروژه.
- ساختار Master Plan و محل مناسب نگهداری اسناد.

## C. فرض‌های پیش‌فرض مهندسی

- Node.js 26 LTS؛ در صورت ناسازگاری وابستگی موجود، ADR اصلاح شود.
- TypeScript strict.
- MCP TypeScript SDK v2 stable و پین نسخه.
- Playwright + Chromium.
- PostgreSQL source of truth؛ Redis برای queue در Beta.
- Local Companion با outbound WSS.
- Remote Worker در Container ایزوله.
- API Provider به‌جای Browser UI در صورت وجود.
- Human-in-the-loop برای Challenge و اقدام حساس.
- Browser Profile روزانهٔ کاربر قابل Attach نیست.

## D. مواردی که نباید به سؤال از کاربر تبدیل شوند

ایجنت نباید برای موارد زیر منتظر تصمیم کاربر بماند؛ این‌ها الزام امنیتی‌اند:
- عدم افشای CDP.
- عدم نگهداری Secret در Log.
- عدم اشتراک Session بین Tenantها.
- عدم دورزدن CAPTCHA و Anti-Bot.
- عدم اجرای arbitrary Shell/JavaScript از MCP Tool عمومی.
- عدم فعال‌سازی Provider بررسی‌نشده.

## E. تصمیم‌های معماری که می‌توان با فرض امن جلو برد

| ID | موضوع | فرض baseline | نقطهٔ بازبینی |
|---|---|---|---|
| OD-09 | نسخهٔ MCP | Spec `2026-07-28` و TypeScript SDK v2 در تاریخ بررسی؛ pin دقیق از registry در B0-03 | قبل از B2 |
| OD-10 | MCP Transport | `stdio` برای PoC محلی؛ Streamable HTTP + OAuth برای Remote | قبل از هر deployment remote |
| OD-11 | Job semantics | Job در Control Plane پایدار؛ MCP stateless نسبت به وضعیت محصول | قبل از B2-02 |
| OD-12 | Queue consistency | PostgreSQL Outbox و Queue با at-least-once delivery | پیش از Beta |
| OD-13 | Tenant isolation | Context تنها برای isolation منطقی؛ Process/Container جدا برای tenant trust boundary | پیش از چندمستاجری |
| OD-14 | Approval | فقط از UI احراز‌شده، exact-operation binding و single-use nonce | قبل از اولین side effect |
| OD-15 | Unknown side effect | `RECONCILIATION_REQUIRED`؛ بدون retry تا تعیین نتیجه | قبل از هر external action |
| OD-16 | Network Egress | egress proxy/firewall، deny private/metadata، redirect/subresource check | پیش از Remote Worker |
| OD-17 | License | License/CLA تا بررسی مالکیت و وابستگی‌های کد انتخاب نشود | قبل از اولین انتشار کد عمومی |

## F. تصمیم‌های باقی‌مانده برای مالک محصول

- آیا Repository و مستندات باید Public بمانند یا Private شوند؟ (وضعیت GitHub هنگام ممیزی Public بود.)
- اولین کاربرد واقعی پس از Fixture چیست و مالک مجوز Automation آن سایت/حساب کیست؟
- آیا MVP فقط برای یک کاربر/دستگاه است یا از ابتدا چند Tenant می‌خواهد؟ پیشنهاد مهندسی: PoC تک‌کاربره، سپس طراحی Beta چندمستاجری با مرز امنیتی قوی.
- سیاست Retention و محل نگهداری داده/Artifact در محیط نهایی کدام است؟
