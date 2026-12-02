// P192 (برگهٔ S07، گازِ خون): تیتر جملهٔ اولِ متن را تکرار نمی‌کرد؛ هشدارِ اورژانس دوباره می‌آمد؛ «تکرار بی‌کربنات» برای یافتهٔ ریوی؛ «کلر (94)ِ».
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const out = runPatterns(runEngine({
  patient: { age: 68, sex: "M" },
  tests: [r("pH", 7.38, "", "7.35-7.45"), r("PCO2", 60, "mmHg", "35-45"), r("PO2", 52, "mmHg", "80-100"), r("HCO3", 34, "mmol/L", "22-26"),
    r("O2 Saturation", 86, "%", "95-100"), r("Sodium", 138, "mmol/L", "136-145"), r("Chloride", 94, "mmol/L", "98-107")],
}));
const f = (id) => out.findings.find((x) => x.rule_id === id);

test("P192: تیترِ اسید-باز جملهٔ اولِ متن را تکرار نمی‌کند و CO2 بالا را می‌گوید", () => {
  const m = f("metabolic_alkalosis");
  assert.ok(m);
  assert.match(m.headline, /دی‌اکسیدِ کربن/);
  assert.ok(!m.must_say.startsWith(m.headline));
  assert.match(m.must_say, /کم‌تهویه/);
  assert.match(m.must_say, /کلرِ شما \(94\) هم پایین است/);
  assert.doesNotMatch(m.must_say, /\(94\)ِ/);
  assert.ok(!m.suggest.includes("تکرار بی‌کربنات"));
});

test("P192: کارتِ گازِ خون اعدادِ اکسیژن را دوبار نمی‌گوید و فقط یک هشدارِ اورژانس دارد", () => {
  const g = f("blood_gas_printed_only");
  assert.ok(g);
  assert.equal((g.must_say.match(/\b52\b/g) ?? []).length, 1);
  assert.match(g.headline, /اکسیژن/);
  const all = out.findings.flatMap((x) => x.warnings ?? []).filter((w) => /اورژانس/.test(w));
  assert.equal(new Set(all).size, 1, all.join(" | "));
});
