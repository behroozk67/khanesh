// P165 (specs/027، Tietz فصل‌های ۴۰–۴۱ هیپوفیز و قشرِ آدرنال — فقط شکاف‌ها). هر تست جز قفل‌های صریح روی HEAD 031437c قرمز بود (N10).
//   US1: ۱۷-OHPِ نوزاد/کودک دیگر «انتظارِ طبیعیِ همین سن» نمی‌گیرد؛ جملهٔ آرامش‌بخشِ پیش از بلوغ فقط برای ردیفِ پایین‌تر از بازهٔ چاپی
//   US2: آلدوسترون / رنین / نسبتِ ARR
//   US3: هورمونِ رشد و IGF-1
//   US4: تعادلِ آب — دیابتِ بی‌مزه / SIADH / دفعِ اسمزیِ قند
//   US5: DHEA-Sِ خیلی بالا در مرد یا جنسِ نامعلوم
//   US6: ACTH کنارِ یک غربالگریِ مثبتِ کوشینگ
import test from "node:test";
import assert from "node:assert/strict";
import { runEngine } from "./adapter.js";
import { runPatterns } from "./patterns.js";
import { buildEngineRecommendations } from "./prompt.js";

const r = (name, value, unit, reference) => ({ name, value: String(value), ...(unit ? { unit } : {}), ...(reference ? { reference } : {}) });
const F = { age: 40, sex: "F" }, M = { age: 50, sex: "M" };
const NB = (days, sex = "M") => ({ age: days / 365, sex });
const run = (tests, patient = F) => { const e = runEngine({ tests, patient }); return { e, out: runPatterns(e) }; };
const find = (out, id) => out.findings.find((f) => f.pattern === id);
const allText = (out) => out.findings.map((f) => `${f.headline ?? ""} ${f.must_say ?? ""} ${f.brief ?? ""}`).join(" ");
const REASSURE = "انتظارِ طبیعیِ همین سن";
const PREPUB = "هنوز بلوغ شروع نشده";
const OHP = (v) => r("17-OH Progesterone", v, "ng/mL");

// ═══ US1 — ۱۷-OHPِ نوزاد و جملهٔ آرامش‌بخشِ پیش از بلوغ ═══
test("P165-N1a: نوزادِ ۴ روزه، ۱۷-OHP 80 ⇒ ohp17_child_context، soon، مرکزِ غربالگری؛ هیچ «انتظارِ طبیعیِ همین سن»", () => {
  const { out } = run([OHP(80)], NB(4));
  const f = find(out, "ohp17_child_context");
  assert.ok(f, "مالکِ ۱۷-OHPِ نوزاد نیامد");
  assert.equal(f.urgency, "soon");
  assert.match(f.must_say, /مرکزِ غربالگری/);
  assert.match(f.must_say, /80/);
  assert.ok(!allText(out).includes(REASSURE), "آرامش‌بخشی برای غربالگریِ CAH");
  const ctx = find(out, "reproductive_hormone_context");
  assert.ok(!ctx || !/پروژسترون/.test(ctx.must_say), "۱۷-OHP هنوز در خطِ هورمون‌های بلوغ است");
  assert.notEqual(out.overall_urgency, "emergency", "عددِ تنها اورژانس نمی‌سازد (N26)");
});

test("P165-N1b: سنِ صحیحِ ۰ ⇒ متنِ نوزاد شرطی («اگر این نمونه در روزهای اولِ تولد گرفته شده»)", () => {
  const f = find(run([OHP(80)], { age: 0, sex: "M" }).out, "ohp17_child_context");
  assert.ok(f);
  assert.match(f.must_say, /^اگر این نمونه در روزهای اولِ تولد گرفته شده/);
  // کسریِ زیرِ ۲۸ روز شرطی نیست
  assert.doesNotMatch(find(run([OHP(80)], NB(4)).out, "ohp17_child_context").must_say, /^اگر این نمونه/);
});

test("P165-N1c: مرزِ نوزادی ۲۷/۲۸/۲۹ روز ⇒ نوزاد / کودک / کودک", () => {
  const at = (d) => find(run([OHP(80)], NB(d)).out, "ohp17_child_context");
  assert.equal(at(27).urgency, "soon");
  assert.match(at(27).must_say, /مرکزِ غربالگری/);
  for (const d of [28, 29]) {
    const f = at(d);
    assert.equal(f.urgency, "routine", `روزِ ${d}`);
    assert.match(f.must_say, /غدهٔ فوق‌کلیه/);
    assert.doesNotMatch(f.must_say, /مرکزِ غربالگری/);
  }
});

test("P165-N1d: نوزاد ۱۷-OHP + تستوسترون ⇒ خطِ تستوسترون همان است که تستوسترونِ تنها می‌گیرد", () => {
  const both = find(run([OHP(80), r("Testosterone", 50, "ng/dL")], NB(4)).out, "reproductive_hormone_context");
  const alone = find(run([r("Testosterone", 50, "ng/dL")], NB(4)).out, "reproductive_hormone_context");
  assert.ok(both && alone);
  assert.equal(both.must_say, alone.must_say);
});

test("P165-N1e/f: کودکِ ۷ ساله DHEA-S 1200 و پسرِ ۵ ساله تستوسترون 300 ⇒ هیچ جملهٔ آرامش‌بخشِ پیش از بلوغ", () => {
  for (const [tests, p] of [[[r("DHEA-S", 1200, "µg/dL")], { age: 7, sex: "F" }], [[r("Testosterone", 300, "ng/dL")], { age: 5, sex: "M" }]]) {
    const out = run(tests, p).out;
    assert.ok(!allText(out).includes(PREPUB), JSON.stringify(tests));
    assert.ok(!allText(out).includes(REASSURE), JSON.stringify(tests));
    assert.ok(find(out, "reproductive_hormone_context"), "ردیف باید هنوز مالک داشته باشد");
  }
});

test("P165-N1e2: ردیفِ پایین‌تر از بازهٔ چاپی (Z06) ⇒ آرامش‌بخش می‌ماند و نامِ همان ردیف را می‌برد؛ تستوسترونِ بی‌بازه نه", () => {
  const f = find(run([r("LH", "0.10", "mIU/ml", "0.7 - 7.4"), r("Testosterone", "0.10", "ng/ml", "")], { age: 9, sex: "M" }).out, "reproductive_hormone_context");
  assert.match(f.must_say, new RegExp(PREPUB));
  assert.match(f.must_say, /\(این توضیح دربارهٔ [^)]*LH[^)]*\)/);
  assert.doesNotMatch(f.must_say, /\(این توضیح دربارهٔ [^)]*تستوسترون/);
});

test("P165-N1g: کودکِ ۸ ساله ۱۷-OHP 3 ⇒ متنِ کودک (فوق‌کلیه)، بی‌آرامش‌بخشی", () => {
  const out = run([OHP(3)], { age: 8, sex: "M" }).out;
  const f = find(out, "ohp17_child_context");
  assert.ok(f);
  assert.equal(f.urgency, "routine");
  assert.ok(!allText(out).includes(PREPUB));
});

test("P165-N1h: نوزاد ۱۷-OHP 80 کنارِ K 7.0 ⇒ اورژانس از پتاسیم؛ آخرین دستور از پتاسیم است نه از متنِ ۱۷-OHP (N20)", () => {
  const { e, out } = run([OHP(80), r("Potassium", 7.0, "mmol/L")], NB(4));
  assert.equal(out.overall_urgency, "emergency");
  const recs = buildEngineRecommendations(out, e);
  const last = recs[recs.length - 1] ?? "";
  assert.doesNotMatch(last, /مرکزِ غربالگری|پزشکِ نوزاد نشان دهید/, "دستورِ نهایی از یافتهٔ غیراورژانسی آمد");
});
