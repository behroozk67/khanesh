// P194 (برگهٔ S08، موارد بازِ P193): pHِ بی‌PCO2 با بازهٔ خون، جبرانِ تنفسی، جهت در «موارد دیگر»، هشدارِ تکراریِ پتاسیم.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const base = [r("Blood Sugar (Random)", 468, "mg/dL", "70 - 140"), r("BHB", 5.4, "mmol/L", "< 0.6"), r("HCO3", 9, "mmol/L", "22 - 26"), r("pH", "7.10", "", "7.35 - 7.45")];
const run = (tests, age = 24) => runPatterns(runEngine({ patient: { age, sex: "M" }, tests }));
const dka = (o) => o.findings.find((x) => x.rule_id === "dka_pattern").must_say;

test("P194: pHِ 7.10 با بازهٔ خون، بی ردیفِ PCO2 ⇒ pHِ خون (نه «نوعِ نامعلوم») و در متنِ کتواسیدوز", () => {
  const o = run(base);
  assert.ok(!o.findings.some((f) => f.rule_id === "ph_type_ambiguous"));
  assert.match(dka(o), /pHِ خون 7\.1 .*یعنی خون به‌شدت اسیدی شده است/);
});

test("P194: pHِ ادرار با بازهٔ ادرار کنارِ HCO3 همان «نوعِ نامعلوم» می‌ماند (P107j)", () => {
  const o = run([r("HCO3", 15, "mmol/L", "22 - 26"), r("pH", "7.0", "", "5 - 8")]);
  assert.ok(o.findings.some((f) => f.rule_id === "ph_type_ambiguous"), o.findings.map((f) => f.rule_id).join(","));
});

test("P194: PCO2ِ پایین کنارِ pHِ اسیدی ⇒ جبرانِ تنفسی؛ با pHِ طبیعی گفته نمی‌شود", () => {
  assert.match(dka(run([...base, r("PCO2", 22, "mmHg", "35 - 45")])), /تند و عمیق نفس‌کشیدن/);
  const normal = [...base.slice(0, 2), r("HCO3", 18, "mmol/L", "22 - 26"), r("pH", "7.38", "", "7.35 - 7.45"), r("PCO2", 30, "mmHg", "35 - 45")];
  assert.doesNotMatch(dka(run(normal)), /تند و عمیق نفس‌کشیدن/);
});

test("P194: پتاسیمِ بالا در کتواسیدوز یک هشدارِ علامتی دارد، نه دو", () => {
  const o = run([...base, r("Potassium", 5.9, "mmol/L", "3.5 - 5.1")]);
  const k = o.findings.find((f) => f.rule_id === "potassium_critical");
  assert.ok(k);
  assert.deepEqual(k.brief_warnings, []);
  assert.match(k.action, /بی‌حسی/);
});

// P194-R (بازبینی): pHِ نقل‌شده زیرِ «توضیح نداریم» نمی‌آید؛ «است است» نیست؛ وریدیِ طبیعی/HCO3ِ طبیعی همان «نامعلوم».
test("P194-R: کتواسیدوزِ بی‌PCO2 ⇒ بی unexplained؛ بی‌کربناتِ غایب ⇒ «است است» نیست", () => {
  const o = run(base);
  assert.ok(!o.findings.some((f) => f.rule_id === "unexplained_abnormal"), o.findings.map((f) => f.rule_id).join(","));
  const noH = run([base[0], base[1], base[3], r("PCO2", 22, "mmHg", "35 - 45")]);
  assert.doesNotMatch(dka(noH), /است است/);
});

test("P194-R: pHِ بیرونِ بازهٔ خون با HCO3ِ طبیعی روی صفحهٔ فقط‌بی‌کربنات ⇒ همان «نوعِ نامعلوم» (N62)", () => {
  for (const ph of ["7.33", "7.0"]) {
    const o = run([r("HCO3", 24, "mmol/L", "22 - 26"), r("pH", ph, "", "7.35 - 7.45")]);
    assert.ok(o.findings.some((f) => f.rule_id === "ph_type_ambiguous"), ph + ": " + o.findings.map((f) => f.rule_id).join(","));
  }
});

test("P194-R: شکافِ آنیونی با pHِ پایین ⇒ pH در متنِ مالک با جهت، نه زیرِ «توضیح نداریم»", () => {
  const o = run([r("BHB", 3.5, "mmol/L", "< 0.6"), r("HCO3", 16, "mmol/L", "22 - 26"), r("pH", "7.30", "", "7.35 - 7.45"), r("Sodium", 140, "mmol/L", "136 - 145"), r("Chloride", 100, "mmol/L", "98 - 107")], 30);
  assert.ok(!o.findings.some((f) => f.rule_id === "unexplained_abnormal"));
  assert.ok(o.findings.some((f) => /pHِ خون(ِ شما)? 7\.3 .*پایین‌تر از حد طبیعی است/.test(f.must_say)), o.findings.map((f) => f.must_say).join(" | "));
});

test("P194-R: جملهٔ علامتیِ پتاسیم در کتواسیدوز به فهرستِ توصیه‌ها می‌رسد (یک بار)", () => {
  const e = runEngine({ patient: { age: 24, sex: "M" }, tests: [...base, r("Potassium", 5.9, "mmol/L", "3.5 - 5.1")] });
  const recs = buildEngineRecommendations(runPatterns(e), e).join(" | ");
  assert.equal((recs.match(/بی‌حسی/g) ?? []).length, 1, recs);
});

test("P194-R2: بیرون از زمینهٔ کتون، pHِ صفحهٔ فقط‌بی‌کربنات همان «نوعِ نامعلوم» (soon) می‌ماند", () => {
  const o = runPatterns(runEngine({ patient: { age: 3, sex: "M" }, tests: [r("HCO3", 16, "mmol/L", "22 - 26"), r("pH", "7.30", "", "7.35 - 7.45"), r("Potassium", 3.1, "mmol/L", "3.5 - 5.1")] }));
  assert.ok(o.findings.some((f) => f.rule_id === "ph_type_ambiguous"), o.findings.map((f) => f.rule_id).join(","));
});

test("P194-R3: کتونِ منفی/Trace در آزمایشِ ادرار زمینهٔ کتواسیدوز نمی‌سازد ⇒ pH همان «نوعِ نامعلوم» (soon)", () => {
  for (const k of ["Negative", "Trace"]) {
    const o = runPatterns(runEngine({ patient: { age: 3, sex: "M" }, tests: [r("HCO3", 16, "mmol/L", "22 - 26"), r("pH", "7.30", "", "7.35 - 7.45"), { ...r("Ketone", k, "", "Negative"), _page: 1 }] }));
    assert.ok(o.findings.some((f) => f.rule_id === "ph_type_ambiguous"), k + ": " + o.findings.map((f) => f.rule_id).join(","));
  }
});
