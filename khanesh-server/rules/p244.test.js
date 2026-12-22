// ============================================================
// P244 — آزمون‌های پذیرش و جلوگیری از بازگشت خطا برای:
//   ۱) دو بازهٔ مستقل (آزمایشگاه / آزمایار اپ) و نمودار در اختلاف بازه‌ها
//   ۲) آستانه‌های تصمیم‌گیری بالینی با منبع guidelines.js
//   ۳) لایهٔ مرکزی نرمال‌سازی نگارشی واحدها و حساسیت به حروف
//   ۴) خواندن بازه‌های چندخطی و تک‌خطی PSA بدون اشتباه‌گرفتن سن با بازه
//   ۵) سازگاری متن و عنوان بخش افزایش شاخص‌های گلبول قرمز
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineFallbackResult, buildEnginePrompt } from "./prompt.js";
import { referenceRow, explain, clinicalThresholdsFor, bounds, state } from "./referenceContext.js";
import { parseTmRange, tmVerdict, tumorMarkerRows, extractAgeBands } from "./tumor_markers.js";
import { normalizeUnitDisplay, canonicalUnitForTest, unitsOrthographicallyEquivalent } from "./unitDisplay.js";
import { GroupedText, groupTitleFor } from "./groups.js";
import { buildExpertView } from "./expert.js";

const run = (rows, patient = { age: 45, sex: "M" }) =>
  runEngine({
    patient,
    tests: rows.map(([name, value, unit, reference]) => ({
      name,
      value: String(value),
      ...(unit != null ? { unit } : {}),
      ...(reference != null ? { reference } : {}),
    })),
  });

test("P244-1: نمونه پذیرش بند ۲ — Hb 17.2 و Hct 51.5 دو وضعیت مستقل، نمودار فعال و متن بدون تناقض دارند", () => {
  const e = run([
    ["Hb", 17.2, "g/dL", "13-17"],
    ["Hct", 51.5, "%", "39-50"],
  ], { age: 45, sex: "M" });
  const p = runPatterns(e);
  const hb = e.graded.find((g) => g.test === "HGB");
  const hct = e.graded.find((g) => g.test === "HCT");
  const hbRow = referenceRow(e, hb);
  const hctRow = referenceRow(e, hct);

  assert.equal(hbRow.unit, "g/dL");
  assert.equal(hbRow.ranges.lab.valid, true);
  assert.equal(hbRow.ranges.lab.status, "high");
  assert.equal(hbRow.ranges.lab.label, "13–17");
  assert.equal(hbRow.ranges.engine.valid, true);
  assert.equal(hbRow.ranges.engine.status, "normal");
  assert.equal(hbRow.ranges.engine.label, "13.7–17.5");
  assert.equal(hbRow.ranges.discordant, true);
  assert.equal(hbRow.ranges.chartable, true);

  assert.equal(hctRow.unit, "%");
  assert.equal(hctRow.ranges.lab.status, "high");
  assert.equal(hctRow.ranges.engine.status, "normal");
  assert.equal(hctRow.ranges.discordant, true);
  assert.equal(hctRow.ranges.chartable, true);

  // آستانهٔ غربالگری WHO مستقل با منبع
  assert.ok(hbRow.clinicalThresholds?.some((th) => th.id === "who_pv_screen_hgb" && th.source?.org === "WHO"));
  assert.ok(hctRow.clinicalThresholds?.some((th) => th.id === "who_pv_screen_hct" && th.source?.org === "WHO"));

  // متن تفسیر نباید تناقض «داخل محدودهٔ آزمایشگاه» داشته باشد و نباید واژهٔ «موتور» بیاورد
  const out = buildEngineFallbackResult(e, p);
  explain(out, e);
  assert.doesNotMatch(out.interpretation, /داخل محدودهٔ آزمایشگاه/);
  assert.match(out.interpretation, /13–17/);
  assert.match(out.interpretation, /13\.7–17\.5/);
  assert.doesNotMatch(out.summary + "\n" + out.interpretation, /موتور/);
});

test("P244-2: RBC 5.72 با بازه چاپی 3.7–5.4 و واحد سازگار — وضعیت آزمایشگاه بالا، آزمایار اپ در محدوده، واحد استاندارد ×10⁶/µL", () => {
  const e = run([["RBC", 5.72, "10^6/uL", "3.7-5.4"]], { age: 45, sex: "M" });
  const rbc = e.graded.find((g) => g.test === "RBC");
  const row = referenceRow(e, rbc);
  assert.equal(row.unit, "×10⁶/µL");
  assert.equal(row.rawUnit, "10^6/uL");
  assert.equal(row.ranges.lab.status, "high");
  assert.equal(row.ranges.engine.status, "normal");
  assert.equal(row.ranges.discordant, true);
  assert.equal(row.ranges.chartable, true);
});

test("P244-3: فقط بازهٔ آزمایشگاه معتبر / فقط بازهٔ آزمایار اپ معتبر / هر دو نامعتبر", () => {
  // فقط بازهٔ آزمایشگاه معتبر (PSA با بازه چاپی)
  const onlyLab = run([["PSA", 3.0, "ng/mL", "<3.5"]], { age: 55, sex: "M" });
  const psaRow = tumorMarkerRows(onlyLab)[0];
  assert.equal(psaRow.ranges.lab.valid, true);
  assert.equal(psaRow.ranges.lab.status, "normal");
  assert.equal(psaRow.ranges.engine.valid, false);
  assert.equal(psaRow.ranges.engine.status, "unknown");
  assert.equal(psaRow.ranges.chartable, true);

  // فقط بازهٔ آزمایار اپ معتبر (Hb بدون بازهٔ چاپی)
  const onlyApp = run([["Hb", 15.0, "g/dL"]], { age: 45, sex: "M" });
  const hbRow = referenceRow(onlyApp, onlyApp.graded[0]);
  assert.equal(hbRow.ranges.engine.valid, true);
  assert.equal(hbRow.ranges.engine.status, "normal");
  assert.equal(hbRow.ranges.lab.valid, false);
  assert.equal(hbRow.ranges.lab.status, "unknown");
  assert.equal(hbRow.ranges.chartable, true);

  // هر دو نامعتبر (تومورمارکر با بازهٔ ناخوانا)
  const neither = run([["PSA", 3.0, "ng/mL", "see comment"]], { age: 55, sex: "M" });
  const badRow = tumorMarkerRows(neither)[0];
  assert.equal(badRow.ranges.lab.valid, false);
  assert.equal(badRow.ranges.engine.valid, false);
  assert.equal(badRow.ranges.chartable, false);
  assert.ok(badRow.ranges.chartReason);
  assert.equal(badRow.abnormal, null);
});

test("P244-4: PSA چندخطی و تک‌خطی (حذف شکست خطوط) خروجی یکسان، انتخاب سن دقیق و نمودار روی <3.5 نه 40–49", () => {
  const multi = "40-49 years: <2.5\n50-59 years: <3.5\n60-69 years: <4.5\n70-79 years: <6.5";
  const flat = "40-49 years: <2.5 50-59 years: <3.5 60-69 years: <4.5 70-79 years: <6.5";
  const persianFlat = "۴۰-۴۹ سال: کمتر از ۲٫۵ ۵۰-۵۹ سال: کمتر از ۳٫۵ ۶۰ تا ۶۹ سال: تا ۴٫۵ ۷۰ سال به بالا: ≤ ۶٫۵";

  const bMulti = extractAgeBands(multi);
  const bFlat = extractAgeBands(flat);
  assert.equal(bMulti.length, 4);
  assert.equal(bFlat.length, 4);
  assert.deepEqual(
    bMulti.map((x) => [x.from, x.to, x.band]),
    bFlat.map((x) => [x.from, x.to, x.band]),
  );

  // سن ۵۵: 3.0 داخل <3.5
  for (const ref of [multi, flat, persianFlat]) {
    const e55 = run([["PSA", 3.0, "ng/mL", ref]], { age: 55, sex: "M" });
    const row55 = tumorMarkerRows(e55)[0];
    assert.equal(row55.verdict, "within", ref);
    assert.equal(row55.abnormal, false);
    assert.equal(row55.range, "<3.5", "فیلد range نباید شامل 40-49 باشد");
    assert.equal(row55.ranges.chartable, true);
    assert.equal(row55.ranges.lab.low, null);
    assert.equal(row55.ranges.lab.high, 3.5);
    assert.equal(row55.ranges.lab.highInclusive, false);
    assert.doesNotMatch(row55.fa, /خوانده نشد/);

    // نمای تخصصی هم همان بازهٔ انتخاب‌شده را دارد
    const exp = buildExpertView(e55, runPatterns(e55), null);
    const expPsa = exp.tests.find((t) => /PSA/.test(t.name));
    assert.equal(expPsa.printed_range, "<3.5");
  }

  // سن ۴۵: همان 3.0 بالاتر از <2.5
  const e45 = run([["PSA", 3.0, "ng/mL", flat]], { age: 45, sex: "M" });
  const row45 = tumorMarkerRows(e45)[0];
  assert.equal(row45.verdict, "above");
  assert.equal(row45.abnormal, true);
  assert.equal(row45.range, "<2.5");

  // مقدار دقیقاً روی مرز: <2.5 در برابر ≤2.5
  assert.equal(tmVerdict(2.5, null, parseTmRange(flat, "M", 45)), "above");
  const flatLe = "40-49 years: ≤2.5 50-59 years: ≤3.5";
  assert.equal(tmVerdict(2.5, null, parseTmRange(flatLe, "M", 45)), "within");

  // سن نامشخص / خارج از پوشش / متن ناقص ⇒ عدم انتخاب حدسی
  assert.equal(tmVerdict(3.0, null, parseTmRange(flat, "M", null)), "unknown");
  assert.equal(parseTmRange(flat, "M", 25).kind, "unreadable");
  assert.equal(parseTmRange("40-49 years: <2.5 50-59 years:", "M", 55).kind, "unreadable");

  // بازهٔ باز تک‌خطی (<40 و >=80)
  const openFlat = "<40 Years : Up to 2.0 40-49 Years : Up to 2.5 50-59 Years : Up to 3.5 >= 80 Years : Up to 7.2";
  assert.equal(tmVerdict(1.9, null, parseTmRange(openFlat, "M", 35)), "within");
  assert.equal(tmVerdict(7.5, null, parseTmRange(openFlat, "M", 84)), "above");

  // قواعد مستقل PSA تام، آزاد و نسبت
  const trio = run([
    ["PSA Total", 3.0, "ng/mL", flat],
    ["Free PSA", 0.6, "ng/mL", ""],
    ["Free PSA Ratio", 20, "%", ">25"],
  ], { age: 55, sex: "M" });
  const trioRows = Object.fromEntries(tumorMarkerRows(trio).map((x) => [x.key, x]));
  assert.equal(trioRows.PSA_TOTAL.verdict, "within");
  assert.equal(trioRows.PSA_FREE.verdict, "noref");
  assert.equal(trioRows.PSA_RATIO.verdict, "below");
});

test("P244-5: لایهٔ مرکزی معادل‌های نگارشی واحدها و حساسیت حروف", () => {
  const cases = [
    ["g/dl", "HGB", "g/dL"],
    ["g/dL", "HGB", "g/dL"],
    ["gr/dL", "HGB", "g/dL"],
    ["mg/dl", "GLU_F", "mg/dL"],
    ["mg/dL", "GLU_F", "mg/dL"],
    ["ng/ml", "PSA_TOTAL", "ng/mL"],
    ["ng/mL", "PSA_TOTAL", "ng/mL"],
    ["µL", null, "µL"],
    ["μL", null, "µL"],
    ["uL", null, "µL"],
    ["µIU/mL", "TSH", "µIU/mL"],
    ["μIU/mL", "TSH", "µIU/mL"],
    ["uIU/mL", "TSH", "µIU/mL"],
    ["10^3/uL", "WBC", "×10³/µL"],
    ["×10³/µL", "WBC", "×10³/µL"],
    ["10^6/uL", "RBC", "×10⁶/µL"],
    ["×10⁶/µL", "RBC", "×10⁶/µL"],
    ["fL", "MCV", "fL"],
    ["fl", "MCV", "fL"],
  ];
  for (const [raw, key, expected] of cases) {
    const res = normalizeUnitDisplay(raw, { testKey: key });
    assert.equal(res.display, expected, `${raw} (${key})`);
    assert.equal(res.raw, raw);
    assert.equal(res.ambiguous, false);
  }

  // fl خارج از زمینهٔ معتبر فمتولیتر مبهم است
  const badFl = normalizeUnitDisplay("fl", { testKey: "HGB" });
  assert.equal(badFl.ambiguous, true);
  assert.equal(badFl.reason, "ambiguous_fl_context");

  // حروف حساس: Mg ≠ mg و M/L ≠ m/L
  assert.equal(normalizeUnitDisplay("Mg/dL", { testKey: "GLU_F" }).ambiguous, true);
  assert.equal(normalizeUnitDisplay("M/L", { testKey: "GLU_F" }).ambiguous, true);
  assert.equal(normalizeUnitDisplay("m/L", { testKey: "GLU_F" }).ambiguous, true);
  assert.equal(unitsOrthographicallyEquivalent("gr/dL", "g/dl", "HGB"), true);
  assert.equal(unitsOrthographicallyEquivalent("Mg/dL", "mg/dL", "GLU_F"), false);
  assert.equal(canonicalUnitForTest("RBC"), "×10⁶/µL");
  assert.equal(canonicalUnitForTest("WBC"), "×10³/µL");

  // مقدار عددی در معادل‌های نگارشی تغییر نمی‌کند
  const eEq = run([["Hb", 15.2, "gr/dL", "13-17"], ["FBS", 92, "mg/dl", "70-100"]], { age: 40, sex: "M" });
  assert.equal(eEq.graded.find((g) => g.test === "HGB").value, 15.2);
  assert.equal(eEq.graded.find((g) => g.test === "GLU_F").value, 92);
  assert.equal(eEq.unitConversions.length, 0);
});

test("P244-6: آستانه‌های تصمیم‌گیری بالینی مستقل از بازه مرجع و دارای منبع", () => {
  const thPrediab = clinicalThresholdsFor("HBA1C", 6.0, { age: 42, sex: "M", knownDiabetes: false });
  assert.equal(thPrediab.length, 1);
  assert.equal(thPrediab[0].unit, "%");
  assert.equal(thPrediab[0].source?.org, "ADA");

  const thDiab = clinicalThresholdsFor("HBA1C", 7.1, { age: 42, sex: "M", knownDiabetes: false });
  assert.equal(thDiab.length, 1);
  assert.match(thDiab[0].purpose, /تأیید/);
  assert.equal(thDiab[0].source?.org, "ADA");

  // برای کودک یا باردار آستانهٔ بزرگسال تولید نشود
  assert.deepEqual(clinicalThresholdsFor("HBA1C", 6.0, { age: 10, sex: "M", knownDiabetes: false }), []);
  assert.deepEqual(clinicalThresholdsFor("HBA1C", 6.0, { age: 30, sex: "F", pregnant: true }), []);

  // رعایت دقیق شمول مرز در bounds/state
  const lt = bounds("<2.5");
  const le = bounds("≤2.5");
  assert.equal(state(2.5, lt), "high");
  assert.equal(state(2.5, le), "within");
});

test("P244-7: عنوان بخش افزایش گلبول‌های قرمز در groups.js و prompt.js و حالت مختلط", () => {
  // صرفاً افزایش Hb/Hct
  const eHigh = run([["Hb", 17.2, "g/dL", "13-17"], ["Hct", 51.5, "%", "39-50"]], { age: 45, sex: "M" });
  const pHigh = runPatterns(eHigh);
  assert.equal(groupTitleFor("anemia", pHigh.findings), "افزایش شاخص‌های گلبول قرمز");
  const promptMsg = buildEnginePrompt(eHigh, pHigh);
  assert.match(promptMsg.content, /افزایش شاخص‌های گلبول قرمز/);
  assert.doesNotMatch(promptMsg.content, /"title":\s*"کم‌خونی و آهن"/);

  // اگر مدل به اشتباه «کم‌خونی و آهن» بنویسد، GroupedText آن را اصلاح می‌کند
  const rendered = new GroupedText(pHigh.findings)
    .fromModel([{ group: "anemia", text: "کم‌خونی و آهن: هموگلوبین بالا دیده شد." }])
    .render();
  assert.doesNotMatch(rendered, /کم‌خونی و آهن/);
  assert.match(rendered, /^افزایش شاخص‌های گلبول قرمز:/);

  // یافته‌های مختلط (افزایش + آهن پایین) ⇒ عنوان خنثی
  const mixedFindings = [
    { rule_id: "erythrocytosis_who_screen", urgency: "routine", must_say: "هموگلوبین بالاست." },
    { rule_id: "iron_low_alone", urgency: "routine", must_say: "آهن پایین است." },
  ];
  assert.equal(groupTitleFor("anemia", mixedFindings), "بررسی شاخص‌های گلبول قرمز");

  // کم‌خونی واقعی همچنان «کم‌خونی و آهن»
  const eAnemia = run([["Hb", 9.8, "g/dL"], ["MCV", 68, "fL"], ["Ferritin", 6, "ng/mL"]], { age: 35, sex: "F" });
  const pAnemia = runPatterns(eAnemia);
  assert.equal(groupTitleFor("anemia", pAnemia.findings), "کم‌خونی و آهن");
});
