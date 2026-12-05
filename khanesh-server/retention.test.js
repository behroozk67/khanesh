// مدتِ نگهداریِ نتیجه‌ها (سیاستِ حریمِ خصوصی): نتیجهٔ قدیمی پاک می‌شود، ولی هرگز زودتر از ۳۶۷ روز،
// چون موتور سابقهٔ یک‌سالهٔ ALT/AST را از جدولِ jobs می‌خواند.
import test from "node:test";
import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

test("purgeOldJobs: قدیمی‌تر از مهلت پاک، تازه‌تر و یک‌سالهٔ اخیر می‌ماند؛ کف ۳۶۷ روز", async () => {
  const dir = mkdtempSync(path.join(tmpdir(), "db-ret-"));
  process.env.DB_FILE = path.join(dir, "t.sqlite");
  const d = await import(`./database.js?ret=${Date.now()}`);
  await d.initDb();
  const db = await d.default();
  try {
    const add = (id, daysAgo) => db.run(
      `INSERT INTO jobs (id, user_id, status, created_at) VALUES (?, 1, 'completed', datetime('now', ?))`, [id, `-${daysAgo} days`]);
    await add("old", 800);
    await add("mid", 400);
    await add("recent", 300);
    assert.equal(await d.purgeOldJobs(730), 1);
    // عددِ کوچک‌تر از کف به ۳۶۷ بالا می‌رود: «recent» (۳۰۰ روز) هرگز پاک نمی‌شود
    assert.equal(await d.purgeOldJobs(30), 1);
    const left = (await db.all("SELECT id FROM jobs ORDER BY id")).map((r) => r.id);
    assert.deepEqual(left, ["recent"]);
  } finally {
    await d.closeDb();
    rmSync(dir, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
  }
});
