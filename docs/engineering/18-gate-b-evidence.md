# 18 — شواهد Gate B (اجرای محلی PoC)

**نسخه:** 1.0.0  
**تاریخ:** 2026-12-13  
**میزبان اجرا:** Windows، Desktop Commander workspace `B-MCP`  
**هدف:** ثبت Evidence واقعیِ زنجیرهٔ Gate A → Gate B؛ گذار از «بستهٔ مستنداتی» به «PoC fixture-only با اثبات اجرایی».

## 1. زنجیرهٔ Evidence (همه در همین میزبان)

| # | مرحله | فرمان | نتیجه | مدرک |
|---|---|---|---|---|
| 1 | Install | `npm install` | exit 0؛ 234 packages، 0 vulnerabilities | خروجی npm |
| 2 | Typecheck | `npm run typecheck` | 0 error (پس از رفع strictness — بخش 3) | tsc --noEmit |
| 3 | Build | `npm run build` | موفق؛ خروجی در `dist/` | tsc -p tsconfig.build.json |
| 4 | Unit tests | `npm run test:unit` | 7 فایل، همه PASS (14 assertion) | node --test |
| 5 | Browser smoke | `npm run test:browser` | PASS — fixture origin روی Chrome headless باز شد و بسته شد | tests/browser-smoke.ts |
| 6 | MCP smoke | `npm run test:mcp` | PASS — کلاینت رسمی SDK، ابزارها، ناوبری، رد اورجین غیرمجاز، رد فیلد حساس، Snapshot، بستن نشست + Negative/Fuzz (بخش 4) | tests/mcp-smoke.ts |

## 2. وابستگی‌های فعال در این Evidence

- `@modelcontextprotocol/server` / `client`: 2.5.0
- `playwright`: 1.66.0 (کانال مرورگر محلی میزبان؛ `BROWSER_EXECUTABLE_PATH` در صورت تنظیم)
- `zod`: 4.6.7
- Node.js میزبان: ≥ 22.9 طبق `engines`
- `package-lock.json`: اکنون Track شده و بخشی از Evidence تکرارپذیری است.

## 3. اصلاحات اعمال‌شده در این Commit

1. **Strictness TypeScript (exactOptionalPropertyTypes):** فیلدهای اختیاری در `SessionState`, `RuntimeSnapshotEntry` و پاسخ ابزارها با `| undefined` صریح شدند؛ در `tests/mcp-smoke.ts` الگوی `contentText()` برای سازگاری با نوع `isError?: boolean | undefined` اصلاح شد.
2. **Negative/Fuzz tests (افزودهٔ mcp-smoke):**
   - `browser.session.status` با UUID ناشناخته → انتظار `SESSION_NOT_FOUND`.
   - `browser.click` بدون فیلد الزامی `exact` در locator از نوع role → رد شدن توسط Schema.
   - `browser.press` با کلید خارج از allowlist (`F5`) → رد شدن.
   - `browser.wait` با `timeoutMs: 99999` (بیش از سقف 10000) → رد شدن.
3. **بهداشتی Repository:** فایل‌های باقی‌ماندهٔ PoC نسخهٔ v0.1.0 (`src/server.js`, `src/demo-client.js`) به `_local-poc/v0.1.0-legacy/` منتقل شدند (حذف نشدند)؛ `.gitignore` برای `.browser-profile/` و `_local-poc/` تکمیل شد؛ `package-lock.json` اضافه شد.

## 4. محدودیت‌های این Evidence

- اجرا فقط رویfixture داخلی (`tests/fixtures/index.html`) و origin تأییدشدهٔ محلی است — نه Provider واقعی، نه ChatGPT، نه arena.ir.
- Browser E2E شامل چرخهٔ کامل چالش/احراز هویت انسانی نشده است.
- تست بار، چندمستاجری، Sandbox/Jailbox و Device Gateway هنوز در محدودهٔ Beta/Production هستند (طبق سند 06).
- این سند ادعای Production نمی‌کند؛ فقط معیار Gate B محلی را اثبات می‌کند.

## 5. تکرارپذیری

```powershell
npm install
npm run typecheck
npm run build
npm run test:unit
npm run test:browser
npm run test:mcp
```

## 6. Change Log

| نسخه | تاریخ | تغییر |
|---|---|---|
| 1.0.0 | 2026-12-13 | ثبت شواهد Gate B؛ رفع strictness؛ Negative/Fuzz tests؛ بهداشت Repository |