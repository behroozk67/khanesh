// ============================================================
// P246 — آزمون‌های رگرسیون برای ۱۶ باگ گزارش ۴۸ ساعتهٔ ۲۱ تا ۲۳ دسامبر ۲۰۲۶
// ============================================================

import test from "node:test";
import assert from "node:assert/strict";

import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineFallbackResult, engineSummary } from "./prompt.js";
import { unitAllowed } from "./unitGuard.js";
import { normalizeUnitDisplay } from "./unitDisplay.js";
import { parseTmRange } from "./tumor_markers.js";
import { explain } from "./referenceContext.js";

const run = (rows, patient = { age: 45, sex: "F" }, opts = {}) =>
  runEngine({
    patient,
    tests: rows.map(([name, value, unit, reference]) => ({
      name,
      value: String(value),
      ...(unit != null ? { unit } : {}),
      ...(reference != null ? { reference } : {}),
    })),
  }, opts);

test("P246-1 (72a9bb7b): BHCG سانسورشدهٔ <10.0 mIU/mL هرگز مثبت یا بارداری اعلام نمی‌شود", () => {
  const e = run(
    [["BHCG", "<10.0", "mIU/mL", "Man and non pregnant Woman : 0 - 10; Suspicion : 10 - 25; Positive > 25"]],
    { age: 45, sex: "F" }
  );
  const p = runPatterns(e);
  const f = p.findings.find((x) => x.pattern === "hcg_result");
  assert.ok(f, "hcg_result باید فعال شود");
  assert.match(f.headline, /منفی/);
  assert.doesNotMatch(f.headline + " " + f.must_say, /مثبت|بارداری سازگار/);
  assert.doesNotMatch((f.warnings ?? []).join(" "), /گزینهٔ بارداری/);

  // مقدار واقعی بالای ۵ (بدون علامت <) همچنان مثبت می‌ماند
  const ePos = run([["BHCG", "12.5", "mIU/mL"]], { age: 30, sex: "F" });
  const pPos = runPatterns(ePos);
  const fPos = pPos.findings.find((x) => x.pattern === "hcg_result");
  assert.match(fPos.headline, /مثبت/);
});

test("P246-2: واحدهای رایج ایران و خطای OCR (mlu/ml، mlu/L، flit، pgr، Micgr/dl، µgr/dL، mm/1st hr) پذیرفته می‌شوند", () => {
  for (const [k, u] of [
    ["HCG", "mlu/ml"], ["HCG", "mlu/mL"], ["TSH", "mlu/L"],
    ["MCV", "flit"], ["MCH", "pgr"], ["PDW", "flit"], ["MPV", "flit"],
    ["T4", "Micgr/dl"], ["T4", "µgr/dL"], ["ESR", "mm/1st hr"],
  ]) {
    assert.equal(unitAllowed(k, u), true, `${k} با واحد ${u} باید پذیرفته شود`);
  }
  assert.equal(normalizeUnitDisplay("flit", "MCV").display, "fL");
  assert.equal(normalizeUnitDisplay("pgr", "MCH").display, "pg");
  assert.equal(normalizeUnitDisplay("mlu/mL", "HCG").display, "mIU/mL");
  assert.equal(normalizeUnitDisplay("mlu/L", "TSH").display, "mIU/L");
  assert.equal(normalizeUnitDisplay("Micgr/dl", "T4").display, "µg/dL");

  // برگهٔ تک‌ردیفی Beta HCG با mlu/ml دیگر به uninterpreted نمی‌افتد
  const eHcg = run([["Beta - HCG titer", "0.30", "mlu/mL", "Negative : < 15"]], { age: 30, sex: "F" });
  assert.equal(eHcg.unmapped.length, 0);
  const fHcg = runPatterns(eHcg).findings.find((x) => x.pattern === "hcg_result");
  assert.ok(fHcg && /منفی/.test(fHcg.headline));
});

test("P246-3: نگارش‌های رایجِ نام آزمایش‌ها و دونقطهٔ انتهایی (:) دیگر به unmapped نمی‌روند", () => {
  const e = run([
    ["Creatinine", "1.06", "mg/dL", "0.7 - 1.3"],
    ["e.G.F.R", "58.8", "mL/min/1.73 m²", ">=60"],
    ["Sodium/[Na+]", "142", "mEq/L", "134-144"],
    ["Potassium/[K+]", "4.1", "mEq/L", "3.5-5.2"],
    ["Platelets (PLT)", "233", "*10^3/µl", "150 - 450"],
    ["Fasting Blood Suger (FBS)", "96", "mg/dl", "70-100"],
    ["Alkaline Phosphatase (Alk)", "180", "IU/L", "64-306"],
    ["25-OH.V.D3", "37", "ng/ml", "30-100"],
    ["Anti TPO Ab", "50.0", "IU/ml", "up to 34"],
    ["Phosphorus.Inorganic", "3.4", "mg/dl", "2.5 - 4.5"],
    ["T3 (ECL/ELFA)", "1.6", "nmol/l", "1.3-3.1"],
    ["Total Bili", "0.9", "mg/dl", "0.1-1.2"],
    ["Zn (Zinc)", "99", "micg/dl", "70-114"],
    ["Transf. Saturation", "53", "%", "Female: 15-50"],
    ["stool H.pylori Ag", "Positive", null, null],
    ["Appearance:", "Semi Turbid", null, null],
    ["Specific gravity:", "1.025", null, null],
    ["Nitrite:", "Neg", null, null],
    ["Blood/Hgb", "Positive (1+)", null, null],
    ["Urine (Culture & Sensitivity) Culture", "No growth bacteria after 24 hrs.", null, null],
    ["NRBCs%", "0.0", "%", null],
  ], { age: 48, sex: "F" });

  assert.deepEqual(e.unmapped, [], `ردیف‌های خوانده‌نشده نباید بمانند: ${e.unmapped.join("، ")}`);
  assert.ok(e.egfrPrinted && e.egfrPrinted.value === 58.8);
  assert.ok(e.graded.some((g) => g.test === "NA"));
  assert.ok(e.graded.some((g) => g.test === "K"));
  assert.ok(e.graded.some((g) => g.test === "PLT"));
  assert.ok(e.graded.some((g) => g.test === "GLU_F"));
  assert.ok(e.graded.some((g) => g.test === "ALP"));
  assert.ok(e.graded.some((g) => g.test === "VIT_D"));
  assert.ok(e.graded.some((g) => g.test === "PHOS"));
  assert.ok(e.graded.some((g) => g.test === "T3"));
  assert.ok(e.graded.some((g) => g.test === "BILI_T"));
  assert.ok(e.graded.some((g) => g.test === "TSAT"));
  assert.ok(!e.noRef.includes("NRBC_PCT"), "NRBC% = 0 نباید هشدار «محدوده مرجع نداریم» بدهد");

  // سایر نگارش‌های ویتامین D، مدفوع چندنوبته و % Free PSA
  const e2 = run([
    ["25-Hydroxy D3", "77.1", "ng/mL", "30-100"],
    ["Phosphorous(Inorganic)", "3.29", "mg/dl", "2.5-4.5"],
    ["Stool exam for H-pylori Ag", "0.21", "Index", "Negative :<0.9; Positive :>=1.1"],
    ["Stool Consistency (1st Specimen)", "Formed", null, null],
    ["Stool Mucus (1st Specimen)", "Not seen", null, null],
    ["Stool Ova of Parasites (1st Specimen)", "Not seen", null, null],
    ["Stool Protozoa cyst (1st Specimen)", "Not seen", null, null],
    ["Stool Color (1st Specimen)", "Brown", null, null],
    ["% Free PSA", "26", "%", null],
    ["Average Glucose (eAG-MPG)", "100", "mg/dL", null],
    ["Albumin -Creatinin Ratio", "2.51", "mg/mmol", "< 2.8"],
    ["Absolute PMN count", "2844", "/uL", null],
    ["Absolute Lymph count", "2584", "/uL", null],
  ], { age: 42, sex: "M" });
  assert.deepEqual(e2.unmapped, [], `ردیف‌های دوم نباید unmapped بمانند: ${e2.unmapped.join("، ")}`);
});

test("P246-4 (99f644d1): نسبت کسری Free PSA/PSA با علامت % اشتباه به ۳۱٪ تبدیل می‌شود نه ۰٫۳٪", () => {
  const e = run([
    ["PSA", "0.942", "ng/mL", "0 - 4"],
    ["Free PSA", "0.295", "ng/mL", "< 1"],
    ["Free PSA/PSA", "0.31", "%", ">0.1 Benign prostate disease; < 0.1"],
  ], { age: 43, sex: "M" });
  const det = buildEngineFallbackResult(e, runPatterns(e));
  assert.match(det.interpretation, /31\.0٪/);
  assert.doesNotMatch(det.interpretation, /حدود 0\.3٪/);
});

test("P246-5 (84373411): بازهٔ سنی تک‌باندی PSA با پیشوند جنس (Male:<60 Years: 0-4) خوانده می‌شود", () => {
  const parsed = parseTmRange("Male:<60 Years: 0-4", "M", 42);
  assert.equal(parsed.kind, "single");
  assert.equal(parsed.bands[0].lo, 0);
  assert.equal(parsed.bands[0].hi, 4);

  const e = run([
    ["Total PSA", "1.29", "ng/mL", "Male:<60 Years: 0-4"],
    ["Free PSA", "0.33", "ng/mL", "Up to 1.5"],
  ], { age: 42, sex: "M" });
  const det = buildEngineFallbackResult(e, runPatterns(e));
  assert.doesNotMatch(det.interpretation, /خوانده نشد/);
  assert.match(det.interpretation, /داخلِ بازهٔ چاپ‌شده/);
});

test("P246-6 (1ccd1cbf, 51f2d3a9, 0bf1ec1d): مقادیر دوبازه‌ای (printedNormal) در فهرست طبیعی‌ها و شمارش Summary تناقض نمی‌سازند", () => {
  // فریتین ۲۹ در زن ۸۲ ساله با کم‌خونی (بازهٔ آزمایشگاه 20-200، آزمایار اپ 30-300)
  const eFer = run([
    ["Hemoglobin", "8.2", "g/dL", "12 - 18"],
    ["MCV", "86.9", "fL", "77 - 99.9"],
    ["Ferritin", "29", "ng/mL", "20 - 200"],
  ], { age: 82, sex: "F" });
  const detFer = buildEngineFallbackResult(eFer, runPatterns(eFer));
  explain(detFer, eFer);
  const normalLineFer = detFer.interpretation.match(/مواردی که.*در محدودهٔ طبیعی‌اند:[^\n]*/)?.[0] ?? "";
  assert.doesNotMatch(normalLineFer, /فریتین/);

  // تری‌گلیسیرید ۱۷۹ (بازهٔ آزمایشگاه 130-200، آزمایار اپ 0-150) + ALT 44
  const eTg = run([
    ["Cholesterol", "138", "mg/dL", "<200"],
    ["Triglycerides", "179", "mg/dL", "130-200"],
    ["HDL", "50", "mg/dL", "40-100"],
    ["LDL", "75", "mg/dL", "<130"],
    ["AST", "30", "U/L", "<37"],
    ["ALT", "44", "U/L", "<41"],
  ], { age: 65, sex: "M" });
  const pTg = runPatterns(eTg);
  const detTg = buildEngineFallbackResult(eTg, pTg);
  const sumTg = engineSummary(eTg, pTg);
  const normalLineTg = detTg.interpretation.match(/مواردی که.*در محدودهٔ طبیعی‌اند:[^\n]*/)?.[0] ?? "";
  assert.doesNotMatch(normalLineTg, /تری‌گلیسیرید/);
  assert.match(sumTg, /۴ از ۶/);

  // هموگلوبین ۱۵٫۱ در کودک ۹ ساله (بازهٔ چاپی 12-16، سنی 11.5-14)
  const ePed = run([
    ["RBC", "5.33", "10^6/uL", "4.1-5.1"],
    ["Hemoglobin", "15.1", "g/dL", "12-16"],
    ["Hematocrit", "45.3", "%", "35-45"],
  ], { age: 9, sex: "F" });
  const detPed = buildEngineFallbackResult(ePed, runPatterns(ePed));
  assert.doesNotMatch(detPed.interpretation, /هموگلوبین 15\.1 و در محدودهٔ طبیعی است/);
  assert.doesNotMatch(detPed.interpretation, /مواردی که برای سنِ کودک در محدودهٔ طبیعی‌اند:.*هموگلوبین/);
});

test("P246-7 (72a9bb7b): بازهٔ مرزی URINE_RBC = 1-3 با خون منفی لحن مرزی می‌گیرد و ارجاع اورولوژی/سونوگرافی نمی‌دهد", () => {
  const e = run([
    ["Color", "Yellow"],
    ["Blood", "Negative"],
    ["WBC", "0-2"],
    ["RBC", "1-3"],
  ], { age: 45, sex: "F" });
  const f = runPatterns(e).findings.find((x) => x.pattern === "persistent_microhematuria");
  assert.ok(f);
  assert.match(f.must_say, /1-3/);
  assert.doesNotMatch(f.action, /اورولوژی/);
  assert.ok(!f.suggest.some((s) => /سونوگرافی/.test(s)));
});

test("P246-8 (fb32bf57, 213ede55, 62212496, 99f644d1): جلوگیری از ادعای نادرست eAG، توصیهٔ تکراری HbA1c/کشت ادرار، و نبود توصیهٔ کلیوی در eGFR 45.1", () => {
  // eAG وقتی HbA1c با واحد اشتباه روی برگه هست
  const eEag = run([
    ["Hb A1C", "6.5", "µmol/L", "<5.7"],
    ["Estimated Average Glucose", "140", "mg/dL", "<117"],
  ], { age: 58, sex: "F" });
  const detEag = buildEngineFallbackResult(eEag, runPatterns(eEag));
  assert.doesNotMatch(detEag.interpretation, /خودِ HbA1c روی این برگه نیامده/);
  assert.match(detEag.interpretation, /به‌علت ابهام در واحد تفسیر نشد/);

  // بیمار دیابتی با HbA1c 5.0 روی همین برگه نباید دوباره HbA1c بخواهد
  const eDm = run([
    ["Fasting Blood Glucose", "110", "mg/dL", "70-100"],
    ["Hemoglobin A1c", "5.0", "%", "3-6.5"],
  ], { age: 45, sex: "F", conditions: ["دیابت"] });
  const detDm = buildEngineFallbackResult(eDm, runPatterns(eDm));
  assert.ok(!detDm.general_recommendations.some((r) => /HbA1c/.test(r)));

  // eGFR = 45.1 توصیهٔ تکرار کراتینین/eGFR و ACR دارد
  const eCk = run([
    ["Creatinine", "1.3", "mg/dL", "0.7-1.4"],
    ["eGFR", "45.1", "ml/min/1.73 m2", ">60(MDRD)"],
  ], { age: 47, sex: "M" });
  const detCk = buildEngineFallbackResult(eCk, runPatterns(eCk));
  assert.ok(detCk.general_recommendations.some((r) => /کراتینین و eGFR/.test(r)));

  // کشت ادرار منفی روی برگه توصیهٔ تکراری کشت ادرار را حذف می‌کند
  const eUc = run([
    ["Color", "Yellow"],
    ["Specific Gravity", "1.023"],
    ["Nitrite", "Neg"],
    ["Blood", "Positive(+)"],
    ["RBC", "8-10"],
    ["Culture results", "NO Bacteria Growth after 24 hrs"],
  ], { age: 43, sex: "M" });
  const detUc = buildEngineFallbackResult(eUc, runPatterns(eUc));
  assert.ok(!detUc.general_recommendations.some((r) => /کشت ادرار/.test(r)));
});

test("P246-9 (e9a7b1c5, 6b49fd7d, 99f644d1): اصلاح پرانتز تودرتوی BUN، بازهٔ TSAT و لحن مرزی منیزیم داخل بازهٔ چاپی", () => {
  const eBun = run([["BUN", "5.3", "mg/dL", "9.8 - 20"]], { age: 58, sex: "F" });
  const fBun = runPatterns(eBun).findings.find((x) => x.pattern === "urea_low");
  assert.ok(fBun);
  assert.doesNotMatch(fBun.headline, /\([^)]*\(/, "پرانتز تودرتو نباید در تیتر باشد");

  const eTsat = run([["Transferrin saturation", "54", "%", "Female: 15-50"]], { age: 22, sex: "F" });
  const fTsat = runPatterns(eTsat).findings.find((x) => x.pattern === "iron_markers_high");
  assert.ok(fTsat);
  assert.doesNotMatch(fTsat.must_say, /داخلِ محدودهٔ آزمایشگاه \(20–55\)/);

  const eMg = run([["Magnesium", "2.3", "mg/dL", "1.8 - 2.6"]], { age: 43, sex: "M" });
  const fMg = runPatterns(eMg).findings.find((x) => x.pattern === "hypermagnesemia");
  assert.ok(fMg);
  assert.match(fMg.must_say, /داخلِ بازهٔ چاپ‌شدهٔ آزمایشگاه/);
});
