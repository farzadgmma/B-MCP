# B-MCP — Browser Automation Infrastructure

زیرساخت مستقل اتوماسیون مرورگر با رابط [Model Context Protocol (MCP)](https://modelcontextprotocol.io/)، طراحی‌شده برای اتصال امن Agentها به مرورگرهای محلی یا Workerهای ایزوله.

> **وضعیت فعلی:** این Repository در مرحلهٔ Architecture / Documentation Baseline است. در این Commit فقط اسناد مهندسی و فایل‌های پایه منتشر می‌شوند؛ هنوز MCP Server، Browser Worker یا Local Companion پیاده‌سازی نشده است.

## هدف معماری

- MCP Server مستقل از LLM/Model Router.
- Local Companion با اتصال outbound امن به Device Gateway.
- Remote Browser Worker در Sandbox و با Egress Policy.
- Session/Job/Approval پایدار در Control Plane.
- Playwright به‌عنوان Adapter مرورگر، با Process/Container isolation متناسب با سطح اعتماد.
- API رسمی Providerها به‌جای اتوماسیون UI وقتی API مجاز وجود دارد.
- توقف ایمن در CAPTCHA/Anti-Bot و درخواست تأیید انسانی فقط در صورت مجازبودن ادامهٔ Workflow.

## شروع مطالعه

1. [README بستهٔ مهندسی](docs/engineering/00-README.md)
2. [نمای کلان معماری](docs/engineering/01-architecture-overview.md)
3. [نیازمندی‌های سیستم](docs/engineering/02-requirements.md)
4. [Architecture Decision Records](docs/engineering/03-architecture-decisions.md)
5. [مدل تهدید و امنیت](docs/engineering/06-security-threat-model.md)
6. [قرارداد ابزارهای MCP](docs/engineering/05-mcp-tool-contracts.md)
7. [بک‌لاگ اجرایی](docs/engineering/08-engineering-backlog.md)
8. [دستور اجرای ایجنت](docs/engineering/14-agent-execution-instructions.md)
9. [گزارش ممیزی فنی](docs/engineering/17-technical-audit-and-change-log.md)

فهرست کامل در [Manifest](docs/engineering/MANIFEST.md) قرار دارد.

## محدودهٔ اولین PoC

PoC باید تک‌کاربره و فقط روی Test Fixture تحت مالکیت پروژه باشد: MCP Server محلی با `stdio`، Chromium مدیریت‌شده، Session موقت، Navigation، Snapshot محدود، تعامل غیرحساس و Cleanup قابل اثبات. اتصال به سایت‌های ثالث، ChatGPT Consumer Web، Arena، CAPTCHA Solver، Persistent Profile، Remote Worker و چندمستاجری Production خارج از این فازند.

## اصول امنیتی غیرقابل مذاکره

- هیچ CDP/Browser WebSocket روی شبکهٔ عمومی یا LAN منتشر نشود.
- Default Chrome Profile کاربر Attach نشود؛ Profile اختصاصی و قابل حذف استفاده شود.
- BrowserContext به‌تنهایی مرز امنیتی OS برای چندمستاجری نیست.
- `tenantId`/`userId` از Tool Argument مدل منبع مجوز نیست.
- هیچ CAPTCHA/Turnstile/Anti-Bot bypass یا solver/Token injection ساخته نشود.
- هیچ arbitrary JavaScript، Shell، raw CDP یا Cookie Export Tool ارائه نشود.
- Approval فقط از UI احراز‌شده، یک‌بارمصرف و bind شده به همان عملیات صادر شود.
- side effect با outcome نامعلوم retry نشود؛ ابتدا reconciliation لازم است.
- Secret، Cookie، Storage State، Profile و Trace محرمانه وارد Git نشوند.

## اجرای پروژه

ابتدا فازهای B0 و B1 از بک‌لاگ را انجام دهید. ADRها تا پایان Design Freeze در وضعیت Proposed هستند. مطابق روند فعلی پروژه، تست/Build روی سرور و Docker اجرا و با فرمان، Exit Code، نسخه‌ها و شواهد مستند می‌شود؛ GitHub Actions/CI و PR پیش‌فرض تحویل نیستند.

## License

تا زمان بررسی وابستگی‌ها و تصمیم مالک Repository، مجوز نرم‌افزاری در این Repository اعلام نشده است. نبود فایل LICENSE به معنی اعطای خودکار مجوز استفاده یا توزیع نیست.
