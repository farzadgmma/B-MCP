# 13 — معیارهای پذیرش و Release Gates

## Gate A — Design Approved

- [ ] Repository discovery تکمیل شده.
- [ ] ADRهای 001 تا 020 بررسی و تطبیق داده شده‌اند.
- [ ] Provider Compliance Review ثبت شده.
- [ ] ChatGPT Consumer UI Adapter در Production غیرفعال است مگر مجوز مشخص.
- [ ] `arena.ir` تا بررسی واقعی Unreviewed باقی مانده.
- [ ] Threat Model و Data Flow تأیید شده‌اند.
- [ ] Tool Contracts و Error Contract فریز شده‌اند.

## Gate B — PoC Functional

- [ ] MCP Server با SDK پین‌شده اجرا می‌شود.
- [ ] MCP Client واقعی `tools/list` را فراخوانی می‌کند.
- [ ] MCP Client واقعی حداقل `browser.health`, `session.create`, `navigate`, `snapshot`, `session.close` را فراخوانی می‌کند.
- [ ] صفحهٔ Test Fixture تحت کنترل پروژه باز می‌شود.
- [ ] خطاهای URL نامعتبر و Timeout ساختاریافته‌اند.
- [ ] Browser و Context بعد از پایان به‌طور قابل‌اثبات بسته می‌شوند.
- [ ] هیچ arbitrary JS یا raw CDP Tool وجود ندارد.

## Gate C — Security Baseline

- [ ] Tenant ownership در تمام Tool/APIها بررسی می‌شود.
- [ ] Tenant A به Session/Job/Artifact Tenant B دسترسی ندارد.
- [ ] Local CDP public port وجود ندارد.
- [ ] Default Chrome Profile کاربر استفاده نمی‌شود.
- [ ] SSRF/redirect/private-IP tests پاس شده‌اند.
- [ ] Secret canary در Log/Trace/Screenshot پیدا نمی‌شود.
- [ ] Prompt Injection test suite پاس شده.
- [ ] Challenge state به HITL می‌رود و bypass وجود ندارد.
- [ ] عملیات حساس بدون Approval معتبر اجرا نمی‌شود.

## Gate D — Beta Operational

- [ ] Postgres persistence و migration tested.
- [ ] Queue duplicate delivery و retry behavior تست شده.
- [ ] Worker crash recovery تست شده.
- [ ] Resource quota و backpressure تست شده.
- [ ] Monitoring و Alertها فعال‌اند.
- [ ] Backup/Restore Drill موفق بوده.
- [ ] Runbookهای حیاتی موجودند.
- [ ] Retention/Delete واقعی تست شده.

## Gate E — Production

- [ ] تمام Gateهای قبلی سبز.
- [ ] Providerها یکی‌یکی مجوز دارند.
- [ ] API رسمی برای Providerهای مدل اولویت گرفته.
- [ ] Capacity plan و SLO مشخص است.
- [ ] Security Review/Penetration Test بر اساس ریسک انجام شده.
- [ ] Incident response و rollback تمرین شده.
- [ ] Data Residency/Privacy/Retention تأیید شده.
- [ ] نسخه Browser/Playwright/Node/MCP SDK ثبت شده و Patch Plan موجود است.
- [ ] Feature Flags و Kill Switch برای Browser Execution فعال‌اند.

## قالب گزارش پذیرش هر مایلستون

```md
## Milestone: [ID / Name]
- Commit:
- Branch:
- Environment:
- Versions (Node / MCP SDK / Playwright / Browser):
- Scope completed:
- Tests executed:
  - Command:
  - Exit code:
  - Passed / Failed / Skipped:
- Security checks:
- Evidence files:
- Known limitations:
- Deferred tasks:
- Gate decision: PASS | FAIL | BLOCKED
- Reviewer:
- Date:
```

## قواعد Pass / Fail

- **PASS:** تمام معیارهای اجباری با شواهد اجراشده سبز هستند.
- **FAIL:** حداقل یک معیار اجباری نقض شده یا تست شکست خورده.
- **BLOCKED:** وابستگی خارجی/مجوز/داده/زیرساخت وجود ندارد؛ نباید به‌عنوان Pass گزارش شود.
- Skip کردن تست اجباری بدون تصویب ریسک، Fail محسوب می‌شود.

## Gate F — Local PoC Scope Guard

- [ ] تنها Fixture تحت مالکیت پروژه قابل دسترسی است.
- [ ] Loopback allowlist فقط در Test Profile فعال می‌شود و Startup در Production آن را رد می‌کند.
- [ ] هیچ سایت ثالث/Provider واقعی فراخوانی نشده است.
- [ ] MCP business state پس از reconnect از Control Plane قابل بازیابی است.
- [ ] تمام Browser Profileها/Traceها/Downloads خارج از Repository هستند.

## Gate G — Side-effect and Approval Safety

- [ ] Approval از UI احراز‌شده صادر می‌شود؛ هیچ MCP Tool حق Approve ندارد.
- [ ] Approval به یک عملیات canonical شده و یک‌بارمصرف bind است.
- [ ] timeout پس از side effect به `RECONCILIATION_REQUIRED` منجر می‌شود.
- [ ] هیچ retry خودکاری با outcome نامعلوم اجرا نمی‌شود.
- [ ] UI تفاوت Cancel، Failed و Unknown Outcome را به کاربر نشان می‌دهد.

## Evidence Requirement برای هر Gate

هر چک‌لیست باید به Artifact مشخص متصل باشد: تست، فرمان، exit code، commit SHA، نسخه‌ها، log redacted و Reviewer. تیک زدن بدون شواهد اجرایی مجاز نیست.
