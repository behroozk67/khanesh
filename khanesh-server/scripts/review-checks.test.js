// گزارشِ بات بازبینی: هیچ شناسه‌ای بیرون نرود و پرچم‌های قطعی درست بنشینند.
import { test } from "node:test";
import assert from "node:assert/strict";
import { reviewJob, buildReport } from "./review-checks.mjs";

const row = (result, extra = {}) => ({ id: "job-123", status: "completed", updated_at: "2026-12-04 08:00:00", result_json: JSON.stringify(result), ...extra });

test("RV1 — نام، شماره، کد ملی، شناسهٔ کاربر و unread هرگز در خروجی نیستند", () => {
  const out = JSON.stringify(reviewJob(row({
    user_id: 77, member_id: 5, phone: "09121234567", patient: { name: "علی رضایی" },
    summary: "شماره ۰۹۱۲۱۲۳۴۵۶۷ و ali@x.com", interpretation: "کد ۰۰۱۲۳۴۵۶۷۸",
    extracted_tests: [
      { test: "نام بیمار", value: "علی رضایی", reference: "—" },
      { test: "Patient ID", value: "AB-99", reference: "—" },
      { test: "Hemoglobin", value: "11.2 g/dL", reference: "13-17" },
      { test: "Sex Hormone Binding Globulin", value: "40", reference: "18-54" },
    ],
    _engine: { urgency: "routine", tests: [{ name: "هموگلوبین", value: 11.2, range: "13-17", fa: "پایین" }],
      unread: ["علی رضایی", "کد ملی 0012345678"], context: { sex: "male", age_text: "45 سال", conditions_applied: [{ id: "dm2", fa: "دیابت" }] } },
  })));
  for (const bad of ["علی", "رضایی", "09121234567", "0012345678", "ali@x.com", "AB-99", "user_id", "member_id", "job-123", "دیابت", "77"])
    assert.ok(!out.includes(bad), `leaked: ${bad}`);
  assert.ok(out.includes("Hemoglobin") && out.includes("Sex Hormone Binding Globulin"));
  assert.ok(out.includes("male") && out.includes("45 سال"));
});

test("RV2 — پرچم‌های قطعی", () => {
  const j = reviewJob(row({
    summary: "", interpretation: "NEUT_ABS شما پایین است؛ HGB و TSH و آنزیم ALP و FT4 طبیعی است؛ CA 125 و CA 19-9 طبیعی‌اند.",
    ocr_warnings: ["صفحه تار بود"], extracted_tests: [{ test: "Hb", value: "11 ⚠️" }],
    _engine: { urgency: "emergency", tests: [{}], uncovered: ["LDH"], unread: ["x", "y"],
      unitConversions: [{ name: "کراتینین", raw: 80, value: 0.9, to: "mg/dL", basis: "magnitude" }, { basis: "printed" }] },
  }));
  const codes = Object.fromEntries(j.flags.map((f) => [f.code, f.detail]));
  assert.deepEqual(codes.raw_key_in_text, ["NEUT_ABS"]);   // اختصارهای چاپی (HGB، ALP، FT4، TSH) خطا نیستند
  assert.equal(codes.unread_rows, 2);
  assert.equal(codes.low_confidence_values, 1);
  assert.equal(codes.unit_not_printed.length, 1);
  for (const c of ["empty_summary", "uncovered_abnormal", "ocr_warnings", "urgency_emergency"]) assert.ok(c in codes, c);
  assert.ok(!("empty_interpretation" in codes));
});

test("RV3 — کارِ ناموفق و بستهٔ گزارش: پرچم‌دارها جلو، متنِ بیش از سقف حذف", () => {
  const rows = [row({ summary: "a", interpretation: "b", _engine: { tests: [{}] } }, { id: "ok" }),
    { id: "f", status: "failed", updated_at: "x", result_json: JSON.stringify({ error: "خطا 09121234567" }) }];
  const rep = buildReport(rows, { since: 1, until: 2, maxFull: 1 });
  assert.equal(rep.total, 2);
  assert.equal(rep.jobs[0].status, "failed");
  assert.ok(!JSON.stringify(rep).includes("09121234567"));
  assert.equal(rep.jobs[1].truncated, true);
  assert.equal(rep.flag_counts.failed, 1);
  const asked = reviewJob({ id: "m", status: "failed", updated_at: "x", result_json: JSON.stringify({ code: "PATIENT_MISMATCH", error: "جنسیت فرق دارد" }) });
  assert.equal(asked.flags[0].code, "patient_mismatch_asked");
});

test("RV4 — ناسازگاریِ برگه/پروفایل پرچمِ جدای patient_mismatch می‌گیرد، خطای خواندنِ برگه نیست", () => {
  const j = reviewJob(row({
    summary: "a", interpretation: "b",
    ocr_warnings: [
      "روی برگه جنسیت «زن» چاپ شده، ولی تفسیر با جنسیتِ پروفایلِ شما («مرد») انجام شد. اگر پروفایل اشتباه است، آن را اصلاح کنید.",
      "سنِ چاپ‌شده روی برگه (48 سال) با سنِ پروفایل (46 سال) فرق دارد؛ تفسیر با سنِ پروفایل انجام شد.",
      "این تفسیر به درخواست شما با مشخصاتِ چاپ‌شده روی برگه (جنسیت «زن»، سن 71 سال) و بدون اعمالِ پروفایل و سوابقِ شما انجام شد؛ پروفایل شما تغییر نکرده و این نتایج در روندِ تاریخچهٔ شما ثبت نمی‌شوند.",
      "صفحه تار بود",
    ],
    _engine: { tests: [{}], urgency: "routine" },
  }));
  const codes = Object.fromEntries(j.flags.map((f) => [f.code, f.detail]));
  assert.equal(codes.patient_mismatch.length, 3);
  assert.deepEqual(codes.ocr_warnings, ["صفحه تار بود"]);
  assert.ok(!("patient_mismatch_asked" in codes));
});

test("RV5 — VERIFY_REPORT and kept-but-unverified emergencies are not technical failures", () => {
  const asked = reviewJob({ id: "v", status: "error", updated_at: "x", result_json: JSON.stringify({ code: "VERIFY_REPORT", error: "نام و واحد PCT را تأیید کنید" }) });
  assert.equal(asked.flags[0].code, "report_verification_asked");
  const kept = reviewJob(row({
    summary: "a", interpretation: "b", requires_immediate_review: true,
    verification_items: [{ test: "K", fields: ["unit"] }],
    _engine: { tests: [{}], urgency: "emergency" },
  }));
  const codes = Object.fromEntries(kept.flags.map((f) => [f.code, f.detail]));
  assert.ok("urgency_emergency" in codes);
  assert.deepEqual(codes.verification_required, ["پتاسیم: unit"]);
  assert.ok(!("failed" in codes));
});
