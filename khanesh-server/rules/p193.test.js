// P193 (برگهٔ S08، کتواسیدوز): pH 7.10 و بی‌کربنات 9 در متنِ کتواسیدوز بی‌حکم نقل می‌شد («… و بی‌کربنات 9 … است»)؛ بیمار نمی‌خواند که خون اسیدی است.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const run = ({ ph, hco3 = 9, age = 24 }) => runPatterns(runEngine({
  patient: { age, sex: "M" },
  tests: [r("Blood Sugar (Random)", 468, "mg/dL", "70 - 140"), r("BHB", 5.4, "mmol/L", "< 0.6"), r("HCO3", hco3, "mmol/L", "22 - 26"),
    r("PCO2", 22, "mmHg", "35 - 45"), ...(ph != null ? [r("pH", ph, "", "7.35 - 7.45")] : [])],
}));
const dka = (o) => { const f = o.findings.find((x) => x.rule_id === "dka_pattern"); assert.ok(f, o.findings.map((x) => x.rule_id).join(",")); return f.must_say; };

test("P193: pH 7.10 در کتواسیدوز با حکم: پایین‌تر از حد طبیعی، خون به‌شدت اسیدی", () => {
  const m = dka(run({ ph: "7.10" }));
  assert.match(m, /pHِ خون 7\.1 \(حد طبیعی 7\.35–7\.45\) پایین‌تر از حد طبیعی است؛ یعنی خون به‌شدت اسیدی شده است/);
  assert.match(m, /بی‌کربنات 9 \(حد طبیعی 22–26\) پایین‌تر از حد طبیعی است/);
});

test("P193: pH 7.30 ⇒ اسیدی ولی نه «به‌شدت»؛ بی pH ⇒ ادعای اسیدی از pH نیست", () => {
  const m = dka(run({ ph: "7.30" }));
  assert.match(m, /پایین‌تر از حد طبیعی است؛ یعنی خون اسیدی شده است/);
  assert.doesNotMatch(m, /به‌شدت/);
  assert.doesNotMatch(dka(run({})), /pHِ خون/);
});
