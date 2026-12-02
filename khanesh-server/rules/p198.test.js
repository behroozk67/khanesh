// P198 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۲، برگهٔ S10 — نوزادِ پسرِ ۴ روزه): «موارد را اصلاح کن و نمودارِ ساعتیِ بیلی‌روبین را اجرا کن».
//   ۱) خلاصهٔ برگهٔ اورژانسیِ نوزاد از موتور (مدل جملهٔ خنثیِ «برخی مقادیر…» را نوشته بود).
//   ۲) ردیفِ جدولِ «طبیعی حساب نشد» بازهٔ چاپ‌شدهٔ برگه را نشان می‌دهد، نه بازهٔ موتور (بی‌کربنات 14.5 «در 14–28»).
//   ۳) CRPِ کیفیِ «منفی» بی‌صدا حذف می‌شد.
//   ۴) قندِ < ۴۰ + بی‌کربناتِ پایین در نوزاد ⇒ یک یافتهٔ ترکیبی (سپسیس / بیماریِ متابولیکِ مادرزادی).
//   ۵) نمودارِ ساعتیِ AAP 2022 برای بیلی‌روبینِ تامِ داخلِ بازهٔ CALIPER (< ۱۴ روز).
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { engineSummary, closingSuffix } from "./prompt.js";
import { bilirubinHourBand, AAP2022 } from "./patterns_review1013.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const S10 = () => [r("WBC", 15.2, "10*3/µL", "9.0 - 30.0"), r("Hemoglobin", 17.2, "g/dL", "14.5 - 22.5"), r("Platelet", 210, "10*3/µL", "150 - 450"),
  r("Bilirubin Total", 14.8, "mg/dL"), r("Bilirubin Direct", 0.5, "mg/dL", "< 0.6"), r("Blood Sugar", 36, "mg/dL", "40 - 90"),
  r("HCO3", 14.5, "mmol/L", "17 - 24"), r("Sodium", 139, "mmol/L", "133 - 146"), r("Potassium", 5.6, "mmol/L", "3.7 - 5.9"),
  r("Calcium", 9.1, "mg/dL", "7.6 - 10.4"), r("CRP", "Negative")];
const run = (tests, age = "4 روز") => { const e = runEngine({ patient: { age, sex: "M" }, tests }); return { e, o: runPatterns(e) }; };
const ids = (o) => o.findings.map((f) => f.rule_id);
const bili = (o) => o.findings.find((f) => f.rule_id === "neonatal_bilirubin_hour_chart");
const RANK = { none: 0, routine: 1, this_week: 2, soon: 3, emergency: 4 };

test("P198-1: خلاصهٔ برگهٔ اورژانسیِ نوزاد قندِ پایین و دستورِ اورژانس را می‌گوید", () => {
  const { e, o } = run(S10());
  const s = engineSummary(e, o);
  assert.ok(s, "null ⇒ خلاصهٔ خنثیِ مدل می‌ماند");
  assert.match(s, /قند خونِ نوزاد بسیار پایین است/);
  assert.match(s, /همین حالا نوزاد را به اورژانس/);
  assert.doesNotMatch(s, /شما|برخی مقادیر/);
});

test("P198-3: CRPِ «منفی» در پاراگرافِ طبیعی‌ها می‌آید؛ «مثبت» نه", () => {
  const { e, o } = run(S10());
  assert.match(closingSuffix(e, o), /CRP منفی/);
  const pos = run([r("CRP", "Positive"), r("Sodium", 139, "mmol/L")], 40);
  assert.doesNotMatch(closingSuffix(pos.e, pos.o), /CRP منفی/);
});

test("P198-4: قندِ < ۴۰ + بی‌کربناتِ زیرِ بازه در نوزاد ⇒ یافتهٔ ترکیبی، اورژانس؛ هر کدام به‌تنهایی نه", () => {
  const { o } = run(S10());
  const c = o.findings.find((f) => f.rule_id === "neonatal_hypoglycemia_acidosis");
  assert.ok(c, ids(o).join(","));
  assert.equal(c.urgency, "emergency");
  assert.match(c.must_say, /سپسیس/);
  assert.match(c.must_say, /منفی‌بودنِ CRP/);
  assert.doesNotMatch(c.must_say, /شما|باردار/);
  assert.ok(!ids(run([r("Blood Sugar", 36, "mg/dL", "40 - 90")]).o).includes("neonatal_hypoglycemia_acidosis"));
  const acidOnly = run([r("HCO3", 14.5, "mmol/L", "17 - 24")]).o;
  assert.ok(!ids(acidOnly).includes("neonatal_hypoglycemia_acidosis"));
  assert.notEqual(acidOnly.overall_urgency, "emergency", "اسیدوزِ تنها اورژانس نمی‌شود");
  // بی CRP روی برگه، جملهٔ CRP نمی‌آید
  const noCrp = run(S10().filter((t) => t.name !== "CRP")).o.findings.find((f) => f.rule_id === "neonatal_hypoglycemia_acidosis");
  assert.doesNotMatch(noCrp.must_say, /CRP/);
});

test("P198-5: جدولِ AAP 2022 — سه نقطهٔ ثبت‌شده (PediTools)", () => {
  assert.equal(AAP2022.photo35any(72), 14.6);
  assert.equal(AAP2022.esc35any(72), 18.1);
  assert.equal(AAP2022.photo40none(120), 21.8);
});

test("P198-5: S10 — بیلی‌روبینِ 14.8 در ۴ روزگی ⇒ «برای بعضی نوزادها در حدِ نوردرمانی»، با بازهٔ آستانه؛ فوریت soon", () => {
  const { o } = run(S10());
  const b = bili(o);
  assert.equal(b.urgency, "soon");
  assert.match(b.must_say, /AAP 2022/);
  assert.match(b.must_say, /14\.6 و 21\.8/);
  assert.match(b.must_say, /72 تا 120 ساعت/);
  assert.doesNotMatch(b.must_say, /شما|باردار/);
});

test("P198-5: نوارها — زیرِ آستانه، نزدیکِ آستانه، همه‌جا نوردرمانی، تشدید (اورژانس)، و بی‌ساعت", () => {
  assert.equal(bilirubinHourBand(10, 4 / 365).band, "below");
  assert.equal(bilirubinHourBand(13, 4 / 365).band, "below_near");
  assert.equal(bilirubinHourBand(14.8, 4 / 365).band, "photo_some");
  assert.equal(bilirubinHourBand(14.5, 30 / 8760).band, "photo_all");      // ساعتِ دقیق
  assert.equal(bilirubinHourBand(13.5, 1 / 365).band, "escalation");       // روزِ اول: آستانهٔ تشدیدِ ۳۵ هفته + عاملِ خطر ۱۲٫۶
  assert.equal(bilirubinHourBand(8, 1 / 365).band, "unknown_hour");        // پنجره به ساعتِ صفر می‌رسد ⇒ ادعای «زیرِ آستانه» نه
  assert.equal(bilirubinHourBand(10, 0).band, "unknown_hour");             // سنِ ۰ = فقط «زیرِ یک سال»
  const esc = bili(run([r("Bilirubin Total", 13.5, "mg/dL")], "1 روز").o);
  assert.equal(esc.urgency, "emergency");
  const below = bili(run([r("Bilirubin Total", 10, "mg/dL")]).o);
  assert.equal(below.urgency, "soon", "زیرِ آستانه کفِ نوزادی را پایین نمی‌آورد");
  assert.match(below.must_say, /زیرِ آستانهٔ نوردرمانی/);
  assert.match(below.must_say, /35 هفتگی/);
});

test("P198-5: فوریت با بالا رفتنِ بیلی‌روبین هرگز پایین نمی‌آید (۱ تا ۱۳ روز، تا بالای بازهٔ CALIPER)", () => {
  for (let d = 1; d <= 13; d++) {
    let prev = 0;
    for (let v = 0.5; v <= 16; v = Math.round((v + 0.1) * 10) / 10) {
      const u = RANK[run([r("Bilirubin Total", v, "mg/dL")], `${d} روز`).o.overall_urgency];
      assert.ok(u >= prev, `${d} روز، ${v}: ${u} < ${prev}`);
      prev = u;
    }
  }
});

// P198-R (بازبینی): هر جمله فقط آنچه نوارش تضمین می‌کند (N-predicate).
test("P198-R: تشدید «ممکن است» و «هم ۳۵ هفته و هم عاملِ خطر» می‌گوید، نه «رسیده است»", () => {
  const b = bili(run([r("Bilirubin Total", 14.5, "mg/dL")], "1 روز").o);
  assert.equal(b.urgency, "emergency");
  assert.match(b.must_say, /ممکن است/);
  assert.match(b.must_say, /هم حدودِ 35 هفتگی به دنیا آمده و هم عاملِ خطر/);
  assert.doesNotMatch(b.must_say, /رسیده است/);
});

test("P198-R: «برای نوزادِ رسیده و بی عاملِ خطر زیرِ آن» فقط وقتی عدد زیرِ آستانهٔ ۳۷ هفته در *اولِ* پنجره است", () => {
  const term = /برای نوزادِ رسیده و بی عاملِ خطر زیرِ آن/;
  // روزِ ۲ (۲۴–۷۲ ساعت)، 13.5: نوزادِ ۳۷ هفتهٔ بی‌خطر در ۲۴ ساعت آستانهٔ 11.7 دارد ⇒ جملهٔ اطمینان نه
  const d2 = bili(run([r("Bilirubin Total", 13.5, "mg/dL")], "2 روز").o);
  assert.match(d2.headline, /برای بعضی نوزادها/);
  assert.doesNotMatch(d2.must_say, term);
  assert.match(bili(run(S10()).o).must_say, term, "S10: 14.8 < آستانهٔ ۳۷ هفته در ۷۲ ساعت (18.1)");
  for (let d = 2; d <= 13; d++) for (let v = 5; v < 15; v = Math.round((v + 0.1) * 10) / 10) {
    const band = bilirubinHourBand(v, d / 365);
    if (band.band !== "photo_some") continue;
    const says = term.test(bili(run([r("Bilirubin Total", v, "mg/dL")], `${d} روز`).o).must_say);
    assert.equal(says, v < AAP2022.photo37none(band.hl), `${d} روز، ${v}`);
  }
});

import { neonatalGlucoseRange } from "./printed.js";
test("P198-۱: قندِ تصادفیِ نوزاد بازهٔ بزرگسال (۷۰–۱۴۰) را در جدول و متن نشان نمی‌دهد؛ حکم و یافته همان", () => {
  for (const v of [36, 50, 65]) {
    const { e, o } = run([r("Blood Sugar", v, "mg/dL")]);
    const g = e.graded.find((x) => x.test === "GLU_RANDOM");
    assert.equal(g.abnormal, true, `${v}: حکم «پایین» می‌ماند`);
    assert.equal(neonatalGlucoseRange(e, g).range, "در نوزاد به ساعتِ تولد بستگی دارد");
    const text = o.findings.map((f) => `${f.must_say} ${f.action}`).join(" ") + closingSuffix(e, o);
    assert.doesNotMatch(text, /70.?140|۷۰.?۱۴۰/, `${v}: ${text}`);
    assert.ok(o.findings.some((f) => /hypoglycemia/.test(f.rule_id)), `${v}: یافتهٔ قندِ پایین خاموش نشد`);
  }
  const adult = run([r("Blood Sugar", 60, "mg/dL")], 40).e;
  assert.equal(neonatalGlucoseRange(adult, adult.graded[0]), null);
});
