// مسیرِ پولیِ واقعی روی سرورِ production: اعطای اعتبار، مالکیتِ نتیجه، معافیت و needsPlan.
// زرین‌پال با یک fetchِ جعلی داخلِ پروسهٔ سرور جایگزین می‌شود؛ پنلِ طبیعی هیچ مدل زبانی‌ای را صدا نمی‌زند.
import test from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import jwt from "jsonwebtoken";
import { open } from "sqlite";
import sqlite3 from "sqlite3";

const HERE = path.dirname(fileURLToPath(import.meta.url));
const JWT_SECRET = "test-secret-for-payment-flow-only";
const FAKE_ZARINPAL = `
const real = globalThis.fetch; let n = 0; const unverified = new Set();
globalThis.fetch = async (u, o) => {
  const s = String(u);
  if (/127\\.0\\.0\\.1|localhost/.test(s)) return real(u, o);
  if (s.includes("zarinpal.com")) {
    let data;
    if (s.endsWith("request.json")) {
      if (process.env.FAKE_ZARINPAL_FAIL === "1") return new Response(JSON.stringify({ errors: { message: "gateway down" } }), { status: 503 });
      const authority = "A00000000000000000000000000000" + (++n);
      // فقط تراکنشی که با auto_verify=false ساخته شده در فهرستِ تأییدنشده می‌نشیند (رفتارِ مستندِ زرین‌پال).
      if (JSON.parse(o.body).metadata?.auto_verify === false) unverified.add(authority);
      data = { code: 100, authority, fee: 0 };
    } else if (s.endsWith("unVerified.json")) {
      data = { code: 100, authorities: [...unverified].map((authority) => ({ authority, amount: 1 })) };
    } else {
      unverified.delete(JSON.parse(o.body).authority);
      data = { code: 100, ref_id: 777, card_pan: "502229******1234", card_hash: "h", fee: 0 };
    }
    return new Response(JSON.stringify({ data }), { status: 200 });
  }
  if (s.includes("developer.myket.ir")) {
    if (o?.headers?.["X-Access-Token"] !== "test") return new Response(JSON.stringify({ error: "unauthorized" }), { status: 401 });
    if (s.includes("/tokens/bad")) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
    return new Response(JSON.stringify({ kind: "androidpublisher#productPurchase", purchaseState: 0, consumptionState: 0 }), { status: 200 });
  }
  if (s.includes("pardakht.cafebazaar.ir")) {
    if (s.includes("/consume/")) return new Response("{}", { status: 200 });
    if (s.includes("/purchases/bad")) return new Response(JSON.stringify({ error: "not_found" }), { status: 404 });
    return new Response(JSON.stringify({ purchaseState: s.includes("/purchases/refunded") ? 1 : 0, consumptionState: 1 }), { status: 200 });
  }
  return new Response(JSON.stringify({ choices: [{ message: { content: "{}" } }] }), { status: 200 });
};`;

const PANEL = {
  patient: { age: 35, sex: "M" },
  testResults: "WBC 7000",
  tests: [
    { name: "WBC", value: 7000 },
    { name: "Hemoglobin", value: 15.0, unit: "g/dL" },
    { name: "Platelet", value: 250000 },
    { name: "Creatinine", value: 1.0, unit: "mg/dL" },
    { name: "FBS", value: 90, unit: "mg/dL" },
    { name: "Potassium", value: 4.2 },
    { name: "Sodium", value: 140 },
  ],
};

const freePort = () => new Promise((resolve, reject) => {
  const s = createServer();
  s.once("error", reject);
  s.listen(0, "127.0.0.1", () => { const { port } = s.address(); s.close(() => resolve(port)); });
});

async function withServer(extraEnv, fn) {
  const port = await freePort();
  const dir = mkdtempSync(path.join(tmpdir(), "payment-flow-"));
  const dbFile = path.join(dir, "test.sqlite");
  const child = spawn(process.execPath, ["--import", `data:text/javascript,${encodeURIComponent(FAKE_ZARINPAL)}`, "server.js"], {
    cwd: HERE,
    stdio: ["ignore", "ignore", "pipe"],
    env: {
      ...process.env, NODE_ENV: "production", PORT: String(port), DB_FILE: dbFile, AUTH_REQUIRED: "true", JWT_SECRET,
      AVALAI_API_KEY: "test-key-never-used", ALLOWED_ORIGINS: "https://test.local", TRUST_PROXY: "", RATE_LIMIT_MAX: "1000",
      ZARINPAL_MERCHANT_ID: "11111111-1111-1111-1111-111111111111", ZARINPAL_SANDBOX: "false",
      FREE_LEDGER_SALT: "test-salt", REQUIRE_PAYMENT: "true", PAYMENT_EXEMPT_PHONES: "", PAYMENT_TEST_PHONES: "", SITE_ORIGIN: "https://example.test", RECONCILE_MS: "0",
      ...extraEnv,
    },
  });
  let stderr = "";
  child.stderr.on("data", (d) => { stderr += d; });
  const exited = new Promise((resolve) => child.once("exit", resolve));
  try {
    // سرور روی :: گوش می‌دهد؛ روی ویندوز یک سرورِ تستیِ دیگر می‌تواند همان پورت را روی 127.0.0.1 گرفته باشد
    // و درخواستِ IPv4 به آن برسد. پس اول همان آدرسِ خودِ سرور سنجیده می‌شود.
    let base = null;
    let last = "";
    for (let i = 0; i < 100 && !base && child.exitCode === null; i++) {
      for (const host of ["[::1]", "127.0.0.1"]) {
        const url = `http://${host}:${port}`;
        last = await fetch(`${url}/health`).then((r) => String(r.status), (err) => String(err.cause?.code || err.message));
        if (last === "200") { base = url; break; }
      }
      if (!base) await new Promise((r) => setTimeout(r, 200));
    }
    assert.ok(base, `server did not start: port=${port} last=${last} exit=${child.exitCode} ${stderr.slice(0, 200)}`);
    const db = await open({ filename: dbFile, driver: sqlite3.Database });
    const tokenFor = async (phone) => {
      const { lastID } = await db.run("INSERT INTO users (phone) VALUES (?)", [phone]);
      return jwt.sign({ userId: lastID, kind: "phone" }, JWT_SECRET, { expiresIn: "1h" });
    };
    const call = async (method, p, token, body, member, extra) => {
      const res = await fetch(`${base}${p}`, {
        method,
        headers: {
          "content-type": "application/json",
          ...(token ? { authorization: `Bearer ${token}` } : {}),
          ...(member ? { "x-member-id": String(member) } : {}),
          ...extra,
        },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      return { status: res.status, body: await res.json().catch(() => null) };
    };
    try {
      return await fn({ tokenFor, call, db });
    } finally {
      await db.close();
    }
  } finally {
    child.kill();
    await exited;
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
}

/** تحلیلِ کاربرِ بی‌اعتبار را تا پیش‌فاکتور می‌برد و Authority را برمی‌گرداند. */
async function runJob(call, token, body, member, extra) {
  const start = await call("POST", "/api/analyze/start", token, body, member, extra);
  assert.equal(start.status, 202, JSON.stringify(start.body));
  for (let i = 0; i < 150; i++) {
    const job = await call("GET", `/api/analyze/job/${start.body.job_id}`, token, undefined, undefined, extra);
    if (job.body?.status && !["running", "pending", "queued"].includes(job.body.status)) return job.body;
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error("کار تمام نشد");
}

async function awaitingAuthority(call, token, planId) {
  const job = await runJob(call, token, { ...PANEL, planId });
  assert.equal(job.status, "awaiting_payment", JSON.stringify(job));
  return job.authority;
}

const give = (db, phone, credits, plan) => db.run("UPDATE users SET credits = ?, active_plan = ? WHERE phone = ?", [credits, plan, phone]);
const MEMBER = { firstName: "سارا", lastName: "کاربر", sex: "female", ageValue: 12, ageUnit: "year", conditions: ["none"] };

const verify = (call, authority, token) => call("POST", "/api/payment/verify", token, { authority, status: "OK" });

test("خریدِ پلن: اعتبارِ کامل، یک بار، و needsPlan خاموش", async () => {
  await withServer({}, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    assert.equal((await call("GET", "/api/plan", u)).body.needsPlan, true, "بی‌اعتبار باید پلن بخرد");

    const req = await call("POST", "/api/payment/request", u, { planId: "empire" });
    assert.equal(req.status, 200);
    assert.equal((await verify(call, req.body.authority)).status, 200, "برگشت از درگاه بی‌توکن هم اعتبار می‌دهد");
    await verify(call, req.body.authority, u);

    const plan = (await call("GET", "/api/plan", u)).body;
    assert.equal(plan.credits, 3, "تأییدِ دوباره اعتبار اضافه نمی‌کند");
    assert.equal(plan.planId, "empire");
    assert.equal(plan.needsPlan, false);
  });
});

test("پرداختِ وابسته به تحلیل: همان تحلیل یکی از اعتبارهای پلن است", async () => {
  await withServer({}, async ({ tokenFor, call }) => {
    const starter = await tokenFor("09120000001");
    await verify(call, await awaitingAuthority(call, starter, "starter"), starter);
    assert.equal((await call("GET", "/api/plan", starter)).body.credits, 0, "پایه: نتیجه تحویل شد، اعتبارِ اضافه نباید بماند");

    const empire = await tokenFor("09120000002");
    await verify(call, await awaitingAuthority(call, empire, "empire"), empire);
    assert.equal((await call("GET", "/api/plan", empire)).body.credits, 2, "پایش سلامت: ۳ نوبت، یکی همین تحلیل");
  });
});

test("نتیجهٔ بیمار فقط به مالکِ پرداخت می‌رسد؛ داشتنِ Authority کافی نیست", async () => {
  await withServer({}, async ({ tokenFor, call }) => {
    const owner = await tokenFor("09120000001");
    const stranger = await tokenFor("09120000002");
    const authority = await awaitingAuthority(call, owner, "starter");

    const first = await verify(call, authority);
    assert.equal(first.status, 200);
    assert.equal(first.body.result ?? null, null, "بی‌توکن: نتیجه نباید برگردد");
    assert.equal(first.body.cardPan ?? null, null, "بی‌توکن: شمارهٔ کارت نباید برگردد");
    assert.equal(first.body.refId, "777", "شمارهٔ پیگیری برای خریدارِ با نشستِ منقضی می‌ماند");

    assert.equal((await verify(call, authority, stranger)).body.result ?? null, null, "کاربرِ دیگر نباید نتیجه را ببیند");

    let again;
    for (let i = 0; i < 50 && !again?.body?.result; i++) {
      again = await verify(call, authority, owner);
      if (!again.body?.result) await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(typeof again.body.result?.summary, "string", "مالک نتیجه‌اش را می‌گیرد");
    assert.equal(again.body.result?._engine?.expert, undefined, "پلن پایه: نمای تخصصی حتی در تأییدِ دوباره قفل است");
  });
});

test("شمارهٔ معاف با پرداختِ روشن: همهٔ قابلیت‌ها باز، بی‌نیاز به پلن", async () => {
  const EXEMPT = "09120000009";
  await withServer({ PAYMENT_EXEMPT_PHONES: EXEMPT }, async ({ tokenFor, call }) => {
    const plan = (await call("GET", "/api/plan", await tokenFor(EXEMPT))).body;
    assert.equal(plan.needsPlan, false);
    assert.equal(plan.paymentApplies, false);
    assert.equal(plan.planId, "unicorn", "معاف نباید پشتِ قفلِ پلن پایه بماند");
  });
});

test("REQUIRE_PAYMENT=false: فقط شمارهٔ تست باید پلن بخرد", async () => {
  const TESTER = "09120000005";
  await withServer({ REQUIRE_PAYMENT: "false", PAYMENT_TEST_PHONES: TESTER }, async ({ tokenFor, call }) => {
    assert.equal((await call("GET", "/api/plan", await tokenFor(TESTER))).body.needsPlan, true);
    assert.equal((await call("GET", "/api/plan", await tokenFor("09120000006"))).body.needsPlan, false);
  });
});

test("قیمت واحد: هر پلن یک مبلغ دارد، ورودیِ cycle بی‌اثر است", async () => {
  await withServer({}, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    for (const [planId, amount] of [["starter", 50000], ["empire", 150000], ["unicorn", 300000]]) {
      for (const cycle of [undefined, "single", "bundle"]) {
        assert.equal((await call("POST", "/api/payment/request", u, { planId, cycle })).body.amount, amount, `${planId}/${cycle}`);
      }
    }
    assert.deepEqual((await call("GET", "/api/plan", u)).body.plans.map((p) => p.price), [50000, 150000, 300000]);
  });
});

test("برگهٔ تفسیرنشده: نه پول می‌گیرد نه اعتبار کم می‌کند", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const UNREADABLE = { patient: PANEL.patient, testResults: "سلام", tests: [{ name: "نامشخص", value: "x" }] };
    const none = await tokenFor("09120000001");
    const a = await runJob(call, none, UNREADABLE);
    assert.notEqual(a.status, "awaiting_payment", "برگهٔ تفسیرنشده نباید پیش‌فاکتور بدهد");
    assert.match(a.result.summary, /تفسیر نشد/);

    const withCredit = await tokenFor("09120000002");
    await give(db, "09120000002", 1, "starter");
    await runJob(call, withCredit, UNREADABLE);
    assert.equal((await call("GET", "/api/plan", withCredit)).body.credits, 1, "اعتبار نباید کم شود");
    await runJob(call, withCredit, PANEL);
    assert.equal((await call("GET", "/api/plan", withCredit)).body.credits, 0, "نتیجهٔ واقعی یک اعتبار می‌گیرد");
  });
});

test("خریدِ پلن پایین‌تر پلن بالاتر را پایین نمی‌آورد", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    await give(db, "09120000001", 2, "unicorn");
    const req = await call("POST", "/api/payment/request", u, { planId: "starter" });
    await verify(call, req.body.authority, u);
    const plan = (await call("GET", "/api/plan", u)).body;
    assert.equal(plan.planId, "unicorn");
    assert.equal(plan.credits, 3);
    const up = await tokenFor("09120000002");
    await give(db, "09120000002", 0, "starter");
    await verify(call, (await call("POST", "/api/payment/request", up, { planId: "empire" })).body.authority, up);
    assert.equal((await call("GET", "/api/plan", up)).body.planId, "empire", "خریدِ پلن بالاتر همچنان ارتقا می‌دهد");
  });
});

test("پیش‌فاکتورِ برگهٔ اورژانسی هشدار دارد و جزئیات را لو نمی‌دهد", async () => {
  await withServer({}, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    const critical = { patient: PANEL.patient, testResults: "K 7.5 mmol/L", tests: [{ name: "Potassium", value: 7.5, unit: "mmol/L" }, { name: "Hemoglobin", value: 15, unit: "g/dL" }] };
    const job = await runJob(call, u, critical);
    assert.equal(job.status, "awaiting_payment");
    assert.equal(job.has_critical, true);
    assert.equal(job.urgency, "emergency");
    assert.equal(job.result, undefined, "متنِ نتیجه پیش از پرداخت نمی‌آید");
    const normal = await runJob(call, await tokenFor("09120000002"), PANEL);
    assert.equal(normal.has_critical, false);
  });
});

test("P240: در شکستِ صدور پیش‌فاکتور زرین‌پال (۵۰۳)، هشدارِ اورژانس همچنان به بیمار می‌رسد ولی متنِ کامل قفل می‌ماند", async () => {
  await withServer({ FAKE_ZARINPAL_FAIL: "1" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    const critical = { patient: PANEL.patient, testResults: "K 7.5 mmol/L", tests: [{ name: "Potassium", value: 7.5, unit: "mmol/L" }, { name: "Hemoglobin", value: 15, unit: "g/dL" }] };
    const job = await runJob(call, u, critical);
    assert.equal(job.status, "error");
    assert.equal(job.status_code, 503);
    assert.equal(job.has_critical, true, "پرچم بحرانی در خطای درگاه نباید گم شود");
    assert.equal(job.urgency, "emergency", "سطح فوریت در خطای درگاه نباید گم شود");
    assert.equal(job.result?.code, "PAYMENT_UNAVAILABLE");
    assert.equal(job.result?.has_critical, true);
    assert.equal(job.result?.urgency, "emergency");
    assert.equal(job.result?.interpretation, undefined, "متنِ کاملِ تفسیر نباید در خطای درگاه لو برود");

    const normal = await runJob(call, await tokenFor("09120000002"), PANEL);
    assert.equal(normal.status, "error");
    assert.equal(normal.status_code, 503);
    assert.equal(normal.result?.has_critical, false);
  });
});


test("پرداختِ بدونِ برگشت به سایت: بررسیِ دوره‌ای آن را تأیید و اعتبار را ثبت می‌کند", async () => {
  await withServer({ RECONCILE_MS: "200" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    assert.equal((await call("POST", "/api/payment/request", u, { planId: "empire" })).status, 200);
    let plan;
    for (let i = 0; i < 50; i++) {
      plan = (await call("GET", "/api/plan", u)).body;
      if (plan.credits > 0) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(plan.credits, 3);
    await new Promise((r) => setTimeout(r, 500));
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 3, "بررسیِ بعدی دوباره اعتبار نمی‌دهد");
  });
});

test("سرور بعد از تأییدِ زرین‌پال و پیش از ثبت افتاد: بررسیِ دوره‌ای پرداختِ «در حالِ تأیید» را تمام می‌کند", async () => {
  await withServer({ RECONCILE_MS: "200" }, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    // زرین‌پال تأیید کرده (پس دیگر در unVerified نیست)، ولی ردیفِ ما هنوز paid نشده
    await db.run("INSERT INTO payments (authority, user_id, plan_id, amount, status, created_at) VALUES ('ZSTUCK', 1, 'empire', 89000, 'verifying', datetime('now','-30 minutes'))");
    let plan;
    for (let i = 0; i < 50; i++) {
      plan = (await call("GET", "/api/plan", u)).body;
      if (plan.credits > 0) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(plan.credits, 3);
    assert.equal((await db.get("SELECT status FROM payments WHERE authority = 'ZSTUCK'")).status, "paid");
  });
});

test("آخرین نتیجه از سرور: فقط برای مالک، فقط نتیجهٔ تحویل‌شده", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    assert.equal((await call("GET", "/api/analyze/latest", u)).status, 404);
    await runJob(call, u, PANEL); // بی‌اعتبار: در انتظارِ پرداخت
    assert.equal((await call("GET", "/api/analyze/latest", u)).status, 404, "نتیجهٔ پرداخت‌نشده نباید برگردد");
    await give(db, "09120000001", 1, "starter");
    await runJob(call, u, PANEL);
    let latest;
    for (let i = 0; i < 30 && latest?.status !== 200; i++) {
      latest = await call("GET", "/api/analyze/latest", u);
      if (latest.status !== 200) await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(latest.status, 200);
    assert.equal(typeof latest.body.result.summary, "string");
    assert.equal(latest.body.result._engine?.expert, undefined, "قفلِ نمای تخصصی پلن پایه می‌ماند");
    assert.equal((await call("GET", "/api/plan", u)).body.hasLatestResult, true);
    assert.equal((await call("GET", "/api/analyze/latest", await tokenFor("09120000002"))).status, 404);
    assert.equal((await call("GET", "/api/analyze/latest")).status, 401);
  });
});

test("پروفایل خانواده: فقط پلن خانواده، سقفِ سه عضو، جدا از صاحبِ حساب", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const starter = await tokenFor("09120000001");
    await give(db, "09120000001", 5, "empire");
    const denied = await call("POST", "/api/profile/members", starter, MEMBER);
    assert.equal(denied.status, 403);
    assert.equal(denied.body.code, "plan_required");

    const u = await tokenFor("09120000002");
    await give(db, "09120000002", 6, "unicorn");
    assert.equal((await call("POST", "/api/profile/members", u, { firstName: "ناقص" })).status, 400, "عضوِ ناقص ساخته نمی‌شود");
    const ids = [];
    for (let i = 0; i < 3; i++) {
      const r = await call("POST", "/api/profile/members", u, { ...MEMBER, firstName: `عضو${i}` });
      assert.equal(r.status, 201, JSON.stringify(r.body));
      ids.push(r.body.member.id);
    }
    const fourth = await call("POST", "/api/profile/members", u, MEMBER);
    assert.equal(fourth.status, 409);
    const list = (await call("GET", "/api/profile/members", u)).body;
    assert.equal(list.members.length, 3);
    assert.equal(list.max, 3);

    const edited = await call("PATCH", `/api/profile/members/${ids[0]}`, u, { firstName: "تغییر" });
    assert.equal(edited.body.member.firstName, "تغییر");

    // جداسازی از حسابِ دیگر
    assert.equal((await call("GET", `/api/profile/members/${ids[0]}`, starter)).status, 404);
    assert.equal((await call("PATCH", `/api/profile/members/${ids[0]}`, starter, { firstName: "x" })).status, 404);
    assert.equal((await call("DELETE", `/api/profile/members/${ids[0]}`, starter)).status, 404);
    const stolen = await call("POST", "/api/analyze/start", starter, PANEL, ids[0]);
    assert.equal(stolen.status, 404, "تحلیل با شناسهٔ عضوِ حسابِ دیگر رد می‌شود");

    // تاریخچه و نتیجهٔ هر عضو جداست؛ اعتبار مشترکِ حساب است
    await runJob(call, u, PANEL, ids[0]);
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 5);
    let memberHist;
    for (let i = 0; i < 30 && !memberHist?.count; i++) {
      memberHist = (await call("GET", "/api/history", u, undefined, ids[0])).body;
      if (!memberHist.count) await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(memberHist.count, 1);
    assert.equal((await call("GET", "/api/history", u)).body.count, 0, "تاریخچهٔ صاحبِ حساب نباید عددِ عضو را ببیند");
    assert.equal((await call("GET", "/api/history", u, undefined, ids[1])).body.count, 0, "تاریخچهٔ عضوِ دیگر هم همین‌طور");
    for (let i = 0; i < 30; i++) {
      if ((await call("GET", "/api/analyze/latest", u, undefined, ids[0])).status === 200) break;
      await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal((await call("GET", "/api/analyze/latest", u, undefined, ids[0])).status, 200);
    assert.equal((await call("GET", "/api/analyze/latest", u)).status, 404, "نتیجهٔ عضو به‌نامِ صاحبِ حساب نشان داده نمی‌شود");

    // حذفِ عضو همهٔ داده‌هایش را می‌برد
    assert.equal((await call("DELETE", `/api/profile/members/${ids[0]}`, u)).status, 200);
    assert.equal((await call("GET", "/api/analyze/latest", u, undefined, ids[0])).status, 404);
    const left = await db.get("SELECT COUNT(*) n FROM lab_events WHERE owner LIKE ?", [`%:m:${ids[0]}`]);
    assert.equal(left.n, 0);

    // حذفِ حساب هم عضوها و داده‌هایشان را می‌برد
    await runJob(call, u, PANEL, ids[1]);
    assert.equal((await call("DELETE", "/api/auth/me", u, { confirm: true })).status, 200);
    assert.equal((await db.get("SELECT COUNT(*) n FROM family_members")).n, 0);
    assert.equal((await db.get("SELECT COUNT(*) n FROM lab_events WHERE owner LIKE '%:m:%'")).n, 0);
  });
});

test("تاریخچه فقط نتیجهٔ تحویل‌شده را می‌بیند: برگهٔ پرداخت‌نشده از راهِ /history لو نمی‌رود", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    await give(db, "09120000001", 0, "empire");   // پلن بالا، اعتبار تمام‌شده
    const job = await runJob(call, u, PANEL);
    assert.equal(job.status, "awaiting_payment");
    await new Promise((r) => setTimeout(r, 400));
    assert.equal((await call("GET", "/api/history", u)).body.count, 0, "پیش از پرداخت هیچ عددی نباید در تاریخچه باشد");
    assert.deepEqual((await call("GET", "/api/history/trends", u)).body.markers, []);

    await verify(call, job.authority, u);
    let hist;
    for (let i = 0; i < 30 && !hist?.count; i++) {
      hist = (await call("GET", "/api/history", u)).body;
      if (!hist.count) await new Promise((r) => setTimeout(r, 100));
    }
    assert.equal(hist.count, 1, "بعد از پرداخت با همان مالک ثبت می‌شود");
  });
});


// ── هدیهٔ ثبت‌نام: ۲ تفسیرِ رایگان با همهٔ امکانات در یک ماهِ اول؛ بعد پلن ──
const DAY = 86400000;
const grant = (db, phone, n, daysLeft) => db.run("UPDATE users SET free_credits = ?, trial_until = ? WHERE phone = ?", [n, new Date(Date.now() + daysLeft * DAY).toISOString(), phone]);
const userRow = (db, phone) => db.get("SELECT credits, free_credits FROM users WHERE phone = ?", [phone]);

test("هدیهٔ ثبت‌نام: دو تفسیرِ رایگان با امکاناتِ کامل، سومی به پیش‌فاکتور می‌رسد", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    await grant(db, "09120000001", 2, 30);
    const plan = (await call("GET", "/api/plan", u)).body;
    assert.deepEqual([plan.credits, plan.freeCredits, plan.needsPlan, plan.planId], [2, 2, false, "empire"], "اپ credits را ۲ می‌بیند و امکاناتِ کامل دارد");
    for (let i = 1; i <= 2; i++) {
      const job = await runJob(call, u, PANEL);
      assert.notEqual(job.status, "awaiting_payment", `تفسیرِ رایگانِ ${i}`);
      assert.ok(job.result?._engine?.expert, "نمای تخصصی (امکاناتِ کامل) در دورهٔ هدیه باز است");
    }
    const after = (await call("GET", "/api/plan", u)).body;
    assert.deepEqual([after.credits, after.needsPlan], [0, true]);
    assert.equal((await runJob(call, u, PANEL)).status, "awaiting_payment", "سومی باید پلن بخرد");
  });
});

test("هدیهٔ ثبت‌نام: بعد از یک ماه می‌سوزد، ریست نمی‌شود و اعتبارِ خریداری‌شده دست‌نخورده می‌ماند", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    await grant(db, "09120000001", 2, -1);   // مهلت دیروز تمام شد
    await db.run("UPDATE users SET credits = 2 WHERE phone = '09120000001'");
    const plan = (await call("GET", "/api/plan", u)).body;
    assert.deepEqual([plan.credits, plan.freeCredits, plan.planId], [2, 0, "starter"], "رایگانِ منقضی شمرده نمی‌شود و امکاناتِ کامل برمی‌گردد");
    assert.notEqual((await runJob(call, u, PANEL)).status, "awaiting_payment");
    assert.deepEqual(await userRow(db, "09120000001"), { credits: 1, free_credits: 2 }, "از خریداری‌شده کم شد، رایگانِ منقضی دست نخورد");
    await db.run("UPDATE users SET credits = 0 WHERE phone = '09120000001'");
    assert.equal((await runJob(call, u, PANEL)).status, "awaiting_payment", "ماهِ دوم بدونِ پلن پیش‌فاکتور");
  });
});

test("هدیهٔ ثبت‌نام: خریدار اول رایگان را مصرف می‌کند", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    await give(db, "09120000001", 2, "empire");
    await grant(db, "09120000001", 2, 30);
    assert.notEqual((await runJob(call, u, PANEL)).status, "awaiting_payment");
    assert.deepEqual(await userRow(db, "09120000001"), { credits: 2, free_credits: 1 });
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 3);
  });
});

test("هدیهٔ ثبت‌نام: دو تحلیلِ هم‌زمان با ۱ اعتبارِ رایگان، فقط یکی بی‌پرداخت تحویل می‌شود", async () => {
  await withServer({}, async ({ tokenFor, call, db }) => {
    const u = await tokenFor("09120000001");
    await grant(db, "09120000001", 1, 30);
    const jobs = await Promise.all([runJob(call, u, PANEL), runJob(call, u, PANEL)]);
    assert.deepEqual(jobs.map((j) => j.status === "awaiting_payment").sort(), [false, true], JSON.stringify(jobs.map((j) => j.status)));
    assert.deepEqual(await userRow(db, "09120000001"), { credits: 0, free_credits: 0 });
  });
});

test("هدیهٔ ثبت‌نام: شمارهٔ معاف و REQUIRE_PAYMENT=false بی‌تغییر می‌مانند و هدیه را مصرف نمی‌کنند", async () => {
  const EXEMPT = "09120000009";
  await withServer({ PAYMENT_EXEMPT_PHONES: EXEMPT }, async ({ tokenFor, call, db }) => {
    const e = await tokenFor(EXEMPT);
    await grant(db, EXEMPT, 2, 30);
    const plan = (await call("GET", "/api/plan", e)).body;
    assert.deepEqual([plan.credits, plan.freeCredits, plan.needsPlan], [0, 0, false], "معاف: عدد مثل قبل");
    assert.notEqual((await runJob(call, e, PANEL)).status, "awaiting_payment");
    assert.deepEqual(await userRow(db, EXEMPT), { credits: 0, free_credits: 2 });
  });
  const TESTER = "09120000005";
  await withServer({ REQUIRE_PAYMENT: "false", PAYMENT_TEST_PHONES: TESTER }, async ({ tokenFor, call, db }) => {
    const t = await tokenFor(TESTER);
    await grant(db, TESTER, 2, 30);
    const tp = (await call("GET", "/api/plan", t)).body;
    assert.deepEqual([tp.credits, tp.freeCredits, tp.needsPlan], [0, 0, true], "شمارهٔ تستِ درگاه هدیه نمی‌گیرد");
    assert.equal((await runJob(call, t, PANEL)).status, "awaiting_payment", "همان بارِ اول به درگاه می‌رسد");
    const n = await tokenFor("09120000006");
    await grant(db, "09120000006", 2, 30);
    assert.notEqual((await runJob(call, n, PANEL)).status, "awaiting_payment");
    assert.deepEqual(await userRow(db, "09120000006"), { credits: 0, free_credits: 2 });
  });
});

const BAZAAR = { "x-store": "bazaar" };
const buy = (call, token, productId, purchaseToken, jobId) =>
  call("POST", "/api/payment/bazaar", token, { productId, purchaseToken, jobId }, undefined, BAZAAR);

test("خریدِ بازار: اعتبار از شناسهٔ محصول، یک بار برای هر توکن، فقط برای خریدار", async () => {
  await withServer({ BAZAAR_API_SECRET: "test" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    const first = await buy(call, u, "plan_empire", "tok-1");
    assert.equal(first.status, 200, JSON.stringify(first.body));
    assert.equal((await buy(call, u, "plan_empire", "tok-1")).body.alreadyVerified, true);
    const plan = (await call("GET", "/api/plan", u)).body;
    assert.equal(plan.credits, 3, "ارسالِ دوبارهٔ همان خرید اعتبار اضافه نمی‌کند");
    assert.equal(plan.planId, "empire");

    assert.equal((await buy(call, await tokenFor("09120000002"), "plan_empire", "tok-1")).status, 409, "توکنِ دیگری را نمی‌شود خرج کرد");
    assert.equal((await buy(call, u, "plan_gold", "tok-2")).status, 400, "محصولِ ناشناخته");
    // توکنِ واقعیِ بازار شبیهِ JWT/base64 است؛ «:», «+», «/» و «=» نباید خرید را رد کنند.
    assert.equal((await buy(call, u, "plan_starter", "Ab3:x+y/z=_-.Q9")).status, 200, "توکنِ واقعی با نویسه‌های base64");
    assert.equal((await buy(call, u, "plan_starter", "a b")).status, 400, "فاصله در توکن");
    assert.equal((await buy(call, u, "plan_starter", "bad-1")).status, 400, "خریدی که بازار نمی‌شناسد");
    assert.equal((await buy(call, u, "plan_starter", "refunded-1")).status, 400, "خریدِ ریفاندشده");
    assert.equal((await call("POST", "/api/payment/verify", u, { authority: "bazaar:tok-1" })).status, 400, "زرین‌پال خریدِ بازار را تأیید/رد نمی‌کند");
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 4, "۳ پایش + ۱ پایه؛ خریدهای ردشده چیزی نمی‌دهند");
  });
});

test("بی‌پیکربندی: خریدِ بازار ۵۰۳ و اعتباری نمی‌دهد", async () => {
  await withServer({ BAZAAR_API_SECRET: "" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    assert.equal((await buy(call, u, "plan_starter", "tok-1")).status, 503);
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 0);
  });
});

test("اپِ بازار: تحلیلِ بی‌اعتبار پیش‌فاکتورِ زرین‌پال نمی‌گیرد و خریدِ بازار همان کار را باز می‌کند", async () => {
  await withServer({ BAZAAR_API_SECRET: "test" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    const job = await runJob(call, u, { ...PANEL, planId: "starter" }, undefined, BAZAAR);
    assert.equal(job.status, "awaiting_payment", JSON.stringify(job));
    assert.equal(job.payment_url ?? null, null, "هیچ لینکِ درگاهی به اپِ بازار نمی‌رسد");
    assert.equal(job.authority ?? null, null);

    const stranger = await tokenFor("09120000002");
    const theirs = await buy(call, stranger, "plan_starter", "tok-s", job.job_id);
    assert.equal(theirs.body.result ?? null, null, "خریدِ کاربرِ دیگر کارِ این بیمار را باز نمی‌کند");

    const paid = await buy(call, u, "plan_starter", "tok-u", job.job_id);
    assert.equal(paid.status, 200, JSON.stringify(paid.body));
    assert.equal(typeof paid.body.result?.summary, "string", "نتیجه همان‌جا تحویل می‌شود");
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 0, "پایه: همین تحلیل نوبتِ خریده‌شده است");
  });
});

test("سایت بی‌هدرِ بازار همان پیش‌فاکتورِ زرین‌پال را می‌گیرد", async () => {
  await withServer({ BAZAAR_API_SECRET: "test" }, async ({ tokenFor, call }) => {
    const job = await runJob(call, await tokenFor("09120000001"), { ...PANEL, planId: "starter" });
    assert.match(job.authority, /^A0/);
  });
});

const MYKET = { "x-store": "myket" };
const buyMyket = (call, token, productId, purchaseToken, jobId) =>
  call("POST", "/api/payment/myket", token, { productId, purchaseToken, jobId }, undefined, MYKET);

test("خریدِ مایکت: همان قواعدِ بازار، کلیدِ جدا، و توکنِ هم‌نامِ بازار خریدِ جداست", async () => {
  await withServer({ MYKET_ACCESS_TOKEN: "test", BAZAAR_API_SECRET: "test" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    assert.equal((await buyMyket(call, u, "plan_empire", "m-tok-1")).status, 200);
    assert.equal((await buyMyket(call, u, "plan_empire", "m-tok-1")).body.alreadyVerified, true);
    assert.equal((await buyMyket(call, u, "plan_starter", "bad-1")).status, 400, "خریدی که مایکت نمی‌شناسد");
    assert.equal((await buy(call, u, "plan_starter", "m-tok-1")).status, 200, "همان رشته در بازار خریدِ دیگری است");
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 4);
    assert.equal((await call("POST", "/api/payment/verify", u, { authority: "myket:m-tok-1" })).status, 400, "زرین‌پال خریدِ مایکت را لمس نمی‌کند");
    assert.equal((await call("POST", "/api/payment/zarinpal", u, {})).status, 404, "فقط فروشگاه‌های شناخته‌شده");
    assert.equal((await call("GET", "/api/payment/myket/key")).status, 503, "بی‌کلیدِ عمومی");
  });
});

test("مایکت بی‌کلید ۵۰۳؛ کلیدِ نادرست ردِ خرید نیست، ۵۰۳ است", async () => {
  await withServer({ MYKET_ACCESS_TOKEN: "" }, async ({ tokenFor, call }) => {
    assert.equal((await buyMyket(call, await tokenFor("09120000001"), "plan_starter", "m-1")).status, 503);
  });
  await withServer({ MYKET_ACCESS_TOKEN: "wrong" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    assert.equal((await buyMyket(call, u, "plan_starter", "m-1")).status, 503);
    assert.equal((await call("GET", "/api/plan", u)).body.credits, 0);
  });
});

test("اپِ مایکت هم پیش‌فاکتورِ زرین‌پال نمی‌گیرد و خریدِ مایکت کار را باز می‌کند", async () => {
  await withServer({ MYKET_ACCESS_TOKEN: "test" }, async ({ tokenFor, call }) => {
    const u = await tokenFor("09120000001");
    const job = await runJob(call, u, { ...PANEL, planId: "starter" }, undefined, MYKET);
    assert.equal(job.status, "awaiting_payment");
    assert.equal(job.payment_url ?? null, null);
    const paid = await buyMyket(call, u, "plan_starter", "m-job", job.job_id);
    assert.equal(typeof paid.body.result?.summary, "string");
  });
});

test("کلیدِ عمومیِ مایکت از env به اپ می‌رسد", async () => {
  await withServer({ MYKET_RSA_KEY: "PUBKEY" }, async ({ call }) => {
    const r = await call("GET", "/api/payment/myket/key");
    assert.equal(r.status, 200);
    assert.equal(r.body.key, "PUBKEY");
  });
});

test("Unverified urgent reading is shown before payment even during gateway outage",async()=>{
  await withServer({FAKE_ZARINPAL_FAIL:"1"},async({tokenFor,call})=>{
    const u=await tokenFor("09120000001");
    const panel={patient:PANEL.patient,testResults:"K 7.5",tests:[
      {name:"Potassium",value:7.5},{name:"Hemoglobin",value:15,unit:"g/dL"}
    ]};
    const job=await runJob(call,u,panel);
    assert.equal(job.status,"error");
    assert.equal(job.status_code,422);
    assert.equal(job.result?.code,"VERIFY_REPORT");
    assert.equal(job.result?.requires_immediate_review,true);
    assert.match(job.result.error,/همین حالا/);
    assert.equal(job.result.interpretation,undefined);
    assert.equal(job.payment_url,undefined);
  });
});
