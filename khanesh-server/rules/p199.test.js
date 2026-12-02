// P199 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۲، «به ترتیب انجام بده» — موارد ۶ و ۷ ِ P198): هفتهٔ تولدِ نوزاد (دسته) در پروفایل ⇒ نمودارِ ساعتیِ
//   بیلی‌روبین با منحنیِ همان دسته؛ با دستهٔ ≥ ۳۵ هفتهٔ اعلام‌شده، بیلی‌روبینِ ≥ ۱۵ هم با نمودار سنجیده می‌شود.
//   ⚠️ این تغییر فوریت را پایین می‌آورد (ورودیِ والد یک اورژانس را «همین امروز» می‌کند) — آگاهانه، ثبت در MEDICAL_RULES P199.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { bilirubinHourBand, AAP2022 } from "./patterns_review1013.js";
import { validatePatch } from "../profile.js";

const run = (v, age = "4 روز", birthGA = null, extra = []) => {
  const e = runEngine({ patient: { age, sex: "M", ...(birthGA ? { birthGA } : {}) }, tests: [{ name: "Bilirubin Total", value: String(v), unit: "mg/dL" }, ...extra] });
  return { e, o: runPatterns(e) };
};
const card = (o) => o.findings.find((f) => f.rule_id === "neonatal_bilirubin_hour_chart");
const RANK = { none: 0, routine: 1, this_week: 2, soon: 3, emergency: 4 };

test("P199: جدولِ ≥ ۳۸ هفته — نقطه‌های ثبت‌شده (PediTools؛ شکلِ ۳ ِ مقاله: سقفِ 18.2)", () => {
  assert.equal(AAP2022.photo38any(96), 18.2);
  assert.equal(AAP2022.esc38any(72), 20.1);
  assert.equal(AAP2022.photo38none(96), 20.7);
});

test("P199: بی دسته (یا «نمی‌دانم»/مقدارِ نامعتبر) رفتارِ P198 بی‌تغییر می‌ماند", () => {
  for (const ga of [null, "unknown", "40"]) {
    const { e, o } = run(14.8, "4 روز", ga);
    assert.equal(e.birthGA, undefined, String(ga));
    assert.match(card(o).headline, /برای بعضی نوزادها/);
    assert.equal(run(16, "4 روز", ga).o.overall_urgency, "emergency", "≥ ۱۵ بی دسته همان bilirubin_emergency");
  }
});

test("P199: ≥ ۳۸ هفته — ۱۶ در ۴ روزگی «همین امروز» (پیش‌تر اورژانس)، ۲۱ اورژانسِ تشدید؛ متن دسته را می‌گوید", () => {
  const { e, o } = run(16, "4 روز", "38plus");
  assert.equal(e.birthGA, "38plus");
  assert.equal(o.overall_urgency, "soon");
  assert.ok(!o.findings.some((f) => f.rule_id === "bilirubin_emergency"));
  assert.match(card(o).must_say, /38 هفتگی یا دیرتر/);
  assert.equal(card(o).applied_birth_ga, "38plus");
  assert.equal(run(21, "4 روز", "38plus").o.overall_urgency, "emergency");
  assert.equal(card(run(13.5, "1 روز", "38plus").o).urgency, "soon", "روزِ اول ۱۳٫۵: زیرِ تشدیدِ ≥ ۳۸ هفته (14.3)");
});

test("P199: ۳۵ تا ۳۷ هفته — کف همان ۳۵ هفته + عاملِ خطر، سقف ۳۷ هفته بی‌خطر؛ ≥ ۱۵ هم با نمودار", () => {
  const b = bilirubinHourBand(14.8, 4 / 365, "35_37");
  assert.deepEqual([b.band, b.photoMin, b.photoMax], ["photo_some", 14.6, 20.2]);
  const { o } = run(16, "4 روز", "35_37");
  assert.equal(o.overall_urgency, "soon");
  assert.match(card(o).must_say, /35 تا 37 هفتگی/);
  assert.doesNotMatch(card(o).must_say, /بی عاملِ خطر زیرِ آن/, "noRiskBelow برای این دسته نیست");
});

test("P199: زیرِ ۳۵ هفته — بی حکمِ «زیرِ آستانه»، ≥ ۱۵ همان اورژانس، عبور از تشدیدِ ۳۵ هفته اورژانس", () => {
  const p = card(run(10, "4 روز", "lt35").o);
  assert.equal(p.urgency, "soon");
  assert.match(p.must_say, /زودتر از 35 هفتگی/);
  assert.doesNotMatch(p.must_say, /زیرِ آستانه/);
  assert.equal(run(16, "4 روز", "lt35").o.overall_urgency, "emergency");
  assert.equal(card(run(13, "1 روز", "lt35").o).urgency, "emergency");
});

test("P199: متن‌ها نه «شما» دارند نه «باردار» (neonatalVoice)", () => {
  for (const ga of ["lt35", "35_37", "38plus"]) for (const [age, v] of [["1 روز", 14], ["4 روز", 10], ["4 روز", 13], ["4 روز", 16], ["4 روز", 21], ["30 ساعت", 14.5]]) {
    const c = card(run(v, age, ga).o);
    if (c) assert.doesNotMatch(`${c.headline} ${c.must_say} ${c.action}`, /شما|باردار/, `${ga} ${age} ${v}`);
  }
});

test("P199: دسته بیرونِ نوزادی اثری ندارد و در خروجیِ موتور نمی‌آید", () => {
  assert.equal(runEngine({ patient: { age: 40, sex: "M", birthGA: "38plus" }, tests: [{ name: "Sodium", value: "139" }] }).birthGA, undefined);
});

test("P199: فوریت با بالا رفتنِ بیلی‌روبین هرگز پایین نمی‌آید — هر دسته، ۱ تا ۱۳ روز، تا ۲۸", () => {
  for (const ga of ["lt35", "35_37", "38plus"]) for (let d = 1; d <= 13; d += 2) {
    let prev = 0;
    for (let v = 1; v <= 28; v = Math.round((v + 0.5) * 10) / 10) {
      const u = RANK[run(v, `${d} روز`, ga).o.overall_urgency];
      assert.ok(u >= prev, `${ga} ${d} روز ${v}: ${u} < ${prev}`);
      prev = u;
    }
  }
});

test("P199: پروفایل — فقط سه دسته؛ «نمی‌دانم» یا خالی ⇒ null؛ مقدارِ دیگر خطای فارسی", () => {
  assert.equal(validatePatch({ birthGA: "38plus" }, {}).patch.birthGA, "38plus");
  assert.equal(validatePatch({ birthGA: "unknown" }, {}).patch.birthGA, null);
  assert.equal(validatePatch({ birthGA: "" }, {}).patch.birthGA, null);
  assert.match(validatePatch({ birthGA: "39" }, {}).error, /هفتهٔ تولد/);
});
