// P184 (تصمیمِ کاربر ۲۰۲۶-۱۱-۳۰): تصمیم‌های بالینیِ بازِ P183. هر آزمون روی 79162a7 قرمز است.
import { test } from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineClosingBlocks } from "./printed.js";
import { buildEngineRecommendations } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const go = (patient, tests) => { const e = runEngine({ patient, tests }); return { e, p: runPatterns(e) }; };
const text = (p) => p.findings.filter((f) => !f.hidden).map((f) => `${f.headline} ${f.must_say}`).join(" ");
const NB = { age: "4 روز", sex: "M" };

test("P184-2: بی‌کربناتِ نوزاد ۱۲ تا ۱۵ بی pH «همین امروز»؛ زیرِ ۱۲ یا pH < ۷٫۳۰ اورژانس؛ بزرگسال اورژانس می‌ماند", () => {
  const x = go(NB, [r("HCO3", 14.5, "mmol/L", "17 - 24")]);
  assert.equal(x.p.overall_urgency, "soon");
  assert.match(text(x.p), /نوزاد باید همین امروز دیده شود/);
  assert.equal(go(NB, [r("HCO3", 11, "mmol/L")]).p.overall_urgency, "emergency");
  assert.equal(go(NB, [r("HCO3", 14.5, "mmol/L"), r("Blood pH", 7.28, "", "7.35 - 7.45")]).p.overall_urgency, "emergency");
  assert.equal(go({ age: 40, sex: "M" }, [r("HCO3", 13, "mmol/L")]).p.overall_urgency, "emergency");
});

test("P184-3: اکسیژنِ پایین با بازهٔ شریانی soon یا اورژانس؛ بازهٔ وریدی روتین", () => {
  const gas = (po2, so2, pr, sr) => go({ age: 68, sex: "M" }, [r("pH", 7.4, "", "7.35 - 7.45"), r("pCO2", 40, "mmHg", "35 - 45"), r("HCO3", 24, "mmol/L", "22 - 26"), r("pO2", po2, "mmHg", pr), r("O2 Sat", so2, "%", sr)]).p.overall_urgency;
  assert.equal(gas(52, 86, "80 - 100", "95 - 100"), "soon");
  assert.equal(gas(45, 80, "80 - 100", "95 - 100"), "emergency");
  assert.equal(gas(30, 55, "30 - 50", "60 - 80"), "routine");
});

test("P184-4: بیلی‌روبینِ مستقیمِ ≥ ۶ «۲۴ تا ۴۸ ساعت»؛ زیرِ ۶ این هفته", () => {
  const b = (t, d) => go({ age: 55, sex: "M" }, [r("Bilirubin Total", t, "mg/dL", "0.1 - 1.2"), r("Bilirubin Direct", d, "mg/dL", "0 - 0.3")]).p.overall_urgency;
  assert.equal(b(7, 6), "soon");
  assert.equal(b(7, 5), "this_week");
});

test("P184-5: پتاسیمِ 5.6ِ نوزاد با برگهٔ 3.7–5.9 طبیعی؛ بیرون از بازه یا سقفِ گشاد همان درجه‌بندیِ موتور", () => {
  const k = (v, ref, age = "4 روز") => go({ age, sex: "M" }, [r("Potassium", v, "mmol/L", ref)]);
  const ok = k(5.6, "3.7 - 5.9");
  assert.equal(ok.p.overall_urgency, "none");
  assert.match(engineClosingBlocks(ok.e, ok.p), /پتاسیم 5.6/);
  assert.equal(k(6.2, "3.7 - 5.9").p.overall_urgency, "emergency");
  assert.equal(k(6.5, "3.0 - 7.0").p.overall_urgency, "emergency");
  assert.equal(k(5.6, "3.7 - 5.9", 30).p.overall_urgency, "soon");
});

test("P184-6: تالاسمی با فریتینِ 25 جملهٔ شرطیِ «پس از جبرانِ آهن» را می‌گیرد؛ 42 نه", () => {
  const t = (fe) => go({ age: 30, sex: "F" }, [r("Hemoglobin", 12.2, "g/dL"), r("MCV", 66, "fL"), r("RBC", 5.6, "10*6/µL"), r("MCH", 21, "pg"), r("Ferritin", fe, "ng/mL")])
    .p.findings.find((f) => f.rule_id === "thal_trait_no_anemia").must_say;
  assert.match(t(25), /پس از جبرانِ آهن با الکتروفورز/);
  assert.doesNotMatch(t(42), /پس از جبرانِ آهن/);
});

test("P184-7: بی‌کربناتِ 16ِ نوزاد زیرِ بازهٔ چاپیِ 17–24 — یافته با «همین امروز»، نه «طبیعی»؛ 18 طبیعی", () => {
  const x = go(NB, [r("HCO3", 16, "mmol/L", "17 - 24")]);
  assert.equal(x.p.overall_urgency, "soon");
  assert.match(text(x.p), /بی‌کربناتِ خون نوزاد 16 است و زیرِ بازهٔ چاپ‌شدهٔ برگه \(17–24\)/);
  assert.doesNotMatch(engineClosingBlocks(x.e, x.p), /بی‌کربنات/);
  assert.match(buildEngineRecommendations(x.p, x.e).join(" "), /همین امروز این برگه را به پزشکِ نوزاد نشان دهید/);
  assert.equal(go(NB, [r("HCO3", 18, "mmol/L", "17 - 24")]).p.overall_urgency, "none");
});

test("P184-8: UPCR با مرزهای KDIGO در واحدِ چاپی؛ کراتینین کنارش «اگر در ادرار نشانه‌ای نباشد» نمی‌گوید", () => {
  const u = (v, unit) => go({ age: 50, sex: "M" }, [r("Creatinine", 1.45, "mg/dL", "0.7 - 1.3"), r("UPCR", v, unit)]);
  const mid = u(20, "mg/mmol");
  assert.match(text(mid.p), /20 میلی‌گرم بر میلی‌مول است، که بینِ 15 و 50/);
  assert.doesNotMatch(text(mid.p), /اگر در آزمایش ادرار نشانه/);
  assert.match(text(u(800, "mg/g").p), /بالای 500 و در ردهٔ «افزایشِ شدید»/);
  assert.ok(!u(10, "mg/mmol").p.findings.some((f) => f.rule_id === "upcr_proteinuria"));
  assert.ok(!u(80, null).p.findings.some((f) => f.rule_id === "upcr_proteinuria"));
});
