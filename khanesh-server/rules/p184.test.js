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
  // بازبینیِ بالینیِ P184 (B4): بازهٔ شریانیِ چاپی نوعِ نمونه را ثابت نمی‌کند ⇒ بازوی اورژانس حذف شد؛ هر بازهٔ غیرشریانی ⇒ دست‌نخورده.
  assert.equal(gas(45, 80, "80 - 100", "95 - 100"), "soon");
  assert.equal(gas(45, 85, "30 - 50", "95 - 100"), "routine");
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

// ── بازبینیِ کد و بالینیِ P184 (۲۰۲۶-۱۱-۳۰) ── هر آزمون روی e4c75b1 قرمز است.
test("P184-R1: هیپوکالمیِ نوزاد با کفِ چاپیِ 2.5 «طبیعی» نمی‌شود؛ 5.6 با 3.7–5.9 طبیعی می‌ماند", () => {
  for (const [v, ref] of [[2.6, "2.5 - 5.9"], [3.0, "3.0 - 6.0"]]) assert.equal(go(NB, [r("Potassium", v, "mmol/L", ref)]).p.overall_urgency, "soon", String(v));
  assert.equal(go(NB, [r("Potassium", 5.6, "mmol/L", "3.7 - 5.9")]).p.overall_urgency, "none");
});

test("P184-R2: نوزاد با pHِ پایینِ ۷٫۳۲ اورژانس می‌ماند؛ با pHِ طبیعی «همین امروز» و بی «رسیدگی فوری/دیابت»", () => {
  assert.equal(go(NB, [r("HCO3", 13, "mmol/L", "17 - 24"), r("Blood pH", 7.32, "", "7.35 - 7.45")]).p.overall_urgency, "emergency");
  const x = go(NB, [r("HCO3", 13, "mmol/L", "17 - 24"), r("Blood pH", 7.38, "", "7.35 - 7.45")]);
  assert.equal(x.p.overall_urgency, "soon");
  assert.doesNotMatch(text(x.p), /رسیدگی فوری|دیابت|فوری بررسی/);
  assert.match(text(x.p), /همین امروز دیده شود/);
});

test("P184-R3: pHِ پایین با بی‌کربناتِ طبیعی و کتونِ بالا — علتِ متابولیک رد نمی‌شود", () => {
  const x = go({ age: 35, sex: "F" }, [r("Blood pH", 7.2, "", "7.35 - 7.45"), r("HCO3", 22, "mmol/L", "22 - 26"), r("Beta-hydroxybutyrate", 5, "mmol/L")]);
  assert.doesNotMatch(text(x.p), /برنمی‌آید/);
});

test("P184-R5: نوزاد با بی‌کربناتِ 16 و pHِ 7.27 — دو کارتِ متناقض نیست", () => {
  const x = go(NB, [r("HCO3", 16, "mmol/L", "17 - 24"), r("Blood pH", 7.27, "", "7.35 - 7.45")]);
  assert.ok(!x.p.findings.some((f) => f.rule_id === "neonate_bicarb_below_printed"));
});

test("P184-R6/R7: «LDL بالا نیست» با TG > 400 یا سقفِ چاپیِ زیرِ LDL نمی‌آید؛ DKA با pHِ پایین «با اسیدی‌شدن جور نیست» نمی‌گوید", () => {
  const a = go({ age: 50, sex: "F" }, [r("Cholesterol", 280, "mg/dL", "< 200"), r("HDL", 65, "mg/dL"), r("LDL", 125, "mg/dL", "< 130"), r("Triglyceride", 450, "mg/dL", "< 150")]);
  assert.doesNotMatch(text(a.p), /بالا نیست/);
  const b = go({ age: 50, sex: "F" }, [r("Cholesterol", 267, "mg/dL", "< 200"), r("HDL", 65, "mg/dL"), r("LDL", 120, "mg/dL", "< 100")]);
  assert.doesNotMatch(text(b.p), /بالا نیست/);
  const d = go({ age: 30, sex: "M" }, [r("Random Blood Sugar", 468, "mg/dL"), r("HCO3", 30, "mmol/L", "22 - 26"), r("Urine Ketone", "3+", "", "Negative"), r("Blood pH", 7.2, "", "7.35 - 7.45"), r("pCO2", 70, "mmHg", "35 - 45")]);
  assert.doesNotMatch(text(d.p), /با اسیدی‌شدنِ خون جور نیست/);
});

test("P184-R8: UPCR در بارداری — «همین امروز»، فشارِ خون و هشدارِ پره‌اکلامپسی؛ داخلِ بازهٔ چاپی و کودک و g/mmol بی‌حکم", () => {
  const p = go({ age: 30, sex: "F", pregnant: true, gestWeeks: 32 }, [r("UPCR", 0.4, "mg/mg")]);
  assert.equal(p.p.overall_urgency, "soon");
  assert.match(text(p.p), /پره‌اکلامپسی.*فشارِ خون/);
  assert.match(buildEngineRecommendations(p.p, p.e).join(" "), /سردرد/);
  const has = (patient, v, u, ref) => go(patient, [r("UPCR", v, u, ref)]).p.findings.some((f) => f.rule_id === "upcr_proteinuria");
  assert.ok(!has({ age: 50, sex: "M" }, 0.18, "mg/mg", "< 0.2"));
  assert.ok(!has({ age: 1, sex: "M" }, 40, "mg/mmol"));
  assert.ok(!has({ age: 50, sex: "M" }, 0.3, "g/mmol"));
});

test("P184-R9: UPCRِ نفروتیکِ کودک بی‌صدا نمی‌ماند؛ مقدارِ میانیِ کودک بی‌حکم؛ سقفِ چاپیِ واحدِ دیگر نادیده", () => {
  const has = (patient, v, u, ref) => go(patient, [r("UPCR", v, u, ref)]).p.findings.some((f) => f.rule_id === "upcr_proteinuria");
  assert.ok(has({ age: 10, sex: "M" }, 2, "mg/mg"));
  assert.ok(!has({ age: 10, sex: "M" }, 0.4, "mg/mg"));
  assert.ok(has({ age: 50, sex: "M" }, 40, "mg/mmol", "0 - 150"));
});
