// ============================================================
// P237 — رگرسیونِ باگ‌های بازبینیِ روزانه و ۴۰ ساعته (۲۰۲۶-۱۲-۱۵، کدهای e45064b5، 627d1f28، 2fc2d3cb)
// ============================================================
import { test } from "node:test";
import assert from "node:assert/strict";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { faName } from "./names.js";

test("P237-1 (e45064b5): آزمونِ تحملِ قندِ بارداریِ ناقص (فقط GTT ناشتا ۷۸ بدون ۱ و ۲ ساعته) ادعای ردِ دیابتِ بارداری نمی‌کند", () => {
  const e = runEngine({
    patient: { sex: "F", age: 27, pregnant: true },
    tests: [
      { name: "GTT ( Fasting )", value: "78", unit: "mg/dL", reference: "70 - 115" },
    ],
  });
  const p = runPatterns(e);
  const gdm = p.findings.find((f) => f.rule_id === "gestational_diabetes_range");
  assert.ok(gdm, "gestational_diabetes_range باید فعال شود");
  assert.match(gdm.headline, /کامل نیست/);
  assert.doesNotMatch(gdm.headline, /در محدودهٔ دیابتِ بارداری نیست/);
  assert.match(gdm.must_say, /نمی‌توان با همین برگه دیابتِ بارداری را رد کرد/);
  assert.match(gdm.must_say, /یک‌ساعته و دوساعته/);
});

test("P237-2 (e45064b5): باردار با کشتِ ادرارِ منفی روی همین برگه + هماتوری + بیلی‌روبینِ ادرار Normal — نه «کشت ادرار لازم است»، نه «قاعدگی»، و نه Bilirubin در unmapped", () => {
  const e = runEngine({
    patient: { sex: "F", age: 27, pregnant: true },
    tests: [
      { name: "Color", value: "Yellow" },
      { name: "Appearance", value: "Hazy" },
      { name: "Specific Gravity", value: "1028" },
      { name: "Protein", value: "Normal" },
      { name: "Glucose", value: "(++)" },
      { name: "Blood", value: "Trace" },
      { name: "Ketone", value: "Normal" },
      { name: "Bilirubin", value: "Normal" },
      { name: "Urobilinogen", value: "Normal" },
      { name: "Nitrite", value: "Negative" },
      { name: "W.B.C.", value: "5-10" },
      { name: "R.B.C.", value: "2-5" },
      { name: "Bacteria", value: "Few" },
      { name: "Culture", value: "No Growth" },
    ],
  });
  assert.ok(!e.unmapped.includes("Bilirubin"), "Bilirubin: Normal در ادرار نباید unmapped شود");
  const p = runPatterns(e);
  const pyuria = p.findings.find((f) => f.rule_id === "urine_pyuria_alone");
  assert.ok(pyuria, "urine_pyuria_alone باید فعال شود");
  assert.doesNotMatch(pyuria.must_say, /کشتِ ادرار لازم است/);
  assert.match(pyuria.must_say, /نتیجهٔ کشتِ ادرارِ همین برگه/);
  assert.ok(!(pyuria.suggest ?? []).includes("کشت ادرار"), "با وجود کشت روی برگه نباید دوباره کشت ادرار پیشنهاد شود");

  const hem = p.findings.find((f) => f.rule_id === "hematuria_pattern");
  assert.ok(hem, "hematuria_pattern باید فعال شود");
  assert.doesNotMatch(hem.must_say, /قاعدگی/);
  assert.ok(!(hem.suggest ?? []).some((s) => /قاعدگی/.test(s)), "توصیهٔ خارج از دوره قاعدگی نباید برای خانم باردار بیاید");
});

test("P237-3 (e45064b5): هماتوکریتِ ۳۵٫۶٪ در بارداری طبیعی است و الگوی low_rbc_hct_without_anemia فعال نمی‌شود", () => {
  const e = runEngine({
    patient: { sex: "F", age: 27, pregnant: true },
    tests: [
      { name: "Hemoglobin", value: "11.4", unit: "g/dL", reference: "12 - 15" },
      { name: "Hematocrit", value: "35.6", unit: "%", reference: "36 - 46" },
      { name: "R.B.C.", value: "3.93", unit: "10^6/µL", reference: "3.8 - 5.3" },
    ],
  });
  const hct = e.graded.find((g) => g.test === "HCT");
  assert.equal(hct?.abnormal, false, "HCT 35.6% در بارداری نباید پایین بخورد");
  const p = runPatterns(e);
  assert.equal(p.findings.find((f) => f.rule_id === "low_rbc_hct_without_anemia"), undefined);
});

test("P237-4 (e45064b5): مونوسیتوزِ مشتق از درصد، شمارشِ مطلق و بازهٔ آن را کنارِ درصد نقل می‌کند", () => {
  const e = runEngine({
    patient: { sex: "F", age: 27 },
    tests: [
      { name: "W.B.C.", value: "9.22", unit: "10^3/mm^3", reference: "4 - 10" },
      { name: "Monocytes", value: "9.2", unit: "%" },
    ],
  });
  const p = runPatterns(e);
  const mono = p.findings.find((f) => f.rule_id === "monocytosis");
  assert.ok(mono, "monocytosis باید فعال شود");
  assert.match(mono.must_say, /9\.2/);
  assert.match(mono.must_say, /848/);
  assert.match(mono.must_say, /200–800/);
});

test("P237-5 (627d1f28): CRP Quantitive و هلیکوباکترِ عددی (آنتی‌ژن مدفوع منفی + IgG مرزی) خوانده می‌شوند و IgM دوباره آنتی‌ژن مدفوع نمی‌خواهد", () => {
  const e = runEngine({
    patient: { sex: "M", age: 21 },
    tests: [
      { name: "CRP Quantitive", value: "5", unit: "mg/L", reference: "Up to 10" },
      { name: "H. Pylori Stool Ag", value: "0.5", unit: "U/ml", reference: "Negative :<0.9 Borderline : 0.9_1.1 Positive : >1.1" },
      { name: "Helicobacter pylori ( IgM )", value: "16.0", unit: "Au/ml", reference: "Negative : < 9 Borderline : 9 - 11 Positive : > 11" },
      { name: "Helicobacter pylori ( IgG )", value: "10.6", unit: "Au/ml", reference: "Negative : < 9 Borderline : 9 _ 11 Positive : > 11" },
    ],
  });
  assert.ok(e.graded.some((g) => g.test === "CRP_Q"), "CRP Quantitive باید به CRP_Q نگاشت شود");
  assert.ok(!e.unmapped.includes("CRP Quantitive"));
  assert.ok(!e.unmapped.includes("H. Pylori Stool Ag"));
  assert.ok(!e.unmapped.includes("Helicobacter pylori ( IgG )"));

  const p = runPatterns(e);
  const hp = p.findings.find((f) => f.rule_id === "h_pylori_result");
  assert.ok(hp, "h_pylori_result باید برای آنتی‌ژن مدفوع منفی فعال شود");
  assert.match(hp.headline, /منفی/);
  assert.match(hp.must_say, /مرزی/);

  const igm = p.findings.find((f) => f.rule_id === "hpylori_igm_result");
  assert.ok(igm);
  assert.match(igm.must_say, /روی همین برگه هست/);
  assert.deepEqual(igm.warnings, [], "وقتی آنتی‌ژن مدفوع روی برگه هست، هشدارِ درخواست آنتی‌ژن مدفوع نباید بیاید");
});

test("P237-6 (2fc2d3cb): آهنِ سرم ۵۳ با بازهٔ چاپ‌شدهٔ ۲۳–۱۳۴ طبیعی می‌شود؛ بی‌بازهٔ چاپی همچنان پایین است", () => {
  const withRef = runEngine({
    patient: { sex: "F", age: 35 },
    tests: [{ name: "Fe ( Iron )", value: "53", unit: "µg/dL", reference: "23 - 134" }],
  });
  const iron1 = withRef.graded.find((g) => g.test === "IRON");
  assert.equal(iron1?.abnormal, false);
  assert.equal(iron1?.printedNormal, true);

  const noRef = runEngine({
    patient: { sex: "F", age: 35 },
    tests: [{ name: "Fe ( Iron )", value: "53", unit: "µg/dL" }],
  });
  const iron2 = noRef.graded.find((g) => g.test === "IRON");
  assert.equal(iron2?.abnormal, true);
  assert.equal(iron2?.dir, "low");
});

test("P237-7 (2fc2d3cb): AMH 10.46 با بازهٔ چاپ‌شدهٔ 0.249-12.21 اختلافِ آستانهٔ ۵ با بازهٔ آزمایشگاه را توضیح می‌دهد", () => {
  const e = runEngine({
    patient: { sex: "F", age: 35 },
    tests: [{ name: "Anti Mullerian Hormone", value: "10.46", unit: "ng/ml", reference: "0.249-12.21" }],
  });
  const p = runPatterns(e);
  const amh = p.findings.find((f) => f.rule_id === "amh_level");
  assert.ok(amh);
  assert.match(amh.must_say, /0\.249-12\.21/);
  assert.match(amh.must_say, /داخلِ بازهٔ چاپ‌شدهٔ آزمایشگاه/);
});

test("P237-8 (627d1f28): نامِ فارسی برای P_LCC و شاخص‌های IMG/NRBC در names.js وجود دارد", () => {
  for (const k of ["P_LCC", "IMG_ABS", "IMG_PCT", "NRBC_ABS", "NRBC_PCT"]) {
    assert.notEqual(faName(k), k, `${k} نباید کلید خام انگلیسی برگرداند`);
  }
});
