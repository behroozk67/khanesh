// ============================================================
// P240 — تست‌های رگرسیونِ گزارش بررسی مهندسی (چرخهٔ داده، انقضای ۷۳۰ روزه، تراکنش اتمیک اعتبار/پرداخت، همگام‌سازی تاریخ نمونه)
// ============================================================
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { priorFromStoredResult } from "./rules/priorStored.js";

test("P240: چرخهٔ کامل داده — همگام‌سازی تاریخ نمونه، حذف تاریخچه + کارها، انقضای ۷۳۰ روزهٔ تاریخچه، و تراکنش اتمیک اعتبار/پرداخت", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "db-p240-"));
  process.env.DB_FILE = path.join(dir, "t.sqlite");
  const d = await import(`./database.js?p240=${Date.now()}`);
  await d.initDb();
  const db = await d.default();

  try {
    // ۱. ایجاد کاربر با ۲ اعتبار و یک کار + رویداد تاریخچه
    const u = await db.run(`INSERT INTO users (phone, credits, active_plan, free_credits) VALUES ('09129990001', 2, 'starter', 0)`);
    const uid = u.lastID;
    const owner = `u:${uid}`;
    const sampleBody = {
      summary: "ALT بالاست",
      _engine: {
        context: { sex: "مرد", age_text: "۳۵ سال", sample_date: "2026-01-01" },
        tests: [{ key: "ALT", name: "ALT", value: 90, unit: "U/L", range: "0–40", abnormal: true, dir: "high" }],
      },
    };

    // ۲. deductCreditAndSaveJob: کسر ۱ اعتبار و ذخیرهٔ نتیجه در یک تراکنش
    await d.createJobRecord("job-1", uid, 1, null);
    const deducted = await d.deductCreditAndSaveJob(uid, { free: false, jobId: "job-1", resultJson: sampleBody });
    assert.equal(deducted, true);
    assert.equal(await d.getUserCredits(uid), 1);
    const savedJob = await d.getJobById("job-1", uid);
    assert.equal(savedJob.status, "completed");
    assert.equal(savedJob.result._engine.context.sample_date, "2026-01-01");

    // ۳. ویرایش تاریخ نمونه باید result_json و priorFromStoredResult را همگام کند
    await d.insertLabEvent({
      id: "ev-1", owner, jobId: "job-1", takenAt: "2026-01-01T00:00:00.000Z", source: "ocr",
      observations: [{ marker_key: "ALT", value: 90, unit: "U/L", range: "0-40", abnormal: true, dir: "high" }],
    });
    const updated = await d.updateJobSampleDate("job-1", "2026-01-20");
    assert.equal(updated, true);
    const latest = await d.getLatestCompletedJob(uid, "", null);
    const prior = priorFromStoredResult(latest);
    assert.equal(prior.date, "2026-01-20", "تاریخ سابقهٔ موتور باید با تاریخ ویرایش‌شده هم‌خوان شود");

    // ۴. settlePaymentRecord با jobSave: پرداخت، اعتبار باقی‌مانده و ذخیرهٔ کار در یک تراکنش
    await d.createJobRecord("job-pay", uid, 1, null);
    await d.createPaymentRecord({ authority: "AUTH-P240", jobId: "job-pay", userId: uid, planId: "empire", amount: 150000 });
    const paidBody = { summary: "ok", _payment: { paid: true, refId: "999" }, _engine: { tests: [] } };
    const settled = await d.settlePaymentRecord(
      "AUTH-P240",
      { refId: "999", cardPan: "5022", cardHash: "h" },
      { userId: uid, credits: 2, planId: "empire" },
      { jobId: "job-pay", resultJson: paidBody }
    );
    assert.equal(settled.firstTime, true);
    assert.equal(await d.getUserCredits(uid), 3);
    assert.equal((await d.getJobById("job-pay", uid)).status, "completed");

    // ۵. deleteOwnerHistory باید هم lab_events/lab_observations و هم jobs همان مالک را پاک کند
    await d.deleteOwnerHistory(owner);
    assert.equal((await d.listLabEvents(owner)).length, 0);
    assert.equal((await d.getOwnerObservations(owner)).length, 0);
    assert.equal(await d.getLatestCompletedJob(uid, "", null), null, "آخرین نتیجه پس از پاک‌کردن تاریخچه باید خالی باشد");

    // ۶. purgeOldJobs(730) باید lab_events و lab_observations قدیمی را هم پاک کند
    await db.run(`INSERT INTO jobs (id, user_id, status, created_at) VALUES ('old-job', ?, 'completed', datetime('now', '-800 days'))`, [uid]);
    await db.run(`INSERT INTO lab_events (id, owner, job_id, taken_at, created_at) VALUES ('old-ev', ?, 'old-job', '2024-01-01', datetime('now', '-800 days'))`, [owner]);
    await db.run(`INSERT INTO lab_observations (lab_id, marker_key, value) VALUES ('old-ev', 'ALT', 45)`);
    await db.run(`INSERT INTO jobs (id, user_id, status, created_at) VALUES ('new-job', ?, 'completed', datetime('now', '-10 days'))`, [uid]);
    await db.run(`INSERT INTO lab_events (id, owner, job_id, taken_at, created_at) VALUES ('new-ev', ?, 'new-job', '2026-12-01', datetime('now', '-10 days'))`, [owner]);
    await db.run(`INSERT INTO lab_observations (lab_id, marker_key, value) VALUES ('new-ev', 'ALT', 22)`);

    assert.equal(await d.purgeOldJobs(730), 1);
    assert.deepEqual((await db.all(`SELECT id FROM lab_events ORDER BY id`)).map((r) => r.id), ["new-ev"]);
    assert.deepEqual((await db.all(`SELECT lab_id FROM lab_observations`)).map((r) => r.lab_id), ["new-ev"]);
  } finally {
    await d.closeDb();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
