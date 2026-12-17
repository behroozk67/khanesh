// ============================================================
// P239 — رگرسیونِ باگ‌های بازبینیِ روزانه و ۲۴ ساعته (۲۰۲۶-۱۲-۱۷، کدهای 276dd641/b5aee4a7، 8905d4e8/950bf36e، 8bc09d2a/e9d1034c)
// ============================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, buildNormalResult } from "./prompt.js";
import { neonatalVoice } from "./neonatal.js";

test("P239-1 (276dd641): نام‌های برگهٔ ایرانی Cholestrol-Total، SGPT(ALT)، TSH-Thyropin و 25-OH Vitamin D3(Cholecalciferol) نگاشت می‌شوند", () => {
  const e = runEngine({
    patient: { sex: "M", age: 50 },
    tests: [
      { name: "Cholestrol-Total", value: "148", unit: "mg/dL", reference: "Desirable: Up to 200" },
      { name: "Serum Glutamic Pyruvic Transaminase: SGPT(ALT)", value: "8.0", unit: "U/L", reference: "Up to 32" },
      { name: "Thyroid Stimulating Hormone (TSH-Thyropin)", value: "1.72", unit: "μIU/mL", reference: "0.30 - 4.50" },
      { name: "25-OH Vitamin D3(Cholecalciferol)", value: "31.8", unit: "ng/ml", reference: "Optimal Level: 30 - 50" },
    ],
  });
  const keys = new Set(e.graded.map((g) => g.test));
  for (const k of ["CHOL", "ALT", "TSH", "VIT_D"]) {
    assert.ok(keys.has(k), `${k} باید نگاشت و درجه‌بندی شود؛ unmapped=${JSON.stringify(e.unmapped)}`);
  }
  assert.equal(e.unmapped.length, 0, `نباید ردیف نگاشت‌نشده بماند: ${JSON.stringify(e.unmapped)}`);
});

test("P239-2 (8905d4e8): RDW-SD 35.6 در نوزاد ۱۵ روزه وقتی داخل بازهٔ چاپیِ 35.0-56.0 است غیرطبیعی و بی‌توضیح گزارش نمی‌شود", () => {
  const e = runEngine({
    patient: { sex: "F", age: 15 / 365 },
    tests: [
      { name: "RBC", value: "5.85", unit: "10^6/uL", reference: "3.50-5.50" },
      { name: "HGB", value: "14.4", unit: "g/dL", reference: "11.0-18.0" },
      { name: "HCT", value: "43.5", unit: "%", reference: "33.0-54.0" },
      { name: "MCV", value: "74.3", unit: "fL", reference: "76.0-100.0" },
      { name: "MCH", value: "24.6", unit: "pg", reference: "27.0-32.0" },
      { name: "RDW-CV", value: "13.5", unit: "%", reference: "11.0-14.5" },
      { name: "RDW-SD", value: "35.6", unit: "fL", reference: "35.0-56.0" },
      { name: "PLT", value: "245", unit: "10^3/uL", reference: "150-450" },
    ],
  });
  const rdw = e.graded.find((g) => g.test === "RDW_SD");
  assert.ok(rdw, "RDW_SD باید درجه‌بندی شود");
  assert.equal(rdw.abnormal, false, "RDW-SD 35.6 داخل بازهٔ چاپی 35-56 نباید غیرطبیعی بماند");
  const p = runPatterns(e);
  assert.equal(p.findings.find((f) => f.rule_id === "unexplained_abnormal"), undefined, "نباید unexplained_abnormal برای RDW-SD بسازد");
});

test("P239-3 (8905d4e8): در لحنِ نوزاد، «بدون تجویز پزشک قرص آهن نخورید» به «به نوزاد مکمل یا قطرهٔ آهن ندهید» بازنویسی می‌شود", () => {
  const out = neonatalVoice("بدون تجویز پزشک قرص آهن نخورید. اگر علت آهن نباشد، آهن اضافی به بدن آسیب می‌زند.");
  assert.doesNotMatch(out, /قرص آهن نخورید/);
  assert.match(out, /به نوزاد مکمل یا قطرهٔ آهن ندهید/);
});

test("P239-4 (276dd641): MPV بیرون از بازهٔ چاپی (12.8 با بازهٔ برگه 6.5–12) بازهٔ خودِ برگه را در متن نقل می‌کند نه 7.5–11.5", () => {
  const e = runEngine({
    patient: { sex: "M", age: 50 },
    tests: [
      { name: "Platelet", value: "240", unit: "10^3/µL", reference: "140-450" },
      { name: "MPV", value: "12.8", unit: "fL", reference: "6.5 - 12.0" },
    ],
  });
  const p = runPatterns(e);
  const mpv = p.findings.find((f) => f.rule_id === "mpv_abnormal");
  assert.ok(mpv, "mpv_abnormal باید فعال شود");
  assert.match(mpv.minor_line ?? mpv.must_say, /6\.5[–-]12/, `باید بازهٔ برگه را نقل کند: ${mpv.minor_line}`);
  assert.doesNotMatch(mpv.minor_line ?? mpv.must_say, /7\.5[–-]11\.5/);
});

test("P239-5 (276dd641): در تعارضِ جنسیت (P231)، TESTOِ کنارگذاشته‌شده در مخرجِ خلاصه نمی‌ماند تا «۵ از ۶» با ۱ یافته هم‌خوان باشد", () => {
  const e = runEngine({
    patient: { sex: "M", age: 50 },
    sheetSex: "F",
    tests: [
      { name: "WBC", value: "5.0", unit: "10^3/µL", reference: "4-10" },
      { name: "RBC", value: "4.8", unit: "10^6/µL", reference: "4.5-5.9" },
      { name: "Hb", value: "14.1", unit: "g/dL", reference: "13.3-17.5" },
      { name: "Platelet", value: "240", unit: "10^3/µL", reference: "140-450" },
      { name: "FBS", value: "84", unit: "mg/dL", reference: "70-99" },
      { name: "MPV", value: "12.8", unit: "fL", reference: "6.5-12.0" },
      { name: "Testosterone", value: "2.10", unit: "nmol/L", reference: "Up to 3.19" },
    ],
  });
  const p = runPatterns(e);
  const sum = engineSummary(e, p);
  assert.match(sum, /۵ از ۶/, `شمارش خلاصه باید بدون TESTO (۵ از ۶) باشد، بود: ${sum}`);
  assert.match(sum, /۱ نکتهٔ جزئی/);
});

test("P239-6 (8bc09d2a / 8905d4e8): برای ۱ موردِ نزدیک حد محدوده یا ۱ موردِ بی‌توضیح، فعل و تیتر مفرد می‌آید نه «چند مورد»", () => {
  const e1 = runEngine({
    patient: { sex: "M", age: 60 },
    tests: [
      { name: "25-OH-Vitamin D", value: "43.7", unit: "ng/ml", reference: "Optimal 30-100" },
      { name: "Hemoglobin A1c", value: "5.6", unit: "%", reference: "4.5 - 6.3" },
    ],
  });
  const r1 = buildNormalResult(e1);
  assert.match(r1.interpretation, /یک مورد نزدیک حد محدوده است: HbA1c/);
  assert.doesNotMatch(r1.interpretation, /چند مورد نزدیک حد محدوده/);

  const e2 = runEngine({
    patient: { sex: "M", age: 40 },
    tests: [
      { name: "Glucose", value: "112", unit: "mg/dL", reference: "70-99" },
      { name: "RDW-SD", value: "30", unit: "fL", reference: "35-56" },
    ],
  });
  const p2 = runPatterns(e2);
  const un = p2.findings.find((f) => f.rule_id === "unexplained_abnormal");
  assert.ok(un, "برای ۱ مورد بی‌توضیح باید unexplained_abnormal فعال شود");
  assert.match(un.headline, /^یک نتیجهٔ خارج از محدوده/);
  assert.doesNotMatch(un.headline, /چند نتیجه/);
});
