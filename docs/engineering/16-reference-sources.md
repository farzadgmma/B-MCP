# 16 — منابع رسمی و مبنای فنی

**تاریخ بررسی منابع:** 2026-12-12. قبل از پیاده‌سازی و هر Release، نسخه/شرایط این منابع دوباره بررسی شوند؛ این سند جایگزین Legal Review یا Security Review نیست.

## MCP

1. Official MCP TypeScript SDK (current v2 line):  
   https://github.com/modelcontextprotocol/typescript-sdk  
   مبنا: SDK رسمی TypeScript؛ در وضعیت فعلی Repository، v2 مسیر stable و مطابق Spec مورخ 2026-07-28 معرفی شده و پکیج‌های server/client جدا هستند.
2. MCP Specification 2026-07-28:  
   https://modelcontextprotocol.io/specification/2026-07-28  
   مبنا: protocol, tools, security, user consent and implementation guidance.
3. MCP Authorization:  
   https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization  
   مبنا: OAuth-based authorization for HTTP transports; validate access tokens for their intended resource.
4. MCP Security Considerations:  
   https://modelcontextprotocol.io/specification/2026-07-28/basic/authorization#security-considerations  
   مبنا: security controls for token audience and authorization.

## Playwright و Chrome

5. Playwright BrowserType API:  
   https://playwright.dev/docs/api/class-browsertype  
   مبنا: launch, persistent context, connectOverCDP; CDP only Chromium and lower fidelity than Playwright protocol.
6. Playwright Browser Context Isolation:  
   https://playwright.dev/docs/browser-contexts  
   مبنا: isolated contexts have separate cookies, storage and browsing state.
7. Playwright Authentication Guidance:  
   https://playwright.dev/docs/auth  
   مبنا: stored browser auth state contains sensitive cookies/headers and must not be committed to source control.
8. Chrome Remote Debugging Security Change:  
   https://developer.chrome.com/blog/remote-debugging-port  
   مبنا: from Chrome 136, remote-debugging switches no longer apply to the default Chrome data directory; custom `--user-data-dir` recommended for isolation.

## Browser Challenge

9. Cloudflare Turnstile — Supported Browsers:  
   https://developers.cloudflare.com/turnstile/reference/supported-browsers/  
   مبنا: automated browsers including Playwright/Selenium/Puppeteer are not supported for solving production challenges; use official test keys for test environments.

## Node.js Runtime

10. Node.js Releases:  
    https://nodejs.org/en/about/previous-releases  
    مبنا: production applications should use Active LTS or Maintenance LTS; Node.js 26 is listed as LTS at the review date.

## OpenAI Policy / API

11. OpenAI Terms of Use:  
    https://openai.com/policies/terms-of-use/  
    مبنا: current Terms include restrictions on automatically/programmatically extracting data or Output and circumventing protective measures. Re-check the exact terms applicable to the customer, region and service before enabling integrations.
12. OpenAI API Platform:  
    https://platform.openai.com/docs/  
    مبنا: prefer API-based integration for product use, subject to API agreement and service-specific policies.

## OWASP / Agent Security

13. OWASP GenAI Top 10:  
    https://genai.owasp.org/  
    مبنا: Prompt Injection, Sensitive Information Disclosure, Insecure Output Handling, Excessive Agency and related risks.
14. OWASP LLM Application Security Testing Guidance:  
    https://owasp.github.io/DevSecOpsGuideline/2-Process/2-4-Test/2-4-6-AI-LLM-Application-Security-Testing/  
    مبنا: test prompt injection, data disclosure, output handling and excessive agency.

## ملاحظات دقت

- نتایج مربوط به Arena.ai به `arena.ir` تعمیم داده نمی‌شوند.
- وجود یک صفحه رسمی API به‌تنهایی مجوز استفاده از آن را برای هر نوع محصول/داده ثابت نمی‌کند؛ قرارداد و scope باید بررسی شود.
- نسخه دقیق npm packageها در زمان ایجاد پروژه باید از Registry و Security Advisoryها تأیید و Lock شود؛ از نوشتن نسخه حدسی در این سند خودداری شده است.
- در صورت تعارض این اسناد با نسخه جاری Official Spec یا Terms، نسخه جدید رسمی مبناست و ADR/این سند باید به‌روزرسانی شود.

## منابع تکمیلی ممیزی مورخ 2026-12-12

17. MCP Specification Announcement (2026-07-28):
    https://blog.modelcontextprotocol.io/posts/2026-07-28/
    مبنا: معرفی stateless protocol core، multi-round-trip و تغییرات authorization؛ طراحی برنامه نباید وضعیت Job را به transport session گره بزند.
18. MCP TypeScript SDK v2 README:
    https://github.com/modelcontextprotocol/typescript-sdk
    مبنا: v2 مسیر stable؛ پکیج‌های جداگانهٔ server/client؛ وضعیت v1 به‌عنوان maintenance line.
19. MCP Server SDK package:
    https://www.npmjs.com/package/@modelcontextprotocol/server
    مبنا: پکیج رسمی Server SDK؛ نسخهٔ 2.5.0 در snapshot این ممیزی مشاهده شد، اما نسخهٔ نصب باید در زمان اجرا دوباره resolve و pin شود.
20. MCP Client SDK package:
    https://www.npmjs.com/package/@modelcontextprotocol/client
    مبنا: پکیج رسمی Client SDK؛ نسخهٔ 2.5.0 در snapshot این ممیزی مشاهده شد، اما نسخهٔ نصب باید در زمان اجرا دوباره resolve و pin شود.
21. Node.js Release Schedule:
    https://github.com/nodejs/Release
    مبنا: Node.js 26.x در snapshot بررسی Active LTS با EOL برنامه‌ریزی‌شدهٔ 2029-10-20 بود؛ تاریخ‌ها ممکن است تغییر کنند.
22. Playwright Isolation:
    https://playwright.dev/docs/browser-contexts
    مبنا: Contextها Cookie/Storage مستقل دارند؛ این قابلیت به معنی OS/Process sandbox نیست.
23. Playwright Authentication:
    https://playwright.dev/docs/auth
    مبنا: storage state می‌تواند Cookie/Header قابل impersonation داشته باشد و نباید به Repository commit شود.
24. OpenAI Terms of Use:
    https://openai.com/policies/terms-of-use/
    مبنا: متن رسمی جاری در زمان بررسی شامل محدودیت استخراج خودکار/برنامه‌ای داده یا Output و دور زدن safeguards است.
25. Arena.ai Terms of Use:
    https://help.arena.ai/articles/5629909088-terms-of-use
    مبنا: Terms منتشرشده دسترسی برنامه‌ای/خودکار، query خودکار و scrape/extract از صفحات سرویس را محدود می‌کند؛ این نتیجه فقط برای Arena.ai است.

تاریخ/نسخهٔ منابع باید قبل از هر Release دوباره بررسی شود. منابع بالا شواهد معماری‌اند، نه جایگزین مجوز کتبی، Legal Review یا Privacy Review.
