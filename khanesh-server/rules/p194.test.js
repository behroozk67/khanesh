// P194 (برگهٔ S08، موارد بازِ P193): pHِ بی‌PCO2 با بازهٔ خون، جبرانِ تنفسی، جهت در «موارد دیگر»، هشدارِ تکراریِ پتاسیم.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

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
