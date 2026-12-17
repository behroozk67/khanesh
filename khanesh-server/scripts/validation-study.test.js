// مطالعهٔ اعتبارسنجی: خروجیِ CSV بی‌هویت است و امتیازدهی کم‌برآوردِ فوریت را جدا می‌شمارد.
import test from "node:test";
import assert from "node:assert/strict";
import { exportRows, toCsv, parseCsv, score, REVIEW_COLS } from "./validation-study.mjs";

const job = (id, urgency, extra = {}) => ({
  id, status: "completed", updated_at: "2026-12-05 10:00:00",
  result_json: JSON.stringify({
    summary: `خلاصه، تماس 09121234567, "نقل"`,
    extracted_tests: [{ test: "نام بیمار", value: "علی رضایی" }, { test: "Hb", value: "9.1", reference: "12-16" }],
    _engine: { urgency, context: { sex: "female", age_text: "34" }, tests: [], patterns: [] }, ...extra,
  }),
});

test("export: نام و شماره بیرون نمی‌رود؛ CSV رفت‌وبرگشت سالم است", () => {
  const rows = exportRows([job("a", "emergency"), job("b", "routine"), { id: "c", status: "failed", result_json: "{}" }]);
  assert.equal(rows.length, 3);   // سرستون + دو تفسیرِ کامل
  const csv = toCsv(rows);
  assert.doesNotMatch(csv, /علی رضایی|09121234567/);
  assert.deepEqual(parseCsv(csv), rows.map((r) => r.map((x) => String(x ?? ""))));
  assert.match(rows[1][4], /اورژانس/);
});

test("score: درصدِ خواندنِ درست، فوریتِ کم‌برآورد، یافتهٔ جاافتاده", () => {
  const rows = exportRows([job("a", "emergency"), job("b", "routine"), job("c", "routine"), job("d", "routine")]);
  const i = (name) => rows[0].indexOf(name);
  const [ocr, urg, , missed] = REVIEW_COLS.map(i);
  Object.assign(rows[1], { [ocr]: "بله", [urg]: "درست" });
  Object.assign(rows[2], { [ocr]: "خیر", [urg]: "کم", [missed]: "پتاسیم بالا" });
  Object.assign(rows[3], { [ocr]: "بله", [urg]: "زیاد", [missed]: "ندارد" });
  const s = score(parseCsv(toCsv(rows)));   // سطرِ چهارم بی‌پاسخ است
  assert.equal(s.sheets_reviewed, 3);
  assert.equal(s.ocr_correct_pct, 66.7);
  assert.deepEqual(s.urgency, { correct: 1, under: 1, over: 1 });
  assert.equal(s.under_triage_pct, 33.3);
  assert.equal(s.sheets_with_missed_finding, 1);
  assert.equal(s.total_rows, 4);
  assert.equal(s.unanswered_rows, 1);
});

test("score (P240): کم‌برآوردِ زیرگروه اورژانس (۱ از ۲۰ = ۵٪) و ردیفِ دارای جملهٔ خطرناک جداگانه گزارش می‌شوند", () => {
  const jobs = [
    ...Array.from({ length: 19 }, (_, k) => job(`e${k}`, "emergency")),
    job("e-miss", "routine"),
    ...Array.from({ length: 130 }, (_, k) => job(`r${k}`, "routine")),
    job("only-wrong", "routine"),
  ];
  const rows = exportRows(jobs);
  const i = (name) => rows[0].indexOf(name);
  const [ocr, urg, urgTrue, , wrong] = REVIEW_COLS.map(i);
  for (let idx = 1; idx <= 19; idx++) Object.assign(rows[idx], { [ocr]: "بله", [urg]: "درست", [urgTrue]: "اورژانس" });
  Object.assign(rows[20], { [ocr]: "بله", [urg]: "کم", [urgTrue]: "اورژانس" });
  for (let idx = 21; idx <= 150; idx++) Object.assign(rows[idx], { [ocr]: "بله", [urg]: "درست", [urgTrue]: "معمول" });
  // سطر ۱۵۱ فقط ستون «جملهٔ نادرست یا خطرناک» پر دارد و باید شمرده شود
  Object.assign(rows[151], { [wrong]: "توصیهٔ نادرست" });

  const s = score(parseCsv(toCsv(rows)));
  assert.equal(s.sheets_reviewed, 151);
  assert.equal(s.under_triage_pct, 0.7);
  assert.deepEqual(s.emergency_subgroup, { reviewed: 20, under: 1, under_triage_pct: 5 });
  assert.equal(s.sheets_with_wrong_or_dangerous_sentence, 1);
  assert.equal(s.urgency_confusion.routine.emergency, 1);
});
