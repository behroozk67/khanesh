// P195 (برگهٔ S09، مردِ ۶۴ سالهٔ دیابتی): قندِ ناشتای ناگفته، LDL در «طبیعی‌اند»،
// بازهٔ سنیِ PSA، سرتیترهای بی‌فعل، توصیه‌های تکراری، پیوندِ پتاسیم با کلیه، و تورِ عددِ غیرطبیعیِ افتاده.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations, condenseRecommendations, droppedAbnormalSentences } from "./prompt.js";
import { engineClosingBlocks } from "./printed.js";
import { parseTmRange, tmVerdict, tumorMarkerRows } from "./tumor_markers.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const PSA_REF = "40-49 y: < 2.5 / 50-59 y: < 3.5 / 60-69 y: < 4.5";
const S09 = [r("HbA1c", 7.8, "%", "4.0 - 5.6"), r("Fasting Blood Sugar", 152, "mg/dL", "70 - 99"), r("LDL Cholesterol", 114, "mg/dL", "< 130"),
  r("HDL Cholesterol", 38, "mg/dL", "> 40"), r("Triglyceride", 210, "mg/dL", "< 150"), r("Creatinine", 1.4, "mg/dL", "0.7 - 1.3"),
  r("Urea", 52, "mg/dL", "15 - 45"), r("Potassium", 5.3, "mmol/L", "3.5 - 5.1"), r("Albumin/Creatinine Ratio", 3.2, "mg/mmol", "< 3.0"),
  r("PSA Total", 4.2, "ng/mL", PSA_REF), r("Free PSA", 0.55, "ng/mL"), r("Free PSA / Total PSA", 13, "%", "> 25"),
  r("CEA", "7.0", "ng/mL", "Non smoker: < 5 / Smokers: < 10")];
const run = (tests = S09, patient = { age: 64, sex: "M" }) => { const e = runEngine({ patient, tests }); return { e, o: runPatterns(e) }; };
const f = (o, id) => o.findings.find((x) => x.rule_id === id);

test("P195: قندِ ناشتای ۱۵۲ در شاخهٔ «دیابتِ قطعی» نقل می‌شود؛ HDLِ مرد فقط حدِ مردانه", () => {
  const { o } = run();
  assert.match(f(o, "glycemia").must_say, /قندِ ناشتای شما 152 است/);
  assert.match(f(o, "lipid_profile").must_say, /HDL\) 38 که پایین است \(مطلوب: بالای ۴۰\)/);
});

test("P195: LDLِ بالای هدفِ دیابت در «مواردی که طبیعی‌اند» نمی‌آید", () => {
  const { e, o } = run();
  assert.deepEqual(f(o, "lipid_profile").not_normal, ["LDL"]);
  assert.doesNotMatch(engineClosingBlocks(e, o), /LDL/);
});

test("P195: بازهٔ سنیِ PSA با سنِ بیمار؛ مرزهای ۵۹/۶۰/۶۹/۷۰ و سنِ نامعلوم", () => {
  const v = (age) => tmVerdict(4.2, null, parseTmRange(PSA_REF, "M", age));
  assert.equal(v(64), "within");
  assert.equal(v(69.5), "within");
  assert.equal(v(60), "within");
  assert.equal(v(59), "above");
  assert.equal(v(70), "unknown");
  assert.equal(v(null), "unknown");
  assert.equal(tmVerdict(2, null, parseTmRange(PSA_REF, "M", null)), "within");   // همهٔ باندها یکی ⇒ حکم (N50)
  assert.equal(tmVerdict(3, null, parseTmRange("< 4.0 / 70-90 years: < 4.0", "M", 64)), "within");   // P114 دست‌نخورده
});

test("P195: متنِ PSA — باندِ سن نقل می‌شود، درصد یک بار، Free PSA بی «نمی‌توان گفت»، سرتیترِ کامل", () => {
  const p = f(run().o, "psa_result");
  assert.match(p.must_say, /داخلِ بازهٔ چاپ‌شده برای سنِ شما \(60-69 y: < 4\.5\)/);
  assert.doesNotMatch(p.must_say, /Free PSA ÷ PSA کل/);
  assert.doesNotMatch(p.must_say, /بالا یا پایین بودنش را نمی‌توان گفت/);
  assert.match(p.must_say, /حدود 28٪/);
  assert.equal(p.urgency, "this_week");
  assert.notEqual(p.headline, "نتیجهٔ PSA شما");
  assert.notEqual(f(run().o, "tumor_markers_result").headline, "نتیجهٔ تومورمارکرهای شما");
  // سنِ ۵۵: همان 4.2 بالای باندِ ۵۰–۵۹
  assert.equal(f(run(S09, { age: 55, sex: "M" }).o, "psa_result").headline, "PSA شما بالاتر از محدودهٔ چاپ‌شده است");
});

test("P195: پتاسیم کنارِ کلیه؛ توصیه‌ها بی‌تکرار و «فشارخون» زیرِ «آزمایش‌ها» نیست", () => {
  const { e, o } = run();
  assert.match(f(o, "potassium_critical").must_say, /ACE و ARB .* پتاسیم را دوباره می‌سنجد/);
  const recs = condenseRecommendations(buildEngineRecommendations(o, e)).join(" | ");
  assert.equal((recs.match(/پتاسیم با نمونهٔ تازه|پتاسیم را با نمونهٔ تازه/g) ?? []).length, 1, recs);
  assert.equal((recs.match(/خطر قلبی/g) ?? []).length, 1, recs);
  assert.doesNotMatch(recs, /این آزمایش‌ها را لازم بداند:[^.]*فشارخون/, recs);
  assert.match(recs, /این بررسی‌ها را هم لازم بداند: فشارخون/);
  // بی کلیهٔ درگیر جملهٔ پیوند نمی‌آید
  assert.doesNotMatch(f(run([r("Potassium", 5.3, "mmol/L", "3.5 - 5.1")]).o, "potassium_critical").must_say, /ACE و ARB که/);
});

test("P195: تورِ عددِ غیرطبیعیِ افتاده — جملهٔ اوره برمی‌گردد، عددِ موجود تکرار نمی‌سازد", () => {
  const { e, o } = run();
  const lost = droppedAbnormalSentences(o.findings, e, "کراتینین شما 1.4 است. قندِ ناشتای شما 152 است.");
  assert.ok(lost.some((d) => /اوره 52/.test(d.sent)), lost.map((d) => d.sent).join(" | "));
  assert.ok(!lost.some((d) => /کراتینین شما 1\.4/.test(d.sent)));
  const all = o.findings.map((x) => x.must_say).join(" ");
  assert.equal(droppedAbnormalSentences(o.findings, e, all).length, 0);
});

// P195-R (بازبینیِ مستقل): بارداری/دیالیز/کراتینینِ تنها، تورِ عدد با نامِ آزمایش، باندِ سنیِ هم‌پوشان، PSA = ۴٫۰، سنِ نامعلوم.
test("P195-R: جملهٔ ACE/ARB فقط با ACRِ بالا، نه در بارداری، نه دیالیز؛ کراتینینِ تنها فقط جملهٔ کلیه", () => {
  const K = r("Potassium", 5.6, "mmol/L", "3.5 - 5.1"), ACR = r("Albumin/Creatinine Ratio", 40, "mg/mmol", "< 3.0");
  const say = (tests, patient) => f(run(tests, patient).o, "potassium_critical").must_say;
  assert.match(say([K, ACR], { age: 60, sex: "M" }), /ACE و ARB/);
  assert.doesNotMatch(say([K, ACR], { age: 30, sex: "F", pregnant: true, gestWeeks: 30 }), /ACE و ARB/);
  assert.doesNotMatch(say([K, r("Creatinine", 8, "mg/dL", "0.7 - 1.3")], { age: 60, sex: "M", conditions: ["dialysis"] }), /درگیریِ کلیه|ACE و ARB/);
  const cr = say([K, r("Creatinine", 1.6, "mg/dL", "0.7 - 1.3")], { age: 60, sex: "M" });
  assert.match(cr, /کراتینینِ بالا\)/);
  assert.doesNotMatch(cr, /ACE و ARB/);
});

test("P195-R: تور فقط جملهٔ همان آزمایش را برمی‌گرداند — سقفِ بازهٔ دیگری یا «٫» تکرار نمی‌سازد", () => {
  const { e, o } = run([r("Potassium", 5.6, "mmol/L", "3.5 - 5"), r("TSH", 5, "mIU/L", "0.4 - 4.0")]);
  const lost = droppedAbnormalSentences(o.findings, e, "پتاسیم شما 5.6 است و بالاست.");
  assert.ok(!lost.some((d) => /پتاسیم/.test(d.sent)), lost.map((d) => d.sent).join(" | "));
  const s9 = run();
  const fa = droppedAbnormalSentences(s9.o.findings, s9.e, "کراتینین شما ۱٫۴ است. اوره ۵۲ است.");
  assert.ok(!fa.some((d) => /کراتینین شما 1\.4/.test(d.sent)), fa.map((d) => d.sent).join(" | "));
});

test("P195-R: باندهای سنیِ هم‌پوشان حکم را فقط با توافق می‌دهند؛ PSA ۴٫۰ «بالاتر از ۴» نیست؛ سنِ نامعلوم «برحسبِ سن»", () => {
  const OV = "40-50 y: < 2.5 / 50-60 y: < 3.5 / 60-70 y: < 4.5";
  assert.equal(tmVerdict(3.0, null, parseTmRange(OV, "M", 50)), "unknown");
  assert.equal(tmVerdict(4.2, null, parseTmRange(OV, "M", 60)), "unknown");
  assert.equal(tmVerdict(2.0, null, parseTmRange(OV, "M", 50)), "within");
  const at4 = f(run([r("PSA Total", "4.0", "ng/mL", PSA_REF), r("Free PSA / Total PSA", 30, "%", "> 25")]).o, "psa_result").must_say;
  assert.doesNotMatch(at4, /بالاتر است\. در ناحیهٔ/);
  const noAge = f(run(S09, { sex: "M" }).o, "psa_result").must_say;
  assert.match(noAge, /برحسبِ سن است و سنِ شما برای ما معلوم نیست/);
  assert.doesNotMatch(noAge, /خوانده نشد/);
});

// P195-R2 (بازبینیِ دوم): نامِ با کسره/املای دیگر در تور؛ باندهای ناهمخوان؛ برچسبِ جدول هم‌دلیلِ متن.
test("P195-R2: تور عددِ قند/تری‌گلیسریدِ افتاده را برمی‌گرداند (کسره و املای «تری‌گلیسرید»)", () => {
  const { e, o } = run();
  assert.ok(droppedAbnormalSentences(o.findings, e, "HbA1c شما 7.8 است.").some((d) => /قندِ ناشتای شما 152/.test(d.sent)));
  const tg = run([r("Triglyceride", 600, "mg/dL", "< 150")], { age: 50, sex: "M" });
  assert.ok(droppedAbnormalSentences(tg.o.findings, tg.e, "چربی خون شما بالاست.").some((d) => /600/.test(d.sent)));
});

test("P195-R2: سنِ داخلِ دو باندِ ناهمخوان ⇒ همین گفته می‌شود؛ ردیفِ جدول «برحسبِ سن»، نه «خوانده نشد»", () => {
  const OV = "40-50 y: < 2.5 / 50-60 y: < 3.5 / 60-70 y: < 4.5";
  const { e, o } = run([r("PSA Total", "3.0", "ng/mL", OV)], { age: 50, sex: "M" });
  assert.match(f(o, "psa_result").must_say, /در بیش از یک بازهٔ سنیِ چاپ‌شده می‌افتد/);
  const rows = tumorMarkerRows(e);
  assert.match(rows.find((x) => x.key === "PSA_TOTAL").fa, /برحسبِ سن/);
});
