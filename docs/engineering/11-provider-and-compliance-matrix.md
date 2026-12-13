# 11 — سیاست Provider و انطباق

## 1. اصل

امکان فنی اتوماسیون به معنی مجاز بودن آن نیست. هر Provider باید پیش از فعال‌سازی از نظر Terms، API License، سیاست Automation، نرخ درخواست، داده قابل پردازش، مالکیت حساب و رضایت کاربر بررسی شود.

وضعیت‌ها:
- `APPROVED_API`: API رسمی/مجاز تأیید شده.
- `APPROVED_BROWSER`: Browser automation صریحاً مجاز و محدودیت‌ها مستند شده.
- `UNREVIEWED`: هنوز بررسی نشده؛ اجرا ممنوع.
- `SUSPENDED`: مجوز/سیاست مبهم یا تغییر کرده؛ اجرا متوقف.
- `PROHIBITED`: استفادهٔ موردنظر ممنوع یا مجوز ندارد؛ Adapter فعال نشود.

## 2. ماتریس اولیه

| Provider / Target | مسیر ترجیحی | وضعیت Browser UI Automation | تصمیم محصول |
|---|---|---|---|
| OpenAI API | API رسمی و API Key/Org مجاز | نیازی نیست | `APPROVED_API` پس از پیکربندی حساب و Policy |
| ChatGPT Consumer Web (`chatgpt.com`) | OpenAI API یا مسیر رسمی مجاز | شرایط استفاده فعلی منع استخراج خودکار/برنامه‌ای خروجی را ذکر می‌کند | Browser Adapter در Production غیرفعال؛ هیچ استخراج/اتوماسیون محصولی تا روشن شدن مجوز |
| `arena.ir` | API رسمی/مجوز کتبی در صورت وجود | نامشخص؛ باید دامنه، مالک و Terms واقعی بررسی شود | `UNREVIEWED`؛ هیچ نتیجه‌ای از Arena.ai تعمیم داده نشود |
| Arena.ai (`arena.ai`) | فقط API/روش رسمی دارای مجوز | Terms منتشرشده صراحتاً دسترسی برنامه‌ای/خودکار، query خودکار و scrape/extract را محدود می‌کند | Browser Automation خاموش و خارج از دامنه؛ تغییر فقط با مجوز رسمی و Legal Review مستند |
| وب‌سایت تحت مالکیت Corp MobtakerAI | API داخلی یا Test UI | مجاز با مالکیت سازمان و تست | `APPROVED_BROWSER` پس از Security Review |
| وب‌سایت ثالث با API مجاز | API Provider | فقط در صورت وجود مجوز مستقل | ترجیح با API |
| وب‌سایت ثالث بدون مجوز/Terms روشن | هیچ | ممنوع | `UNREVIEWED`/`PROHIBITED` |

این ماتریس مشاوره حقوقی نیست. Legal/Compliance Owner باید نسخه جاری Terms و مجوز مربوط به حساب/منطقه را تأیید کند.

## 3. OpenAI

در شرایط استفادهٔ فعلی OpenAI، ممنوعیت «استخراج خودکار یا برنامه‌ای داده یا خروجی» و دور زدن محدودیت‌ها/سازوکارهای حفاظتی آمده است. این بندها مبنای disable بودن مسیر Consumer Web در این طرح‌اند؛ دامنهٔ دقیق تعهدات باید برای حساب، قرارداد، منطقه و تاریخ استفاده توسط Legal/Compliance بررسی شود. بنابراین طرح «ورود خودکار به ChatGPT Web، ارسال پرامپت و استخراج پاسخ برای نمایش در محصول» به‌عنوان قابلیت Production طراحی/فعال نشود، مگر اینکه مجوز رسمی قابل استناد و سازگار با شرایط جاری وجود داشته باشد.

برای قابلیت مدل در Corp MobtakerAI، از OpenAI API استفاده شود و احراز هویت/صورتحساب/Quota مطابق قرارداد API انجام گیرد. اشتراک حساب شخصی ChatGPT کاربر یا حساب مشترک تیم به‌عنوان موتور Backend محصول ممنوع باشد.

## 4. CAPTCHA و Challenge

- Challenge بخشی از سازوکار امنیتی Provider است.
- هیچ Adapter نباید Challenge را دور بزند یا Token آن را از طریق شخص ثالث تأمین کند.
- برای Test، از Test Key/محیط آزمایشی رسمی Provider استفاده شود.
- در Production، اگر Challenge نمایان شد، Job منتظر اقدام انسانی مجاز می‌ماند؛ اگر Provider automation را منع کرده باشد، Job باید متوقف شود، نه اینکه کاربر را برای ادامهٔ اتوماسیون ممنوع هدایت کند.

## 5. Provider Approval Checklist

قبل از فعال‌سازی هر Provider پاسخ مستند به موارد زیر لازم است:

- دامنه دقیق و مالک/سازمان طرف قرارداد چیست؟
- Terms و API Terms جاری کدام نسخه/تاریخ است؟
- آیا Browser Automation صریحاً مجاز است؟
- آیا API رسمی/Partner API وجود دارد؟
- چه Authentication Flow مجاز است؟
- آیا حفظ Session یا Delegated OAuth مجاز است؟
- نرخ، Quota، محدودیت همزمانی و هزینه چیست؟
- دادهٔ کاربر کجا پردازش و نگهداری می‌شود؟
- آیا Browser Automation باعث اشتراک حساب یا credential می‌شود؟
- آیا CAPTCHA/Anti-Bot رخ می‌دهد و رفتار مجاز هنگام رخداد چیست؟
- چه اقداماتی نیازمند Human Confirmation هستند؟
- چه شواهدی مجوز را تأیید می‌کند و چه کسی Owner آن است؟

## 6. Adapter Contract

هر Provider Adapter دارای این Metadata باشد:

```yaml
providerId: example-provider
mode: official-api # or approved-browser
status: UNREVIEWED
allowedOrigins: []
termsUrl: null
apiDocsUrl: null
reviewedAt: null
reviewedBy: null
policyVersion: 0
allowedCapabilities: []
requiresHumanApproval: []
```

اگر `status != APPROVED_API` یا `status != APPROVED_BROWSER` مطابق Mode، اجرا باید Fail Closed کند.

## 7. Evidence Snapshot و Re-review

| Provider | منبع رسمی بررسی‌شده در 2026-12-12 | نکتهٔ مستند | بازبینی مجدد |
|---|---|---|---|
| OpenAI Consumer Services | [Terms of Use](https://openai.com/policies/terms-of-use/) | متن جاری ممنوعیت استخراج خودکار/برنامه‌ای داده یا Output و دور زدن safeguards را بیان می‌کند | پیش از هر انتشار و حداقل هر 90 روز |
| OpenAI API | [API Platform Docs](https://platform.openai.com/docs/) | API مسیر فنی ترجیحی است؛ قرارداد API، data controls و مجوز Organization جداگانه بررسی شود | پیش از فعال‌سازی و تغییر قرارداد |
| Arena.ai | [Terms of Use](https://help.arena.ai/articles/5629909088-terms-of-use) | متن منتشرشده دسترسی برنامه‌ای/خودکار و query خودکار و scrape/extract را منع می‌کند | پیش از هر تغییر وضعیت |
| `arena.ir` | دامنه/مالک/Terms هنوز احراز نشده | هیچ نتیجه‌ای از `arena.ai` قابل تعمیم نیست | پیش از ساخت Adapter |
| Cloudflare Turnstile | [Supported Browsers](https://developers.cloudflare.com/turnstile/reference/supported-browsers/) | Browser automation برای حل Production Challenge پشتیبانی نمی‌شود؛ تست خودکار از Test Keys استفاده کند | پیش از هر Challenge integration |

این جدول snapshot مهندسی منابع است، نه نظر حقوقی. وضعیت Provider باید با تاریخ و Owner در registry محصول نیز ثبت شود.
