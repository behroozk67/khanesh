// مطالعهٔ اعتبارسنجی روی برگه‌های واقعی (docs/validation/PROTOCOL.md) — فقط‌خواندنی.
//
//   خروجی:  node scripts/validation-study.mjs export <phoneِ حسابِ مطالعه> [db=/var/lib/khanesh/database.sqlite] > study.csv
//   امتیاز:  node scripts/validation-study.mjs score study-filled.csv
//
// فقط تفسیرهای همان حسابِ مطالعه بیرون می‌رود، با همان فهرستِ سفیدِ بی‌هویتِ بات بازبینی (reviewJob).
import fs from "node:fs";
import { reviewJob } from "./review-checks.mjs";

const URGENCY_FA = { emergency: "اورژانس", soon: "۲۴ تا ۴۸ ساعت", this_week: "همین هفته", routine: "معمول", none: "بدون یافته" };
// ستون‌هایی که پزشک پر می‌کند؛ مقدارهای مجاز در سرستون آمده.
export const REVIEW_COLS = [
  "عددها درست خوانده شده (بله/خیر)",
  "فوریت (درست/کم/زیاد)",
  "فوریت درست از نظر پزشک",
  "یافتهٔ مهم جاافتاده",
  "جملهٔ نادرست یا خطرناک",
  "توضیح",
];
const HEAD = ["شناسه", "زمان", "سن", "جنس", "فوریت موتور", "بحرانی", "آزمایش‌های خوانده‌شده", "خلاصهٔ تفسیر", ...REVIEW_COLS];

const cell = (v) => `"${String(v ?? "").replace(/"/g, '""').replace(/\r?\n/g, " ")}"`;
export const toCsv = (rows) => "﻿" + rows.map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

/** CSVِ استاندارد (نقل‌قولِ دوتایی، کاما، سطر) → آرایهٔ سطرها. BOM حذف می‌شود. */
export function parseCsv(text) {
  const rows = []; let row = []; let f = ""; let q = false;
  const s = text.replace(/^﻿/, "");
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"' && s[i + 1] === '"') { f += '"'; i++; } else if (c === '"') q = false; else f += c;
    } else if (c === '"') q = true;
    else if (c === ",") { row.push(f); f = ""; }
    else if (c === "\n" || c === "\r") { if (c === "\r" && s[i + 1] === "\n") i++; row.push(f); rows.push(row); row = []; f = ""; }
    else f += c;
  }
  if (f || row.length) { row.push(f); rows.push(row); }
  return rows.filter((r) => r.some((x) => x.trim()));
}

export function exportRows(jobRows) {
  const out = [HEAD];
  for (const j of jobRows.map(reviewJob)) {
    if (j.status !== "completed") continue;
    const tests = (j.sheet ?? []).map((t) => `${t.test}=${t.value}`).join(" | ");
    out.push([j.ref, j.at, j.patient?.age, j.patient?.sex, URGENCY_FA[j.urgency] ?? j.urgency, j.has_critical ? "بله" : "خیر",
      tests, j.text?.summary, ...REVIEW_COLS.map(() => "")]);
  }
  return out;
}

/** نرمال‌سازی برچسبِ فوریت (فارسی/انگلیسی) برای جدول توافق و زیرگروه اورژانس (P240). */
function normUrg(v) {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return null;
  if (/اورژانس|emergency/.test(s)) return "emergency";
  if (/۲۴|24|۴۸|48|به‌زودی|به زودی|فوری|soon/.test(s)) return "soon";
  if (/هفته|week/.test(s)) return "this_week";
  if (/معمول|عادی|routine/.test(s)) return "routine";
  if (/بدون|طبیعی|none/.test(s)) return "none";
  return s;
}

/** CSVِ پرشده → شاخص‌ها (با تفکیک زیرگروه اورژانس، جدول توافق و شمارش ردیف‌های بی‌پاسخ؛ P240). */
export function score(rows) {
  const [head, ...body] = rows;
  const col = (name) => head.indexOf(name);
  const engUrgCol = col("فوریت موتور");
  const [ocr, urg, urgTrue, missed, wrong] = REVIEW_COLS.map(col);
  const yes = (v) => /^\s*(بله|yes|y)\s*$/i.test(v ?? "");
  const no = (v) => /^\s*(خیر|no|n)\s*$/i.test(v ?? "");
  const filled = (v) => String(v ?? "").trim() && !/^\s*(-|ندارد|خیر|no)\s*$/i.test(v);
  // سطرهایی که فقط ستون یافتهٔ جاافتاده یا جملهٔ خطرناک در آن‌ها پر شده نیز نباید گم شوند (P240).
  const answered = body.filter(
    (r) => yes(r[ocr]) || no(r[ocr]) || String(r[urg] ?? "").trim() || String(r[urgTrue] ?? "").trim() || filled(r[missed]) || filled(r[wrong])
  );
  const u = (k) => answered.filter((r) => String(r[urg] ?? "").trim() === k).length;
  const urgN = u("درست") + u("کم") + u("زیاد");
  const pct = (a, b) => (b ? Math.round((1000 * a) / b) / 10 : null);

  // زیرگروه اورژانس و جدول توافقِ موتور در برابر پزشک
  let emergReviewed = 0;
  let emergUnder = 0;
  const confusion = {};
  for (const r of answered) {
    const eng = engUrgCol >= 0 ? normUrg(r[engUrgCol]) : null;
    const judge = String(r[urg] ?? "").trim();
    const doc = normUrg(r[urgTrue]) ?? (judge === "درست" ? eng : null);
    if (eng && doc) {
      confusion[eng] ??= {};
      confusion[eng][doc] = (confusion[eng][doc] ?? 0) + 1;
    }
    if (doc === "emergency") {
      emergReviewed++;
      if (judge === "کم" || (eng && eng !== "emergency")) emergUnder++;
    }
  }

  return {
    total_rows: body.length,
    sheets_reviewed: answered.length,
    unanswered_rows: body.length - answered.length,
    ocr_correct_pct: pct(answered.filter((r) => yes(r[ocr])).length, answered.filter((r) => yes(r[ocr]) || no(r[ocr])).length),
    urgency: { correct: u("درست"), under: u("کم"), over: u("زیاد") },
    urgency_correct_pct: pct(u("درست"), urgN),
    under_triage_pct: pct(u("کم"), urgN),   // کم‌برآورد کل
    emergency_subgroup: {
      reviewed: emergReviewed,
      under: emergUnder,
      under_triage_pct: pct(emergUnder, emergReviewed),   // معیار پروتکل: صفر مورد در گروه اورژانس
    },
    urgency_confusion: confusion,
    sheets_with_missed_finding: answered.filter((r) => filled(r[missed])).length,
    sheets_with_wrong_or_dangerous_sentence: answered.filter((r) => filled(r[wrong])).length,
  };
}

async function main([mode, a, b]) {
  if (mode === "score") {
    console.log(JSON.stringify(score(parseCsv(fs.readFileSync(a, "utf8"))), null, 2));
    return;
  }
  if (mode === "export") {
    if (!/^09\d{9}$/.test(a ?? "")) throw new Error("شمارهٔ حسابِ مطالعه لازم است، مثل 09120000000");
    const { default: sqlite3 } = await import("sqlite3");
    const db = new sqlite3.Database(b ?? "/var/lib/khanesh/database.sqlite", sqlite3.OPEN_READONLY);
    const rows = await new Promise((ok, no) => db.all(
      `select id, status, updated_at, result_json from jobs where user_id = (select id from users where phone = ?) order by created_at`,
      [a], (e, r) => (e ? no(e) : ok(r))));
    db.close();
    process.stdout.write(toCsv(exportRows(rows)));
    return;
  }
  throw new Error("حالت: export <phone> [db] | score <file.csv>");
}

if (process.argv[1]?.endsWith("validation-study.mjs")) {
  main(process.argv.slice(2)).catch((e) => { console.error(e.message); process.exit(1); });
}
