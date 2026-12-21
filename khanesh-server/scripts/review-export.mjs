// خروجیِ بی‌هویتِ تفسیرهای اخیر برای گزارشِ روزانهٔ بات (Hermes). فقط‌خواندنی.
//
//   روی سرور:  cd /opt/khanesh/app && node scripts/review-export.mjs [sinceEpochSeconds] [db=/var/lib/khanesh/database.sqlite]
//
// کلیدِ SSHِ Hermes با command= اجباری فقط همین را اجرا می‌کند؛ آرگومانِ اول از SSH_ORIGINAL_COMMAND می‌آید، پس فقط رقم پذیرفته می‌شود.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import sqlite3 from "sqlite3";
import { buildReport } from "./review-checks.mjs";

const now = Math.floor(Date.now() / 1000);
const arg = String(process.argv[2] ?? process.env.SSH_ORIGINAL_COMMAND ?? "").trim();
let since = /^\d{1,12}$/.test(arg) ? Number(arg) : now - 86400;
since = Math.min(Math.max(since, now - 7 * 86400), now);   // حداکثر ۷ روز عقب
const dbPath = process.argv[3] ?? "/var/lib/khanesh/database.sqlite";

// تفسیرهای خودِ توسعه‌دهنده (تست) در گزارش نمی‌آیند. شماره‌ها در command= کلیدِ SSH روی همین سرور تنظیم می‌شوند.
const devPhones = String(process.env.REVIEW_EXCLUDE_PHONES ?? "").split(",").map((p) => p.trim()).filter((p) => /^09\d{9}$/.test(p));
const devFilter = devPhones.length
  ? `and (user_id is null or user_id not in (select id from users where phone in (${devPhones.map(() => "?").join(",")})))` : "";

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY);
// updated_at و نه created_at: کارِ پرداخت‌شده دیرتر completed می‌شود (server.js، باز شدنِ نتیجه پس از پرداخت).
const rows = await new Promise((ok, no) =>
  db.all(`select id, status, updated_at, result_json from jobs
          where status in ('completed','failed') and updated_at > datetime(?, 'unixepoch') and updated_at <= datetime(?, 'unixepoch') ${devFilter}
          order by updated_at`, [since, now, ...devPhones], (e, r) => (e ? no(e) : ok(r))));
db.close();

const report = buildReport(rows, { since, until: now });
// نسخهٔ مستقرشده روی سرور را deploy.sh در /opt/khanesh/app/RELEASE می‌نویسد. نبودِ فایل یعنی نسخه نامشخص.
const here = path.dirname(fileURLToPath(import.meta.url));
try {
  const releasePath = path.join(here, "..", "RELEASE");
  const commit = fs.readFileSync(releasePath, "utf8").trim();
  if (/^[0-9a-f]{7,64}$/i.test(commit)) {
    report.server = { commit, deployed_at: fs.statSync(releasePath).mtime.toISOString() };
  }
} catch { /* فایل نسخه وجود ندارد یا خوانده نمی‌شود */ }
process.stdout.write(JSON.stringify(report));
