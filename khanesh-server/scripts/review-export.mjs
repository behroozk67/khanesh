// خروجیِ بی‌هویتِ تفسیرهای اخیر برای گزارشِ روزانهٔ بات (Hermes). فقط‌خواندنی.
//
//   روی سرور:  cd /opt/khanesh/app && node scripts/review-export.mjs [sinceEpochSeconds] [db=/var/lib/khanesh/database.sqlite]
//
// کلیدِ SSHِ Hermes با command= اجباری فقط همین را اجرا می‌کند؛ آرگومانِ اول از SSH_ORIGINAL_COMMAND می‌آید، پس فقط رقم پذیرفته می‌شود.
import sqlite3 from "sqlite3";
import { buildReport } from "./review-checks.mjs";

const now = Math.floor(Date.now() / 1000);
const arg = String(process.argv[2] ?? process.env.SSH_ORIGINAL_COMMAND ?? "").trim();
let since = /^\d{1,12}$/.test(arg) ? Number(arg) : now - 86400;
since = Math.min(Math.max(since, now - 7 * 86400), now);   // حداکثر ۷ روز عقب
const dbPath = process.argv[3] ?? "/var/lib/khanesh/database.sqlite";

const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY);
// updated_at و نه created_at: کارِ پرداخت‌شده دیرتر completed می‌شود (server.js، باز شدنِ نتیجه پس از پرداخت).
const rows = await new Promise((ok, no) =>
  db.all(`select id, status, updated_at, result_json from jobs
          where status in ('completed','failed') and updated_at > datetime(?, 'unixepoch') and updated_at <= datetime(?, 'unixepoch')
          order by updated_at`, [since, now], (e, r) => (e ? no(e) : ok(r))));
db.close();

process.stdout.write(JSON.stringify(buildReport(rows, { since, until: now })));
