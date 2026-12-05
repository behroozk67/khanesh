// P229 — تصمیم‌های کاربر روی ۵۳ موردِ ⏳ (۲۰۲۶-۱۲-۰۵): ردیف‌های ✏️ جدولِ پیشنهاد. ردیفِ ۹ (آهن) در p189.test.js، ردیفِ ۵۲ در p205.test.js.
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";

const run = (patient, tests) => { const e = runEngine({ patient, tests }); return { e, r: runPatterns(e) }; };
const find = (r, p) => r.findings.find((f) => f.pattern === p || f.rule_id === p);

test("P229-7 هموگلوبینِ بارداری: سه‌ماههٔ دوم کفِ ۱۰٫۵؛ اول، سوم و هفتهٔ نامعلوم ۱۱", () => {
  const hb = (w) => run({ sex: "زن", age: "30", pregnant: true, gestWeeks: w }, [{ name: "Hb", value: "10.7", unit: "g/dL" }]).e.graded.find((g) => g.test === "HGB");
  assert.equal(hb(20).abnormal, false);
  for (const w of [10, 30, null]) assert.equal(hb(w).dir, "low");
});

test("P229-19 eGFRِ حساب‌شدهٔ زیرِ ۳۰ ⇒ ارجاعِ کلیه در دستور؛ ۳۰ تا ۴۴ نه", () => {
  const act = (age) => find(run({ sex: "زن", age }, [{ name: "Creatinine", value: "1.6", unit: "mg/dL" }]).r, "kidney_impairment").action;
  assert.match(act("101"), /نفرولوژی/);
  assert.doesNotMatch(act("60"), /نفرولوژی/);
});

test("P229-30 eGFRِ چاپ‌شده: زیرِ ۴۵ ⇒ this_week، زیرِ ۳۰ ⇒ ارجاعِ کلیه؛ ۴۵ تا ۵۹ routine", () => {
  const f = (v) => find(run({ sex: "مرد", age: "60" }, [{ name: "Urea", value: "30", unit: "mg/dL" }, { name: "eGFR", value: v, unit: "mL/min", reference: ">60" }]).r, "egfr_printed_low");
  assert.equal(f("28").urgency, "this_week");
  assert.match(f("28").action, /نفرولوژی/);
  assert.equal(f("40").urgency, "this_week");
  assert.doesNotMatch(f("40").action, /نفرولوژی/);
  assert.equal(f("50").urgency, "routine");
});

test("P229-27 قندِ دو ساعتهٔ «بعد از غذا» دیابت را تأیید نمی‌کند؛ OGTT می‌کند", () => {
  const say = (n) => find(run({ sex: "مرد", age: "50" }, [{ name: "FBS", value: "140", unit: "mg/dL" }, { name: n, value: "230", unit: "mg/dL" }]).r, "diabetes_range").must_say;
  assert.match(say("BS 2hpp"), /یک بار دیگر تکرار شود/);
  assert.match(say("OGTT 2h"), /نیازی به تکرار ندارد/);
});

test("P229-28 دیابتِ ثبت‌شده: هشدارِ متفورمین کنارِ B12ِ پایین و مرزی؛ بی‌دیابت نه", () => {
  const f = (b, c) => run({ sex: "مرد", age: "60", conditions: c }, [{ name: "Vitamin B12", value: b, unit: "pg/mL" }]).r.findings.find((x) => /b12/.test(x.pattern));
  assert.ok(f("120", ["dm2"]).warnings.some((w) => /متفورمین/.test(w)));
  assert.ok(f("250", ["dm2"]).warnings.some((w) => /متفورمین/.test(w)));
  assert.ok(!f("250", []).warnings.some((w) => /متفورمین/.test(w)));
});

test("P229-29 دیابتِ ثبت‌شده: HOMA-IR حکم نمی‌گیرد و «تفسیر نشد» می‌ماند", () => {
  const rows = [{ name: "FBS", value: "105", unit: "mg/dL" }, { name: "HOMA-IR", value: "3.4", reference: "< 2.5" }];
  const dm = run({ sex: "مرد", age: "50", conditions: ["dm2"] }, rows);
  assert.equal(find(dm.r, "homa_ir_flagged"), undefined);
  assert.ok(dm.e.unmapped.includes("HOMA-IR"));
  assert.ok(find(run({ sex: "مرد", age: "50" }, rows).r, "homa_ir_flagged"));
});

test("P229-33 تیکِ بیماری عروق قلب: هدفِ LDL زیرِ ۷۰ (P207)؛ بی‌تیک هیچ", () => {
  const f = (l, c) => find(run({ sex: "مرد", age: "60", conditions: c }, [{ name: "LDL", value: l, unit: "mg/dL" }]).r, "chd_ldl_target");
  assert.equal(f("110", ["chd"]).urgency, "routine");
  assert.match(f("110", ["chd"]).must_say, /زیرِ 70/);
  assert.deepEqual(f("110", ["chd"]).not_normal, ["LDL"]);
  assert.equal(f("60", ["chd"]).urgency, "none");
  assert.match(f("60", ["chd"]).must_say, /زیرِ ۵۵/);
  assert.equal(f("110", []), undefined);
});

test("P229-36 Anti-CCPِ مثبتِ قوی + RFِ بالا ⇒ this_week و روماتولوژی؛ ضعیف یا RFِ طبیعی routine", () => {
  const f = (c, rf) => find(run({ sex: "زن", age: "45" }, [{ name: "Anti-CCP", value: c, unit: "U/mL", reference: "< 20" }, { name: "RF", value: rf, unit: "IU/mL", reference: "< 14" }]).r, "anti_ccp_result");
  assert.equal(f("85", "40").urgency, "this_week");
  assert.match(f("85", "40").action, /روماتولوژی/);
  assert.equal(f("85", "8").urgency, "routine");
  assert.equal(f("30", "40").urgency, "routine");
});

test("P229-48 AFPِ بالای ۴۰۰ در مردِ ۱۵ تا ۴۰ ساله جملهٔ بیضه می‌گیرد", () => {
  const say = (s, a) => find(run({ sex: s, age: a }, [{ name: "AFP", value: "900", unit: "ng/mL", reference: "< 10" }]).r, "tumor_markers_result").must_say;
  assert.match(say("مرد", "28"), /بیضه/);
  assert.doesNotMatch(say("مرد", "60"), /بیضه/);
  assert.doesNotMatch(say("زن", "28"), /بیضه/);
});

test("P229-51 پرکاریِ آشکار در اوایلِ بارداری «پرکاری واضح» نمی‌گوید و علت را باز می‌گذارد", () => {
  const rows = [{ name: "TSH", value: "0.02", unit: "mIU/L" }, { name: "FT4", value: "2.3", unit: "ng/dL", reference: "0.8-1.8" }];
  const preg = find(run({ sex: "زن", age: "28", pregnant: true, gestWeeks: 10 }, rows).r, "thyroid_hyper_overt").must_say;
  assert.match(preg, /علتش هورمونِ بارداری است یا گریوز/);
  assert.doesNotMatch(preg, /پرکاری واضح/);
  assert.match(find(run({ sex: "زن", age: "28" }, rows).r, "thyroid_hyper_overt").must_say, /پرکاری واضح/);
});

test("P229-54 جملهٔ «شاخصِ زیرِ ۳» فقط با نامِ HerpeSelect؛ توکسوپلاسما جملهٔ ضعفِ ایمنی دارد", () => {
  const hsv = (n) => find(run({ sex: "زن", age: "30" }, [{ name: n, value: "Positive" }]).r, "hsv_antibody_result");
  const named = hsv("HSV-2 IgG (HerpeSelect)"), plain = hsv("HSV-2 IgG");
  assert.match(named.must_say, /HerpeSelect/);
  assert.doesNotMatch(plain.must_say, /زیرِ ۳/);
  assert.ok(plain.suggest.includes("آزمایش تأییدی HSV-2 با روش دوم"));
  const tx = find(run({ sex: "زن", age: "30" }, [{ name: "Toxoplasma IgG", value: "Positive" }]).r, "toxo_antibody_result");
  assert.match(tx.must_say, /ایمنیِ بدنتان ضعیف/);
});

test("P229-R یک هدفِ LDL: بیمارِ قلبیِ دیابتی فقط «زیرِ ۷۰» می‌شنود؛ کارتِ قلبی زمان‌بندیِ رقیب ندارد (N20)", () => {
  const all = (c, l) => run({ sex: "مرد", age: "60", conditions: c }, [{ name: "LDL", value: l, unit: "mg/dL" }, { name: "Cholesterol", value: "220", unit: "mg/dL" }]).r;
  const both = all(["dm2", "chd"], "110");
  const text = both.findings.map((f) => f.must_say).join(" ");
  assert.doesNotMatch(text, /هدف در دیابت|زیر ۱۰۰ در نظر گرفته/);
  assert.match(text, /زیرِ 70/);
  assert.doesNotMatch(find(all(["chd"], "150"), "chd_ldl_target").action, /نوبت/);
  assert.match(all(["dm2"], "110").findings.map((f) => f.must_say).join(" "), /هدف در دیابت/);   // بی تیکِ قلبی همان هدفِ ۱۰۰
});
