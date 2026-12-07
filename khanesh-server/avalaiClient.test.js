// ============================================================
// تست‌های مرزِ HTTP — بدون شبکه، بدون هزینه
//
// این کد تا قبل از استخراج هیچ تستی نداشت، چون داخل server.js بود و
// import کردنش سرور را بالا می‌آورد. حالا fetch تزریق می‌شود، پس ۴۲۹،
// تایم‌اوت، پاسخِ بریده و JSONِ خراب همه قابلِ‌سنجش‌اند.
//
// اجرا: npm test  (همین‌جا کشف می‌شود)
// ============================================================

import { test } from "node:test";
import assert from "node:assert/strict";

import { createAvalAIClient, createFailoverClient, safeParseJson } from "./avalaiClient.js";

/** پاسخِ جعلیِ شبیهِ Response */
function fakeRes({ ok = true, status = 200, body = null, headers = {}, text = "" }) {
  return {
    ok, status,
    headers: { get: (k) => headers[k.toLowerCase()] ?? null },
    json: async () => body,
    text: async () => text,
  };
}

const clientWith = (fetchImpl) => createAvalAIClient({
  apiKey: "test-key", baseUrl: "https://example.invalid/v1",
  timeoutMs: 1000, fetchImpl,
});

/** پاسخِ سالمِ چت */
const okBody = (content, extra = {}) => ({
  choices: [{ message: { content }, ...extra }],
});

// ---------- مسیر موفق ----------
test("avalai: محتوای پاسخ برگردانده می‌شود", async () => {
  const c = clientWith(async () => fakeRes({ body: okBody('{"summary":"سلام"}') }));
  assert.equal(await c.call({ model: "m", messages: [] }), '{"summary":"سلام"}');
});

test("avalai: پاسخِ بی‌محتوا به «{}» تبدیل می‌شود، نه undefined", async () => {
  // پایین‌دست safeParseJson روی این کار می‌کند؛ undefined آن را می‌شکند.
  const c = clientWith(async () => fakeRes({ body: { choices: [{ message: {} }] } }));
  assert.equal(await c.call({ model: "m", messages: [] }), "{}");
});

test("avalai: کلید و پارامترها درست در درخواست می‌نشینند", async () => {
  let seen;
  const c = clientWith(async (url, opts) => {
    seen = { url, opts };
    return fakeRes({ body: okBody("{}") });
  });
  await c.call({ model: "gpt-x", messages: [{ role: "user", content: "س" }], maxTokens: 123, temperature: 0 });
  assert.equal(seen.url, "https://example.invalid/v1/chat/completions");
  assert.equal(seen.opts.headers.Authorization, "Bearer test-key");
  const sent = JSON.parse(seen.opts.body);
  assert.equal(sent.model, "gpt-x");
  assert.equal(sent.max_tokens, 123);
  assert.equal(sent.temperature, 0);
  // حالتِ JSON باید روشن باشد وگرنه مدل متنِ آزاد می‌دهد و parse می‌شکند
  assert.deepEqual(sent.response_format, { type: "json_object" });
});

// ---------- خطاها: هر کدام باید از دیگری قابلِ‌تفکیک باشد ----------
// server.js از روی همین message ها کدِ HTTP و پیامِ فارسیِ کاربر را می‌سازد.
test("avalai: ۴۲۹ می‌شود upstream_rate_limit همراه با retryAfter", async () => {
  const c = clientWith(async () => fakeRes({
    ok: false, status: 429, headers: { "retry-after": "42" }, text: "rate limited",
  }));
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_rate_limit" && e.status === 429 && e.retryAfter === 42,
  );
});

test("avalai: ۴۲۹ بدون Retry-After هم کار می‌کند (retryAfter = null)", async () => {
  const c = clientWith(async () => fakeRes({ ok: false, status: 429 }));
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_rate_limit" && e.retryAfter === null,
  );
});

test("avalai: خطای دیگر می‌شود upstream_error با همان status", async () => {
  const c = clientWith(async () => fakeRes({ ok: false, status: 500, text: "boom" }));
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_error" && e.status === 500,
  );
});

test("avalai: پاسخ ۲۰۰ با بدنهٔ غیر-JSON (مثل صفحهٔ HTML پروکسی) می‌شود upstream_error با ۵۰۲ و به پشتیبان می‌رود", async () => {
  const broken200 = async () => ({
    ok: true,
    status: 200,
    headers: { get: () => null },
    json: async () => { throw new SyntaxError("Unexpected token '<'"); },
    text: async () => "<html>gateway</html>",
  });
  const c = clientWith(broken200);
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_error" && e.status === 502,
  );
  assert.equal(c.lastFailure?.causeCode, "INVALID_JSON");
});

test("avalai: لغوِ AbortSignal.timeout می‌شود upstream_timeout", async () => {
  // فقط این حالت تایم‌اوتِ واقعی است.
  const c = clientWith(async () => {
    const e = new Error("The operation was aborted due to timeout");
    e.name = "TimeoutError";
    throw e;
  });
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_timeout" && e.model === "m",
  );
});

test("avalai: شکستِ فوریِ شبکه می‌شود upstream_unreachable، نه تایم‌اوت", async () => {
  // ⚠️ یک باگِ واقعی: هر شکستِ fetch به upstream_timeout ترجمه می‌شد، پس
  //    ECONNREFUSED (پروکسیِ مرده) و ENOTFOUND (DNS) هم پیامِ «سرویس طول
  //    کشید» می‌گرفتند و ریشه‌یابی را غیرممکن می‌کردند.
  const c = clientWith(async () => {
    const e = new TypeError("fetch failed");
    e.cause = { code: "ECONNREFUSED" };
    throw e;
  });
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_unreachable" && e.causeCode === "ECONNREFUSED",
  );
  // کدِ خطا باید در /health دیده شود تا «خطا داد» بدونِ حدس ریشه‌یابی شود.
  assert.equal(c.lastFailure.code, "upstream_unreachable");
  assert.equal(c.lastFailure.causeCode, "ECONNREFUSED");
  assert.equal(c.lastFailure.model, "m");
});

test("avalai: شکستِ DNS (ENOTFOUND) هم unreachable است، نه تایم‌اوت", async () => {
  const c = clientWith(async () => {
    const e = new TypeError("fetch failed");
    e.cause = { code: "ENOTFOUND" };
    throw e;
  });
  await assert.rejects(
    () => c.call({ model: "m", messages: [] }),
    (e) => e.message === "upstream_unreachable" && e.causeCode === "ENOTFOUND",
  );
});

test("avalai: شکستِ موفق بعدی، lastFailure را پاک نمی‌کند (ردِ تشخیصی می‌ماند)", async () => {
  let fail = true;
  const c = clientWith(async () => {
    if (fail) { const e = new TypeError("fetch failed"); e.cause = { code: "ECONNRESET" }; throw e; }
    return fakeRes({ body: okBody("{}") });
  });
  await assert.rejects(() => c.call({ model: "m", messages: [] }));
  fail = false;
  assert.equal(await c.call({ model: "m", messages: [] }), "{}");
  assert.equal(c.lastFailure.causeCode, "ECONNRESET");
});

test("avalai: بدنهٔ خطای upstream به خطا نمی‌چسبد (ممکن است دادهٔ بیمار را echo کند)", async () => {
  // AvalAI در بدنهٔ خطا بخشی از درخواست را برمی‌گرداند؛ آن درخواست دادهٔ
  // بالینیِ بیمار است. نباید جایی جز طول‌اش ثبت شود.
  const leak = "Hemoglobin 9.2 — patient Ali";
  const c = clientWith(async () => fakeRes({ ok: false, status: 400, text: leak }));
  await assert.rejects(() => c.call({ model: "m", messages: [] }), (e) => {
    assert.ok(!JSON.stringify(Object.values(e)).includes("Ali"), "بدنه نباید روی خطا سوار شود");
    assert.ok(!String(e.message).includes("Ali"));
    return true;
  });
});

// ---------- شمارشِ بریده‌شدن ----------
test("avalai: finish_reason=length شمارندهٔ truncations را بالا می‌برد", async () => {
  // این عدد در /health دیده می‌شود و تنها راهِ فهمیدنِ «سقفِ توکن کم است»
  // از روی ترافیکِ واقعی است — نه حدس. (N7 هم‌خانواده.)
  const c = clientWith(async () => fakeRes({ body: okBody("{}", { finish_reason: "length" }) }));
  assert.deepEqual(c.truncations, {});
  await c.call({ model: "mdl", messages: [] });
  await c.call({ model: "mdl", messages: [] });
  assert.equal(c.truncations.mdl, 2);
});

test("avalai: پاسخِ کامل شمارندهٔ truncations را دست نمی‌زند", async () => {
  const c = clientWith(async () => fakeRes({ body: okBody("{}", { finish_reason: "stop" }) }));
  await c.call({ model: "mdl", messages: [] });
  assert.equal(c.truncations.mdl, undefined);
});

// ---------- ترمیمِ JSON ----------
// هر شاخه یک خرابیِ واقعیِ مدل است؛ اگر null برگردد کاربر تفسیر نمی‌بیند.
test("safeParseJson: JSONِ سالم", () => {
  assert.deepEqual(safeParseJson('{"a":1}'), { a: 1 });
});

test("safeParseJson: بلوکِ ```json حذف می‌شود", () => {
  assert.deepEqual(safeParseJson('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(safeParseJson('```\n{"a":2}\n```'), { a: 2 });
});

test("safeParseJson: کامای اضافه ترمیم می‌شود (شایع‌ترین خطای مدل)", () => {
  assert.deepEqual(safeParseJson('{"a":1,}'), { a: 1 });
  assert.deepEqual(safeParseJson('{"a":[1,2,],}'), { a: [1, 2] });
});

test("safeParseJson: خروجیِ نصفه‌مانده تا آخرین شیءِ کامل بازیابی می‌شود", () => {
  const cut = '{"abnormal_results":[{"test":"HGB","value":"9.2"},{"test":"MCV","value":"7';
  const out = safeParseJson(cut);
  assert.ok(out, "باید چیزی بازیابی شود، نه null");
  assert.equal(out.abnormal_results.length, 1);
  assert.equal(out.abnormal_results[0].test, "HGB");
});

test("safeParseJson: ورودیِ خالی و بی‌ربط → null", () => {
  for (const bad of [null, undefined, "", "سلام، JSON نیست", "{{{"]) {
    assert.equal(safeParseJson(bad), null, `«${bad}» باید null بدهد`);
  }
});

// ---------- P174: پشتیبانِ خودکار (AvalAI → هرمز) ----------
// primary و backup دو کلاینتِ واقعی‌اند با fetchِ جعلی؛ ساعت تزریق می‌شود.
const fromBackup = '{"from":"backup"}';
const fromPrimary = '{"from":"primary"}';
const down522 = async () => fakeRes({ ok: false, status: 522 });
const settle = () => new Promise((r) => setImmediate(r));

function failoverRig({ primary, backup = async () => fakeRes({ body: okBody(fromBackup) }), modelMap = { vm: "g/vm" } }) {
  const seen = { primary: [], backup: [], probe: [] };
  const clock = { t: 1_000_000 };
  const mk = (kind, key, impl) => createAvalAIClient({
    apiKey: key, baseUrl: `https://${kind}.invalid/v1`, timeoutMs: 1000,
    fetchImpl: async (url, opt) => {
      seen[kind].push({ url, auth: opt.headers.Authorization, model: JSON.parse(opt.body).model });
      return impl(JSON.parse(opt.body).model);
    },
  });
  const client = createFailoverClient({
    primary: mk("primary", "key-a", primary),
    probe: mk("probe", "key-a", primary),
    backup: mk("backup", "key-b", backup),
    modelMap, cooldownMs: 100, now: () => clock.t,
  });
  return { client, seen, clock, ask: (model = "vm") => client.call({ model, messages: [] }) };
}

test("failover: ۵۲۲ ⇒ پشتیبان با مدلِ نگاشت‌شده و کلیدِ خودش", async () => {
  const r = failoverRig({ primary: down522 });
  assert.equal(await r.ask(), fromBackup);
  assert.deepEqual(r.seen.backup, [{ url: "https://backup.invalid/v1/chat/completions", auth: "Bearer key-b", model: "g/vm" }]);
  assert.equal(r.seen.primary[0].auth, "Bearer key-a");
  assert.equal(r.client.status.using, "backup");
});

test("failover P215: مدلِ اولِ پشتیبان ۴۰۴ ⇒ مدلِ دوم؛ هر دو قطع ⇒ خطای آخر", async () => {
  const r = failoverRig({
    primary: down522, modelMap: { vm: ["ds/vm", "qw/vm"] },
    backup: async (model) => (model === "ds/vm" ? fakeRes({ ok: false, status: 404 }) : fakeRes({ body: okBody(fromBackup) })),
  });
  assert.equal(await r.ask(), fromBackup);
  assert.deepEqual(r.seen.backup.map((x) => x.model), ["ds/vm", "qw/vm"]);
  const dead = failoverRig({ primary: down522, modelMap: { vm: ["ds/vm", "qw/vm"] }, backup: down522 });
  await assert.rejects(dead.ask(), { status: 522 });
  assert.equal(dead.seen.backup.length, 2);
});

test("failover: وقتی قطع علامت خورده، درخواستِ بعدی منتظرِ اصلی نمی‌ماند", async () => {
  const r = failoverRig({ primary: down522 });
  await r.ask();
  await r.ask();
  assert.equal(r.seen.primary.length, 1);
  assert.equal(r.seen.backup.length, 2);
  assert.equal(r.seen.probe.length, 0, "پیش از پایانِ مکث سنجش نمی‌شود");
});

test("failover: سنجشِ پس‌زمینه اصلی را برمی‌گرداند، بی‌آنکه کاربر منتظر بماند", async () => {
  let healthy = false;
  const r = failoverRig({ primary: async () => (healthy ? fakeRes({ body: okBody(fromPrimary) }) : down522()) });
  await r.ask();
  healthy = true;
  r.clock.t += 200;
  assert.equal(await r.ask(), fromBackup);
  await settle();
  assert.equal(r.seen.probe.length, 1);
  assert.equal(await r.ask(), fromPrimary);
});

test("failover: خطای شبکه و ۴۰۱ و ۴۲۹ هم به پشتیبان می‌روند", async () => {
  const cases = [
    async () => { throw Object.assign(new Error("x"), { name: "TimeoutError" }); },
    async () => fakeRes({ ok: false, status: 401 }),
    async () => fakeRes({ ok: false, status: 429 }),
  ];
  for (const primary of cases) assert.equal(await failoverRig({ primary }).ask(), fromBackup);
});

test("failover: ۴۰۰ (خطای خودِ درخواست) و مدلِ بی‌نگاشت به پشتیبان نمی‌روند", async () => {
  const bad = failoverRig({ primary: async () => fakeRes({ ok: false, status: 400 }) });
  await assert.rejects(bad.ask(), { message: "upstream_error", status: 400 });
  assert.equal(bad.client.status.using, "primary");
  const other = failoverRig({ primary: down522 });
  await assert.rejects(other.ask("unmapped"), { status: 522 });
  assert.equal(bad.seen.backup.length + other.seen.backup.length, 0);
});

test("failover: سنجشِ بوت روی سرویسِ قطع ⇒ اولین درخواست مستقیم به پشتیبان", async () => {
  const r = failoverRig({ primary: down522 });
  await r.client.checkPrimary("vm");
  assert.equal(await r.ask(), fromBackup);
  assert.equal(r.seen.primary.length, 0);
  const ok = failoverRig({ primary: async () => fakeRes({ body: okBody(fromPrimary) }) });
  await ok.client.checkPrimary("vm");
  assert.equal(await ok.ask(), fromPrimary);
});

test("failover: هر دو قطع ⇒ خطای اصلی", async () => {
  const r = failoverRig({ primary: down522, backup: async () => fakeRes({ ok: false, status: 503 }) });
  await assert.rejects(r.ask(), { status: 522 });
});

test("failover: روی پشتیبان و پشتیبان خراب ⇒ اصلیِ برگشته امتحان می‌شود", async () => {
  let healthy = false;
  let backupUp = true;
  const r = failoverRig({
    primary: async () => (healthy ? fakeRes({ body: okBody(fromPrimary) }) : down522()),
    backup: async () => (backupUp ? fakeRes({ body: okBody(fromBackup) }) : fakeRes({ ok: false, status: 503 })),
  });
  await r.ask();
  healthy = true;
  backupUp = false;
  assert.equal(await r.ask(), fromPrimary);
  assert.equal(r.client.status.using, "primary");
});
