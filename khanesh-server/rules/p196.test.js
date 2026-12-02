// P196 (تصمیمِ کاربر ۲۰۲۶-۱۲-۰۲): برگشتِ eGFR — فقط متنِ کارتِ کلیه، بیرون از زمینهٔ حاد، فوریت دست‌نخورده.
// زیرِ ۶۰ فقط با نشانهٔ دیگرِ آسیبِ کلیه (آلبومین/پروتئینِ ادرار) یا زیرِ ۴۵ «کم شده» گفته می‌شود؛ ۴۵–۵۹ بی نشانه ⇒ تأیید با تکرار و سیستاتین C
// (KDIGO 2024: PP 1.1.1.2، PP 1.1.3.2، Rec 1.2.2.1).
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const CR = (v) => r("Creatinine", v, "mg/dL", "0.7 - 1.3");
const run = (tests, patient = { age: 64, sex: "M" }) => { const e = runEngine({ patient, tests }); return { e, o: runPatterns(e) }; };
const kid = (o) => o.findings.find((f) => f.rule_id === "kidney");
const anyEgfr = (o) => o.findings.some((f) => /eGFR/.test(f.must_say ?? ""));

test("P196: S09 — eGFR ۵۶ کنارِ ACRِ بالا ⇒ G3a با قیدِ تخمینی، بی «افزایشِ جزئی»؛ فوریتِ کلیه همان روتین؛ eGFR دوباره درخواست نمی‌شود", () => {
  const { e, o } = run([CR(1.4), r("Albumin/Creatinine Ratio", 3.2, "mg/mmol", "< 3.0"), r("HbA1c", 7.8, "%", "4.0 - 5.6"), r("Fasting Blood Sugar", 152, "mg/dL", "70 - 99")]);
  assert.equal(e.indices.egfr, 56);
  const k = kid(o);
  assert.match(k.must_say, /حدود 56 .*G3a.*تخمینی است/);
  assert.doesNotMatch(k.must_say, /افزایشِ جزئی/);
  assert.equal(k.urgency, "routine");
  assert.ok(!o.findings.find((f) => f.rule_id === "glycemia").suggest.includes("eGFR"));
});

test("P196: ۴۵–۵۹ بی نشانهٔ دیگر ⇒ «حساس به سن و عضله» و سیستاتین C، نه G3a؛ وضعیتِ آلبومینِ ادرار سه‌حالته (N4)", () => {
  const none = kid(run([CR(1.4)]).o).must_say;
  assert.match(none, /به سن و تودهٔ عضلانی حساس است، و آلبومینِ ادرار روی این برگه اندازه‌گیری نشده است.*سیستاتین C/);
  assert.doesNotMatch(none, /G3a|کم شده است/);
  const normAcr = kid(run([CR(1.4), r("Albumin/Creatinine Ratio", 1.0, "mg/mmol", "< 3.0")]).o).must_say;
  assert.match(normAcr, /آلبومینِ ادرارِ همین برگه طبیعی است/);
});

test("P196: زیرِ ۴۵ بی نشانه هم «کم شده» گفته می‌شود (G3b)", () => {
  assert.match(kid(run([CR(1.9)], { age: 68, sex: "M" }).o).must_say, /حدود 38 .*G3b/);
});

test("P196: زمینهٔ حاد/نامعتبر ⇒ eGFR در هیچ متنی نیست (قندِ ≥ ۲۵۰، کم‌آبی، بارداری، دیالیز، CKِ بالا)؛ کودک و بی‌جنس eGFR ندارند", () => {
  assert.ok(!anyEgfr(run([CR(1.5), r("Blood Sugar (Random)", 468, "mg/dL", "70 - 140"), r("BHB", 5.4, "mmol/L", "< 0.6"), r("HCO3", 9, "mmol/L", "22 - 26")], { age: 24, sex: "M" }).o));
  assert.ok(!anyEgfr(run([CR(1.6), r("Urea", 120, "mg/dL", "15 - 45")]).o), "نسبتِ اوره به کراتینینِ کم‌آبی");
  assert.ok(!anyEgfr(run([r("Creatinine", 1.2, "mg/dL", "0.5 - 1.1")], { age: 30, sex: "F", pregnant: true, gestWeeks: 30 }).o));
  assert.ok(!anyEgfr(run([CR(8)], { age: 60, sex: "M", conditions: ["dialysis"] }).o));
  assert.ok(!anyEgfr(run([CR(1.6), r("CK", 9000, "U/L", "30 - 200")]).o));
  assert.equal(run([r("Creatinine", 1.2, "mg/dL", "0.3 - 0.7")], { age: 10, sex: "M" }).e.indices.egfr, undefined);
  assert.equal(run([CR(1.4)], { age: 64 }).e.indices.egfr, undefined);
});

test("P196: اورهٔ بالای سالمندِ کراتینین‌طبیعی با eGFR < ۶۰ صاحب دارد (گیتِ eGFR از isolated_urea_elevation برداشته شد)", () => {
  const { e, o } = run([r("Creatinine", 1.0, "mg/dL", "0.5 - 1.1"), r("Urea", 60, "mg/dL", "15 - 45")], { age: 85, sex: "F" });
  assert.ok(e.indices.egfr < 60, String(e.indices.egfr));
  assert.ok(o.findings.some((f) => f.rule_id === "isolated_urea_elevation"), o.findings.map((f) => f.rule_id).join(","));
  assert.ok(!o.findings.some((f) => f.rule_id === "unexplained_abnormal"));
});

// P196-R (بازبینیِ مستقل): وضعِ ادرار چهارحالته (N4)، قندِ دو ساعته، hCGِ مثبتِ بی پرچم، ردهٔ G2 بی حکمِ «پایین».
test("P196-R: «آلبومین اندازه‌گیری نشده» فقط وقتی هیچ ردیفِ پروتئین/آلبومینِ ادرار نیست؛ نوارِ منفی گفته می‌شود؛ Trace/بی‌واحد ⇒ بی ادعا", () => {
  const say = (tests) => kid(run([CR(1.4), ...tests]).o).must_say;
  assert.match(say([r("Urine Protein", "Negative")]), /پروتئینِ ادرار در نوارِ همین برگه منفی است/);
  for (const t of [r("Urine Protein", "Trace"), r("ACR", "12")]) assert.doesNotMatch(say([t]), /اندازه‌گیری نشده|منفی است/, t.name + " " + t.value);
});

test("P196-R: قندِ دو ساعتهٔ ≥ ۲۵۰ و hCGِ مثبتِ بی پرچمِ بارداری ⇒ eGFR نقل نمی‌شود؛ hCGِ منفی ⇒ نقل می‌شود", () => {
  assert.ok(!anyEgfr(run([CR(1.5), r("2hPP", 400, "mg/dL")]).o));
  const F = { age: 30, sex: "F" }, C = r("Creatinine", 1.2, "mg/dL", "0.5 - 1.1");
  assert.ok(!anyEgfr(run([C, r("Beta HCG", 5000, "mIU/mL")], F).o));
  assert.ok(!anyEgfr(run([C, r("Pregnancy test", "Positive")], F).o));
  assert.ok(anyEgfr(run([C, r("Beta HCG", 2, "mIU/mL")], F).o));
});

test("P197: eGFRِ زیرِ ۴۵ کنارِ کراتینینِ کمی بالا ⇒ «این هفته»؛ ۴۵–۵۹ همان روتین؛ با اورهٔ کم‌آبی هم پایین نمی‌آید", () => {
  const k38 = kid(run([CR(1.9)], { age: 68, sex: "M" }).o);
  assert.equal(k38.urgency, "this_week");
  assert.match(k38.action, /این هفته/);
  const k56 = kid(run([CR(1.4)]).o);
  assert.equal(k56.urgency, "routine");
  assert.equal(kid(run([CR(1.9), r("Urea", 140, "mg/dL", "15 - 45")], { age: 68, sex: "M" }).o).urgency, "this_week");
});

test("P196-R: ۶۰–۸۹ ⇒ «ردهٔ G2… به‌تنهایی بیماری حساب نمی‌شود»، نه «پایین‌تر از طبیعی»", () => {
  const m = kid(run([r("Creatinine", 1.35, "mg/dL", "0.7 - 1.3")], { age: 25, sex: "M" }).o).must_say;
  assert.match(m, /حدود 75 است \(ردهٔ G2/);
  assert.doesNotMatch(m, /پایین‌تر از حدِ طبیعی/);
});
