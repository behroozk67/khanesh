// P217 — حلقهٔ دائمیِ نام‌های نشناخته. فقط‌خواندنی؛ نه مقدار، نه شناسهٔ بیمار، فقط نامِ چاپی و شمارش.
//
//   روی سرور:  cd /opt/khanesh/app && node scripts/unread-report.mjs [days=7] [db=/var/lib/khanesh/database.sqlite]
//
// برای هر نامی که در `_engine.unread` تفسیرهای اخیر آمده:
//   - «now-read» یعنی کدِ فعلی دیگر آن را نمی‌اندازد (اصلاحِ قبلی کار کرده)؛
//   - بقیه با پیشنهادِ نزدیک‌ترین نام‌های NAME_MAP (فاصلهٔ ویرایشی ≤ ۲) چاپ می‌شوند.
// ⚠️ پیشنهاد فقط برای بازبینِ انسانی است. تطبیقِ فازی هرگز در زمانِ اجرا به کار نمی‌رود (N2):
//   نامِ پذیرفته‌شده به NAME_MAP یا OBSERVED_SPELLINGS در rules/adapter.js می‌رود، با تست.
import sqlite3 from "sqlite3";
import { runEngine, NAME_MAP } from "../rules/adapter.js";

const days = Number(process.argv[2] ?? 7);
const dbPath = process.argv[3] ?? "/var/lib/khanesh/database.sqlite";
const db = new sqlite3.Database(dbPath, sqlite3.OPEN_READONLY);
const rows = await new Promise((ok, no) =>
  db.all("select result_json from jobs where status = 'completed' and created_at >= datetime('now', ?)", [`-${days} days`],
    (e, r) => (e ? no(e) : ok(r))));
db.close();

// کلِ برگه دوباره از موتور می‌گذرد، چون نامِ ادراری («Appearance») فقط در زمینهٔ صفحه شناخته می‌شود.
const seen = new Map();   // name → { jobs, still }
for (const { result_json } of rows) {
  let r;
  try { r = JSON.parse(result_json); } catch { continue; }
  const unread = new Set(r?._engine?.unread ?? []);
  if (!unread.size) continue;
  const tests = (r.extracted_tests ?? []).map((t) => ({ name: t.test, value: t.value, reference: t.reference, section: t.section }));
  let still;
  try { still = new Set(runEngine({ tests, patient: {} }).unmapped ?? []); } catch { still = unread; }
  for (const name of unread) {
    const s = seen.get(name) ?? { jobs: 0, still: 0 };
    s.jobs++;
    if (still.has(name) || !tests.some((t) => t.name === name)) s.still++;
    seen.set(name, s);
  }
}

const norm = (s) => String(s).toLowerCase().replace(/[^\p{L}\p{N}]/gu, "");
function dist(a, b) {
  const d = Array.from({ length: a.length + 1 }, (_, i) => [i]);
  for (let j = 1; j <= b.length; j++) d[0][j] = j;
  for (let i = 1; i <= a.length; i++)
    for (let j = 1; j <= b.length; j++)
      d[i][j] = Math.min(d[i - 1][j] + 1, d[i][j - 1] + 1, d[i - 1][j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
  return d[a.length][b.length];
}
const keys = Object.keys(NAME_MAP);
function candidates(name) {
  const k = norm(name);
  const near = keys.filter((x) => Math.abs(x.length - k.length) <= 2 && dist(x, k) <= 2).map((x) => `${x}→${NAME_MAP[x]}`);
  // نامِ بلندی که یک نامِ شناخته را در خود دارد (پیشوند/پسوندِ تازه)
  const inside = keys.filter((x) => x.length >= 3 && k !== x && (k.startsWith(x) || k.endsWith(x))).map((x) => `⊃${x}→${NAME_MAP[x]}`);
  return [...near, ...inside].slice(0, 5);
}

const out = [...seen.entries()].sort((a, b) => b[1].jobs - a[1].jobs);
console.log(`jobs=${rows.length} days=${days} distinct_unread=${out.length}`);
for (const [name, { jobs, still }] of out) {
  const nowRead = still === 0;
  console.log(`${String(jobs).padStart(3)}  ${nowRead ? "now-read " : "UNREAD   "} ${JSON.stringify(name)}  ${nowRead ? "" : candidates(name).join("  ")}`);
}
