// P241 — رگرسیونِ باگ‌های گزارش ۲۴ ساعتهٔ ۲۰۲۶-۱۲-۱۸ (کدهای bb38d291، 28ac0e52، 2a599e27، 31098cca، 7335bc15، 9c3d5f55)
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, condenseRecommendations, buildEngineRecommendations } from "./prompt.js";
import { normalRangeParagraph } from "./printed.js";

const evalCase = (patient, tests) => {
  const e = runEngine({ patient, tests });
  const p = runPatterns(e);
  return { e, p, find: (id) => p.findings.find((f) => f.rule_id === id || f.pattern === id) };
};

test("P241-1 (bb38d291): T3 0.7 ng/mL در بازهٔ چاپی 0.5-2.1 طبیعی است و کم‌کاری/FT4 نمی‌سازد", () => {
  const { e, p, find } = evalCase({ sex: "مرد", age: "36" }, [
    { name: "T3", value: "0.7", unit: "ng/mL", reference: "0.5 - 2.1" },
    { name: "T4", value: "7.4", unit: "micg/dL", reference: "4.5 - 12.5" },
    { name: "T.S.H", value: "1.6", unit: "miciU/ml", reference: "0.35 - 4.5" },
  ]);
  const t3 = e.graded.find((g) => g.test === "T3");
  assert.equal(t3.abnormal, false);
  assert.equal(t3.printedNormal, true);
  assert.equal(find("thyroid"), undefined);
  assert.equal(p.overall_urgency, "none");
});

test("P241-2 (28ac0e52): HbA1c 5.7 با بازهٔ 0-6.4 و LDL 156 با بازهٔ 0-160 به «طبیعی» نمی‌روند", () => {
  const { e, p, find } = evalCase({ sex: "زن", age: "52" }, [
    { name: "FBS", value: "86", unit: "mg/dL", reference: "70 - 99" },
    { name: "Hb A1C (HPLC)", value: "5.7", unit: "%", reference: "0 - 6.4" },
    { name: "Cholesterol", value: "233", unit: "mg/dL", reference: "125 - 200" },
    { name: "Triglycerides", value: "227", unit: "mg/dL", reference: "40 - 150" },
    { name: "HDL Cholesterol", value: "32", unit: "mg/dL", reference: "40 - 60" },
    { name: "LDL Cholesterol", value: "156", unit: "mg/dL", reference: "0 - 160\nAcceptable: <130\nBorderline: 130-159\nHigh: >= 160" },
  ]);
  assert.equal(e.graded.find((g) => g.test === "HBA1C").abnormal, true);
  assert.equal(e.graded.find((g) => g.test === "LDL").abnormal, true);
  assert.match(find("lipid_profile").must_say, /LDL.*156/);
  const normalLine = normalRangeParagraph(e);
  assert.doesNotMatch(normalLine, /HbA1c/);
  assert.doesNotMatch(normalLine, /LDL/);
});

test("P241-3 (28ac0e52): بیلی‌روبین مستقیم 0.74 کنار تام 2.76 (۲۷٪) به ژیلبرِ خالص نسبت داده نمی‌شود", () => {
  const { find } = evalCase({ sex: "زن", age: "52" }, [
    { name: "AST (SGOT)", value: "21", unit: "U/L", reference: "1 - 40" },
    { name: "ALT (SGPT)", value: "20", unit: "U/L", reference: "1 - 40" },
    { name: "Total Bilirubin", value: "2.76", unit: "mg/dL", reference: "0.1 - 1.3" },
    { name: "Direct Bilirubin", value: "0.74", unit: "mg/dL", reference: "0 - 0.4" },
  ]);
  const f = find("bilirubin_pattern");
  assert.ok(f);
  assert.match(f.must_say, /بیلی‌روبین مستقیم.*0\.74/);
  assert.match(f.must_say, /صرفاً به سندرم ژیلبر نسبت داد/);
  assert.equal(f.urgency, "this_week");
});

test("P241-4 (2a599e27): Basophil # = 0 با بازهٔ چاپی 0.01-0.08 طبیعی است و unexplained_abnormal نمی‌سازد", () => {
  const { e, find } = evalCase({ sex: "مرد", age: "70" }, [
    { name: "WBC", value: "7.14", unit: "10^3/µL", reference: "4.0 - 9.6" },
    { name: "Basophil", value: "0.0", unit: "%" },
    { name: "Basophil #", value: "0", unit: "10^3/µL", reference: "0.01 - 0.08" },
  ]);
  const baso = e.graded.find((g) => g.test === "BASO_ABS");
  assert.equal(baso.abnormal, false);
  assert.equal(baso.range, "0–80");
  assert.equal(find("unexplained_abnormal"), undefined);
});

test("P241-5 (31098cca): کلسیمِ 9.2 + آلبومین 3.0 (اصلاح‌شده 10.3) داخل بازهٔ چاپی 8.4-10.5 هیپرکلسمی نمی‌زند", () => {
  const { e, find } = evalCase({ sex: "مرد", age: "70" }, [
    { name: "Calcium", value: "9.2", unit: "mg/dL", reference: "8.4 - 10.5" },
    { name: "Serum Albumin", value: "3.0", unit: "g/dL", reference: "3.5 - 5.2" },
  ]);
  const ca = e.graded.find((g) => g.test === "CA");
  assert.equal(ca.abnormal, false);
  assert.equal(ca.printedNormal, true);
  assert.equal(find("calcium_abnormal"), undefined);
});

test("P241-6 (bb38d291): رویِ 70 با بازهٔ چندخطیِ مردان 72.6-127 پایین خوانده می‌شود، نه طبیعی", () => {
  const { find } = evalCase({ sex: "مرد", age: "36" }, [
    { name: "Zn", value: "70", unit: "micg/dl", reference: "Newborn:49.5-99.7\nChildren:63.8-110\nWomen:70.0-114\nmen:72.6-127" },
  ]);
  const f = find("zinc_status");
  assert.ok(f);
  assert.equal(f.pattern, "zinc_low");
  assert.match(f.must_say, /72\.6–127/);
});

test("P241-7 (7335bc15): خلاصه با PSA طبیعی و FBS 100 فقط ۱ مورد جزئی می‌شمارد نه ۲ مورد", () => {
  const { e, p } = evalCase({ sex: "مرد", age: "47" }, [
    { name: "W.B.C", value: "5.39", unit: "x 1000/µL", reference: "4-11" },
    { name: "R.B.C", value: "5.26", unit: "Mil/µL", reference: "4.50-6.50" },
    { name: "Hb", value: "16.40", unit: "gm/dl", reference: "13.5-17.5" },
    { name: "Hct", value: "48.50", unit: "%", reference: "40-52" },
    { name: "Platelet", value: "230", unit: "x 1000/µL", reference: "150-400" },
    { name: "Fasting Blood Sugar", value: "100", unit: "mg/dL", reference: "70 - 110" },
    { name: "Creatinine", value: "0.95", unit: "mg/dL", reference: "0.4 - 1.4" },
    { name: "eGFR", value: "95" },
    { name: "PSA", value: "0.40", unit: "ng/mL", reference: "Up to 4.0" },
    { name: "Free PSA", value: "0.20", unit: "ng/mL", reference: "Up to 0.9" },
    { name: "Free PSA/PSA", value: "0.5", unit: "Ratio" },
  ]);
  assert.deepEqual(e.unmapped, []);
  const sum = engineSummary(e, p);
  assert.match(sum, /۱ موردِ جزئی/);
  assert.doesNotMatch(sum, /۲ موردِ جزئی/);
  const psa = p.findings.find((f) => f.rule_id === "psa_result");
  assert.match(psa.must_say, /50\.0٪/);
  assert.doesNotMatch(psa.must_say, /0\.5٪/);
});

test("P241-8 (bb38d291 & 9c3d5f55): Hematocrite، Proteins، Blood/Hb (+++)، Specimen و جملهٔ پیوری/توصیهٔ تکرار", () => {
  const r1 = evalCase({ sex: "مرد", age: "36" }, [
    { name: "Hemoglobin", value: "14.3", unit: "g/dL", reference: "13.2 - 16.6" },
    { name: "Hematocrite", value: "42.0", unit: "%", reference: "38.3 - 48.6" },
    { name: "Urine Analysis", value: "-" },
    { name: "Sp. Gravity", value: "1.030" },
    { name: "Nitrite", value: "Negative" },
    { name: "Proteins", value: "Negative" },
    { name: "Glucose", value: "Negative" },
  ]);
  assert.ok(r1.e.graded.find((g) => g.test === "HCT"));
  assert.equal(r1.e.qual["Urine Protein"], "Negative");
  assert.deepEqual(r1.e.unmapped, []);

  const r2 = evalCase({ sex: "مرد", age: "47" }, [
    { name: "Fasting Blood Sugar", value: "100", unit: "mg/dL", reference: "70 - 110" },
    { name: "Creatinine", value: "0.95", unit: "mg/dL", reference: "0.4 - 1.4" },
    { name: "eGFR", value: "95" },
    { name: "Sp.Gravity", value: "1.027" },
    { name: "Protein", value: "Trace" },
    { name: "Blood/Hb", value: "(+++)" },
    { name: "Nitrite", value: "Negative" },
    { name: "WBC/hpf", value: "8-10" },
    { name: "R.B.C/hpf", value: "20-25" },
    { name: "Specimen", value: "Urine Culture" },
    { name: "Culture", value: "No growth." },
  ]);
  assert.deepEqual(r2.e.unmapped, []);
  assert.equal(r2.e.qual["Urine Blood"], "(+++)");
  const pyuria = r2.find("urine_pyuria_alone");
  assert.ok(pyuria);
  assert.match(pyuria.must_say, /لکوسیت‌استراز روی برگه نیست/);
  const recs = condenseRecommendations(buildEngineRecommendations(r2.p, r2.e));
  assert.ok(recs.every((x) => !/،\s*با نمونه‌ی اول صبح/.test(x)), `fragment left in recs: ${recs.join(" | ")}`);
  assert.ok(recs.some((x) => /آزمایش ادرار با نمونهٔ اول صبح/.test(x)), `expected full repeat phrase in: ${recs.join(" | ")}`);
});
