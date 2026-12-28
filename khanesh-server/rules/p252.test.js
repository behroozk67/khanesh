import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine, detectShiftedDiffRowIndices } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { isolateUnreliableRows } from "./rowIsolation.js";
import { buildEngineRecommendations, condenseRecommendations } from "./prompt.js";
import { parseTmRange, tmVerdict } from "./tumor_markers.js";
import { unitAllowed } from "./unitGuard.js";
import { supplement } from "./supplement.js";
import { reviewJob } from "../scripts/review-checks.mjs";

const run = (patient, tests) => {
  const e = runEngine({ patient, tests });
  const p = runPatterns(e);
  return { e, p, ids: p.findings.map((f) => f.rule_id) };
};

test("P252-1 (5a8f1db8): صفحهٔ ترکیبی ادرار+مدفوع — ردیف RBC/Pus مدفوع نباید هماچوری ادرار را رونویسی یا پنهان کند", () => {
  const tests = [
    { name: "Color", value: "Yellow", unit: "", _page: 1 },
    { name: "Appearance", value: "Clear", unit: "", _page: 1 },
    { name: "Specific Gravity", value: "1.025", unit: "", _page: 1 },
    { name: "PH", value: "5.0", unit: "", _page: 1 },
    { name: "Protein", value: "Negative", unit: "", _page: 1 },
    { name: "Blood/Hb", value: "Trace", unit: "", _page: 1 },
    { name: "Nitrit", value: "Negative", unit: "", _page: 1 },
    { name: "WBC", value: "2-5", unit: "/hpf", _page: 1 },
    { name: "RBC", value: "5-10", unit: "/hpf", _page: 1 },
    { name: "Ep.Cells", value: "5-20", unit: "/lpf", _page: 1 },
    { name: "Mucus Threads", value: "Not Seen", unit: "/lpf", _page: 1 },
    // آغاز بخش مدفوع روی همان صفحه (بدون فیلد section در OCR)
    { name: "Occult Blood", value: "Negative", unit: "", _page: 1 },
    { name: "Consistency", value: "Soft", unit: "", _page: 1 },
    { name: "Ova Of Parasits", value: "Not Seen", unit: "", _page: 1 },
    { name: "Protozoa troph", value: "Not Seen", unit: "", _page: 1 },
    { name: "Protozoa Cyst", value: "Not Seen", unit: "", _page: 1 },
    { name: "Pus cells", value: "Not Seen", unit: "", _page: 1 },
    { name: "RBC", value: "Not Seen", unit: "", _page: 1 },
  ];
  const { e, p, ids } = run({ sex: "M", age: 50 }, tests);
  assert.ok(ids.includes("hematuria_pattern"), `هماچوری باید فعال شود؛ الگوها: ${ids}`);
  assert.equal(p.overall_urgency, "this_week");
  assert.equal(e.qual["Urine RBC"], "5-10");
  assert.equal(e.qual["Urine Blood"], "Trace");
  assert.ok(!e.unmapped.includes("Ova Of Parasits"));
  assert.ok(!e.unmapped.includes("Protozoa troph"));
  assert.ok(!e.unmapped.includes("RBC"), "RBC: Not Seen مدفوع نباید در unread برود");
  assert.ok(!e.unmapped.includes("Pus cells"), "Pus cells: Not Seen مدفوع نباید در unread برود");

  // گارد منفی (کلاس N25): اگر در بخش مدفوع RBC مثبت (5-10) باشد و ادرار منفی باشد، هرگز نباید هماچوری ادراری بسازد
  const stoolPos = run({ sex: "M", age: 50 }, [
    { name: "Specific Gravity", value: "1.020", unit: "", _page: 1 },
    { name: "Nitrite", value: "Negative", unit: "", _page: 1 },
    { name: "Blood/Hb", value: "Negative", unit: "", _page: 1 },
    { name: "RBC", value: "0-1", unit: "/hpf", _page: 1 },
    { name: "Occult Blood", value: "Negative", unit: "", _page: 1 },
    { name: "Consistency", value: "Soft", unit: "", _page: 1 },
    { name: "RBC", value: "5-10", unit: "/hpf", _page: 1 },
  ]);
  assert.ok(!stoolPos.ids.includes("hematuria_pattern"), "RBC مثبتِ بخش مدفوع نباید هماچوری ادراری بسازد");
  assert.ok(stoolPos.e.unmapped.includes("RBC"), "RBC مثبتِ مدفوع باید در unmapped بماند تا پنهان نشود");

  // گارد بازبینی: اگر CBC پس از بخش مدفوع روی همان صفحه بیاید، ردیف‌های واحددارِ خون همچنان باید درجه‌بندی شوند
  const stoolThenCbc = run({ sex: "M", age: 40 }, [
    { name: "Specific Gravity", value: "1.020", unit: "", _page: 1 },
    { name: "Nitrite", value: "Negative", unit: "", _page: 1 },
    { name: "Occult Blood", value: "Negative", unit: "", _page: 1 },
    { name: "Consistency", value: "Soft", unit: "", _page: 1 },
    { name: "W.B.C", value: "7.4", unit: "10^3/uL", reference: "4.5-11", _page: 1 },
    { name: "R.B.C", value: "4.9", unit: "10^6/uL", reference: "4.5-5.9", _page: 1 },
  ]);
  assert.equal(stoolThenCbc.e.graded.find((g) => g.test === "WBC")?.value, 7.4);
  assert.equal(stoolThenCbc.e.graded.find((g) => g.test === "RBC")?.value, 4.9);
});

test("P252-2 (89126db4): تشخیص شیفت ستون بازهٔ مرجع در بلوک شمارش افتراقی CBC (# و ٪) و بازگشت به بازهٔ موتور", () => {
  const tests = [
    { name: "WBC", value: "7.40", unit: "x10^3/µL", reference: "4.5-11" },
    { name: "Neutrophils #", value: "4.00", unit: "x10^3/µL", reference: "1.8-7.7; > 21 years: 0.8-4.8" },
    { name: "Lymphocytes #", value: "2.50", unit: "x10^3/µL", reference: "0.2-0.9" },
    { name: "Monocytes #", value: "0.80", unit: "x10^3/µL", reference: "0.0-0.8" },
    { name: "Eosinophils #", value: "0.10", unit: "x10^3/µL", reference: "0-0.1" },
    { name: "Basophils #", value: "0.00", unit: "x10^3/µL", reference: "" },
    { name: "Neutrophil%", value: "54.4", unit: "%", reference: "35-80; > 20 years: 18-44" },
    { name: "Lymphocyte%", value: "33.5", unit: "%", reference: "4.1-12.4" },
    { name: "Monocyte%", value: "11.1", unit: "%", reference: "0.4-6.7" },
    { name: "Eosinophil%", value: "0.90", unit: "%", reference: "0.1-1.4" },
    { name: "Basophil%", value: "0.10", unit: "%", reference: "" },
  ];
  const shifted = detectShiftedDiffRowIndices(tests);
  assert.ok(shifted.has(1) && shifted.has(2) && shifted.has(3) && shifted.has(4), `ردیف‌های # شیفت‌خورده: ${[...shifted]}`);
  assert.ok(shifted.has(6) && shifted.has(7) && shifted.has(8) && shifted.has(9), `ردیف‌های ٪ شیفت‌خورده: ${[...shifted]}`);

  const { e, ids } = run({ sex: "F", age: 30 }, tests);
  const ly = e.graded.find((g) => g.test === "LYMPH_ABS");
  assert.equal(ly?.abnormal, false, `لنفوسیت ۲۵۰۰ باید طبیعی باشد نه ${JSON.stringify(ly)}`);
  assert.equal(ly?.range, "1000–4800");
  assert.ok(!ids.includes("mild_lymphocytosis_range_only"), "لنفوسیت طبیعی با بازهٔ شیفت‌خورده نباید الگوی لنفوسیتوز بگیرد");

  // گارد مثبت: بازهٔ واقعی آزمایشگاه (۱–۲٫۸) برای لنفوسیت ۳٫۳ همچنان حفظ می‌شود (P245)
  const realMild = run({ sex: "M", age: 40 }, [
    { name: "WBC", value: "7.0", unit: "10^3/µL", reference: "4-11" },
    { name: "Lymphocytes #", value: "3.3", unit: "10^3/µL", reference: "1.0-2.8" },
  ]);
  assert.ok(realMild.ids.includes("mild_lymphocytosis_range_only"));
});

test("P252-3 (0045449d, 37cd815e, c909739a): پذیرش کلاسی واحدهای Lit/flt/Milion/mici/1000-Unit با حفظ رد واحدهای نامعتبر", () => {
  // پذیرش واحدهای معتبر و هم‌مقیاس در سراسر خانواده‌ها
  assert.equal(unitAllowed("TSH", "mIU/Lit"), true);
  assert.equal(unitAllowed("TSH", "mIU/Liter"), true);
  assert.equal(unitAllowed("MPV", "flt"), true);
  assert.equal(unitAllowed("PDW", "flt"), true);
  assert.equal(unitAllowed("MCV", "f.L"), true);
  assert.equal(unitAllowed("RBC", "Milion/uL"), true);
  assert.equal(unitAllowed("RBC", "x million/m"), true);
  assert.equal(unitAllowed("WBC", "x1000/mici"), true);
  assert.equal(unitAllowed("PLT", "x1000/mici"), true);
  assert.equal(unitAllowed("PLT", "1000/Unit"), true);

  // گارد منفی: واحدهای واقعاً ناسازگار همچنان رد می‌شوند
  assert.equal(unitAllowed("FSH", "ng/mL"), false);
  assert.equal(unitAllowed("PDW", "mcg/L"), false);
  assert.equal(unitAllowed("RDW_SD", "%"), false);
  assert.equal(unitAllowed("PLT", "mg/dL"), false);

  // بازتولید c909739a: Platelete Count 125 1000/Unit + RBC 5.43 Milion/uL + Pus Negative
  const { e, ids } = run({ sex: "M", age: 43 }, [
    { name: "W.B.C", value: "5600", unit: "/uL", reference: "4000 - 10000" },
    { name: "R.B.C", value: "5.43", unit: "Milion/uL", reference: "4.5 - 6.3" },
    { name: "Platelete Count", value: "125", unit: "1000/Unit", reference: "150 - 400" },
    { name: "Specific Gravity", value: "1.020", unit: "" },
    { name: "Nitrite", value: "Negative", unit: "" },
    { name: "Pus", value: "Negative", unit: "" },
  ]);
  assert.equal(e.graded.find((g) => g.test === "PLT")?.value, 125);
  assert.equal(e.graded.find((g) => g.test === "PLT")?.abnormal, true);
  assert.equal(e.graded.find((g) => g.test === "RBC")?.value, 5.43);
  assert.ok(ids.includes("thrombocytopenia"), `ترومبوسیتوپنی ۱۲۵ باید فعال شود؛ الگوها: ${ids}`);
  assert.deepEqual(e.unmapped, []);

  // بازتولید 37cd815e: x1000/mici و x million/m نباید WBC/RBC/PLT را حذف کنند
  const cbc = run({ sex: "M", age: 54 }, [
    { name: "W.B.C", value: "8.7", unit: "x1000/mici", reference: "4.4-11" },
    { name: "R.B.C", value: "5.75", unit: "x million/m", reference: "4.5-5.9" },
    { name: "Platelets", value: "207", unit: "x1000/mici", reference: "150-450" },
    { name: "Neutrophils", value: "65", unit: "%" },
    { name: "Lymphocyte", value: "30", unit: "%" },
  ]);
  assert.equal(cbc.e.graded.find((g) => g.test === "WBC")?.value, 8.7);
  assert.equal(cbc.e.graded.find((g) => g.test === "RBC")?.value, 5.75);
  assert.equal(cbc.e.graded.find((g) => g.test === "PLT")?.value, 207);
  assert.ok(!cbc.ids.includes("differential_without_wbc"));
});

test("P252-4: differential_without_wbc وقتی WBC به‌خاطر واحد نامعتبر ایزوله شده ادعای «WBC نیست» نمی‌کند", () => {
  const input = {
    patient: { sex: "M", age: 50 },
    tests: [
      { name: "W.B.C", value: "8.7", unit: "mg/dL", reference: "4.4-11" },
      { name: "Hemoglobin", value: "14.5", unit: "g/dL", reference: "13-17" },
      { name: "Neutrophils", value: "65", unit: "%" },
      { name: "Lymphocytes", value: "30", unit: "%" },
    ],
  };
  const e0 = runEngine(input, { diagnostics: true });
  const p0 = runPatterns(e0);
  const iso = isolateUnreliableRows(input, e0, p0);
  assert.ok(iso && !iso.blocked);
  const f = iso.patterns.findings.find((x) => x.rule_id === "differential_without_wbc");
  assert.ok(f);
  assert.match(f.headline, /قابلِ تفسیر نبود/);
  assert.doesNotMatch(f.headline, /WBC\) نیست/);
  assert.deepEqual(f.suggest, []);
});

test("P252-5 (5a8f1db8, 2061453a, ad151ed5, aecdc0f4): نگاشت کلاسی ESR/T4/نسبت‌های پرانتزی/پنل روماتیسم/Wright و بازهٔ سنی Adult male Free PSA", () => {
  // ESR طولانی، Thyroxine (T4)، نسبت‌های داخل پرانتز
  const bio = run({ sex: "M", age: 50 }, [
    { name: "Erythrocyte Sedimentation Rate(ESR 1 hrs)", value: "21", unit: "mm/h", reference: "Up to 20" },
    { name: "Thyroxine (T4)", value: "5.71", unit: "µg/dL", reference: "4.87 - 11.72" },
    { name: "Cholesterol", value: "199", unit: "mg/dL", reference: "<200" },
    { name: "HDL", value: "40", unit: "mg/dL", reference: "40-60" },
    { name: "LDL", value: "125", unit: "mg/dL", reference: "<130" },
    { name: "Risk Factor (T.Chol/HDL.)", value: "4.97", unit: "Ratio" },
    { name: "Atherogenic Index (LDL/HDL.)", value: "3.12", unit: "Ratio" },
  ]);
  assert.equal(bio.e.graded.find((g) => g.test === "ESR")?.value, 21);
  assert.equal(bio.e.graded.find((g) => g.test === "T4")?.value, 5.71);
  assert.deepEqual(bio.e.unmapped, []);

  // گارد منفی: «Thyroxine» تنها (بدون Total یا T4) همچنان unmapped می‌ماند
  const bareThy = run({ sex: "F", age: 30 }, [{ name: "Thyroxine", value: "7.5", unit: "µg/dL" }]);
  assert.ok(bareThy.e.unmapped.includes("Thyroxine"));

  // پنل روماتیسم 2061453a
  const rheum = run({ sex: "F", age: 54 }, [
    { name: "SSA(Ro) Ab", value: "2.4", unit: "U/mL", reference: "Negative: <18; positive:=>18" },
    { name: "SSB(La) Ab", value: "1.9", unit: "U/mL", reference: "Negative: <18; positive:=>18" },
    { name: "Lupus anti coagulant IgG", value: "39.8", unit: "Sec", reference: "31 - 44" },
    { name: "Anti .centromer (Im.Blot)", value: "Negative Titer", unit: "", reference: "Negative :<1/80" },
  ]);
  assert.equal(rheum.e.unmapped.length, 0, `نباید unread بماند: ${rheum.e.unmapped}`);
  assert.ok(rheum.e.ungraded?.ANTI_RO && rheum.e.ungraded?.ANTI_LA && rheum.e.ungraded?.LUPUS_AC);

  // گارد منفی: «Ro» و «La» برهنه نباید به ANTI_RO/ANTI_LA نگاشت شوند
  const bareRoLa = run({ sex: "F", age: 30 }, [
    { name: "Ro", value: "Negative", unit: "" },
    { name: "La", value: "Negative", unit: "" },
  ]);
  assert.deepEqual(bareRoLa.e.unmapped.sort(), ["La", "Ro"]);

  // Wright Agglutination Test
  const wright = run({ sex: "M", age: 38 }, [
    { name: "Wright Agglutination Test", value: "1/40 Titer", unit: "", reference: "Negative: 1/20 Or 1/40; Positive: 1/80 Or More" },
  ]);
  assert.equal(wright.e.graded.find((g) => g.test === "WRIGHT")?.value, 40);

  // Free PSA با پیشوند «Adult male:;»
  const ref = "Adult male:; 20-40 Years : Up to 0.37; 41-50 Years: Up to 0.45; 51-60 Years: Up to 0.58; >61 Years: Up to 1.1";
  const parsed = parseTmRange(ref, "M", 47);
  assert.equal(parsed.kind, "single");
  assert.equal(tmVerdict(0.39, null, parsed), "within");
  assert.equal(tmVerdict(0.50, null, parsed), "above");
});

test("P252-6 (0045449d, 5a8f1db8, 1c0660a3): متن بارداری، تکمیل تیترهای خودایمنی، یکتاسازی توصیه‌ها، supplement و HLA-DR در review-checks", () => {
  // خانم باردار هفته ۲۵: TSH با mIU/Lit خوانده می‌شود، WBC/آهن زمینهٔ بارداری دارند، RBC بدون Hct از هماتوکریت حرف نمی‌زند، هشدار آهن یک‌بار است
  const preg = run({ sex: "F", age: 38, pregnant: true, gestWeeks: 25 }, [
    { name: "TSH (ECL)", value: "2.4", unit: "mIU/Lit", reference: "0.3-5.2" },
    { name: "W.B.C", value: "11.33", unit: "10^3/uL", reference: "3.9-11.1" },
    { name: "R.B.C", value: "3.69", unit: "10^6/uL", reference: "3.9-5.1" },
    { name: "Hemoglobin", value: "11.8", unit: "g/dL", reference: "11.8-15.5" },
    { name: "Hematocrit", value: "35.8", unit: "%", reference: "35-46" },
    { name: "Ferritin", value: "10", unit: "ng/mL", reference: "10-100" },
    { name: "Specific Gravity", value: "1.025", unit: "" },
    { name: "Nitrite", value: "Negative", unit: "" },
    { name: "Sperm", value: "Negative", unit: "" },
  ]);
  assert.equal(preg.e.graded.find((g) => g.test === "TSH")?.value, 2.4);
  assert.ok(!preg.e.unmapped.includes("Sperm"));
  assert.match(preg.p.findings.find((f) => f.rule_id === "leukocytosis")?.must_say ?? "", /بارداری.*فیزیولوژیک/);
  assert.match(preg.p.findings.find((f) => f.rule_id === "iron_deficiency_panel")?.must_say ?? "", /بارداری/);
  assert.doesNotMatch(preg.p.findings.find((f) => f.rule_id === "low_rbc_hct_without_anemia")?.must_say ?? "", /هماتوکریت درصد/);
  const recs = condenseRecommendations(buildEngineRecommendations(preg.p, preg.e));
  assert.equal(recs.filter((r) => /(?:قرصِ?\s*آهن|مکملِ?\s*آهن)/.test(r) && /شروع نکنید/.test(r)).length, 1);

  // تیتر کامل gi_stool_result و یکتاسازی توصیهٔ نمونهٔ وسط ادرار
  const gi = run({ sex: "M", age: 50 }, [
    { name: "Occult Blood", value: "Negative", unit: "" },
    { name: "Specific Gravity", value: "1.020", unit: "" },
    { name: "Nitrite", value: "Negative", unit: "" },
    { name: "Ep.Cells", value: "5-20", unit: "/lpf" },
  ]);
  assert.match(gi.p.findings.find((f) => f.rule_id === "gi_stool_result")?.headline ?? "", /منفی یا در محدودهٔ چاپ‌شده است/);
  const giRecs = condenseRecommendations(buildEngineRecommendations(gi.p, gi.e));
  assert.equal(giRecs.filter((r) => /نمونهٔ?\s*وسطِ?\s*ادرار/.test(r)).length, 1);

  // supplement روی برگهٔ تفسیرنشده جملهٔ متناقض اضافه نمی‌کند
  const out = { summary: "این برگه تفسیر نشد. این به معنای «طبیعی» بودن نتایج نیست.", interpretation: "هیچ‌یک قابل تفسیر نبود." };
  supplement(out, { tests: [{ name: "CD34", value: "Neg" }] }, { empty: [1] });
  assert.equal(out.summary, "این برگه تفسیر نشد. این به معنای «طبیعی» بودن نتایج نیست.");

  // review-checks.mjs نباید HLA-DR را به‌خاطر \bdr\b حذف کند ولی Dr. Ahmad همچنان فیلتر می‌شود
  const rj = reviewJob({
    id: "test-hladr", status: "completed", updated_at: "2026-12-28 00:00:00",
    result_json: JSON.stringify({
      summary: "x", interpretation: "y",
      extracted_tests: [
        { test: "HLA-DR", value: "Neg", reference: "—" },
        { test: "Dr. Ahmad", value: "123", reference: "—" },
      ],
    }),
  });
  assert.deepEqual(rj.sheet.map((s) => s.test), ["HLA-DR"]);
});
